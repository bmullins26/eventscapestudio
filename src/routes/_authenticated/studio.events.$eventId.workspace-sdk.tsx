import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useMemo } from "react";
import WorkspaceApp, {
  WorkspaceDataProvider,
  type WorkspaceCtx,
  type WorkspaceSaveState,
} from "@/components/venue-workspace-sdk/App";
import { getEventWorkspaceSdk } from "@/lib/workspace-sdk.functions";
import { getEventLayout, saveEventLayout } from "@/lib/event-layout.functions";
import { fromLayout, toLayout } from "@/lib/workspace-adapter";
import { getDevelopmentEvent, isDevelopmentEventMode } from "@/lib/development-event-store";
import { getDevelopmentVenue } from "@/lib/development-venue-store";
import {
  ensureDevelopmentEventLayout,
  saveDevelopmentEventWorkspace,
} from "@/lib/event-layout-store";
import { ensureJccChristmasDemo } from "@/lib/jcc-christmas-demo";

type BoothStatus = "available" | "reserved" | "paid" | "pending" | "sponsor" | "unavailable";

function dbStatusToSdk(status: string | null | undefined, vendorProfileId?: string | null): BoothStatus {
  if (status === "blocked") return "unavailable";
  if (status === "occupied" || status === "paid") return "paid";
  if (status === "held" || status === "pending") return "pending";
  if (status === "assigned" || status === "reserved" || vendorProfileId) return "reserved";
  if (status === "sponsor") return "sponsor";
  return "available";
}

function getLocalWorkspace(eventId: string) {
  ensureJccChristmasDemo();
  const event = getDevelopmentEvent(eventId);
  const venue = getDevelopmentVenue(event?.venue_id ?? "") ?? { id: event?.venue_id ?? "local-dev-venue", name: "Development Venue" };
  const layout = ensureDevelopmentEventLayout({
    eventId,
    venueId: event?.venue_id ?? null,
    eventName: event?.name ?? "Local Event",
  });
  const state = fromLayout(layout.elements, layout.settings);
  return {
    event: event ?? { id: eventId, name: "Local Event", organization_id: "local-dev-org", venue_id: venue.id },
    venue,
    layout,
    booths: state.booths,
    objects: state.objects,
    background: state.background,
    canvas: state.canvas,
    rooms: state.rooms,
    defaultRoom: state.defaultRoom,
    roomLayoutVersion: state.roomLayoutVersion,
  };
}

const wsQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: ["workspace-sdk", eventId],
    queryFn: async () => {
      if (isDevelopmentEventMode()) return getLocalWorkspace(eventId);
      const [sdk, layoutPayload] = await Promise.all([
        getEventWorkspaceSdk({ data: { eventId } }),
        getEventLayout({ data: { eventId } }),
      ]);
      return { ...sdk, layout: layoutPayload.layout };
    },
  });

