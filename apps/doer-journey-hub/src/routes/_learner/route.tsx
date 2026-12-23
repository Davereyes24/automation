import { createFileRoute, Link, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { Home, LogOut, Map, Sparkles, Trophy, User } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMyProfile } from "@/lib/data";
import { myLearnerOptions, useMyLearner } from "@/lib/learner";
import { LearnerPathSelector } from "@/components/learner-path-selector";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/brand-mark";
import { NotEnrolledScreen, AccessCheckingScreen, duAccessOptions, useDuAccess } from "@/lib/du-access";
import { verifySessionUser } from "@/lib/session-user";
import { useTrainingPathSync } from "@/lib/training-path";
import { useActivityTracker } from "@/lib/activity";
import { useViaUnseenCount } from "@/lib/via-data";
import { AccomplishmentPopups } from "@/components/accomplishment-popups";
import { QuickLinks } from "@/components/quick-links";
import { Tutorial } from "@/components/tutorial";
import { Button } from "@/components/ui/button";

const TABS = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/journey", label: "Journey", icon: Map },
  { to: "/growth", label: "Growth", icon: Sparkles },
  { to: "/community", label: "Community", icon: Trophy },
  { to: "/me", label: "Profile", icon: User },
] as const;

export const Route = createFileRoute("/_learner")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    // Switching tabs reuses the verified learner — no extra network round-trips.
    const { data: sessionData } = await supabase.auth.getSession();
    const sessionUser = sessionData.session?.user;
    if (sessionUser && verifiedLearnerId === sessionUser.id) return { user: sessionUser };

    const { data, error } = await verifySessionUser();
    // On a slow or dropped connection keep the stored session instead of signing out.
    const isAuthFailure = !!error && (error.status === 401 || error.status === 403);
    const user = data.user ?? (isAuthFailure ? null : sessionUser);
    if (!user) throw redirect({ to: "/auth" });
    const email = user.email ?? "";

    // The access check claims or creates the learner record on the server.
    // Reuse the component's query so guard and header do not read twice.
    let row = await context.queryClient.fetchQuery(myLearnerOptions(user.id));
    context.queryClient.setQueryData(["my-learner", "session"], row);
    if (!row && email) {
      try {
        const access = await context.queryClient.fetchQuery(duAccessOptions(user.id));
        context.queryClient.setQueryData(["du-access", "session"], access);
      } catch {
        // Access screen will show the result.
      }
      row = await context.queryClient.fetchQuery({ ...myLearnerOptions(user.id), staleTime: 0 });
      context.queryClient.setQueryData(["my-learner", "session"], row);
    }

    // There is no separate onboarding page anymore — never trap a learner here.
    if (row && !row.onboarding_completed) {
      await supabase
        .from("trainees")
        .update({ onboarding_completed: true } as never)
        .eq("id", row.id);
    }
    if (row) verifiedLearnerId = user.id;
    return { user };
  },
  component: LearnerLayout,
});

let verifiedLearnerId: string | null = null;
if (typeof window !== "undefined") supabase.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") verifiedLearnerId = null;
});

function ViaUpdateDot({ className }: { className?: string }) {
  const { data: unseen = 0 } = useViaUnseenCount();
  if (unseen <= 0) return null;
  return (
    <span className={cn("size-2 rounded-full bg-danger", className)}>
      <span className="sr-only">New VIA update</span>
    </span>
  );
}

