import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Map } from "lucide-react";
import { SectionStub } from "@/components/shared/section-stub";
import { isDevelopmentMode } from "@/lib/development-access";
import { getDevelopmentEvents } from "@/lib/development-event-store";
import { readDevelopmentEventLayout } from "@/lib/event-layout-store";
import { fromLayout } from "@/lib/workspace-adapter";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/portal/booth")({
  component: PortalBoothPage,
});

function PortalBoothPage() {
  const assignment = useMemo(() => {
    if (!isDevelopmentMode() || typeof window === "undefined") return null;
    for (const event of getDevelopmentEvents()) {
      const layout = readDevelopmentEventLayout(event.id);
      if (!layout) continue;
      const booth = fromLayout(layout.elements, layout.settings).booths.find((b) => b.vendor);
      if (booth) return { event, booth };
    }
    return null;
  }, []);

  if (!assignment) {
    return (
      <SectionStub
        eyebrow="Vendor Portal"
        title="My Booth"
        description="Your booth assignment and location on the event map."
        icon={Map}
        emptyTitle="No booth assigned"
        emptyDescription="Booth assignments appear here after an organizer approves your application and places you on the map."
      />
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Vendor Portal</p>
      <h1 className="font-display text-3xl">My Booth</h1>
      <div className="rounded-2xl border border-border bg-card p-5">
        <p className="text-sm text-muted-foreground">{assignment.event.name}</p>
        <h2 className="mt-1 text-2xl font-semibold">{assignment.booth.id}</h2>
        <p className="mt-2 text-sm">Vendor: {assignment.booth.vendor}</p>
        <p className="text-sm">Status: {assignment.booth.status}</p>
        <p className="text-sm">Price: ${assignment.booth.price}</p>
        {assignment.booth.notes ? <p className="mt-2 text-sm">Notes: {assignment.booth.notes}</p> : null}
        <Button asChild className="mt-4">
          <Link to="/pick/$eventId" params={{ eventId: assignment.event.id }}>Open event map</Link>
        </Button>
      </div>
    </div>
  );
}
