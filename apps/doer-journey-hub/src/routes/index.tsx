import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AlertTriangle, ListChecks, Users } from "lucide-react";
import { PHASES } from "@/lib/domain";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Doer GO — Operations platform for Example Co" },
      {
        name: "description",
        content:
          "Doer GO is the training team workspace for the 20-day Dreamers to Doers journey: cohort health, early warning risk signals and a daily action queue.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { property: "og:title", content: "Doer GO — Operations platform for Example Co" },
      {
        property: "og:description",
        content:
          "Run the 20-day Dreamers to Doers onboarding journey: cohorts, trainee workspaces, early warning risk scoring and daily facilitator actions.",
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  const navigate = useNavigate();
  // Signed-in visitors go straight to their workspace instead of looping through sign-in.
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      const user = data.session?.user;
      if (!user) return;
      const { data: profile } = await supabase.from("profiles").select("role").eq("user_id", user.id).maybeSingle();
      const role = (profile as { role?: string } | null)?.role;
      navigate({ to: role && role !== "learner" ? "/dashboard" : "/home", replace: true });
    });
  }, [navigate]);
  return (
    <div className="min-h-screen bg-sidebar text-sidebar-foreground">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
        <BrandMark inverse />
        <Button asChild size="lg" className="bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90">
          <Link to="/auth">Sign in</Link>
        </Button>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-20">
        <p className="stat-label text-sidebar-primary">Example Co · Training Team</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold leading-tight sm:text-5xl">
          The operations workspace for the 20-day Dreamers to Doers journey.
        </h1>
        <p className="mt-4 max-w-2xl text-sidebar-foreground/70">
          Not a learning system — a control room. Doer GO turns attendance, learning and community
          signals into the next action a facilitator should take today.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg" className="bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90">
            <Link to="/auth">Enter the workspace</Link>
          </Button>
        </div>

        <div className="mt-14 grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: ListChecks,
              title: "Action over reporting",
              body: "A prioritised daily queue per facilitator, not another dashboard to read.",
            },
            {
              icon: Users,
              title: "One source of truth",
              body: "Everything about a trainee — attendance, learning, project, coaching — in one workspace.",
            },
            {
              icon: AlertTriangle,
              title: "Proactive first",
              body: "Risk scoring surfaces disengagement before it becomes attrition.",
            },
          ].map((c) => (
            <div
              key={c.title}
              className="rounded-lg border border-sidebar-border bg-sidebar-accent/40 p-5"
            >
              <c.icon className="size-5 text-sidebar-primary" />
              <h2 className="mt-3 text-sm font-semibold">{c.title}</h2>
              <p className="mt-1 text-sm text-sidebar-foreground/70">{c.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 grid gap-3 sm:grid-cols-4">
          {PHASES.map((p) => (
            <div key={p.phase} className="rounded-lg border border-sidebar-border p-4">
              <div className="stat-label text-sidebar-foreground/50">Phase {p.phase}</div>
              <div className="mt-1 text-sm font-medium">{p.name}</div>
              <div className="text-xs text-sidebar-foreground/60">{p.days}</div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
