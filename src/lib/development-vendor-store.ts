import type { PickerVendor } from "@/lib/vendor-picker.functions";
import { isDevelopmentMode } from "@/lib/development-access";

const PREFIX = "eventscape:vendor-directory:";

type StoredVendor = {
  vendor_profile_id: string;
  is_favorite?: boolean;
  account_status?: string;
  vendor_profiles?: {
    business_name: string;
    contact_name?: string | null;
    email?: string | null;
    phone?: string | null;
    product_categories?: string[] | null;
  } | null;
};

const DEMO_VENDORS: StoredVendor[] = [
  {
    vendor_profile_id: "local-vendor-maple",
    account_status: "active",
    vendor_profiles: {
      business_name: "Maple Street Candles",
      contact_name: "Avery Chen",
      email: "avery@maplestreet.example",
      phone: "555-0101",
      product_categories: ["Crafts"],
    },
  },
  {
    vendor_profile_id: "local-vendor-oak",
    account_status: "active",
    vendor_profiles: {
      business_name: "Oak & Thread",
      contact_name: "Jordan Hale",
      email: "jordan@oakandthread.example",
      phone: "555-0102",
      product_categories: ["Textiles"],
    },
  },
];

function ensureDevelopmentVendors(organizationId: string): StoredVendor[] {
  if (typeof window === "undefined") return DEMO_VENDORS;
  const key = `${PREFIX}${organizationId}`;
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) as { rows?: StoredVendor[] } : null;
    const rows = parsed?.rows ?? [];
    if (rows.length > 0) return rows;
    window.localStorage.setItem(key, JSON.stringify({ rows: DEMO_VENDORS }));
    return DEMO_VENDORS;
  } catch {
    return DEMO_VENDORS;
  }
}

export function getDevelopmentVendors(organizationId: string): PickerVendor[] {
  if (typeof window === "undefined") return [];
  try {
    const rows = ensureDevelopmentVendors(organizationId);
    return (rows ?? []).filter((row) => row.vendor_profiles?.business_name).map((row) => ({
      vendor_profile_id: row.vendor_profile_id,
      business_name: row.vendor_profiles!.business_name,
      contact_name: row.vendor_profiles!.contact_name ?? null,
      email: row.vendor_profiles!.email ?? null,
      phone: row.vendor_profiles!.phone ?? null,
      categories: row.vendor_profiles!.product_categories ?? [],
      is_favorite: !!row.is_favorite,
      account_status: row.account_status ?? "no_account",
      status: "active",
    }));
  } catch {
    return [];
  }
}

export function isDevelopmentVendorMode() {
  return isDevelopmentMode() && typeof window !== "undefined";
}
