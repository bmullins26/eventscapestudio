import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const EventIdInput = z.object({ eventId: z.string().uuid() });

const SaveEventLayoutInput = z.object({
  eventId: z.string().uuid(),
  name: z.string().min(1).max(200),
  settings: z.record(z.string(), z.any()).default({}),
  elements: z.array(z.record(z.string(), z.any())),
});

type LayoutBlob = {
  name: string;
  settings: Record<string, unknown>;
  elements: Array<Record<string, unknown>>;
};

function asLayout(model: unknown): LayoutBlob | null {
  if (!model || typeof model !== "object") return null;
  const rec = model as Record<string, unknown>;
  const layout = (rec.layout ?? rec) as Record<string, unknown>;
  if (!layout || typeof layout !== "object") return null;
  const elements = Array.isArray(layout.elements) ? (layout.elements as Array<Record<string, unknown>>) : null;
  if (!elements) return null;
  return {
    name: typeof layout.name === "string" ? layout.name : "Event layout",
    settings: (layout.settings && typeof layout.settings === "object" ? layout.settings : {}) as Record<string, unknown>,
    elements,
  };
}

function resetBoothBooking(elements: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
  return elements.map((el) => {
    if (String(el.kind ?? "") !== "booth") return el;
    return {
      ...el,
      status: "available",
      vendor: null,
      vendor_profile_id: null,
      checked_in: false,
      checked_in_at: null,
    };
  });
}

async function loadVenueLayout(supabase: any, venueId: string): Promise<LayoutBlob> {
  const { data: layout } = await (supabase.from("venue_layouts" as never) as any)
    .select("name, settings, elements")
    .eq("venue_id", venueId)
    .maybeSingle();
  return {
    name: (layout?.name as string | undefined) ?? "Venue layout",
    settings: (layout?.settings ?? {}) as Record<string, unknown>,
    elements: ((layout?.elements ?? []) as Array<Record<string, unknown>>),
  };
}

async function upsertEventSnapshot(supabase: any, opts: {
  eventId: string;
  venueId: string;
  userId: string;
  layout: LayoutBlob;
}) {
  const model = { layout: opts.layout, version: 2 };
  const { data: existing } = await (supabase.from("event_venue_snapshots" as never) as any)
    .select("id")
    .eq("event_id", opts.eventId)
    .maybeSingle();
  if (existing) {
    const { error } = await (supabase.from("event_venue_snapshots" as never) as any)
      .update({ venue_id: opts.venueId, model, label: opts.layout.name })
      .eq("id", existing.id);
    if (error) throw error;
    return;
  }
  const { error } = await (supabase.from("event_venue_snapshots" as never) as any)
    .insert({
      event_id: opts.eventId,
      venue_id: opts.venueId,
      label: opts.layout.name,
      model,
      created_by: opts.userId,
    });
  if (error) throw error;
}

async function materializeBooths(supabase: any, eventId: string, elements: Array<Record<string, unknown>>) {
  const booths = elements.filter((el) => el.kind === "booth");
  for (const el of booths) {
    const objectId = typeof el.objectId === "string" ? el.objectId : (typeof el.id === "string" ? el.id : null);
    if (!objectId) continue;
    const { data: existing } = await (supabase.from("event_booths" as never) as any)
      .select("id")
      .eq("event_id", eventId)
      .eq("event_object_id", objectId)
      .maybeSingle();
    const row = {
      event_id: eventId,
      event_object_id: objectId,
      code: typeof el.label === "string" ? el.label : (typeof el.name === "string" ? el.name : objectId),
      x: Number(el.x) || 0,
      y: Number(el.y) || 0,
      width: Number(el.w) || 0,
      height: Number(el.h) || 0,
      rotation: Number(el.rotation) || 0,
      category: typeof el.category === "string" ? el.category : null,
      size_label: typeof el.size === "string" ? el.size : null,
      price: typeof el.price === "number" ? el.price : null,
      is_electric: Boolean(el.isElectric ?? el.electric),
      is_water: Boolean(el.isWater ?? el.water),
      is_premium: Boolean(el.isPremium ?? el.premium),
      is_corner: Boolean(el.isCorner ?? el.corner),
      notes: typeof el.notes === "string" ? el.notes : null,
      staff_notes: typeof el.notes === "string" ? el.notes : null,
    };
    if (existing) {
      const { error } = await (supabase.from("event_booths" as never) as any)
        .update({
          code: row.code,
          x: row.x,
          y: row.y,
          width: row.width,
          height: row.height,
          rotation: row.rotation,
          category: row.category,
          size_label: row.size_label,
          price: row.price,
          is_electric: row.is_electric,
          is_water: row.is_water,
          is_premium: row.is_premium,
          is_corner: row.is_corner,
        })
        .eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await (supabase.from("event_booths" as never) as any)
        .insert({ ...row, status: "available" });
      if (error) throw error;
    }
  }
}

