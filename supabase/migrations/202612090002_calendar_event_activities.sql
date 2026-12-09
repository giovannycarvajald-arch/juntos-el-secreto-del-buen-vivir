-- Add a persistent checklist of activities for each family calendar event.
alter table public.calendar_events add column if not exists activities jsonb not null default '[]'::jsonb;
comment on column public.calendar_events.activities is 'Family trip/activity checklist. Each item stores an id, title and done flag. Access follows calendar_events RLS.';
