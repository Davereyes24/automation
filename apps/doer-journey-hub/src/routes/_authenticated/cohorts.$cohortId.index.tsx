import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  useAttendance,
  useCohort,
  useCohortDays,
  useLearningProgress,
  useProfiles,
  useTrainees,
  effectiveCohortDay,
} from "@/lib/data";
import { PageHeader, StatCard, EmptyState } from "@/components/stat-card";
import { HealthBar, RiskBadge } from "@/components/risk";
import { PHASES, phaseForDay, downloadCsv } from "@/lib/domain";
import { useLiveScores } from "@/lib/scores";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/cohorts/$cohortId/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Cohort detail — Doer GO" },
      {
        name: "description",
        content:
          "20-day journey progress, phase objectives and roster health for a Example Co cohort.",
      },
      { property: "og:title", content: "Cohort detail — Doer GO" },
      {
        property: "og:description",
        content: "Daily objectives, facilitator activities and trainee risk for this cohort.",
      },
    ],
  }),
  component: CohortDetail,
});

function CohortDetail() {
  const { cohortId } = Route.useParams();
  const { data: cohort } = useCohort(cohortId);
  const { data: roster = [] } = useTrainees(cohortId);
  const { data: days = [] } = useCohortDays();
  const { data: attendance = [] } = useAttendance({ cohortId });
  const { data: learning = [] } = useLearningProgress();
  const { data: profiles = [] } = useProfiles();
  const [openPhase, setOpenPhase] = useState<number>(1);
  const { byId } = useLiveScores();

  if (!cohort) return <EmptyState message="Loading cohort…" />;

  const phase = phaseForDay(effectiveCohortDay(cohort));
  const facilitator = profiles.find((p) => p.id === cohort.facilitator_id);
  const ids = new Set(roster.map((t) => t.id));
  const cohortLearning = learning.filter((l) => ids.has(l.trainee_id));
  const learningPct = cohortLearning.length
    ? Math.round(cohortLearning.reduce((s, l) => s + l.completion_pct, 0) / cohortLearning.length)
    : 0;
  const presentCount = attendance.filter((a) => a.status !== "absent").length;
  const attendancePct = attendance.length
    ? Math.round((presentCount / attendance.length) * 100)
    : 0;
  const healthScores = roster.map((trainee) => byId.get(trainee.id)?.score).filter((score) => score !== undefined);
  const engagementAvg = healthScores.length
    ? Math.round(healthScores.reduce((sum, score) => sum + score, 0) / healthScores.length)
    : 0;
  const forecast = roster.length
    ? Math.round((roster.filter((t) => t.risk_level !== "red").length / roster.length) * 100)
    : 0;

  const trend = Array.from({ length: effectiveCohortDay(cohort) }, (_, i) => {
    const day = i + 1;
    const recs = attendance.filter((a) => a.day_number === day);
    const p = recs.filter((r) => r.status !== "absent").length;
    return { day, pct: recs.length ? Math.round((p / recs.length) * 100) : 0 };
  });

  return (
    <>
      <PageHeader
        title={cohort.name}
        subtitle={`Facilitator: ${facilitator?.full_name ?? "Unassigned"} · started ${cohort.start_date}`}
        actions={
          <>
            <Button asChild>
              <Link to="/cohorts/$cohortId/journey" params={{ cohortId }}>Journey view</Link>
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                downloadCsv(
                  `${cohort.name.replace(/\s+/g, "-").toLowerCase()}-roster.csv`,
                  roster.map((t) => ({
                    name: t.full_name,
                    email: t.email,
                    ews_status: byId.get(t.id)?.level ?? t.risk_level,
                    ews_health_score: byId.get(t.id)?.score ?? t.risk_score,
                    project_status: t.project_status,
                    founder_readiness: t.founder_readiness,
                  })),
                )
              }
            >
              Export roster CSV
            </Button>
          </>
        }
      />

      <div className="panel p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="stat-label">Journey progress</div>
            <div className="text-2xl font-semibold">Day {effectiveCohortDay(cohort)} of 20</div>
          </div>
          <div className="text-sm text-muted-foreground">
            Current phase:{" "}
            <span className="font-medium text-foreground">
              Phase {phase.phase} — {phase.name}
            </span>
          </div>
        </div>
        <div className="mt-3">
          <HealthBar value={(effectiveCohortDay(cohort) / 20) * 100} level="green" />
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2 text-[11px] text-muted-foreground">
          {PHASES.map((p) => (
            <div
              key={p.phase}
              className={p.phase === phase.phase ? "font-semibold text-foreground" : undefined}
            >
              {p.name}
              <div>{p.days}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Attendance trend"
          value={`${attendancePct}%`}
          hint="Across all elapsed session days"
        />
        <StatCard
          label="Learning completion"
          value={`${learningPct}%`}
          hint="Average Learning Lab progress"
        />
        <StatCard
          label="EWS health score"
          value={engagementAvg}
          hint="Weighted compliance, delivery and evaluation"
        />
        <StatCard
          label="Graduation forecast"
          value={`${forecast}%`}
          tone={forecast >= 85 ? "success" : forecast >= 70 ? "warning" : "danger"}
          hint="Trainees currently not red-flagged"
        />
      </div>

      <section className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">
          <h2 className="text-sm font-semibold">Trainee roster</h2>
          <div className="panel overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-secondary text-left">
                <tr className="stat-label">
                  <th className="px-4 py-2">Trainee</th>
                  <th className="px-4 py-2">Risk</th>
                  <th className="px-4 py-2">Project</th>
                  <th className="px-4 py-2">Readiness</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {roster.map((t) => (
                  <tr key={t.id} className="hover:bg-secondary/50">
                    <td className="px-4 py-2">
                      <Link
                        to="/trainees/$traineeId"
                        params={{ traineeId: t.id }}
                        className="font-medium text-primary"
                      >
                        {t.full_name}
                      </Link>
                    </td>
                    <td className="px-4 py-2">
                      <RiskBadge level={byId.get(t.id)?.level ?? t.risk_level} score={byId.get(t.id)?.score ?? t.risk_score} />
                    </td>
                    <td className="px-4 py-2 capitalize text-muted-foreground">
                      {t.project_status.replace("_", " ")}
                    </td>
                    <td className="px-4 py-2 tabular-nums">{t.founder_readiness}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="pt-2 text-sm font-semibold">Attendance by day</h2>
          <div className="panel flex items-end gap-1.5 p-4">
            {trend.map((d) => (
              <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
                <div
                  className={`w-full rounded-t ${d.pct >= 85 ? "bg-success" : d.pct >= 70 ? "bg-warning" : "bg-danger"}`}
                  style={{ height: `${Math.max(6, d.pct)}px` }}
                  title={`Day ${d.day}: ${d.pct}%`}
                />
                <span className="text-[10px] text-muted-foreground">{d.day}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold">20-day journey</h2>
          {PHASES.map((p) => {
            const phaseDays = days.filter((d) => d.phase === p.phase);
            const open = openPhase === p.phase;
            return (
              <div key={p.phase} className="panel overflow-hidden">
                <button
                  onClick={() => setOpenPhase(open ? 0 : p.phase)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left"
                >
                  <span>
                    <span className="text-sm font-medium">
                      Phase {p.phase} — {p.name}
                    </span>
                    <span className="block text-xs text-muted-foreground">{p.days}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">{open ? "Hide" : "Show"}</span>
                </button>
                {open && (
                  <div className="divide-y divide-border border-t border-border">
                    {phaseDays.map((d) => (
                      <div
                        key={d.id}
                        className={`p-4 text-sm ${d.day_number === effectiveCohortDay(cohort) ? "bg-secondary" : ""}`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium">Day {d.day_number}</span>
                          {d.day_number === effectiveCohortDay(cohort) && (
                            <span className="stat-label text-primary">Today</span>
                          )}
                        </div>
                        <p className="mt-1 text-muted-foreground">{d.objective}</p>
                        <p className="mt-2 text-xs">
                          <span className="stat-label">Facilitator</span>
                          <br />
                          {d.facilitator_activities.join(" · ")}
                        </p>
                        <p className="mt-2 text-xs">
                          <span className="stat-label">Community</span>
                          <br />
                          {d.community_activities.join(" · ")}
                        </p>
                        <p className="mt-2 text-xs">
                          <span className="stat-label">Learning milestone</span>
                          <br />
                          {d.learning_milestone}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