function NavLinks({ vertical = false }: { vertical?: boolean }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <>
      {TABS.map((tab) => {
        const active = pathname === tab.to;
        return (
          <Link
            key={tab.to}
            to={tab.to}
            className={cn(
              "flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full px-5 py-3 text-sm font-semibold transition-colors",
              vertical && "w-full justify-start",
              active
                ? "bg-primary-soft text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <tab.icon className="size-5 shrink-0" />
            {tab.label}
            {tab.to === "/me" && <ViaUpdateDot />}
          </Link>
        );
      })}
    </>
  );
}

function PathPicker({ fullWidth = false }: { fullWidth?: boolean }) {
  const { data: me } = useMyLearner();
  if (!me) return null;
  return (
    <LearnerPathSelector
      key={`${me.learning_path}-${me.onboarding_track}`}
      learner={me}
      layout="inline"
      fullWidth={fullWidth}
    />
  );
}

function SignOutButton({ compact = false }: { compact?: boolean }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  return (
    <Button type="button" variant="ghost" size={compact ? "icon" : "default"} onClick={signOut} aria-label="Log out" title="Log out" className={cn("shrink-0 gap-2 rounded-full text-sm text-muted-foreground", compact && "ml-auto")}>
      <LogOut className="size-4" />{!compact && "Log out"}
    </Button>
  );
}

function LearnerLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: profile } = useMyProfile();
  const isStaff = !!profile && profile.role !== "learner";
  const access = useDuAccess();
  const { data: me } = useMyLearner();
  // Auto-selects the Doers University path (plus stage, current module and
  // module XP) from the learner's live enrollment.
  useTrainingPathSync(access.data?.allowed === true && !isStaff);
  // Marks the learner active and logs which screens they open.
  useActivityTracker(access.data?.allowed === true && !!me);

  // Only block on the first check; a retry after a failed check keeps the app on screen.
  if (access.isPending && access.errorUpdatedAt === 0) return <AccessCheckingScreen />;
  if (access.data && !access.data.allowed) return <NotEnrolledScreen email={access.data.email} />;

  return (
    <div className="min-h-screen bg-primary-soft/55 pb-20 xl:pb-10">
      {/* Desktop top navigation */}
      <header className="sticky top-0 z-20 hidden border-b border-border bg-card/95 backdrop-blur xl:block">
        <div className="mx-auto grid w-full max-w-[1440px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 gap-y-3 px-8 py-4 2xl:grid-cols-[auto_minmax(0,1fr)_auto] 2xl:gap-x-6">
          <Link to="/home" aria-label="Doer GO home" className="min-w-0 justify-self-start">
            <BrandMark />
          </Link>
          <nav aria-label="Learner navigation" className="col-span-2 row-start-2 flex min-w-0 items-center justify-center gap-3 border-t border-border pt-3 2xl:col-span-1 2xl:col-start-2 2xl:row-start-1 2xl:gap-1 2xl:border-t-0 2xl:pt-0">
            <NavLinks />
          </nav>
          <div className="col-start-2 row-start-1 flex shrink-0 items-center gap-4 border-l border-border pl-6 2xl:col-start-3">
            <PathPicker />
            <SignOutButton />
          </div>
        </div>
      </header>

      {/* Mobile brand bar */}
      <div className="sticky top-0 z-20 bg-primary-soft/95 backdrop-blur xl:hidden">
        <div className="mx-auto flex h-[48px] w-full max-w-4xl items-center px-4">
          <Link to="/home" aria-label="Doer GO home">
            <BrandMark compact />
          </Link>
          <SignOutButton compact />
        </div>
        <div className="border-t border-border bg-card px-4 py-2">
          <div className="mx-auto w-full max-w-4xl">
            <PathPicker fullWidth />
          </div>
        </div>
      </div>


      <div className="mx-auto w-full max-w-lg px-[10px] pt-2 md:max-w-4xl md:px-6 xl:max-w-[1280px] xl:px-8 xl:pt-8">
        <div className="min-w-0">
          <Outlet />
          <div className="mx-auto mt-6 w-full max-w-5xl pb-6">
            <QuickLinks />
          </div>
        </div>
      </div>

      {/* Mobile bottom tabs */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 backdrop-blur xl:hidden">
        <div className="mx-auto flex w-full max-w-lg items-stretch">
          {TABS.map((tab) => {
            const active = pathname === tab.to;
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={cn(
                  "relative flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <tab.icon className="size-5 shrink-0" />
                {tab.label === "Home" ? "Today" : tab.label}
                {tab.to === "/me" && <ViaUpdateDot className="absolute right-[calc(50%-1.5rem)] top-2" />}
                {active && <span className="absolute bottom-1 h-0.5 w-6 rounded-full bg-primary" aria-hidden />}
              </Link>
            );
          })}
        </div>
      </nav>

      {isStaff && (
        <div className="pointer-events-none fixed bottom-4 left-4 z-10 hidden xl:block">
          <Link
            to="/dashboard"
            className="pointer-events-auto text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
          >
            Open trainer tools
          </Link>
        </div>
      )}
      <AccomplishmentPopups />
      {me && (
        <Tutorial
          traineeId={me.id}
          seen={!!(me as { tutorial_seen?: boolean }).tutorial_seen}
          whatsNewSeen={(me as { whats_new_seen?: string | null }).whats_new_seen ?? null}
        />
      )}
    </div>
  );
}
