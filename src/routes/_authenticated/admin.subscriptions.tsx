import { createFileRoute } from "@tanstack/react-router";
import { CreditCard, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { isDevelopmentMode } from "@/lib/development-access";
import { getDevelopmentSubscriptions } from "@/lib/development-admin-store";

export const Route = createFileRoute("/_authenticated/admin/subscriptions")({
  component: SubscriptionsPage,
});

function SubscriptionsPage() {
  const [search, setSearch] = useState("");
  const { data: subs = [] } = useQuery({
    queryKey: ["admin-subscriptions"],
    queryFn: async () => isDevelopmentMode() ? getDevelopmentSubscriptions() : [],
  });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return subs;
    return subs.filter((sub) => [sub.organization_name, sub.tier, sub.status].some((v) => String(v).toLowerCase().includes(term)));
  }, [subs, search]);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Platform" title="Subscriptions" description="Billing status, plan tiers, and renewal tracking across all organizations." />
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search subscriptions…" className="pl-9" />
      </div>
      <div className="card-soft divide-y divide-border/60">
        {filtered.map((sub) => (
          <div key={sub.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-medium">{sub.organization_name}</p>
                <StatusBadge status={sub.status} />
                <Badge variant="outline">{sub.tier}</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Seats {sub.seats_used}/{sub.seats_total} · Next billing {new Date(sub.next_billing).toLocaleDateString()}</p>
            </div>
            <div className="text-right text-sm text-muted-foreground">
              <div>${sub.monthly_price}/mo</div>
              <div>Last login: {sub.last_login ? new Date(sub.last_login).toLocaleDateString() : "Never"}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
