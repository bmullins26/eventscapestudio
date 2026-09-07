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

export function getDevelopmentVendors(organizationId: string): PickerVendor[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${PREFIX}${organizationId}`);
    const rows = raw ? JSON.parse(raw).rows as StoredVendor[] : [];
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
