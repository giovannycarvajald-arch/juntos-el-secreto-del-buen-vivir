-- Add planning details to family calendar events.
alter table public.calendar_events
  add column if not exists location text,
  add column if not exists packing_list text[] not null default '{}',
  add column if not exists photo_path text;

-- Calendar event photos reuse the private family-memories bucket.
-- Existing family storage policies already scope access by the first folder segment (family_id).
