-- Agrega un itinerario estructurado por día a los eventos familiares.
alter table public.calendar_events
  add column if not exists itinerary jsonb not null default '[]'::jsonb;

-- El itinerario debe ser una lista JSON para mantener un formato consistente.
alter table public.calendar_events
  add constraint calendar_events_itinerary_is_array
  check (jsonb_typeof(itinerary) = 'array');
