import { createFileRoute } from "@tanstack/react-router";
import { Search, UserCog, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/shared/page-header";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { StatusBadge } from "@/components/shared/status-badge";
import { isDevelopmentMode } from "@/lib/development-access";
import { getDevelopmentStaffMembers } from "@/lib/development-admin-store";

export const Route = createFileRoute("/_authenticated/studio/staff")({
  component: StaffPage,
});

function StaffPage() {
  const [search, setSearch] = useState("");
  const { data: staff = [] } = useQuery({
    queryKey: ["studio-staff"],
    queryFn: async () => isDevelopmentMode() ? getDevelopmentStaffMembers() : [],
  });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return staff;
    return staff.filter((member) => [member.name, member.email, member.role, member.status].some((v) => String(v).toLowerCase().includes(term)));
  }, [staff, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Studio"
        title="Staff"
        description="Manage team members, roles, permissions, and password reset access."
        actions={
          <Button onClick={() => toast.message("Staff invites will connect to the live auth system when the backend is restored.")}>
            <UserPlus className="mr-2 h-4 w-4" /> Invite staff
          </Button>
        }
      />
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search staff…" className="pl-9" />
      </div>
      <div className="card-soft divide-y divide-border/60">
        {filtered.map((member) => (
          <div key={member.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-medium">{member.name}</p>
                <StatusBadge status={member.status} />
                <Badge variant="outline">{member.role}</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{member.email}</p>
            </div>
            <div className="text-right text-sm text-muted-foreground">
              <div>{member.can_manage_vendors ? "Vendor access" : "No vendor access"}</div>
              <div>Last login: {member.last_login ? new Date(member.last_login).toLocaleDateString() : "Never"}</div>
              <div>Password reset: {member.can_reset_password ? "Allowed" : "Off"}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
