import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Input = z.object({ organizationId: z.string().uuid() });

export type PickerVendor = {
  vendor_profile_id: string;
  business_name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  categories: string[];
  is_favorite: boolean;
  account_status: string;
  status: string;
};

export const listOrgVendors = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }): Promise<PickerVendor[]> => {
    const { supabase, userId } = context;
    const { data: ok } = await supabase.rpc("is_org_member", {
      _user_id: userId,
      _org_id: data.organizationId,
    });
    if (!ok) throw new Error("Not authorized");

    const { data: rows, error } = await supabase
      .from("organization_vendors")
      .select(
        "vendor_profile_id, is_favorite, account_status, status, vendor_profiles(id, business_name, contact_name, email, phone, product_categories, categories)",
      )
      .eq("organization_id", data.organizationId)
      .or("status.is.null,status.neq.archived");
    if (error) throw error;

    const out = new Map<string, PickerVendor>();

    for (const r of rows ?? []) {
      const profile = Array.isArray((r as any).vendor_profiles)
        ? (r as any).vendor_profiles[0]
        : (r as any).vendor_profiles;
      if (!profile || !r.vendor_profile_id) continue;
      const cats: string[] = Array.isArray(profile.product_categories) && profile.product_categories.length
        ? profile.product_categories
        : Array.isArray(profile.categories) ? profile.categories : [];
      out.set(r.vendor_profile_id, {
        vendor_profile_id: r.vendor_profile_id,
        business_name: profile.business_name ?? "Vendor",
        contact_name: profile.contact_name ?? null,
        email: profile.email ?? null,
        phone: profile.phone ?? null,
        categories: cats,
        is_favorite: !!r.is_favorite,
        account_status: r.account_status ?? "no_account",
        status: r.status ?? "prospect",
      });
    }

    // Fallback source: applicants tied to this organization's events.
    // This prevents an empty picker when org-vendor links haven't been backfilled yet.
    const { data: applicantRows } = await supabase
      .from("applications")
      .select(
        "vendor_profile_id, category, business_name, contact_name, applicant_email, events!inner(organization_id), vendor_profiles(id, business_name, contact_name, email, phone, product_categories, categories)",
      )
      .eq("events.organization_id", data.organizationId)
      .not("vendor_profile_id", "is", null);

    for (const a of applicantRows ?? []) {
      const vendorProfileId = (a as any).vendor_profile_id as string | null;
      if (!vendorProfileId || out.has(vendorProfileId)) continue;
      const profile = Array.isArray((a as any).vendor_profiles)
        ? (a as any).vendor_profiles[0]
        : (a as any).vendor_profiles;
      const category = typeof (a as any).category === "string" ? (a as any).category : null;
      const catsFromProfile = Array.isArray(profile?.product_categories) && profile.product_categories.length
        ? profile.product_categories
        : Array.isArray(profile?.categories) ? profile.categories : [];
      const categories = catsFromProfile.length ? catsFromProfile : (category ? [category] : []);
      out.set(vendorProfileId, {
        vendor_profile_id: vendorProfileId,
        business_name: profile?.business_name ?? (a as any).business_name ?? "Vendor",
        contact_name: profile?.contact_name ?? (a as any).contact_name ?? null,
        email: profile?.email ?? (a as any).applicant_email ?? null,
        phone: profile?.phone ?? null,
        categories,
        is_favorite: false,
        account_status: "no_account",
        status: "applicant",
      });
    }

    return Array.from(out.values());
  });
