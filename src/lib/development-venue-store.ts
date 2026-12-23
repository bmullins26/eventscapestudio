import { isDevelopmentMode } from "@/lib/development-access";
import { ensureJccChristmasDemo } from "@/lib/jcc-christmas-demo";

export type DevelopmentVenue = {
  id: string;
  name: string;
  address_line1: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  parking_info: string | null;
  utilities_info: string | null;
  notes: string | null;
  archived_at: string | null;
};

const STORAGE_KEY = "eventscape-dev-venues:local-dev-org";
const DEFAULT_VENUE: DevelopmentVenue = {
  id: "local-dev-venue",
  name: "Development Venue",
  address_line1: "100 Market Street",
  city: "Your City",
  state: "ST",
  postal_code: "00000",
  parking_info: "Add parking details here.",
  utilities_info: "Add utilities details here.",
  notes: "Local-only venue for testing the blank workspace.",
  archived_at: null,
};

function read(): DevelopmentVenue[] {
  if (typeof window === "undefined") return [DEFAULT_VENUE];
  ensureJccChristmasDemo();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [DEFAULT_VENUE];
    const venues = JSON.parse(raw) as DevelopmentVenue[];
    return venues.length > 0 ? venues : [DEFAULT_VENUE];
  } catch {
    return [DEFAULT_VENUE];
  }
}

function write(venues: DevelopmentVenue[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(venues));
}

export function getDevelopmentVenues(showArchived: boolean) {
  return read().filter((venue) => showArchived || !venue.archived_at);
}

export function getDevelopmentVenue(venueId: string) {
  return read().find((venue) => venue.id === venueId) ?? null;
}

export function saveDevelopmentVenue(venue: DevelopmentVenue) {
  const venues = read();
  const index = venues.findIndex((item) => item.id === venue.id);
  if (index >= 0) venues[index] = venue;
  else venues.push(venue);
  write(venues);
}

export function deleteDevelopmentVenue(venueId: string) {
  write(read().filter((venue) => venue.id !== venueId));
}

export function isDevelopmentVenueMode() {
  return isDevelopmentMode() && typeof window !== "undefined";
}