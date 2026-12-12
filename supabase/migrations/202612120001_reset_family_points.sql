-- Reset all point balances for the authenticated parent's family.
-- Keeps reward redemption history; pending requests are rejected so they no longer reserve points.
create or replace function public.reset_family_points()
returns integer
language plpgsql
security definer
set search_path=''
as $$
declare
  v_family uuid;
  v_deleted integer;
begin
  select fm.family_id
    into v_family
  from public.family_members fm
  where fm.auth_user_id = (select auth.uid())
    and fm.is_active = true
    and fm.role = 'parent'::public.family_role
  order by fm.created_at
  limit 1
  for update;

  if v_family is null then
    raise exception 'Solo un adulto administrador puede reiniciar los puntos.';
  end if;

  update public.reward_redemptions
  set status = 'rejected',
      resolved_by = (
        select fm.id from public.family_members fm
        where fm.family_id = v_family
          and fm.auth_user_id = (select auth.uid())
          and fm.is_active = true
          and fm.role = 'parent'::public.family_role
        order by fm.created_at limit 1
      ),
      resolved_at = now()
  where family_id = v_family
    and status = 'pending';

  delete from public.point_transactions
  where family_id = v_family;

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.reset_family_points() from public, anon;
grant execute on function public.reset_family_points() to authenticated;
