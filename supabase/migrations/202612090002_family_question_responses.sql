-- Respuestas de las conversaciones familiares.
-- Cada respuesta queda asociada a una pregunta y al integrante elegido por la familia.
create table if not exists public.family_question_responses (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  question_key text not null,
  question_prompt text not null,
  member_id uuid not null,
  response text not null check (char_length(trim(response)) between 1 and 2000),
  created_at timestamptz not null default now(),
  foreign key (member_id, family_id) references public.family_members(id, family_id) on delete cascade
);

create index if not exists family_question_responses_lookup_idx
  on public.family_question_responses(family_id, question_key, created_at desc);

alter table public.family_question_responses enable row level security;

create policy "family members read conversation responses"
  on public.family_question_responses
  for select to authenticated
  using (public.is_family_member(family_id));

create policy "parents save conversation responses for family members"
  on public.family_question_responses
  for insert to authenticated
  with check (
    public.is_family_parent(family_id)
    and exists (
      select 1 from public.family_members fm
      where fm.id = member_id
        and fm.family_id = family_question_responses.family_id
        and fm.is_active = true
    )
  );

create policy "parents delete conversation responses"
  on public.family_question_responses
  for delete to authenticated
  using (public.is_family_parent(family_id));

grant select, insert, delete on public.family_question_responses to authenticated;
