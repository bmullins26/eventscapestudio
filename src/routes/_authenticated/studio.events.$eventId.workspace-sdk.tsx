import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo } from "react";
import { toast } from "sonner";
import WorkspaceApp, { WorkspaceDataProvider, type WorkspaceCtx } from "@/components/venue-workspace-sdk/App";
import { createEventBooth, getEventWorkspaceSdk, patchEventBooth, patchVenueLayer } from "@/lib/workspace-sdk.functions";
import { getDevelopmentEvent, isDevelopmentEventMode } from "@/lib/development-event-store";
import { getDevelopmentVenue } from "@/lib/development-venue-store";

const LOCAL_WORKSPACE_PREFIX = "eventscape-dev-event-workspace:";

function getLocalWorkspace(eventId: string) {
  const event = getDevelopmentEvent(eventId);
  let booths: Array<Record<string, unknown>> = [];
  if (typeof window !== "undefined") {
    try {
      booths = JSON.parse(window.localStorage.getItem(`${LOCAL_WORKSPACE_PREFIX}${eventId}`) ?? "[]") as Array<Record<string, unknown>>;
    } catch {
      booths = [];
    }
  }
  return {
    event: event ?? { id: eventId, name: "Local Event", organization_id: "local-dev-org" },
    venue: getDevelopmentVenue(event?.venue_id ?? "") ?? { id: "local-dev-venue", name: "Development Venue" },
    layers: [],
    booths,
    applications: [],
    payments: [],
  };
}

function saveLocalWorkspace(eventId: string, booths: Array<Record<string, unknown>>) {
  if (typeof window !== "undefined") window.localStorage.setItem(`${LOCAL_WORKSPACE_PREFIX}${eventId}`, JSON.stringify(booths));
}

const wsQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: ["workspace-sdk", eventId],
      queryFn: () => isDevelopmentEventMode() ? getLocalWorkspace(eventId) : getEventWorkspaceSdk({ data: { eventId } }),
  });

