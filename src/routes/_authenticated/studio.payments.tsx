import { createFileRoute } from "@tanstack/react-router";
import { DollarSign, ReceiptText, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import { PageHeader } from "@/components/shared/page-header";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { isDevelopmentMode } from "@/lib/development-access";
import { getDevelopmentPayments } from "@/lib/development-workflow-store";

export const Route = createFileRoute("/_authenticated/studio/payments")({
  component: PaymentsPage,
});

function PaymentsPage() {
  const { activeOrg, activeEventId } = useAuth();
  const orgId = activeOrg?.organizationId;
  const [search, setSearch] = useState("");

  const { data: payments = [] } = useQuery({
    queryKey: ["studio-payments", orgId, activeEventId],
    enabled: !!orgId,
    queryFn: async () => {
      if (isDevelopmentMode()) {
        return getDevelopmentPayments(orgId ?? "development-workspace", activeEventId);
      }
      return [];
    },
  });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return payments;
    return payments.filter((payment) => {
      const app = (payment as any).application ?? null;
      const haystack = [
        app?.business_name,
        app?.contact_name,
        app?.applicant_email,
        app?.event_id,
        payment.status,
      ].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(term);
    });
  }, [payments, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Studio"
        title="Payments"
        description="Track invoices, payment status, and scheduled revenue for each event."
        actions={null}
      />

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search payments…" className="pl-9" />
      </div>

      {filtered.length === 0 ? (
        <div className="card-soft px-6 py-10 text-center">
          <ReceiptText className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
          <h3 className="text-lg font-semibold">No payments logged</h3>
          <p className="mt-2 text-sm text-muted-foreground">Payment records appear here once vendors are approved and invoices are issued.</p>
        </div>
      ) : (
        <div className="card-soft divide-y divide-border/60">
          {filtered.map((payment) => (
            <div key={payment.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-medium">{(payment as any).application?.business_name ?? "Vendor application"}</p>
                  <StatusBadge status={payment.status} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {(payment as any).application?.contact_name ?? "Vendor"} · {(payment as any).application?.applicant_email ?? "No email"}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="outline">{payment.status}</Badge>
                <span className="text-sm font-semibold">${Number(payment.amount ?? 0).toFixed(2)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
