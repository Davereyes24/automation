import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { myProfileOptions } from "@/lib/data";

export const Route = createFileRoute("/auth")({
  // Sign-in must remain available even if a separately downloaded route chunk fails.
  codeSplitGroupings: [],
  ssr: false,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Sign in — Doer GO" },
      {
        name: "description",
        content: "Sign in to the Doer GO training operations workspace for Example Co.",
      },
      { property: "og:title", content: "Sign in — Doer GO" },
      {
        property: "og:description",
        content: "Access cohorts, risk signals and your daily action queue.",
      },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    let active = true;
    let routing: string | null = null;
    async function route(userId: string) {
      if (!active || routing === userId) return;
      routing = userId;
      let profile;
      try {
        profile = await queryClient.fetchQuery(myProfileOptions(userId));
      } catch {
        routing = null;
        return;
      }
      if (!active) return;
      queryClient.setQueryData(["my-profile", "session"], profile);
      const roleName = (profile as { role?: string } | null)?.role;
      if (roleName && roleName !== "learner") {
        navigate({ to: "/dashboard", replace: true });
        return;
      }
      // Everyone lands straight in the app — there is no separate onboarding page.
      navigate({ to: "/home", replace: true });
    }
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) route(data.session.user.id);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
        // Leave the auth callback before reading session-backed data.
        setTimeout(() => { void route(session.user.id); }, 0);
      }
    });
    return () => { active = false; sub.subscription.unsubscribe(); };
  }, [navigate, queryClient]);

  async function handleGoogle() {
    // Lovable's managed OAuth only issues sessions for Lovable Cloud, so every
    // host uses the project's own Google provider. Returns to this page, where
    // onAuthStateChange routes the signed-in user.
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth` },
    });
    if (error) toast.error("Google sign-in failed. Please try again.");
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-sidebar p-10 text-sidebar-foreground lg:flex">
        <BrandMark inverse />
        <div>
          <h2 className="max-w-sm text-4xl font-bold leading-tight">
            Every screen tells you what to do next.
          </h2>
          <p className="mt-3 max-w-sm text-sm text-sidebar-foreground/70">
            The operational platform powering Example Co's 20-day Dreamers to Doers journey.
          </p>
        </div>
        <Link to="/" className="text-sm text-sidebar-foreground/60">
          ← Back to overview
        </Link>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm text-center">
          <div className="flex justify-center lg:hidden">
            <BrandMark />
          </div>
          <h1 className="mt-6 text-2xl font-semibold">Sign in to Doer GO</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your daily companion through the Dreamers to Doers journey.
          </p>

          <Button onClick={handleGoogle} className="mt-8 h-11 w-full">
            Continue with Google
          </Button>

          <p className="mt-6 text-xs text-muted-foreground">
            Use your Example Co Google account to sign in.
          </p>
        </div>
      </div>
    </div>
  );
}
