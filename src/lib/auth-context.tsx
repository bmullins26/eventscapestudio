import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { DEV_ACCESS_SIGNED_OUT_KEY, isDevelopmentAccessEnabled, isDevelopmentMode, isDevelopmentSuperAdminUser } from "@/lib/development-access";

function shouldBypassAuth() {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  const localHost = host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host.endsWith(".localhost");
  const envBypass = (import.meta.env.VITE_SKIP_AUTH ?? "").toString().toLowerCase() === "true";
  return localHost || envBypass || import.meta.env.DEV;
}

export type AppRole = "super_admin" | "organizer" | "staff" | "vendor";
export type AppSurface = "studio" | "portal" | "admin";

export interface OrgMembership {
  organizationId: string;
  organizationName: string;
  isOwner: boolean;
  permissions: string[];
}

export interface AuthState {
  loading: boolean;
  contextError: string | null;
  bootstrapMessage: string | null;
  user: User | null;
  session: Session | null;
  roles: AppRole[];
  organizations: OrgMembership[];
  activeOrg: OrgMembership | null;
  activeEventId: string | null;
  isAuthenticated: boolean;
  hasRole: (role: AppRole) => boolean;
  hasAnyRole: (roles: AppRole[]) => boolean;
  hasPermission: (permission: string) => boolean;
  primaryRole: AppRole | null;
  primarySurface: AppSurface | null;
  setActiveOrgId: (id: string) => void;
  setActiveEventId: (id: string | null) => Promise<void>;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

const ROLE_PRIORITY: AppRole[] = ["super_admin", "organizer", "staff", "vendor"];

function roleToSurface(role: AppRole | null): AppSurface | null {
  if (role === "super_admin") return "admin";
  if (role === "organizer" || role === "staff") return "studio";
  if (role === "vendor") return "portal";
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const bypassAuth = shouldBypassAuth();
  const [session, setSession] = useState<Session | null>(
    bypassAuth
      ? ({
          access_token: "local-dev-token",
          refresh_token: "local-dev-refresh",
          user: {
            id: "local-dev-user",
            email: "dev@eventscape.local",
            app_metadata: {},
            user_metadata: { full_name: "Development Workspace" },
            aud: "authenticated",
            created_at: new Date().toISOString(),
          } as User,
        } as Session)
      : null,
  );
  const [roles, setRoles] = useState<AppRole[]>(bypassAuth ? ["organizer"] : []);
  const [organizations, setOrganizations] = useState<OrgMembership[]>(
    bypassAuth ? [{ organizationId: "local-dev-org", organizationName: "Development Workspace", isOwner: true, permissions: ["*"] }] : [],
  );
  const [activeOrgId, setActiveOrgId] = useState<string | null>(bypassAuth ? "local-dev-org" : null);
  const [activeEventId, setActiveEventIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(!bypassAuth);
  const [contextError, setContextError] = useState<string | null>(null);
  const loadContext = useCallback(async (userId: string | undefined) => {
    try {
      if (!userId) {
        setRoles([]);
        setOrganizations([]);
        setActiveOrgId(null);
        setContextError(null);
        return;
      }

      const [rolesRes, ownedRes, memberRes] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", userId),
        supabase.from("organizations").select("id, name").eq("owner_id", userId),
        supabase.from("organization_members").select("organization_id, organizations(id, name), member_permissions(permission_key)").eq("user_id", userId),
      ]);

      if (rolesRes.error) throw rolesRes.error;
      if (ownedRes.error) throw ownedRes.error;
      if (memberRes.error) throw memberRes.error;

      const nextRoles = (rolesRes.data ?? []).map((r) => r.role as AppRole);
      setRoles(nextRoles.length > 0 ? nextRoles : ["organizer"]);

      const owned: OrgMembership[] = (ownedRes.data ?? []).map((o) => ({
        organizationId: o.id, organizationName: o.name, isOwner: true, permissions: ["*"],
      }));
      const memberships: OrgMembership[] = (memberRes.data ?? []).flatMap((m) => {
        const org = Array.isArray(m.organizations) ? m.organizations[0] : m.organizations;
        if (!org) return [];
        const perms = (m.member_permissions ?? []).map((p) => (p as { permission_key: string }).permission_key);
        return [{ organizationId: org.id, organizationName: org.name, isOwner: false, permissions: perms }];
      });
      const merged = [...owned, ...memberships.filter((m) => !owned.some((o) => o.organizationId === m.organizationId))];
      setOrganizations(merged);
      setActiveOrgId((current) => current && merged.some((o) => o.organizationId === current) ? current : merged[0]?.organizationId ?? null);
      setContextError(null);
    } catch (error) {
      console.error("Failed to load auth context", error);
      setRoles([]);
      setOrganizations([]);
      setActiveOrgId(null);
      setContextError(error instanceof Error ? error.message : "Unable to load your Studio access.");
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      if (bypassAuth) {
        setSession({
          access_token: "local-dev-token",
          refresh_token: "local-dev-refresh",
          user: {
            id: "local-dev-user",
            email: "dev@eventscape.local",
            app_metadata: {},
            user_metadata: { full_name: "Development Workspace" },
            aud: "authenticated",
            created_at: new Date().toISOString(),
          } as User,
        } as Session);
        setRoles(["organizer"]);
        setOrganizations([{ organizationId: "local-dev-org", organizationName: "Development Workspace", isOwner: true, permissions: ["*"] }]);
        setActiveOrgId("local-dev-org");
        setContextError(null);
        setLoading(false);
        return;
      }

      if (isDevelopmentAccessEnabled()) {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;

        if (!data.session) {
          setSession(null);
          setRoles([]);
          setOrganizations([]);
          setActiveOrgId(null);
          setContextError(null);
          return;
        }

        setSession(data.session);
        await loadContext(data.session.user.id);
        return;
      }

      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      setSession(data.session);
      await loadContext(data.session?.user.id);
    } catch (error) {
      console.error("Failed to refresh auth state", error);
      setSession(null);
      setRoles([]);
      setOrganizations([]);
      setActiveOrgId(null);
      setContextError(error instanceof Error ? error.message : "Unable to refresh your Studio access.");
    } finally {
      setLoading(false);
    }
  }, [bypassAuth, loadContext]);

