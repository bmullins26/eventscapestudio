import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Brand } from "@/components/shared/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isDevelopmentMode } from "@/lib/development-access";
import { getDevelopmentEvent } from "@/lib/development-event-store";
import { ensureDevelopmentEventLayout, saveDevelopmentEventWorkspace } from "@/lib/event-layout-store";
import { fromLayout } from "@/lib/workspace-adapter";

export const Route = createFileRoute("/pick/$eventId")({
  head: () => ({ meta: [{ title: "Choose a space · EventScape" }] }),
  component: VendorPickPage,
});

const STATUS_STYLE: Record<string, { fill: string; stroke: string; label: string }> = {
  available: { fill: "#E7F0E4", stroke: "#5E8A62", label: "Available" },
  reserved: { fill: "#F6E6E4", stroke: "#B56B6B", label: "Reserved" },
  paid: { fill: "#DCEBDD", stroke: "#3F6B48", label: "Paid" },
  pending: { fill: "#F8EED9", stroke: "#B8863A", label: "Pending" },
  sponsor: { fill: "#EFE4F2", stroke: "#8A5A8E", label: "Sponsor" },
  unavailable: { fill: "#E8E4DE", stroke: "#8A847C", label: "Unavailable" },
};

function VendorPickPage() {
  const { eventId } = Route.useParams();
  const [vendorName, setVendorName] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);

  const payload = useMemo(() => {
    if (!ready || !isDevelopmentMode() || typeof window === "undefined") return null;
    const event = getDevelopmentEvent(eventId);
    if (!event) return null;
    const layout = ensureDevelopmentEventLayout({
      eventId,
      venueId: event.venue_id,
      eventName: event.name,
    });
    return { event, state: fromLayout(layout.elements, layout.settings) };
  }, [eventId, tick, ready]);

  if (!ready) {
    return <div className="min-h-screen bg-background p-8 text-center text-sm text-muted-foreground">Loading map…</div>;
  }

  if (!isDevelopmentMode()) {
    return (
      <div className="min-h-screen bg-background p-8 text-center">
        <h1 className="font-display text-2xl">Vendor map selection</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Invitation-only vendor booth picking will use this map after vendor accounts are connected.
        </p>
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="min-h-screen bg-background p-8 text-center">
        <h1 className="font-display text-2xl">Event not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">Open this link from a local event workspace.</p>
      </div>
    );
  }

  const { event, state } = payload;
  const selected = state.booths.find((b) => b.id === selectedId) ?? null;
  const canvas = state.canvas ?? { w: 1110, h: 560 };

  const reserve = () => {
    if (!selected) return;
    if (!vendorName.trim()) {
      toast.error("Enter your business name");
      return;
    }
    if (selected.status !== "available") {
      toast.error("That space is no longer available");
      return;
    }
    const vendorId = `local-vendor-${vendorName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    const already = state.booths.find((b) => b.vendor_profile_id === vendorId || b.vendor === vendorName.trim());
    if (already) {
      toast.error(`You already reserved ${already.id}`);
      return;
    }
    const booths = state.booths.map((b) =>
      b.id === selected.id
        ? { ...b, status: "reserved" as const, vendor: vendorName.trim(), vendor_profile_id: vendorId }
        : b,
    );
    saveDevelopmentEventWorkspace({
      eventId,
      venueId: event.venue_id,
      eventName: event.name,
      state: { ...state, booths },
    });
    toast.success(`Reserved ${selected.id}`);
    setTick((n) => n + 1);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex items-center justify-between border-b border-border px-4 py-3">
        <Brand size="sm" />
        <div className="text-right">
          <p className="text-sm font-medium">{event.name}</p>
          <p className="text-xs text-muted-foreground">Choose an available booth or table</p>
        </div>
      </header>
      <div className="grid gap-4 p-4 lg:grid-cols-[1fr_280px]">
        <div className="overflow-hidden rounded-2xl border border-border bg-[#F7F1E6]">
          <svg viewBox={`0 0 ${canvas.w} ${canvas.h}`} className="h-[70vh] w-full touch-none">
            <rect width={canvas.w} height={canvas.h} fill="#F7F1E6" />
            {state.objects.map((o) => (
              <rect key={o.id} x={o.x} y={o.y} width={o.w} height={o.h} rx="3" fill="#E4D8C4" stroke="#B7A890" />
            ))}
            {state.booths.map((b) => {
              const st = STATUS_STYLE[b.status] ?? STATUS_STYLE.available;
              const active = selectedId === b.id;
              return (
                <g key={b.id} onClick={() => b.status === "available" && setSelectedId(b.id)} style={{ cursor: b.status === "available" ? "pointer" : "not-allowed" }}>
                  <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="4" fill="#F7F1E6" stroke={active ? "#3B82F6" : st.stroke} strokeWidth={active ? 3 : 2} />
                  <rect x={b.x} y={b.y} width={b.w} height={Math.max(12, b.h * 0.32)} fill={st.stroke} rx="4" />
                  <text x={b.x + b.w / 2} y={b.y + b.h * 0.22} textAnchor="middle" fill="#fff" fontSize="10" fontWeight="700">{b.id}</text>
                  <text x={b.x + b.w / 2} y={b.y + b.h * 0.68} textAnchor="middle" fill={st.stroke} fontSize="9" fontWeight="700">${b.price}</text>
                </g>
              );
            })}
          </svg>
        </div>
        <aside className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Your selection</p>
          {selected ? (
            <>
              <h2 className="mt-2 text-xl font-semibold">{selected.id}</h2>
              <p className="text-sm text-muted-foreground">${selected.price} · {selected.size}</p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">Tap an available space on the map.</p>
          )}
          <label className="mt-4 block text-xs text-muted-foreground">
            Business name
            <Input className="mt-1" value={vendorName} onChange={(e) => setVendorName(e.target.value)} placeholder="Maple Street Candles" />
          </label>
          <Button className="mt-4 w-full" disabled={!selected} onClick={reserve}>Reserve this space</Button>
          <p className="mt-3 text-[11px] text-muted-foreground">No payment is collected here. The organizer records payment later.</p>
        </aside>
      </div>
    </div>
  );
}