export const Route = createFileRoute("/_authenticated/studio/events/$eventId/workspace-sdk")({
  head: () => ({ meta: [{ title: "Workspace — EventScape Studio" }] }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(wsQueryOptions(params.eventId)),
  component: WorkspaceRoute,
});

// Map real event_booths → SDK Booth shape (row/col derived from code, positions from x/y/width/height).
function toSdkBooth(b: any, applications: any[], payments: any[]): any {
  const m = /^([A-Za-z]+)(\d+)/.exec(b.code ?? "");
  const row = m?.[1] ?? "?";
  const col = m ? Number(m[2]) : 0;

  const app = applications.find((a) => a.assigned_booth_id === b.id);
  const pay = app ? payments.find((p) => p.application_id === app.id) : null;

  let status: "available" | "reserved" | "paid" | "pending" | "sponsor" | "unavailable" = "available";
  if (b.status === "blocked") status = "unavailable";
  else if (pay?.status === "paid") status = "paid";
  else if (b.status === "assigned" || b.vendor_profile_id) status = "reserved";
  else if (app && (app.status === "pending" || app.status === "awaiting_payment")) status = "pending";
  if (b.category === "Sponsor" || b.is_premium && b.category?.toLowerCase().includes("sponsor")) status = "sponsor";

  return {
    id: b.code ?? b.id,
    row, col,
    x: Number(b.x ?? 0), y: Number(b.y ?? 0),
    w: Number(b.width ?? 72), h: Number(b.height ?? 58),
    status,
    vendor: b.vendor_profiles?.business_name ?? b.vendor ?? undefined,
    category: b.category ?? undefined,
    price: Number(b.price ?? 0),
    electric: !!b.is_electric,
    water: !!b.is_water,
    corner: !!b.is_corner,
    premium: !!b.is_premium,
    size: b.size_label ?? `${Math.round(Number(b.width ?? 0))}×${Math.round(Number(b.height ?? 0))}`,
    __dbId: b.id,
  };
}

function WorkspaceRoute() {
  const { eventId } = Route.useParams();
  const { data } = useSuspenseQuery(wsQueryOptions(eventId));
  const qc = useQueryClient();
  const patchBooth = useServerFn(patchEventBooth);
  const createBooth = useServerFn(createEventBooth);
  const patchLayer = useServerFn(patchVenueLayer);

  const mapSdkStatusToDb = (
    status: "available" | "reserved" | "paid" | "pending" | "sponsor" | "unavailable",
  ): "available" | "held" | "assigned" | "occupied" | "blocked" => {
    if (status === "reserved") return "assigned";
    if (status === "paid") return "occupied";
    if (status === "pending") return "held";
    if (status === "sponsor") return "assigned";
    if (status === "unavailable") return "blocked";
    return "available";
  };

  const boothMut = useMutation({
    mutationFn: patchBooth,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workspace-sdk", eventId] }),
    onError: (error) => {
      const message = error instanceof Error ? error.message : "Failed to update booth";
      console.error("Failed to patch booth", error);
      toast.error(message);
    },
  });
  const layerMut = useMutation({
    mutationFn: patchLayer,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workspace-sdk", eventId] }),
  });
  const createBoothMut = useMutation({
    mutationFn: createBooth,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workspace-sdk", eventId] }),
    onError: (error) => {
      const message = error instanceof Error ? error.message : "Failed to create booth";
      console.error("Failed to create booth", error);
      toast.error(message);
    },
  });

  const booths = useMemo(
    () => (data.booths ?? []).map((b: any) => toSdkBooth(b, data.applications ?? [], data.payments ?? [])),
    [data.booths, data.applications, data.payments],
  );

  const layers = useMemo(
    () =>
      (data.layers ?? []).map((l: any) => ({
        id: l.id,
        name: l.name,
        color: l.color ?? "#888",
        visible: !!l.visible,
        locked: !!l.locked,
        kind: l.kind ?? "custom",
      })),
    [data.layers],
  );

  const ctx: WorkspaceCtx = {
    venueName: data.venue?.name ?? "Venue",
    eventName: data.event?.name ?? "Event",
    organizationId: data.event?.organization_id,
    booths,
    layers,
    onPatchBooth: (sdkId, patch) => {
      const src = (data.booths ?? []).find((b: any) => (b.code ?? b.id) === sdkId);
      if (isDevelopmentEventMode()) {
        const current = [...(data.booths ?? [])];
        const index = current.findIndex((b: any) => (b.code ?? b.id) === sdkId);
        const next = {
          ...(index >= 0 ? current[index] : { id: `local-booth-${Date.now()}`, code: sdkId }),
          ...patch,
          x: patch.x ?? (index >= 0 ? current[index].x : 100),
          y: patch.y ?? (index >= 0 ? current[index].y : 100),
          width: patch.w ?? (index >= 0 ? current[index].width : 72),
          height: patch.h ?? (index >= 0 ? current[index].height : 58),
        };
        if (index >= 0) current[index] = next;
        else current.push(next);
        saveLocalWorkspace(eventId, current);
        qc.setQueryData(["workspace-sdk", eventId], { ...data, booths: current });
        return;
      }
      if (!src) {
        createBoothMut.mutate({
          data: {
            event_id: eventId,
            code: sdkId,
            ...(patch.x !== undefined ? { x: patch.x } : {}),
            ...(patch.y !== undefined ? { y: patch.y } : {}),
            ...(patch.w !== undefined ? { width: patch.w } : {}),
            ...(patch.h !== undefined ? { height: patch.h } : {}),
            ...(patch.rotation !== undefined ? { rotation: patch.rotation } : {}),
            ...(patch.status !== undefined ? { status: mapSdkStatusToDb(patch.status) } : {}),
            ...(patch.price !== undefined ? { price: patch.price as number | null } : {}),
            ...(patch.category !== undefined ? { category: patch.category as string | null } : {}),
            ...(patch.electric !== undefined ? { is_electric: !!patch.electric } : {}),
            ...(patch.water !== undefined ? { is_water: !!patch.water } : {}),
            ...(patch.premium !== undefined ? { is_premium: !!patch.premium } : {}),
            ...(patch.corner !== undefined ? { is_corner: !!patch.corner } : {}),
            ...(patch.staff_notes !== undefined ? { staff_notes: patch.staff_notes } : {}),
            ...(patch.vendor_notes !== undefined ? { vendor_notes: patch.vendor_notes } : {}),
          },
        });
        return;
      }
      boothMut.mutate({
        data: {
          id: src.id,
          ...(patch.x !== undefined ? { x: patch.x } : {}),
          ...(patch.y !== undefined ? { y: patch.y } : {}),
          ...(patch.w !== undefined ? { width: patch.w } : {}),
          ...(patch.h !== undefined ? { height: patch.h } : {}),
          ...(patch.rotation !== undefined ? { rotation: patch.rotation } : {}),
          ...(patch.status !== undefined ? { status: mapSdkStatusToDb(patch.status) } : {}),
          ...(patch.price !== undefined ? { price: patch.price as number | null } : {}),
          ...(patch.category !== undefined ? { category: patch.category as string | null } : {}),
          ...(patch.electric !== undefined ? { is_electric: !!patch.electric } : {}),
          ...(patch.water !== undefined ? { is_water: !!patch.water } : {}),
          ...(patch.premium !== undefined ? { is_premium: !!patch.premium } : {}),
          ...(patch.corner !== undefined ? { is_corner: !!patch.corner } : {}),
          ...(patch.staff_notes !== undefined ? { staff_notes: patch.staff_notes } : {}),
          ...(patch.vendor_notes !== undefined ? { vendor_notes: patch.vendor_notes } : {}),
        },
      });
    },
    onAssignVendor: (sdkId, args) => {
      if (isDevelopmentEventMode()) {
        const current = [...(data.booths ?? [])];
        const index = current.findIndex((b: any) => (b.code ?? b.id) === sdkId);
        if (index >= 0) {
          current[index] = { ...current[index], vendor: args.vendor_name, vendor_profile_id: args.vendor_profile_id, category: args.category ?? current[index].category, status: "reserved" };
          saveLocalWorkspace(eventId, current);
          qc.setQueryData(["workspace-sdk", eventId], { ...data, booths: current });
          toast.success(`Assigned ${args.vendor_name ?? "vendor"}`);
        }
        return;
      }
      const src = (data.booths ?? []).find((b: any) => (b.code ?? b.id) === sdkId);
      if (!src) return;
      boothMut.mutate({
        data: {
          id: src.id,
          vendor_profile_id: args.vendor_profile_id,
          status: args.vendor_profile_id ? "assigned" : "available",
          ...(args.category !== undefined ? { category: args.category } : {}),
        },
      });
    },
    onLayerToggle: (id, patch) => {
      if (isDevelopmentEventMode()) return;
      layerMut.mutate({ data: { id, ...patch } });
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
