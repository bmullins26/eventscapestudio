import { isDevelopmentMode } from "@/lib/development-access";
import { ensureJccChristmasDemo } from "@/lib/jcc-christmas-demo";

export type DevelopmentEvent = {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  status: string;
  starts_at: string | null;
  ends_at: string | null;
  is_template: boolean;
  venue_id: string | null;
  applications_open: boolean;
  is_public: boolean;
  slug: string | null;
};

const STORAGE_KEY = "eventscape-dev-events:local-dev-org";

function read(): DevelopmentEvent[] {
  if (typeof window === "undefined") return [];
  ensureJccChristmasDemo();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) as DevelopmentEvent[] : [];
  } catch {
    return [];
  }
}

function write(events: DevelopmentEvent[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
}

export function getDevelopmentEvents() {
  return read().sort((a, b) => (b.starts_at ?? "").localeCompare(a.starts_at ?? ""));
}

export function getDevelopmentEvent(eventId: string) {
  return read().find((event) => event.id === eventId) ?? null;
}

export function saveDevelopmentEvent(event: DevelopmentEvent) {
  const events = read();
  const index = events.findIndex((item) => item.id === event.id);
  if (index >= 0) events[index] = event;
  else events.push(event);
  write(events);
}

export function deleteDevelopmentEvent(eventId: string) {
  write(read().filter((event) => event.id !== eventId));
}

export function isDevelopmentEventMode() {
  return isDevelopmentMode() && typeof window !== "undefined";
}
