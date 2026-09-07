import { createFileRoute } from "@tanstack/react-router";
import { Building2, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { isDevelopmentMode } from "@/lib/development-access";
import { getDevelopmentOrganizations } from "@/lib/development-admin-store";

export const Route = createFileRoute("/_authenticated/admin/organizations")({
  component: OrganizationsPage,
});

function OrganizationsPage() {
  const [search, setSearch] = useState("");
  const { data: orgs = [] } = useQuery({
    queryKey: ["admin-organizations"],
    queryFn: async () => isDevelopmentMode() ? getDevelopmentOrganizations() : [],
  });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return orgs;
    return orgs.filter((org) => [org.name, org.owner_email, org.website].filter(Boolean).some((v) => String(v).toLowerCase().includes(term)));
  }, [orgs, search]);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Platform" title="Organizations" description="Every subscriber organization on the platform." />
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search organizations…" className="pl-9" />
      </div>
      <div className="card-soft divide-y divide-border/60">
        {filtered.map((org) => (
          <div key={org.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-medium">{org.name}</p>
                <StatusBadge status={org.status} />
                <Badge variant="outline">{org.tier}</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{org.owner_email} · {org.website ?? "No website"}</p>
            </div>
            <div className="text-right text-sm text-muted-foreground">
              <div>{org.subscriber_count} subscribers</div>
              <div>Last login: {org.last_login ? new Date(org.last_login).toLocaleDateString() : "Never"}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
