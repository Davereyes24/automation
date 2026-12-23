import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  LayoutDashboard,
  ListChecks,
  Users,
  AlertTriangle,
  LifeBuoy,
  BarChart3,
  Settings,
  LogOut,
  UserRound,
  Gauge,
  CalendarCheck,
  MessageSquareText,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMyProfile } from "@/lib/data";
import { ROLE_LABELS } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/brand-mark";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: null },
  { to: "/learners", label: "My Learners", icon: UserRound, roles: null },
  { to: "/attendance", label: "Attendance & Progress", icon: CalendarCheck, roles: null },
  { to: "/queue", label: "Daily Action Queue", icon: ListChecks, roles: null },
  { to: "/cohorts", label: "Cohorts", icon: Users, roles: null },
  { to: "/ews", label: "Early Warning", icon: AlertTriangle, roles: null },
  { to: "/trainer-admin", label: "Trainer Admin", icon: Gauge, roles: null },
  { to: "/interventions", label: "Intervention Center", icon: LifeBuoy, roles: null },
  { to: "/via-review", label: "VIA", icon: MessageSquareText, roles: null },
  {
    to: "/analytics",
    label: "Analytics",
    icon: BarChart3,
    roles: ["manager", "administrator", "lda"],
  },
  { to: "/admin", label: "System Settings", icon: Settings, roles: ["administrator", "manager"] },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { data: profile } = useMyProfile();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const role = profile?.role ?? "training_facilitator";
  const items = NAV.filter((n) => !n.roles || n.roles.includes(role as never));

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex">
        <div className="border-b border-sidebar-border px-5 py-5">
          <BrandMark inverse />
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {items.map((item) => {
            const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                    "flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors",
                  active
                    ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-[inset_3px_0_0_var(--color-sidebar-primary)]"
                    : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                )}
              >
                <item.icon className="size-[18px] shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border p-3">
          <div className="px-2 pb-2">
            <div className="truncate text-sm font-medium">{profile?.full_name ?? "…"}</div>
            <div className="truncate text-[11px] text-sidebar-foreground/60">
              {ROLE_LABELS[role] ?? role}
            </div>
          </div>
          <Link
            to="/home"
            className="mb-1 flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
          >
            <UserRound className="size-4" /> Switch to Learner View
          </Link>
          <button
            onClick={signOut}
            className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
          >
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 overflow-x-auto border-b border-border bg-card px-4 py-2 md:hidden">
          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="whitespace-nowrap text-sm text-muted-foreground"
            >
              {item.label}
            </Link>
          ))}
        </header>
        <main className="mx-auto w-full max-w-[1400px] flex-1 space-y-6 px-5 py-5 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
