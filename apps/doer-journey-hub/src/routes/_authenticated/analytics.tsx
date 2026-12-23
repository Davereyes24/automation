import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  useAttendance,
  useCohorts,
  useEngagement,
  useInterventions,
  useLearningProgress,
  useProfiles,
  useSubmissions,
  useTrainees,
} from "@/lib/data";
import { PageHeader, StatCard } from "@/components/stat-card";
import { PHASES, downloadCsv } from "@/lib/domain";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Analytics — Doer GO" },
      {
        name: "description",
        content:
          "Graduation and attrition forecasts, attendance trends, risk trend and facilitator workload for Example Co.",
      },
      { property: "og:title", content: "Analytics — Doer GO" },
      {
        property: "og:description",
        content: "Programme-wide reporting filterable by cohort, phase and date range.",
      },
    ],
  }),
  component: Analytics,
});

function Analytics() {
  const { data: cohorts = [] } = useCohorts();
  const { data: trainees = [] } = useTrainees();
  const { data: attendance = [] } = useAttendance();
  const { data: learning = [] } = useLearningProgress();
  const { data: engagement = [] } = useEngagement();
  const { data: submissions = [] } = useSubmissions();
  const { data: interventions = [] } = useInterventions();
  const { data: profiles = [] } = useProfiles();

  const [cohortFilter, setCohortFilter] = useState("all");
  const [phaseFilter, setPhaseFilter] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const scopedTrainees = trainees.filter(
    (t) => cohortFilter === "all" || t.cohort_id === cohortFilter,
  );
  const ids = new Set(scopedTrainees.map((t) => t.id));

  const phaseRange =
    phaseFilter === "all" ? null : PHASES.find((p) => String(p.phase) === phaseFilter)!;
  const scopedAttendance = attendance.filter(
    (a) =>
      ids.has(a.trainee_id) &&
      (!phaseRange || (a.day_number >= phaseRange.start && a.day_number <= phaseRange.end)) &&
      (!from || a.recorded_on >= from) &&
      (!to || a.recorded_on <= to),
  );

  const attendancePct = scopedAttendance.length
    ? Math.round(
        (scopedAttendance.filter((a) => a.status !== "absent").length / scopedAttendance.length) *
          100,
      )
    : 0;
  const scopedLearning = learning.filter((l) => ids.has(l.trainee_id));
  const learningPct = scopedLearning.length
    ? Math.round(scopedLearning.reduce((s, l) => s + l.completion_pct, 0) / scopedLearning.length)
    : 0;
  const projectPct = scopedTrainees.length
    ? Math.round(
        (submissions.filter(
          (s) => ids.has(s.trainee_id) && ["approved", "pending_review"].includes(s.status),
        ).length /
          scopedTrainees.length) *
          100,
      )
    : 0;
  const graduation = scopedTrainees.length
    ? Math.round(
        (scopedTrainees.filter((t) => t.risk_level !== "red").length / scopedTrainees.length) * 100,
      )
    : 0;
  const attrition = 100 - graduation;
  const communityPct = scopedTrainees.length
    ? Math.round(
        engagement
          .filter((e) => ids.has(e.trainee_id))
          .reduce((s, e) => s + e.engagement_score, 0) /
          Math.max(1, engagement.filter((e) => ids.has(e.trainee_id)).length),
      )
    : 0;

  const attendanceTrend = Array.from({ length: 20 }, (_, i) => {
    const day = i + 1;
    const recs = scopedAttendance.filter((a) => a.day_number === day);
    return {
      day: `D${day}`,
      attendance: recs.length
        ? Math.round((recs.filter((r) => r.status !== "absent").length / recs.length) * 100)
        : null,
    };
  }).filter((d) => d.attendance !== null);

  const riskTrend = Array.from({ length: 20 }, (_, i) => {
    const day = i + 1;
    const recs = scopedAttendance.filter((a) => a.day_number === day);
    const absent = recs.filter((r) => r.status === "absent").length;
    return {
      day: `D${day}`,
      flagged: recs.length ? Math.round((absent / recs.length) * 100) : null,
    };
  }).filter((d) => d.flagged !== null);

  const workload = profiles
    .filter((p) => p.role === "training_facilitator")
    .map((p) => {
      const owned = cohorts.filter((c) => c.facilitator_id === p.id).map((c) => c.id);
      const count = trainees.filter((t) => owned.includes(t.cohort_id)).length;
      const logged = interventions.filter((i) => i.facilitator_id === p.id).length;
      return { name: p.full_name.split(" ")[0]!, trainees: count, interventions: logged };
    });

  return (
    <>
      <PageHeader
        title="Analytics & reporting"
        subtitle="Programme performance across cohorts, phases and date ranges."
        actions={
          <button
            className="rounded-md border border-input bg-card px-3 py-2 text-sm font-medium hover:bg-secondary"
            onClick={() =>
              downloadCsv(
                "doer-go-report.csv",
                scopedTrainees.map((t) => ({
                  trainee: t.full_name,
                  cohort: cohorts.find((c) => c.id === t.cohort_id)?.name,
                  risk_level: t.risk_level,
                  risk_score: t.risk_score,
                  project_status: t.project_status,
                  founder_readiness: t.founder_readiness,
                })),
              )
            }
          >
            Export CSV
          </button>
        }
      />

      <div className="flex flex-wrap gap-2">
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
        <select
          className="input-base max-w-56"
          value={phaseFilter}
          onChange={(e) => setPhaseFilter(e.target.value)}
        >
          <option value="all">All phases</option>
          {PHASES.map((p) => (
            <option key={p.phase} value={String(p.phase)}>
              Phase {p.phase} — {p.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          className="input-base max-w-40"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <input
          type="date"
          className="input-base max-w-40"
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Graduation forecast"
          value={`${graduation}%`}
          tone="success"
          hint="Trainees not currently red-flagged"
        />
        <StatCard
          label="Attrition risk"
          value={`${attrition}%`}
          tone="danger"
          hint="Red-flagged share of the roster"
        />
        <StatCard
          label="Attendance"
          value={`${attendancePct}%`}
          hint="Filtered sessions attended"
        />
        <StatCard
          label="Learning completion"
          value={`${learningPct}%`}
          hint="Average Learning Lab progress"
        />
        <StatCard
          label="Project completion"
          value={`${projectPct}%`}
          hint="Submitted or approved projects"
        />
        <StatCard
          label="Community participation"
          value={communityPct}
          hint="Average engagement index"
        />
      </div>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="panel p-5">
          <h2 className="text-sm font-semibold">Attendance trend by journey day</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={attendanceTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="day" fontSize={11} stroke="var(--color-muted-foreground)" />
                <YAxis domain={[0, 100]} fontSize={11} stroke="var(--color-muted-foreground)" />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="attendance"
                  stroke="var(--color-chart-1)"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel p-5">
          <h2 className="text-sm font-semibold">Risk signal trend (absence rate)</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={riskTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="day" fontSize={11} stroke="var(--color-muted-foreground)" />
                <YAxis domain={[0, 100]} fontSize={11} stroke="var(--color-muted-foreground)" />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="flagged"
                  stroke="var(--color-chart-5)"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold">Facilitator workload & intervention consistency</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={workload}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                <XAxis dataKey="name" fontSize={11} stroke="var(--color-muted-foreground)" />
                <YAxis fontSize={11} stroke="var(--color-muted-foreground)" />
                <Tooltip />
                <Bar dataKey="trainees" fill="var(--color-chart-1)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="interventions" fill="var(--color-chart-3)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </>
  );
}
