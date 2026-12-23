-- Event booth assignment guards.
-- Apply this in the Supabase SQL editor (or `supabase db push`) after review.
-- This file is not applied automatically.

-- A vendor may occupy only one rentable space in a given event.
CREATE UNIQUE INDEX IF NOT EXISTS event_booths_one_vendor_per_event
  ON public.event_booths (event_id, vendor_profile_id)
  WHERE vendor_profile_id IS NOT NULL;

-- Helpful lookup when checking whether a space is already taken.
CREATE INDEX IF NOT EXISTS event_booths_event_status_idx
  ON public.event_booths (event_id, status);
