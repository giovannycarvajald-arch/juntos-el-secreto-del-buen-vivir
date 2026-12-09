-- Grant API privileges to authenticated users.
-- Row Level Security remains enabled and continues to enforce family isolation.
grant usage on schema public to authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;

grant usage, select on all sequences in schema public to authenticated;

grant usage on type public.family_role to authenticated;
grant usage on type public.member_access_mode to authenticated;
grant usage on type public.point_direction to authenticated;

grant execute on function public.is_family_member(uuid) to authenticated;
grant execute on function public.is_family_parent(uuid) to authenticated;
