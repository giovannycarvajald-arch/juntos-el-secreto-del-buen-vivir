create extension if not exists pgcrypto;

create type public.family_role as enum ('parent','child');
create type public.member_access_mode as enum ('managed','pin');
create type public.point_direction as enum ('earned','redeemed','adjustment');

create table public.families (
 id uuid primary key default gen_random_uuid(),
 name text not null check(char_length(name) between 1 and 80),
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now()
);
create table public.family_members (
 id uuid primary key default gen_random_uuid(),
 family_id uuid not null references public.families(id) on delete cascade,
 auth_user_id uuid references auth.users(id) on delete set null,
 display_name text not null check(char_length(display_name) between 1 and 60),
 role public.family_role not null,
 access_mode public.member_access_mode not null default 'managed',
 avatar_emoji text not null default '😊',
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 unique(family_id,auth_user_id), unique(id,family_id)
);
create table public.challenges (
 id uuid primary key default gen_random_uuid(), family_id uuid references public.families(id) on delete cascade,
 title text not null, description text not null, category text not null,
 duration_minutes integer not null default 15 check(duration_minutes between 1 and 240),
 min_age integer check(min_age is null or min_age between 0 and 120),
 max_age integer check(max_age is null or max_age between 0 and 120),
 points integer not null default 20 check(points between 0 and 1000),
 instructions jsonb not null default '[]'::jsonb, is_active boolean not null default true,
 created_at timestamptz not null default now(),
 check(max_age is null or min_age is null or max_age>=min_age)
);
create table public.challenge_assignments (
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade,
 challenge_id uuid not null references public.challenges(id) on delete cascade,
 assigned_for date not null default current_date, assigned_by uuid references public.family_members(id) on delete set null,
 created_at timestamptz not null default now(), unique(family_id,challenge_id,assigned_for), unique(id,family_id)
);
create table public.challenge_completions (
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade,
 assignment_id uuid not null, member_id uuid not null, note text, completed_at timestamptz not null default now(),
 unique(assignment_id,member_id),
 foreign key(assignment_id,family_id) references public.challenge_assignments(id,family_id) on delete cascade,
 foreign key(member_id,family_id) references public.family_members(id,family_id) on delete cascade
);
create table public.rewards (
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade,
 title text not null, description text, points_cost integer not null check(points_cost>0),
 is_active boolean not null default true, requires_parent_approval boolean not null default true, created_at timestamptz not null default now()
);
create table public.point_transactions (
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade,
 member_id uuid not null, direction public.point_direction not null, points integer not null check(points>0),
 reason text not null, reference_id uuid, created_by uuid references public.family_members(id) on delete set null,
 created_at timestamptz not null default now(),
 foreign key(member_id,family_id) references public.family_members(id,family_id) on delete cascade
);
create table public.memories (
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade,
 created_by uuid not null, title text not null, description text, photo_path text,
 memory_date date not null default current_date, is_favorite boolean not null default false, created_at timestamptz not null default now(),
 foreign key(created_by,family_id) references public.family_members(id,family_id) on delete cascade
);
create table public.screen_free_sessions (
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade,
 started_by uuid not null, started_at timestamptz not null default now(), ended_at timestamptz,
 target_minutes integer not null default 20 check(target_minutes between 1 and 720),
 actual_minutes integer check(actual_minutes is null or actual_minutes between 0 and 720), activity_label text, created_at timestamptz not null default now(),
 foreign key(started_by,family_id) references public.family_members(id,family_id) on delete cascade,
 check(ended_at is null or ended_at>=started_at)
);
create table public.questions (
 id uuid primary key default gen_random_uuid(), family_id uuid references public.families(id) on delete cascade,
 prompt text not null, category text not null, min_age integer, max_age integer, is_active boolean not null default true, created_at timestamptz not null default now()
);
create table public.calendar_events (
 id uuid primary key default gen_random_uuid(), family_id uuid not null references public.families(id) on delete cascade,
 title text not null, description text, starts_at timestamptz not null, ends_at timestamptz, all_day boolean not null default false,
 created_by uuid not null, created_at timestamptz not null default now(),
 foreign key(created_by,family_id) references public.family_members(id,family_id) on delete cascade,
 check(ends_at is null or ends_at>=starts_at)
);

create index family_members_auth_user_idx on public.family_members(auth_user_id);
create index family_members_family_idx on public.family_members(family_id);
create index assignments_family_date_idx on public.challenge_assignments(family_id,assigned_for);
create index completions_family_idx on public.challenge_completions(family_id,completed_at desc);
create index memories_family_date_idx on public.memories(family_id,memory_date desc);
create index calendar_family_start_idx on public.calendar_events(family_id,starts_at);

-- Trigger bootstrap: al crear la familia, el creador queda registrado como padre.
create or replace function public.bootstrap_family_creator()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 insert into public.family_members(family_id,auth_user_id,display_name,role,access_mode)
 values(new.id,new.created_by,'Administrador','parent','managed');
 return new;
end;
$$;
create trigger on_family_created_add_creator after insert on public.families
for each row execute function public.bootstrap_family_creator();

create or replace function public.is_family_member(target_family uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.family_members fm where fm.family_id=target_family and fm.auth_user_id=(select auth.uid()) and fm.is_active=true); $$;
create or replace function public.is_family_parent(target_family uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.family_members fm where fm.family_id=target_family and fm.auth_user_id=(select auth.uid()) and fm.role='parent'::public.family_role and fm.is_active=true); $$;
grant execute on function public.is_family_member(uuid) to authenticated;
grant execute on function public.is_family_parent(uuid) to authenticated;

alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_assignments enable row level security;
alter table public.challenge_completions enable row level security;
alter table public.rewards enable row level security;
alter table public.point_transactions enable row level security;
alter table public.memories enable row level security;
alter table public.screen_free_sessions enable row level security;
alter table public.questions enable row level security;
alter table public.calendar_events enable row level security;

create policy "family members read family" on public.families for select to authenticated using(public.is_family_member(id));
create policy "authenticated users create family" on public.families for insert to authenticated with check(created_by=(select auth.uid()));
create policy "members read family roster" on public.family_members for select to authenticated using(public.is_family_member(family_id));
create policy "parents add family members" on public.family_members for insert to authenticated with check(public.is_family_parent(family_id));
create policy "parents update family members" on public.family_members for update to authenticated using(public.is_family_parent(family_id)) with check(public.is_family_parent(family_id));
create policy "parents remove family members" on public.family_members for delete to authenticated using(public.is_family_parent(family_id));

create policy "read available challenges" on public.challenges for select to authenticated using(family_id is null or public.is_family_member(family_id));
create policy "parents manage custom challenges" on public.challenges for all to authenticated using(family_id is not null and public.is_family_parent(family_id)) with check(family_id is not null and public.is_family_parent(family_id));
create policy "members read assignments" on public.challenge_assignments for select to authenticated using(public.is_family_member(family_id));
create policy "parents manage assignments" on public.challenge_assignments for all to authenticated using(public.is_family_parent(family_id)) with check(public.is_family_parent(family_id));
create policy "members read completions" on public.challenge_completions for select to authenticated using(public.is_family_member(family_id));
create policy "members add own completion" on public.challenge_completions for insert to authenticated with check(public.is_family_member(family_id) and (public.is_family_parent(family_id) or exists(select 1 from public.family_members fm where fm.id=member_id and fm.family_id=challenge_completions.family_id and fm.auth_user_id=(select auth.uid()))));
create policy "parents manage completions" on public.challenge_completions for all to authenticated using(public.is_family_parent(family_id)) with check(public.is_family_parent(family_id));
create policy "members read rewards" on public.rewards for select to authenticated using(public.is_family_member(family_id));
create policy "parents manage rewards" on public.rewards for all to authenticated using(public.is_family_parent(family_id)) with check(public.is_family_parent(family_id));
create policy "members read point history" on public.point_transactions for select to authenticated using(public.is_family_member(family_id));
create policy "parents issue point transactions" on public.point_transactions for insert to authenticated with check(public.is_family_parent(family_id));
create policy "no client update points" on public.point_transactions for update to authenticated using(false);
create policy "no client delete points" on public.point_transactions for delete to authenticated using(false);
create policy "members read memories" on public.memories for select to authenticated using(public.is_family_member(family_id));
create policy "members add memories" on public.memories for insert to authenticated with check(public.is_family_member(family_id) and (public.is_family_parent(family_id) or exists(select 1 from public.family_members fm where fm.id=created_by and fm.family_id=memories.family_id and fm.auth_user_id=(select auth.uid()))));
create policy "authors or parents update memories" on public.memories for update to authenticated using(public.is_family_parent(family_id) or exists(select 1 from public.family_members fm where fm.id=created_by and fm.auth_user_id=(select auth.uid()))) with check(public.is_family_member(family_id));
create policy "parents delete memories" on public.memories for delete to authenticated using(public.is_family_parent(family_id));
create policy "members read screen sessions" on public.screen_free_sessions for select to authenticated using(public.is_family_member(family_id));
create policy "members create own screen sessions" on public.screen_free_sessions for insert to authenticated with check(public.is_family_member(family_id) and (public.is_family_parent(family_id) or exists(select 1 from public.family_members fm where fm.id=started_by and fm.family_id=screen_free_sessions.family_id and fm.auth_user_id=(select auth.uid()))));
create policy "parents update screen sessions" on public.screen_free_sessions for update to authenticated using(public.is_family_parent(family_id)) with check(public.is_family_parent(family_id));
create policy "read available questions" on public.questions for select to authenticated using(family_id is null or public.is_family_member(family_id));
create policy "parents manage custom questions" on public.questions for all to authenticated using(family_id is not null and public.is_family_parent(family_id)) with check(family_id is not null and public.is_family_parent(family_id));
create policy "members read calendar" on public.calendar_events for select to authenticated using(public.is_family_member(family_id));
create policy "parents manage calendar" on public.calendar_events for all to authenticated using(public.is_family_parent(family_id)) with check(public.is_family_parent(family_id));

insert into storage.buckets(id,name,public) values('family-memories','family-memories',false) on conflict(id) do nothing;
create policy "family members view memory files" on storage.objects for select to authenticated using(bucket_id='family-memories' and public.is_family_member(((storage.foldername(name))[1])::uuid));
create policy "family members upload memory files" on storage.objects for insert to authenticated with check(bucket_id='family-memories' and public.is_family_member(((storage.foldername(name))[1])::uuid));
create policy "family parents delete memory files" on storage.objects for delete to authenticated using(bucket_id='family-memories' and public.is_family_parent(((storage.foldername(name))[1])::uuid));
