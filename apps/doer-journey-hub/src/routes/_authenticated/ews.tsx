import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { cohortsMineFirst, useCohorts, useMyProfile, useRecalculate, useTableMutation } from "@/lib/data";
import { useLiveScores } from "@/lib/scores";
import { PageHeader, StatCard, EmptyState } from "@/components/stat-card";
import { RiskBadge } from "@/components/risk";
import { buildChecklist, PROTOCOLS, TREND_ICON, TREND_LABEL } from "@/lib/ews";
import { downloadCsv, type RiskLevel } from "@/lib/domain";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/ews")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Early Warning System — Doer GO" },
      {
        name: "description",
        content:
          "Weighted trainee health across compliance, task delivery, and validated engagement signals.",
      },
      { property: "og:title", content: "Early Warning System — Doer GO" },
      { property: "og:description", content: "Surface disengagement before it becomes attrition." },
    ],
  }),
  component: EwsPage,
});

function EwsPage() {
  const { data: profile } = useMyProfile();
  const { data: allCohorts = [] } = useCohorts();
  const { scores } = useLiveScores();
  const createItem = useTableMutation("action_queue_items", ["queue"]);
  const recalc = useRecalculate();
  const [filter, setFilter] = useState<RiskLevel | "all">("all");
  const [cohortFilter, setCohortFilter] = useState("all");

  const isTF = profile?.role === "training_facilitator";
  const cohorts = cohortsMineFirst(allCohorts, profile);
  const cohortIds = new Set(cohorts.map((c) => c.id));

  const evaluated = scores
    .filter((s) => cohortIds.has(s.trainee.cohort_id))
    .filter((s) => cohortFilter === "all" || s.trainee.cohort_id === cohortFilter)
    .sort((a, b) => a.score - b.score);

  const shown = evaluated.filter((e) => filter === "all" || e.level === filter);
  const counts = {
    red: evaluated.filter((e) => e.level === "red").length,
    yellow: evaluated.filter((e) => e.level === "yellow").length,
    green: evaluated.filter((e) => e.level === "green").length,
  };

  return (
    <>
      <PageHeader
        title="Early Warning System"
        subtitle="Weighted health score: Green 90–100 · Amber 85–89.99 · Red below 85. Final intervention decisions remain with the training team."
        actions={
          <>
            <Button
              disabled={recalc.isPending}
              onClick={() =>
                recalc.mutate(undefined, {
                  onSuccess: (r) =>
                    toast.success(
                      `Recalculated ${r.evaluated} trainees · ${r.escalated} auto-escalated · ${r.queued} new actions`,
                    ),
                  onError: (err) => toast.error(err.message),
                })
              }
            >
              {recalc.isPending ? "Recalculating…" : "Recalculate now"}
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                downloadCsv(
                  "ews-report.csv",
                  evaluated.map((e) => ({
                    trainee: e.trainee.full_name,
                    level: e.level,
                    score: e.score,
                    trend: TREND_LABEL[e.trend],
                    days_at_level: e.days,
                    reasons: e.reasons.join("; "),
                  })),
                )
              }
            >
              Export CSV
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="🔴 At risk"
          value={counts.red}
          tone="danger"
          hint="Recovery Protocol — same-day 1:1"
        />
        <StatCard
          label="🟡 Watch"
          value={counts.yellow}
          tone="warning"
          hint="Check-In Protocol — within 24 hours"
        />
        <StatCard
          label="🟢 On track"
          value={counts.green}
          tone="success"
          hint="Maintain momentum"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          className="input-base max-w-56"
          value={cohortFilter}
          onChange={(e) => setCohortFilter(e.target.value)}
        >
          <option value="all">All cohorts</option>
          {cohorts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {(["all", "red", "yellow", "green"] as const).map((f) => (
          <Button
            variant={filter === f ? "default" : "outline"}
            size="sm"
            key={f}
            onClick={() => setFilter(f)}
            className="capitalize"
          >
            {f}
          </Button>
        ))}
      </div>

      {shown.length === 0 ? (
        <EmptyState message="No trainees match this filter." />
      ) : (
        <div className="space-y-3">
          {shown.map((e) => {
            const protocol = e.level === "green" ? null : PROTOCOLS[e.level];
            return (
              <div key={e.trainee.id} className="panel p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      to="/trainees/$traineeId"
                      params={{ traineeId: e.trainee.id }}
                      className="font-medium text-primary"
                    >
                      {e.trainee.full_name}
                    </Link>
                    <div className="text-xs text-muted-foreground">
                      {cohorts.find((c) => c.id === e.trainee.cohort_id)?.name} ·{" "}
                      {e.level !== "green" &&
                        `${e.level === "red" ? "Red" : "Yellow"} for ${e.days} day${e.days === 1 ? "" : "s"} · `}
                      trend {TREND_ICON[e.trend]} {TREND_LABEL[e.trend]}
                    </div>
                  </div>
                  <RiskBadge level={e.level} score={e.score} />
                </div>

                {e.breakdown.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                    {e.breakdown.map((b) => (
                        <span
                          key={b.signal}
                          className="rounded-full border border-border px-2 py-0.5"
                        >
                          {b.label} {b.points}/{b.cap} · {b.status === "yellow" ? "Amber" : b.status === "red" ? "Red" : "Green"}
                        </span>
                      ))}
                  </div>
                )}

                {e.reasons.length > 0 && (
                  <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                    {e.reasons.map((r) => (
                      <li key={r}>• {r}</li>
                    ))}
                  </ul>
                )}

                {protocol && (
                  <div className="mt-3 rounded-md border border-border bg-secondary p-3 text-sm">
                    <div className="stat-label">{protocol.name}</div>
                    <ul className="mt-1 space-y-0.5">
                      {protocol.steps.map((a) => (
                        <li key={a}>• {a}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {protocol && (
                  <button
                    className="mt-3 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
                    onClick={() =>
                      createItem.mutate(
                        {
                          action: "insert",
                          values: {
                            assignee_id: profile?.id ?? null,
                            trainee_id: e.trainee.id,
                            cohort_id: e.trainee.cohort_id,
                            item_type: e.level === "red" ? "at_risk_contact" : "attendance_concern",
                            level: e.level,
                            protocol: protocol.name,
                            checklist: buildChecklist(e.level as "yellow" | "red"),
                            days_at_level: e.days,
                            title: `${protocol.name}: ${e.trainee.full_name}`,
                            detail: e.reasons.join("; "),
                            priority: e.level === "red" ? 1 : 2,
                          },
                        },
                        {
                          onSuccess: () =>
                            toast.success(`${protocol.name} added to your action queue`),
                          onError: (err) => toast.error(err.message),
                        },
                      )
                    }
                  >
                    Start {protocol.name}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