/** Copy the venue layout into an event-owned snapshot and materialize rentable spaces. */
export async function copyVenueLayoutToEvent(supabase: any, opts: {
  eventId: string;
  venueId: string;
  userId: string;
  eventName: string;
}) {
  const venueLayout = await loadVenueLayout(supabase, opts.venueId);
  const layout: LayoutBlob = {
    name: `${opts.eventName} layout`,
    settings: venueLayout.settings,
    elements: resetBoothBooking(venueLayout.elements),
  };
  await upsertEventSnapshot(supabase, {
    eventId: opts.eventId,
    venueId: opts.venueId,
    userId: opts.userId,
    layout,
  });
  await materializeBooths(supabase, opts.eventId, layout.elements);
  return layout;
}

export const getEventLayout = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => EventIdInput.parse(d))
  .handler(async ({ data, context }): Promise<any> => {
    const { supabase, userId } = context;
    const { data: event, error } = await supabase
      .from("events")
      .select("id, name, organization_id, venue_id")
      .eq("id", data.eventId)
      .maybeSingle();
    if (error) throw error;
    if (!event) throw new Error("Event not found");

    const { data: snapshot } = await (supabase.from("event_venue_snapshots" as never) as any)
      .select("id, model, updated_at")
      .eq("event_id", data.eventId)
      .maybeSingle();

    let layout = asLayout(snapshot?.model);
    if (!layout && event.venue_id) {
      layout = await copyVenueLayoutToEvent(supabase, {
        eventId: event.id,
        venueId: event.venue_id,
        userId,
        eventName: event.name,
      });
    }

    return {
      event,
      layout: layout ?? { name: `${event.name} layout`, settings: {}, elements: [] },
    };
  });

export const saveEventLayout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => SaveEventLayoutInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: event, error } = await supabase
      .from("events")
      .select("id, name, organization_id, venue_id")
      .eq("id", data.eventId)
      .maybeSingle();
    if (error) throw error;
    if (!event) throw new Error("Event not found");
    if (!event.venue_id) throw new Error("Event has no venue linked");

    const { data: canWrite } = await supabase.rpc("has_permission", {
      _user_id: userId,
      _org_id: event.organization_id,
      _permission: "events.write",
    });
    if (!canWrite) throw new Error("Not authorized");

    const layout: LayoutBlob = {
      name: data.name,
      settings: data.settings,
      elements: data.elements,
    };
    await upsertEventSnapshot(supabase, {
      eventId: event.id,
      venueId: event.venue_id,
      userId,
      layout,
    });
    await materializeBooths(supabase, event.id, layout.elements);

    // Persist booking fields that live on the event booth rows.
    for (const el of layout.elements) {
      if (el.kind !== "booth") continue;
      const objectId = typeof el.objectId === "string" ? el.objectId : (typeof el.id === "string" ? el.id : null);
      if (!objectId) continue;
      const statusMap: Record<string, string> = {
        available: "available",
        reserved: "assigned",
        paid: "occupied",
        pending: "held",
        sponsor: "assigned",
        unavailable: "blocked",
      };
      const sdkStatus = typeof el.status === "string" ? el.status : "available";
      const { error: uErr } = await (supabase.from("event_booths" as never) as any)
        .update({
          status: statusMap[sdkStatus] ?? "available",
          vendor_profile_id: typeof el.vendor_profile_id === "string" ? el.vendor_profile_id : null,
          staff_notes: typeof el.notes === "string" ? el.notes : null,
          notes: typeof el.notes === "string" ? el.notes : null,
          checked_in_at: el.checked_in || el.checked_in_at ? (typeof el.checked_in_at === "string" ? el.checked_in_at : new Date().toISOString()) : null,
          price: typeof el.price === "number" ? el.price : null,
        })
        .eq("event_id", event.id)
        .eq("event_object_id", objectId);
      if (uErr) throw uErr;
    }

    return { ok: true };
  });
