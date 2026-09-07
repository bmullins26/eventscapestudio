import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

function shouldBypassAuth() {
  const host = typeof window !== "undefined" ? window.location.hostname : "";
  const localHost = host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host.endsWith(".localhost");
  const envBypass = (import.meta.env.VITE_SKIP_AUTH ?? "").toString().toLowerCase() === "true";
  return localHost || envBypass || import.meta.env.DEV;
}

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    if (shouldBypassAuth()) {
      return { user: { id: "local-dev-user", email: "dev@eventscape.local" } };
    }

    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({ to: "/auth" });
    }
    return { user: data.user };
  },
  component: () => <Outlet />,
});
