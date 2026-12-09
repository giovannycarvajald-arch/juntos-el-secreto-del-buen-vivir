-- JUNTOS: catalogo de recompensas y canjes con aprobacion adulta.
create table if not exists public.reward_redemptions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  reward_id uuid not null references public.rewards(id) on delete restrict,
  member_id uuid not null,
  points_cost integer not null check(points_cost > 0),
  status text not null default 'pending' check(status in ('pending','approved','rejected')),
  requested_by uuid references public.family_members(id) on delete set null,
  resolved_by uuid references public.family_members(id) on delete set null,
  requested_at timestamptz not null default now(),
  resolved_at timestamptz,
  foreign key(member_id,family_id) references public.family_members(id,family_id) on delete cascade
);

create index if not exists reward_redemptions_family_status_idx
  on public.reward_redemptions(family_id,status,requested_at desc);

alter table public.reward_redemptions enable row level security;
create policy "members read family redemptions" on public.reward_redemptions
  for select to authenticated using(public.is_family_member(family_id));
create policy "parents manage family redemptions" on public.reward_redemptions
  for all to authenticated using(public.is_family_parent(family_id))
  with check(public.is_family_parent(family_id));

grant select on public.reward_redemptions to authenticated;

create or replace function public.create_family_reward(
  p_title text, p_description text, p_points_cost integer
) returns uuid
language plpgsql security definer set search_path=''
as $$
declare v_family uuid; v_reward uuid; v_actor uuid;
begin
  select fm.family_id, fm.id into v_family, v_actor
  from public.family_members fm
  where fm.auth_user_id = (select auth.uid()) and fm.is_active = true and fm.role = 'parent'::public.family_role
  order by fm.created_at limit 1;
  if v_family is null then raise exception 'Solo un adulto administrador puede crear premios.'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 2 and 80 then raise exception 'El nombre del premio debe tener entre 2 y 80 caracteres.'; end if;
  if p_points_cost is null or p_points_cost not between 1 and 100000 then raise exception 'El costo debe estar entre 1 y 100000 puntos.'; end if;
  insert into public.rewards(family_id,title,description,points_cost,is_active,requires_parent_approval)
  values(v_family,btrim(p_title),nullif(btrim(coalesce(p_description,'')),''),p_points_cost,true,true)
  returning id into v_reward;
  return v_reward;
end;
$$;

create or replace function public.request_family_reward_redemption(
  p_reward_id uuid, p_member_id uuid
) returns uuid
language plpgsql security definer set search_path=''
as $$
declare v_family uuid; v_actor uuid; v_cost integer; v_balance bigint; v_reserved bigint; v_redemption uuid;
begin
  select fm.family_id, fm.id into v_family, v_actor
  from public.family_members fm
  where fm.auth_user_id = (select auth.uid()) and fm.is_active = true and fm.role = 'parent'::public.family_role
  order by fm.created_at limit 1;
  if v_family is null then raise exception 'Solo un adulto administrador puede registrar un canje.'; end if;
  perform 1 from public.family_members fm where fm.id=p_member_id and fm.family_id=v_family and fm.is_active=true for update;
  if not found then raise exception 'El integrante seleccionado no pertenece a esta familia.'; end if;
  select r.points_cost into v_cost from public.rewards r
  where r.id=p_reward_id and r.family_id=v_family and r.is_active=true;
  if v_cost is null then raise exception 'Este premio ya no está disponible.'; end if;
  select coalesce(sum(case when pt.direction='earned' then pt.points when pt.direction='redeemed' then -pt.points else 0 end),0)
  into v_balance from public.point_transactions pt where pt.family_id=v_family and pt.member_id=p_member_id;
  select coalesce(sum(rr.points_cost),0) into v_reserved
  from public.reward_redemptions rr
  where rr.family_id=v_family and rr.member_id=p_member_id and rr.status='pending';
  if v_balance-v_reserved < v_cost then raise exception 'Este integrante no tiene suficientes puntos disponibles.'; end if;
  insert into public.reward_redemptions(family_id,reward_id,member_id,points_cost,requested_by)
  values(v_family,p_reward_id,p_member_id,v_cost,v_actor)
  returning id into v_redemption;
  return v_redemption;
end;
$$;

create or replace function public.resolve_family_reward_redemption(
  p_redemption_id uuid, p_approve boolean
) returns void
language plpgsql security definer set search_path=''
as $$
declare v_family uuid; v_actor uuid; v_member uuid; v_cost integer; v_status text; v_balance bigint;
begin
  select fm.family_id, fm.id into v_family, v_actor
  from public.family_members fm
  where fm.auth_user_id = (select auth.uid()) and fm.is_active = true and fm.role = 'parent'::public.family_role
  order by fm.created_at limit 1;
  if v_family is null then raise exception 'Solo un adulto administrador puede aprobar canjes.'; end if;
  select rr.member_id, rr.points_cost, rr.status into v_member,v_cost,v_status
  from public.reward_redemptions rr
  where rr.id=p_redemption_id and rr.family_id=v_family
  for update;
  if not found or v_status <> 'pending' then raise exception 'La solicitud ya fue procesada o no existe.'; end if;
  if p_approve then
    perform 1 from public.family_members fm where fm.id=v_member and fm.family_id=v_family for update;
    select coalesce(sum(case when pt.direction='earned' then pt.points when pt.direction='redeemed' then -pt.points else 0 end),0)
    into v_balance from public.point_transactions pt where pt.family_id=v_family and pt.member_id=v_member;
    if v_balance < v_cost then raise exception 'El saldo cambió y ya no alcanza para este premio.'; end if;
    insert into public.point_transactions(family_id,member_id,direction,points,reason,reference_id,created_by)
    values(v_family,v_member,'redeemed'::public.point_direction,v_cost,'Canje de recompensa',p_redemption_id,v_actor);
    update public.reward_redemptions set status='approved',resolved_by=v_actor,resolved_at=now() where id=p_redemption_id;
  else
    update public.reward_redemptions set status='rejected',resolved_by=v_actor,resolved_at=now() where id=p_redemption_id;
  end if;
end;
$$;

revoke all on function public.create_family_reward(text,text,integer) from public, anon;
revoke all on function public.request_family_reward_redemption(uuid,uuid) from public, anon;
revoke all on function public.resolve_family_reward_redemption(uuid,boolean) from public, anon;
grant execute on function public.create_family_reward(text,text,integer) to authenticated;
grant execute on function public.request_family_reward_redemption(uuid,uuid) to authenticated;
grant execute on function public.resolve_family_reward_redemption(uuid,boolean) to authenticated;
