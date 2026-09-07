import { isDevelopmentMode } from "@/lib/development-access";

export type DevelopmentApplication = {
  id: string;
  organization_id: string;
  event_id: string;
  vendor_profile_id: string;
  status: string;
  entry_method: string;
  business_name: string | null;
  contact_name: string | null;
  applicant_email: string | null;
  applicant_phone: string | null;
  products_sold: string | null;
  size_requested: string | null;
  requested_location: string | null;
  needs_electricity: boolean;
  special_requests: string | null;
  payment_amount: number | null;
  notes: string | null;
  internal_notes: string | null;
  assigned_booth_id: string | null;
  applied_at: string;
  decided_at?: string | null;
  vendor_profiles?: {
    business_name?: string | null;
    contact_name?: string | null;
    email?: string | null;
    phone?: string | null;
  } | null;
};

export type DevelopmentPayment = {
  id: string;
  application_id: string;
  organization_id: string;
  event_id: string;
  amount: number;
  status: string;
  payment_method: string | null;
  notes: string | null;
  created_at: string;
  paid_at: string | null;
};

const APP_KEY_PREFIX = "eventscape:development:applications:";
const PAYMENT_KEY_PREFIX = "eventscape:development:payments:";

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function listAppRows(): DevelopmentApplication[] {
  if (typeof window === "undefined") return [];
  const rows: DevelopmentApplication[] = [];
  for (const key of Object.keys(window.localStorage)) {
    if (!key.startsWith(APP_KEY_PREFIX)) continue;
    const parsed = readJson<DevelopmentApplication[]>(key, []);
    if (Array.isArray(parsed)) rows.push(...parsed);
  }
  return rows;
}

function listPaymentRows(): DevelopmentPayment[] {
  if (typeof window === "undefined") return [];
  const rows: DevelopmentPayment[] = [];
  for (const key of Object.keys(window.localStorage)) {
    if (!key.startsWith(PAYMENT_KEY_PREFIX)) continue;
    const parsed = readJson<DevelopmentPayment[]>(key, []);
    if (Array.isArray(parsed)) rows.push(...parsed);
  }
  return rows;
}

function makeApplicationKey(orgId: string) {
  return `${APP_KEY_PREFIX}${orgId}`;
}

function makePaymentKey(orgId: string) {
  return `${PAYMENT_KEY_PREFIX}${orgId}`;
}

export function getDevelopmentApplications(organizationId: string, eventId?: string | null) {
  if (!organizationId || !isDevelopmentMode() || typeof window === "undefined") return [] as DevelopmentApplication[];
  const rows = readJson<DevelopmentApplication[]>(makeApplicationKey(organizationId), []);
  const filtered = (eventId ? rows.filter((row) => row.event_id === eventId) : rows.filter((row) => row.organization_id === organizationId));
  return filtered.sort((a, b) => (b.applied_at ?? "").localeCompare(a.applied_at ?? ""));
}

export function getDevelopmentApplication(applicationId: string) {
  if (!applicationId || typeof window === "undefined") return null;
  for (const row of listAppRows()) {
    if (row.id === applicationId) return row;
  }
  return null;
}

export function saveDevelopmentApplication(app: DevelopmentApplication) {
  if (!isDevelopmentMode() || typeof window === "undefined") return;
  const key = makeApplicationKey(app.organization_id);
  const rows = readJson<DevelopmentApplication[]>(key, []);
  const index = rows.findIndex((row) => row.id === app.id);
  if (index >= 0) rows[index] = app;
  else rows.unshift(app);
  writeJson(key, rows);
}

export function updateDevelopmentApplication(applicationId: string, updater: (app: DevelopmentApplication) => DevelopmentApplication) {
  const app = getDevelopmentApplication(applicationId);
  if (!app) return null;
  const next = updater(app);
  saveDevelopmentApplication(next);
  return next;
}

export function getDevelopmentPayments(organizationId: string, eventId?: string | null) {
  if (!organizationId || !isDevelopmentMode() || typeof window === "undefined") return [] as DevelopmentPayment[];
  const rows = readJson<DevelopmentPayment[]>(makePaymentKey(organizationId), []);
  const filtered = (eventId ? rows.filter((row) => row.event_id === eventId) : rows.filter((row) => row.organization_id === organizationId));
  if (filtered.length > 0) return filtered.sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));

  const apps = getDevelopmentApplications(organizationId, eventId);
  return apps.filter((app) => app.payment_amount != null).map((app) => ({
    id: `dev-payment-${app.id}`,
    application_id: app.id,
    organization_id: app.organization_id,
    event_id: app.event_id,
    amount: Number(app.payment_amount ?? 0),
    status: app.status === "completed" || app.status === "checked_in" ? "paid" : app.status === "awaiting_payment" ? "pending" : "invoice_sent",
    payment_method: "manual",
    notes: app.notes ?? null,
    created_at: app.applied_at,
    paid_at: app.decided_at ?? null,
  }));
}

export function saveDevelopmentPayment(payment: DevelopmentPayment) {
  if (!isDevelopmentMode() || typeof window === "undefined") return;
  const key = makePaymentKey(payment.organization_id);
  const rows = readJson<DevelopmentPayment[]>(key, []);
  const index = rows.findIndex((row) => row.id === payment.id);
  if (index >= 0) rows[index] = payment;
  else rows.unshift(payment);
  writeJson(key, rows);
}