  // Load persisted active event when active org changes
  useEffect(() => {
    if (bypassAuth || isDevelopmentMode() || activeOrgId === "development-workspace" || !session?.user?.id || !activeOrgId) { setActiveEventIdState(null); return; }
    void supabase
      .from("user_org_prefs")
      .select("active_event_id")
      .eq("user_id", session.user.id)
      .eq("organization_id", activeOrgId)
      .maybeSingle()
      .then(({ data }) => setActiveEventIdState(data?.active_event_id ?? null));
  }, [bypassAuth, session?.user?.id, activeOrgId]);

  const setActiveEventId = useCallback(async (id: string | null) => {
    setActiveEventIdState(id);
    if (bypassAuth || isDevelopmentMode() || activeOrgId === "development-workspace" || !session?.user?.id || !activeOrgId) return;
    await supabase.from("user_org_prefs").upsert({
      user_id: session.user.id,
      organization_id: activeOrgId,
      active_event_id: id,
    }, { onConflict: "user_id,organization_id" });
  }, [bypassAuth, session?.user?.id, activeOrgId]);

  useEffect(() => {
    if (bypassAuth) {
      void refresh();
      return;
    }

    if (typeof window === "undefined") { setLoading(false); return; }
    void refresh();

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        setSession(s);
        void loadContext(s?.user.id);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [bypassAuth, refresh, loadContext]);

  const signOut = useCallback(async () => {
    if (bypassAuth) {
      setSession(null);
      setRoles([]);
      setOrganizations([]);
      setActiveOrgId(null);
      setActiveEventIdState(null);
      setContextError(null);
      if (typeof window !== "undefined") {
        window.location.assign("/auth");
      }
      return;
    }

    if (typeof window !== "undefined") {
      window.localStorage.setItem(DEV_ACCESS_SIGNED_OUT_KEY, "1");
    }

    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error("Failed to sign out", error);
    }

    setSession(null); setRoles([]); setOrganizations([]); setActiveOrgId(null); setActiveEventIdState(null); setContextError(null);

    if (typeof window !== "undefined") {
      window.location.assign("/auth");
    }
  }, [bypassAuth]);

  const value = useMemo<AuthState>(() => {
    const activeOrg = organizations.find((o) => o.organizationId === activeOrgId) ?? null;
    const hasDevelopmentAccess = bypassAuth || (activeOrgId === "development-workspace" && !!session);
    const isExplicitDeveloperSuperAdmin = hasDevelopmentAccess && isDevelopmentSuperAdminUser(session?.user ?? null);
    const bootstrapMessage = hasDevelopmentAccess ? null : contextError ? "We couldn't load your Studio access." : null;
    const effectiveContextError = hasDevelopmentAccess ? null : contextError;
    const effectiveRoles = hasDevelopmentAccess
      ? Array.from(new Set([
          ...(bypassAuth ? ["organizer" as AppRole] : []),
          ...(roles.includes("super_admin") || isExplicitDeveloperSuperAdmin ? ["super_admin" as AppRole] : []),
          ...(roles.includes("organizer") || isExplicitDeveloperSuperAdmin ? ["organizer" as AppRole] : []),
        ]))
      : roles;
    const hasRole = (role: AppRole) => hasDevelopmentAccess || effectiveRoles.includes(role);
    const primaryRole = bypassAuth ? "organizer" : hasDevelopmentAccess ? "super_admin" : ROLE_PRIORITY.find((r) => effectiveRoles.includes(r)) ?? null;
    const hasPermission = (permission: string) => {
      if (bypassAuth) return true;
      if (hasDevelopmentAccess) return true;
      if (effectiveRoles.includes("super_admin")) return true;
      if (!activeOrg) return false;
      if (activeOrg.isOwner) return true;
      return activeOrg.permissions.includes(permission);
    };
    return {
      loading,
      contextError: effectiveContextError,
      bootstrapMessage,
      user: session?.user ?? (bypassAuth ? ({ id: "local-dev-user", email: "dev@eventscape.local" } as User) : null),
      session,
      roles: effectiveRoles,
      organizations,
      activeOrg,
      activeEventId,
      isAuthenticated: bypassAuth || !!session,
      hasRole,
      hasAnyRole: (list) => bypassAuth || hasDevelopmentAccess || list.some((r) => effectiveRoles.includes(r)),
      hasPermission,
      primaryRole,
      primarySurface: bypassAuth ? "studio" : hasDevelopmentAccess ? "studio" : roleToSurface(primaryRole),
      setActiveOrgId,
      setActiveEventId,
      refresh,
      signOut,
    };
  }, [bypassAuth, session, roles, organizations, activeOrgId, activeEventId, loading, contextError, refresh, signOut, setActiveEventId]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
