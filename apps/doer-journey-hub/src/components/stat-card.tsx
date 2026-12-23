import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useRouterState } from "@tanstack/react-router";
import { AlfredHelp } from "@/components/alfred-help";

const PAGE_GUIDANCE: Record<string, string> = {
  "/attendance": "Review Sprout attendance alongside learner progress. Use the week and cohort filters to focus your review; verify any missing or unexpected record before following up.",
  "/queue": "Start with the highest-priority open items. Review the learner’s evidence and record your follow-up so the training team can see what has been addressed.",
  "/ews": "Warning signals help you decide who needs support early. Review the competency breakdown and validate the evidence before taking action; the score is not a final judgment.",
  "/trainer-admin": "Use filters to focus on the learners you manage. Check the evidence behind attendance, progress, and competency signals before changing an assignment or recording a follow-up.",
  "/learners": "Find a learner and open their profile to review activity and progress. Training path changes are managed from the learner’s trainer profile.",
  "/cohorts": "Open a cohort to review its learners, programme day, and shared progress. Cohort details help keep learner schedules and training assignments aligned.",
  "/interventions": "Review the learner’s context, choose an appropriate support action, and record the outcome. Keep follow-up notes specific and evidence-based.",
  "/analytics": "Use programme trends to identify where support may help. Review individual learner evidence before making decisions from an aggregate metric.",
  "/admin": "These settings affect the wider programme. Confirm the intended change with your training team before updating shared rules.",
};

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
  icon,
  action,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "default" | "success" | "warning" | "danger";
  icon?: ReactNode;
  action?: ReactNode;
}) {
  const toneRing = {
    default: "border-border",
    success: "border-success/40",
    warning: "border-warning/50",
    danger: "border-danger/40",
  }[tone];
  const toneText = {
    default: "text-foreground",
    success: "text-success",
    warning: "text-warning-foreground",
    danger: "text-danger",
  }[tone];

  return (
    <div className={cn("panel flex flex-col gap-1 p-4", toneRing)}>
      <div className="flex items-center justify-between">
        <span className="stat-label">{label}</span>
        {icon && <span className="text-muted-foreground">{icon}</span>}
      </div>
      <div className={cn("text-3xl font-semibold tabular-nums", toneText)}>{value}</div>
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const guidance = PAGE_GUIDANCE[pathname];
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
      <div>
        <h1 className="text-2xl font-semibold">{title}{guidance && <AlfredHelp title={title}>{guidance}</AlfredHelp>}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return <div className="panel p-8 text-center text-sm text-muted-foreground">{message}</div>;
}
