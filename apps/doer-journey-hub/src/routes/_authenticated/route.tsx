import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/app-shell";
import { Alert, AlertTitle } from "@/design-system/cozy-code-library-0dea18";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  pendingMs: 0,
  pendingComponent: () => (
    <main className="flex min-h-screen items-center justify-center bg-background text-foreground" aria-busy="true">
      <div role="status"><Alert><AlertTitle>Opening your Doer GO workspace…</AlertTitle></Alert></div>
    </main>
  ),
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("user_id", data.user.id)
      .maybeSingle();
    if (!profile || profile.role === "learner") throw redirect({ to: "/home" });
    return { user: data.user };
  },
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
});
