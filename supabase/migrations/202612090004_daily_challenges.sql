-- Daily family challenge workflows.
-- Parents create assignments and record completions for managed child profiles.
create or replace function public.create_family_challenge_assignment(
  p_title text,
  p_description text,
  p_category text,
  p_duration_minutes integer,
  p_points integer,
  p_assigned_for date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_family_id uuid;
  v_parent_member_id uuid;
  v_challenge_id uuid;
  v_assignment_id uuid;
begin
  if v_user_id is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  select fm.family_id, fm.id
    into v_family_id, v_parent_member_id
    from public.family_members fm
   where fm.auth_user_id = v_user_id
     and fm.role = 'parent'::public.family_role
     and fm.is_active = true
   order by fm.created_at asc
   limit 1;

  if v_family_id is null then
    raise exception 'Solo un adulto administrador puede asignar retos.';
  end if;

  if char_length(btrim(coalesce(p_title, ''))) not between 3 and 100 then
    raise exception 'El título debe tener entre 3 y 100 caracteres.';
  end if;
  if char_length(btrim(coalesce(p_description, ''))) not between 3 and 500 then
    raise exception 'La descripción debe tener entre 3 y 500 caracteres.';
  end if;
  if char_length(btrim(coalesce(p_category, ''))) not between 2 and 40 then
    raise exception 'Selecciona una categoría válida.';
  end if;
  if p_duration_minutes not between 1 and 240 then
    raise exception 'La duración debe estar entre 1 y 240 minutos.';
  end if;
  if p_points not between 0 and 1000 then
    raise exception 'Los puntos deben estar entre 0 y 1000.';
  end if;
  if p_assigned_for is null then
    raise exception 'Selecciona la fecha del reto.';
  end if;

  insert into public.challenges (
    family_id, title, description, category, duration_minutes, points, is_active
  ) values (
    v_family_id, btrim(p_title), btrim(p_description), btrim(p_category),
    p_duration_minutes, p_points, true
  ) returning id into v_challenge_id;

  insert into public.challenge_assignments (
    family_id, challenge_id, assigned_for, assigned_by
  ) values (
    v_family_id, v_challenge_id, p_assigned_for, v_parent_member_id
  ) returning id into v_assignment_id;

  return v_assignment_id;
end;
$$;

revoke all on function public.create_family_challenge_assignment(text,text,text,integer,integer,date) from public;
grant execute on function public.create_family_challenge_assignment(text,text,text,integer,integer,date) to authenticated;

create or replace function public.complete_family_challenge(
  p_assignment_id uuid,
  p_member_id uuid,
  p_note text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_family_id uuid;
  v_points integer;
  v_parent_member_id uuid;
  v_completion_id uuid;
begin
  if v_user_id is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  select fm.id
    into v_parent_member_id
    from public.family_members fm
   where fm.auth_user_id = v_user_id
     and fm.role = 'parent'::public.family_role
     and fm.is_active = true
   order by fm.created_at asc
   limit 1;

  if v_parent_member_id is null then
    raise exception 'Solo un adulto administrador puede registrar los logros.';
  end if;

  select ca.family_id, c.points
    into v_family_id, v_points
    from public.challenge_assignments ca
    join public.challenges c on c.id = ca.challenge_id
   where ca.id = p_assignment_id
     and c.is_active = true;

  if v_family_id is null or not public.is_family_parent(v_family_id) then
    raise exception 'No tienes permiso para completar este reto.';
  end if;

  if not exists (
    select 1 from public.family_members fm
     where fm.id = p_member_id
       and fm.family_id = v_family_id
       and fm.is_active = true
  ) then
    raise exception 'El integrante seleccionado no pertenece a esta familia.';
  end if;

  insert into public.challenge_completions (
    family_id, assignment_id, member_id, note
  ) values (
    v_family_id, p_assignment_id, p_member_id, nullif(btrim(coalesce(p_note, '')), '')
  )
  on conflict (assignment_id, member_id) do nothing
  returning id into v_completion_id;

  if v_completion_id is null then
    return false;
  end if;

  if v_points > 0 then
    insert into public.point_transactions (
      family_id, member_id, direction, points, reason, reference_id, created_by
    ) values (
      v_family_id, p_member_id, 'earned'::public.point_direction,
      v_points, 'Reto completado', v_completion_id, v_parent_member_id
    );
  end if;

  return true;
end;
$$;

revoke all on function public.complete_family_challenge(uuid,uuid,text) from public;
grant execute on function public.complete_family_challenge(uuid,uuid,text) to authenticated;
