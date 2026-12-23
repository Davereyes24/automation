import { AlfredHelp } from "@/components/alfred-help";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, CalendarCheck, GraduationCap, Users } from "lucide-react";
import {
  useAttendance,
  useCohorts,
  useLearningProgress,
  useMyProfile,
  useQueueItems,
  useTrainees,
  useCohortDays,
  effectiveCohortDay,
  cohortsMineFirst,
} from "@/lib/data";
import { PageHeader, StatCard, EmptyState } from "@/components/stat-card";
import { HealthBar, RiskBadge, RiskDot } from "@/components/risk";
import { ITEM_TYPE_LABELS, phaseForDay } from "@/lib/domain";
import { useLiveScores } from "@/lib/scores";
import { TREND_ICON } from "@/lib/ews";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Doer GO" },
      {
        name: "description",
        content:
          "Cohort health, at-risk trainees and today's priorities for Example Co facilitators.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { property: "og:title", content: "Dashboard — Doer GO" },
      {
        property: "og:description",
        content: "Your assigned cohorts, risk counts and daily priorities in one view.",
      },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { data: profile } = useMyProfile();
  const { data: allCohorts = [] } = useCohorts();
  const { data: trainees = [] } = useTrainees();
  const { data: queue = [] } = useQueueItems();
  const { data: attendance = [] } = useAttendance();
  const { data: learning = [] } = useLearningProgress();
  const { data: days = [] } = useCohortDays();

  const isTF = profile?.role === "training_facilitator";
  const cohorts = cohortsMineFirst(allCohorts, profile);
  const cohortIds = new Set(cohorts.map((c) => c.id));
  const myTrainees = trainees.filter((t) => cohortIds.has(t.cohort_id));
  const myQueue = queue
    .filter((q) => q.status === "open" && (!q.cohort_id || cohortIds.has(q.cohort_id)))
    .slice(0, 5);

  const { byId } = useLiveScores();
  const live = myTrainees.map((t) => byId.get(t.id)).filter((s) => s !== undefined);
  const red = live.filter((s) => s.level === "red").length;
  const yellow = live.filter((s) => s.level === "yellow").length;
  const needsAttention = live
    .filter((s) => s.level !== "green")
    .sort((a, b) => a.score - b.score)
    .slice(0, 5);

  const todayRecords = attendance.filter((a) => {
    const c = cohorts.find((x) => x.id === a.cohort_id);
    return c && a.day_number === effectiveCohortDay(c);
  });
  const present = todayRecords.filter((a) => a.status === "present").length;
  const attendancePct = todayRecords.length ? Math.round((present / todayRecords.length) * 100) : 0;

  const traineeIds = new Set(myTrainees.map((t) => t.id));
  const myLearning = learning.filter((l) => traineeIds.has(l.trainee_id));
  const learningPct = myLearning.length
    ? Math.round(myLearning.reduce((s, l) => s + l.completion_pct, 0) / myLearning.length)
    : 0;

  const milestones = cohorts
    .flatMap((c) =>
      days
        .filter((d) => d.day_number > effectiveCohortDay(c) && d.day_number <= effectiveCohortDay(c) + 3)
        .map((d) => ({
          cohort: c.name,
          day: d.day_number,
          milestone: d.learning_milestone,
          phase: d.phase_name,
        })),
    )
    .slice(0, 6);

  return (
    <>
      <PageHeader
        title={`Good day, ${profile?.full_name?.split(" ")[0] ?? "team"}`}
        subtitle={
          isTF
            ? "All cohorts, yours first, and what needs attention today."
            : "All cohorts across the programme and what needs attention today."
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="At-risk trainees"
          value={red + yellow}
          tone={red > 0 ? "danger" : yellow > 0 ? "warning" : "success"}
          icon={<AlertTriangle className="size-4" />}
          hint={
            <span className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <RiskDot level="red" /> {red} red
              </span>
              <span className="flex items-center gap-1">
                <RiskDot level="yellow" /> {yellow} watch
              </span>
            </span>
          }
          action={
            <Link to="/ews" className="text-xs font-medium text-primary">
              Review Early Warning →
            </Link>
          }
        />
        <StatCard
          label="Today's attendance"
          value={`${attendancePct}%`}
          icon={<CalendarCheck className="size-4" />}
          hint={`${present} of ${todayRecords.length} trainees present in today's sessions`}
        />
        <StatCard
          label="Learning completion"
          value={`${learningPct}%`}
          icon={<GraduationCap className="size-4" />}
          hint="Average Learning Lab module completion"
        />
        <StatCard
          label="Trainees managed"
          value={myTrainees.length}
          icon={<Users className="size-4" />}
          hint={`${cohorts.length} active cohort${cohorts.length === 1 ? "" : "s"}`}
        />
      </div>

      <section className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <h2 className="text-sm font-semibold">Cohort health<AlfredHelp title="Cohort health">Review cohort progress and competency signals together. Open a cohort to investigate individual learners before deciding on support.</AlfredHelp></h2>
          {cohorts.length === 0 ? (
            <EmptyState message="No cohorts yet." />
          ) : (
            cohorts.map((c) => {
              const roster = trainees.filter((t) => t.cohort_id === c.id);
              const cohortScores = roster.map((trainee) => byId.get(trainee.id)?.score).filter((score) => score !== undefined);
              const avg = cohortScores.length
                ? Math.round(cohortScores.reduce((sum, score) => sum + score, 0) / cohortScores.length)
                : 0;
              const phase = phaseForDay(effectiveCohortDay(c));
              return (
                <Link
                  key={c.id}
                  to="/cohorts/$cohortId"
                  params={{ cohortId: c.id }}
                  className="panel block p-4 transition-colors hover:border-primary/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-medium">{c.name}</div>
                      <div className="text-xs text-muted-foreground">
                        Day {effectiveCohortDay(c)} of 20 · Phase {phase.phase} — {phase.name}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{roster.length} trainees</span>
                      <RiskBadge
                        level={avg >= 90 ? "green" : avg >= 85 ? "yellow" : "red"}
                        score={avg}
                      />
                    </div>
                  </div>
                  <div className="mt-3">
                    <HealthBar value={(effectiveCohortDay(c) / 20) * 100} level="green" />
                  </div>
                </Link>
              );
            })
          )}
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold">Needs attention<AlfredHelp title="Needs attention">These learners have warning signals to review, not a final judgment. Open their records, check the underlying evidence, and confirm the appropriate follow-up.</AlfredHelp></h2>
          {needsAttention.length === 0 ? (
            <EmptyState message="Everyone is on track today." />
          ) : (
            <ul className="panel divide-y divide-border">
              {needsAttention.map((s) => (
                <li key={s.trainee.id} className="flex items-center justify-between gap-2 p-3">
                  <Link
                    to="/trainees/$traineeId"
                    params={{ traineeId: s.trainee.id }}
                    className="min-w-0"
                  >
                    <div className="truncate text-sm font-medium">{s.trainee.full_name}</div>
                    <div className="text-xs text-muted-foreground">
                      {s.days} day{s.days === 1 ? "" : "s"} at this level · trend{" "}
                      {TREND_ICON[s.trend]}
                    </div>
                  </Link>
                  <RiskBadge level={s.level} score={s.score} />
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center justify-between pt-2">
            <h2 className="text-sm font-semibold">Today’s priorities<AlfredHelp title="Today’s priorities">Review open items in the Daily Action Queue. Use the learner’s latest attendance, progress, and responses to decide the next helpful action.</AlfredHelp></h2>
            <Link to="/queue" className="text-xs font-medium text-primary">
              Open queue →
            </Link>
          </div>
          {myQueue.length === 0 ? (
            <EmptyState message="Queue is clear. Nice work." />
          ) : (
            <ul className="space-y-2">
              {myQueue.map((item) => (
                <li key={item.id} className="panel p-3">
                  <div className="flex items-start gap-2">
                    <RiskDot level={item.priority === 1 ? "red" : "yellow"} className="mt-1.5" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{item.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {ITEM_TYPE_LABELS[item.item_type] ?? item.item_type} · due {item.due_date}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <h2 className="pt-2 text-sm font-semibold">Upcoming milestones</h2>
          {milestones.length === 0 ? (
            <EmptyState message="No milestones in the next three days." />
          ) : (
            <ul className="panel divide-y divide-border">
              {milestones.map((m, i) => (
                <li key={i} className="p-3">
                  <div className="text-xs font-medium text-muted-foreground">
                    {m.cohort} · Day {m.day}
                  </div>
                  <div className="text-sm">{m.milestone}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
