-- Add a structured budget to each family calendar event.
alter table public.calendar_events
  add column if not exists budget_items jsonb not null default '[]'::jsonb;

-- Keep the budget as a JSON array of expense entries.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'calendar_events_budget_items_is_array'
      and conrelid = 'public.calendar_events'::regclass
  ) then
    alter table public.calendar_events
      add constraint calendar_events_budget_items_is_array
      check (jsonb_typeof(budget_items) = 'array');
  end if;
end $$;
