import { isDevelopmentMode } from "@/lib/development-access";

export type DevelopmentOrganization = {
  id: string;
  name: string;
  owner_email: string;
  status: "active" | "trial" | "paused" | "suspended";
  tier: "starter" | "growth" | "scale";
  created_at: string;
  last_login: string | null;
  website: string | null;
  subscriber_count: number;
  subscription_id: string | null;
};

export type DevelopmentSubscription = {
  id: string;
  organization_id: string;
  organization_name: string;
  tier: "starter" | "growth" | "scale";
  status: "active" | "trial" | "past_due" | "cancelled";
  monthly_price: number;
  seats_used: number;
  seats_total: number;
  next_billing: string;
  last_login: string | null;
};

export type DevelopmentStaffMember = {
  id: string;
  organization_id: string;
  name: string;
  email: string;
  role: "owner" | "organizer" | "staff" | "vendor_manager";
  status: "active" | "invited" | "disabled";
  last_login: string | null;
  can_manage_vendors: boolean;
  can_manage_staff: boolean;
  can_reset_password: boolean;
};

const ORG_KEY = "eventscape-dev-admin-organizations";
const SUB_KEY = "eventscape-dev-admin-subscriptions";
const STAFF_KEY = "eventscape-dev-admin-staff";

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
  if (typeof window !== "undefined") {
    window.localStorage.setItem(key, JSON.stringify(value));
  }
}

const defaultOrganizations: DevelopmentOrganization[] = [
  {
    id: "org-atelier-market",
    name: "Atelier Market Co.",
    owner_email: "hello@ateliermarket.co",
    status: "active",
    tier: "growth",
    created_at: "2025-07-15T12:00:00.000Z",
    last_login: "2026-09-06T09:35:00.000Z",
    website: "ateliermarket.co",
    subscriber_count: 42,
    subscription_id: "sub-atelier-1",
  },
  {
    id: "org-harbor-fest",
    name: "Harbor Fest Collective",
    owner_email: "ops@harborfest.co",
    status: "trial",
    tier: "starter",
    created_at: "2026-08-19T08:15:00.000Z",
    last_login: "2026-09-01T17:40:00.000Z",
    website: "harborfest.co",
    subscriber_count: 13,
    subscription_id: "sub-harbor-1",
  },
  {
    id: "org-summer-garden",
    name: "Summer Garden Events",
    owner_email: "team@summergarden.events",
    status: "active",
    tier: "scale",
    created_at: "2025-02-02T09:00:00.000Z",
    last_login: "2026-09-07T08:05:00.000Z",
    website: "summergarden.events",
    subscriber_count: 81,
    subscription_id: "sub-garden-1",
  },
];

const defaultSubscriptions: DevelopmentSubscription[] = [
  {
    id: "sub-atelier-1",
    organization_id: "org-atelier-market",
    organization_name: "Atelier Market Co.",
    tier: "growth",
    status: "active",
    monthly_price: 199,
    seats_used: 8,
    seats_total: 20,
    next_billing: "2026-10-06T00:00:00.000Z",
    last_login: "2026-09-06T09:35:00.000Z",
  },
  {
    id: "sub-harbor-1",
    organization_id: "org-harbor-fest",
    organization_name: "Harbor Fest Collective",
    tier: "starter",
    status: "trial",
    monthly_price: 79,
    seats_used: 3,
    seats_total: 10,
    next_billing: "2026-09-20T00:00:00.000Z",
    last_login: "2026-09-01T17:40:00.000Z",
  },
  {
    id: "sub-garden-1",
    organization_id: "org-summer-garden",
    organization_name: "Summer Garden Events",
    tier: "scale",
    status: "active",
    monthly_price: 349,
    seats_used: 16,
    seats_total: 40,
    next_billing: "2026-10-07T00:00:00.000Z",
    last_login: "2026-09-07T08:05:00.000Z",
  },
];

const defaultStaff: DevelopmentStaffMember[] = [
  {
    id: "staff-1",
    organization_id: "org-atelier-market",
    name: "Mila Chen",
    email: "mila@ateliermarket.co",
    role: "owner",
    status: "active",
    last_login: "2026-09-06T09:35:00.000Z",
    can_manage_vendors: true,
    can_manage_staff: true,
    can_reset_password: true,
  },
  {
    id: "staff-2",
    organization_id: "org-atelier-market",
    name: "Omar Diaz",
    email: "omar@ateliermarket.co",
    role: "staff",
    status: "active",
    last_login: "2026-09-05T13:20:00.000Z",
    can_manage_vendors: true,
    can_manage_staff: false,
    can_reset_password: true,
  },
  {
    id: "staff-3",
    organization_id: "org-harbor-fest",
    name: "Paige Brooks",
    email: "paige@harborfest.co",
    role: "organizer",
    status: "active",
    last_login: "2026-09-01T17:40:00.000Z",
    can_manage_vendors: true,
    can_manage_staff: true,
    can_reset_password: true,
  },
  {
    id: "staff-4",
    organization_id: "org-summer-garden",
    name: "Leah Silva",
    email: "leah@summergarden.events",
    role: "vendor_manager",
    status: "invited",
    last_login: null,
    can_manage_vendors: true,
    can_manage_staff: false,
    can_reset_password: true,
  },
];

export function getDevelopmentOrganizations() {
  if (!isDevelopmentMode()) return [] as DevelopmentOrganization[];
  return readJson<DevelopmentOrganization[]>(ORG_KEY, defaultOrganizations);
}

export function getDevelopmentSubscriptions() {
  if (!isDevelopmentMode()) return [] as DevelopmentSubscription[];
  return readJson<DevelopmentSubscription[]>(SUB_KEY, defaultSubscriptions);
}

export function getDevelopmentStaffMembers() {
  if (!isDevelopmentMode()) return [] as DevelopmentStaffMember[];
  return readJson<DevelopmentStaffMember[]>(STAFF_KEY, defaultStaff);
}

export function seedDevelopmentAdminData() {
  if (typeof window === "undefined") return;
  if (!window.localStorage.getItem(ORG_KEY)) writeJson(ORG_KEY, defaultOrganizations);
  if (!window.localStorage.getItem(SUB_KEY)) writeJson(SUB_KEY, defaultSubscriptions);
  if (!window.localStorage.getItem(STAFF_KEY)) writeJson(STAFF_KEY, defaultStaff);
}
