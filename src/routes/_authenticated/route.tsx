import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { isDevelopmentMode } from "@/lib/development-access";

function shouldBypassAuth() {
  const envBypass = (import.meta.env.VITE_SKIP_AUTH ?? "").toString().toLowerCase() === "true";
  return isDevelopmentMode() || envBypass;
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
