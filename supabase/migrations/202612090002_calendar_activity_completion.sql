-- Permite registrar quién realizó cada actividad del calendario sin dar permisos
-- generales de edición de eventos a todos los integrantes.
create or replace function public.set_calendar_activity_status(
  p_event_id uuid,
  p_activity_id uuid,
  p_done boolean,
  p_member_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_family_id uuid;
  v_actor_id uuid;
  v_actor_role public.family_role;
  v_updated_count integer;
begin
  select ce.family_id
    into v_family_id
  from public.calendar_events ce
  where ce.id = p_event_id;

  if v_family_id is null or not public.is_family_member(v_family_id) then
    raise exception 'No tienes acceso a este evento familiar.';
  end if;

  select fm.id, fm.role
    into v_actor_id, v_actor_role
  from public.family_members fm
  where fm.family_id = v_family_id
    and fm.auth_user_id = (select auth.uid())
    and fm.is_active = true
  limit 1;

  if v_actor_id is null then
    raise exception 'No encontramos tu perfil activo en esta familia.';
  end if;

  if v_actor_role <> 'parent'::public.family_role and p_member_id <> v_actor_id then
    raise exception 'Cada integrante solo puede registrar sus propias actividades.';
  end if;

  if not exists (
    select 1
    from public.family_members fm
    where fm.id = p_member_id
      and fm.family_id = v_family_id
      and fm.is_active = true
  ) then
    raise exception 'El integrante seleccionado no pertenece a esta familia.';
  end if;

  update public.calendar_events ce
  set activities = (
    select coalesce(
      jsonb_agg(
        case
          when activity.item->>'id' = p_activity_id::text then
            activity.item || jsonb_build_object(
              'done', p_done,
              'done_by', case when p_done then p_member_id::text else null end,
              'done_at', case when p_done then now() else null end
            )
          else activity.item
        end
        order by activity.ordinality
      ),
      '[]'::jsonb
    )
    from jsonb_array_elements(coalesce(ce.activities, '[]'::jsonb))
      with ordinality as activity(item, ordinality)
  )
  where ce.id = p_event_id
    and ce.family_id = v_family_id
    and exists (
      select 1
      from jsonb_array_elements(coalesce(ce.activities, '[]'::jsonb)) as item
      where item->>'id' = p_activity_id::text
    );

  get diagnostics v_updated_count = row_count;
  if v_updated_count = 0 then
    raise exception 'No encontramos esa actividad en el evento.';
  end if;
end;
$$;

revoke all on function public.set_calendar_activity_status(uuid,uuid,boolean,uuid) from public, anon;
grant execute on function public.set_calendar_activity_status(uuid,uuid,boolean,uuid) to authenticated;
