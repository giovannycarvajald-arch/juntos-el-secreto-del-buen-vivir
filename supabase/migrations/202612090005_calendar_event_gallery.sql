-- Store private gallery photo paths for each family calendar event.
alter table public.calendar_events
  add column if not exists gallery_photos jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'calendar_events_gallery_photos_is_array'
      and conrelid = 'public.calendar_events'::regclass
  ) then
    alter table public.calendar_events
      add constraint calendar_events_gallery_photos_is_array
      check (jsonb_typeof(gallery_photos) = 'array');
  end if;
end $$;