export const Route = createFileRoute("/_authenticated/studio/events/$eventId/workspace-sdk")({
  head: () => ({ meta: [{ title: "Workspace — EventScape Studio" }] }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(wsQueryOptions(params.eventId)),
  component: WorkspaceRoute,
});

function overlayBooths(layoutBooths: any[], dbBooths: any[]): any[] {
  if (!dbBooths?.length) return layoutBooths;
  return layoutBooths.map((booth) => {
    const match = dbBooths.find((b) => b.event_object_id === booth.id || b.code === booth.id || b.code === `${booth.row}${booth.col || ""}`);
    if (!match) return booth;
    const status = dbStatusToSdk(match.status, match.vendor_profile_id);
    return {
      ...booth,
      status: booth.status === "paid" || booth.status === "sponsor" || booth.status === "unavailable" || booth.status === "pending"
        ? booth.status
        : status,
      vendor: match.vendor_profiles?.business_name ?? booth.vendor,
      vendor_profile_id: match.vendor_profile_id ?? booth.vendor_profile_id ?? null,
      notes: match.staff_notes ?? match.notes ?? booth.notes,
      price: match.price != null ? Number(match.price) : booth.price,
      electric: match.is_electric ?? booth.electric,
      water: match.is_water ?? booth.water,
      premium: match.is_premium ?? booth.premium,
      corner: match.is_corner ?? booth.corner,
      checked_in: Boolean(match.checked_in_at) || Boolean(booth.checked_in),
      checked_in_at: match.checked_in_at ?? booth.checked_in_at ?? null,
      __dbId: match.id,
    };
  });
}

function WorkspaceRoute() {
  const { eventId } = Route.useParams();
  const { data } = useSuspenseQuery(wsQueryOptions(eventId));
  const qc = useQueryClient();
  const saveLayout = useServerFn(saveEventLayout);

  const layoutState = useMemo(() => {
    if (isDevelopmentEventMode()) {
      return {
        booths: data.booths ?? [],
        objects: data.objects ?? [],
        background: data.background ?? null,
        canvas: data.canvas,
        rooms: data.rooms,
        defaultRoom: data.defaultRoom,
        roomLayoutVersion: data.roomLayoutVersion,
      };
    }
    const fromSaved = fromLayout(data.layout?.elements ?? [], data.layout?.settings ?? {});
    const booths = overlayBooths(
      fromSaved.booths.length ? fromSaved.booths : (data.booths ?? []).map((b: any) => ({
        id: b.event_object_id ?? b.code ?? b.id,
        row: String(b.code ?? "?").replace(/\d+$/, "") || "?",
        col: Number(String(b.code ?? "").replace(/^[A-Za-z]+/, "") || 0),
        x: Number(b.x ?? 0),
        y: Number(b.y ?? 0),
        w: Number(b.width ?? 72),
        h: Number(b.height ?? 58),
        status: dbStatusToSdk(b.status, b.vendor_profile_id),
        vendor: b.vendor_profiles?.business_name ?? undefined,
        vendor_profile_id: b.vendor_profile_id ?? null,
        category: b.category ?? undefined,
        price: Number(b.price ?? 0),
        electric: !!b.is_electric,
        water: !!b.is_water,
        corner: !!b.is_corner,
        premium: !!b.is_premium,
        size: b.size_label ?? `${Math.round(Number(b.width ?? 0))}×${Math.round(Number(b.height ?? 0))}`,
        notes: b.staff_notes ?? b.notes ?? undefined,
        checked_in: Boolean(b.checked_in_at),
        checked_in_at: b.checked_in_at ?? null,
      })),
      data.booths ?? [],
    );
    return {
      booths,
      objects: fromSaved.objects,
      background: fromSaved.background,
      canvas: fromSaved.canvas,
      rooms: fromSaved.rooms,
      defaultRoom: fromSaved.defaultRoom,
      roomLayoutVersion: fromSaved.roomLayoutVersion,
    };
  }, [data]);

  const onSave = useCallback(
    async (state: WorkspaceSaveState) => {
      if (isDevelopmentEventMode()) {
        saveDevelopmentEventWorkspace({
          eventId,
          venueId: data.event?.venue_id ?? data.venue?.id ?? null,
          eventName: data.event?.name ?? "Local Event",
          state: {
            booths: state.booths as any,
            objects: state.objects as any,
            background: state.background,
            canvas: state.canvas,
            rooms: state.rooms,
            defaultRoom: state.defaultRoom,
            roomLayoutVersion: state.roomLayoutVersion,
          },
        });
        qc.invalidateQueries({ queryKey: ["workspace-sdk", eventId] });
        return;
      }
      const { elements, settings } = toLayout({
        booths: state.booths as any,
        objects: state.objects as any,
        background: state.background,
        canvas: state.canvas,
        rooms: state.rooms,
        defaultRoom: state.defaultRoom,
        roomLayoutVersion: state.roomLayoutVersion,
      });
      await saveLayout({
        data: {
          eventId,
          name: data.layout?.name ?? `${data.event?.name ?? "Event"} layout`,
          settings,
          elements,
        },
      });
      qc.invalidateQueries({ queryKey: ["workspace-sdk", eventId] });
    },
    [data, eventId, qc, saveLayout],
  );

  const ctx: WorkspaceCtx = {
    venueName: data.venue?.name ?? "Venue",
    eventName: data.event?.name ?? "Event",
    organizationId: data.event?.organization_id,
    booths: layoutState.booths,
    objects: layoutState.objects,
    initialBackground: layoutState.background,
    initialCanvas: layoutState.canvas,
    initialRooms: layoutState.rooms,
    defaultRoom: layoutState.defaultRoom,
    roomLayoutVersion: layoutState.roomLayoutVersion,
    workspaceMode: "blank",
    layers: [],
    onSave,
    onAssignVendor: (sdkId, args) => {
      // Assignment is applied in the SDK inspector; persistence happens on save
      // and immediately through the in-memory booth patch. Double-booking is
      // blocked in the inspector before this callback runs.
      void sdkId;
      void args;
    },
  };

  return (
    <div className="fixed inset-0 z-40 overflow-hidden bg-background">
      <WorkspaceDataProvider value={ctx}>
        <WorkspaceApp />
      </WorkspaceDataProvider>
    </div>
  );
}
