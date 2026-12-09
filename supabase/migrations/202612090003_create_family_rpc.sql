-- Create a family for the currently authenticated user without weakening RLS.
-- The function is idempotent: if the user already belongs to a family, return that family.
create or replace function public.create_family_for_current_user(
  p_name text,
  p_display_name text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_family_id uuid;
  v_name text := btrim(coalesce(p_name, ''));
  v_display_name text := btrim(coalesce(p_display_name, ''));
begin
  if v_user_id is null then
    raise exception 'Debes iniciar sesión para crear un espacio familiar.';
  end if;

  if char_length(v_name) < 1 or char_length(v_name) > 80 then
    raise exception 'El nombre de la familia debe tener entre 1 y 80 caracteres.';
  end if;

  if char_length(v_display_name) < 1 or char_length(v_display_name) > 60 then
    raise exception 'El nombre del administrador debe tener entre 1 y 60 caracteres.';
  end if;

  select fm.family_id
    into v_family_id
    from public.family_members as fm
   where fm.auth_user_id = v_user_id
     and fm.is_active = true
   order by fm.created_at asc
   limit 1;

  if v_family_id is not null then
    return v_family_id;
  end if;

  insert into public.families (name, created_by)
  values (v_name, v_user_id)
  returning id into v_family_id;

  update public.family_members
     set display_name = v_display_name
   where family_id = v_family_id
     and auth_user_id = v_user_id;

  return v_family_id;
end;
$$;

revoke all on function public.create_family_for_current_user(text, text) from public;
grant execute on function public.create_family_for_current_user(text, text) to authenticated;
