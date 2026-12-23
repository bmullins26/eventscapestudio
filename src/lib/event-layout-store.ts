import { fromLayout, toLayout, type AdapterBackground, type AdapterBooth, type AdapterPlaced, type WorkspaceCanvas } from "@/lib/workspace-adapter";

const VENUE_LAYOUT_PREFIX = "eventscape-dev-venue-layout:";
const EVENT_LAYOUT_PREFIX = "eventscape-dev-event-layout:";
const LEGACY_EVENT_BOOTHS_PREFIX = "eventscape-dev-event-workspace:";

export type EventLayoutRecord = {
  eventId: string;
  venueId: string | null;
  name: string;
  settings: Record<string, unknown>;
  elements: Array<Record<string, unknown>>;
  updated_at: string;
};

export type EventWorkspaceState = {
  booths: AdapterBooth[];
  objects: AdapterPlaced[];
  background: AdapterBackground | null;
  canvas?: WorkspaceCanvas;
  rooms?: Array<{ id: string; name: string }>;
  defaultRoom?: string;
  roomLayoutVersion?: number;
};

function readJson<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

export function readDevelopmentVenueLayout(venueId: string): { name: string; settings: Record<string, unknown>; elements: Array<Record<string, unknown>> } | null {
  const layout = readJson<{ name?: string; settings?: Record<string, unknown>; elements?: Array<Record<string, unknown>> }>(`${VENUE_LAYOUT_PREFIX}${venueId}`);
  if (!layout) return null;
  return {
    name: layout.name ?? "Venue layout",
    settings: layout.settings ?? {},
    elements: Array.isArray(layout.elements) ? layout.elements : [],
  };
}

export function readDevelopmentEventLayout(eventId: string): EventLayoutRecord | null {
  return readJson<EventLayoutRecord>(`${EVENT_LAYOUT_PREFIX}${eventId}`);
}

export function writeDevelopmentEventLayout(record: EventLayoutRecord) {
  writeJson(`${EVENT_LAYOUT_PREFIX}${record.eventId}`, record);
}

export function deleteDevelopmentEventLayout(eventId: string) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(`${EVENT_LAYOUT_PREFIX}${eventId}`);
  window.localStorage.removeItem(`${LEGACY_EVENT_BOOTHS_PREFIX}${eventId}`);
}

function cloneElements(elements: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
  return JSON.parse(JSON.stringify(elements)) as Array<Record<string, unknown>>;
}

function resetBoothBooking(elements: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
  return elements.map((el) => {
    if (String(el.kind ?? "") !== "booth") return el;
    return {
      ...el,
      status: "available",
      vendor: null,
      vendor_profile_id: null,
      notes: el.notes ?? null,
      checked_in: false,
      checked_in_at: null,
    };
  });
}

/** Copy the venue layout into an event-owned snapshot. Later venue edits do not flow through. */
export function snapshotVenueLayoutForEvent(opts: {
  eventId: string;
  venueId: string | null;
  eventName: string;
}): EventLayoutRecord {
  const venueLayout = opts.venueId ? readDevelopmentVenueLayout(opts.venueId) : null;
  const record: EventLayoutRecord = {
    eventId: opts.eventId,
    venueId: opts.venueId,
    name: `${opts.eventName} layout`,
    settings: venueLayout?.settings ? { ...venueLayout.settings } : {},
    elements: resetBoothBooking(cloneElements(venueLayout?.elements ?? [])),
    updated_at: new Date().toISOString(),
  };
  writeDevelopmentEventLayout(record);
  return record;
}

export function ensureDevelopmentEventLayout(opts: {
  eventId: string;
  venueId: string | null;
  eventName: string;
}): EventLayoutRecord {
  const existing = readDevelopmentEventLayout(opts.eventId);
  if (existing) return existing;

  const legacyBooths = readJson<Array<Record<string, unknown>>>(`${LEGACY_EVENT_BOOTHS_PREFIX}${opts.eventId}`);
  if (legacyBooths && legacyBooths.length > 0) {
    const fromVenue = opts.venueId ? readDevelopmentVenueLayout(opts.venueId) : null;
    const venueState = fromLayout(fromVenue?.elements ?? [], fromVenue?.settings ?? {});
    const booths = legacyBooths.map((b) => ({
      id: String(b.code ?? b.id),
      row: String(b.row ?? "N"),
      col: Number(b.col ?? 0),
      x: Number(b.x ?? 0),
      y: Number(b.y ?? 0),
      w: Number(b.width ?? b.w ?? 70),
      h: Number(b.height ?? b.h ?? 70),
      status: (b.status as AdapterBooth["status"]) ?? "available",
      vendor: (b.vendor as string | undefined) ?? undefined,
      vendor_profile_id: (b.vendor_profile_id as string | null | undefined) ?? null,
      category: (b.category as string | undefined) ?? undefined,
      price: Number(b.price ?? 0),
      electric: Boolean(b.is_electric ?? b.electric),
      water: Boolean(b.is_water ?? b.water),
      corner: Boolean(b.is_corner ?? b.corner),
      premium: Boolean(b.is_premium ?? b.premium),
      size: String(b.size_label ?? b.size ?? ""),
      variant: b.variant as AdapterBooth["variant"],
      rotation: Number(b.rotation ?? 0),
      notes: (b.notes as string | undefined) ?? (b.staff_notes as string | undefined),
      checked_in: Boolean(b.checked_in ?? b.checked_in_at),
      checked_in_at: (b.checked_in_at as string | null | undefined) ?? null,
    }));
    const { elements, settings } = toLayout({
      booths,
      objects: venueState.objects,
      background: venueState.background,
      canvas: venueState.canvas,
      rooms: venueState.rooms,
      defaultRoom: venueState.defaultRoom,
      roomLayoutVersion: venueState.roomLayoutVersion,
    });
    const record: EventLayoutRecord = {
      eventId: opts.eventId,
      venueId: opts.venueId,
      name: `${opts.eventName} layout`,
      settings: { ...(fromVenue?.settings ?? {}), ...settings },
      elements,
      updated_at: new Date().toISOString(),
    };
    writeDevelopmentEventLayout(record);
    return record;
  }

  return snapshotVenueLayoutForEvent(opts);
}

export function saveDevelopmentEventWorkspace(opts: {
  eventId: string;
  venueId: string | null;
  eventName: string;
  state: EventWorkspaceState;
}): EventLayoutRecord {
  const { elements, settings } = toLayout({
    booths: opts.state.booths,
    objects: opts.state.objects,
    background: opts.state.background,
    canvas: opts.state.canvas,
    rooms: opts.state.rooms,
    defaultRoom: opts.state.defaultRoom,
    roomLayoutVersion: opts.state.roomLayoutVersion,
  });
  const record: EventLayoutRecord = {
    eventId: opts.eventId,
    venueId: opts.venueId,
    name: `${opts.eventName} layout`,
    settings,
    elements,
    updated_at: new Date().toISOString(),
  };
  writeDevelopmentEventLayout(record);
  return record;
}

export function findBoothAssignmentConflict(
  booths: Array<{ id: string; vendor?: string; vendor_profile_id?: string | null }>,
  boothId: string,
  vendorProfileId: string | null,
): string | null {
  if (!vendorProfileId) return null;
  const other = booths.find((b) => b.id !== boothId && b.vendor_profile_id === vendorProfileId);
  return other ? other.id : null;
}
