import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarCheck, RefreshCcw, Search } from "lucide-react";
import { useLearningLab } from "@/lib/learning-lab";
import { useLiveAttendance } from "@/lib/use-live-attendance";
import { syncSproutAttendance } from "@/lib/sprout-sync.functions";
import { useAutoSproutSync } from "@/lib/sprout-sync";
import { sproutToday } from "@/lib/attendance-pagination";
import { importDuRoster, type RosterImportResult } from "@/lib/roster-import.functions";
import {
  setAssignmentLock,
  syncAllCohortAssignments,
  type CohortAssignmentResult,
} from "@/lib/cohort-assignment.functions";
import {
  applySproutEmailMatches,
  getSproutEmailMatches,
  type SproutEmailMatch,
} from "@/lib/learning-lab.functions";
import { useCohorts, useMyProfile, useTrainees } from "@/lib/data";
import { TRAINING_PATHS, TRAINING_PATH_KEYS, resolveTrainingPath } from "@/lib/training-paths";
import { PageHeader, StatCard, EmptyState } from "@/components/stat-card";
import { Button, Alert, AlertTitle, AlertDescription } from "@/design-system/cozy-code-library-0dea18";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/attendance")({
  head: () => ({
    meta: [
      { title: "Attendance & Progress — Doer GO" },
      {
        name: "description",
        content:
          "Trainer view of every learner's Sprout shift attendance, Doer GO module progress and XP, filtered by week.",
      },
      { property: "og:title", content: "Attendance & Progress — Doer GO" },
      {
        property: "og:description",
        content: "Week-by-week attendance, progress and XP for your learners.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AttendanceReport,
  errorComponent: ({ reset }) => (
    <div className="space-y-4">
      <PageHeader title="Attendance & progress" />
      <Alert variant="destructive">
        <AlertTitle>Attendance could not load</AlertTitle>
        <AlertDescription>Your session is still open. Please try loading attendance again.</AlertDescription>
      </Alert>
      <div className="flex gap-3">
        <Button onClick={reset}><RefreshCcw />Try again</Button>
        <Button variant="outline" asChild><a href="/attendance">Reload attendance</a></Button>
      </div>
    </div>
  ),
});

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Monday of the week containing the given date, as YYYY-MM-DD. */
function weekStart(date: Date) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const offset = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - offset);
  return d.toISOString().slice(0, 10);
}

function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function weekLabel(iso: string, index: number) {
  const start = new Date(`${iso}T00:00:00Z`);
  const end = new Date(`${addDays(iso, 6)}T00:00:00Z`);
  const fmt = (d: Date) =>
    d.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
  const suffix = index === 0 ? " · this week" : index === 1 ? " · last week" : "";
  return `${fmt(start)} – ${fmt(end)}${suffix}`;
}

type DayState = "attended" | "app-open" | "no-logs" | "rest" | "none";

/** Sprout sends a clock-in time for attended days, or "No logs"/"Rest day". */
function classify(loginStatus: string | null): DayState {
  const value = (loginStatus ?? "").trim().toLowerCase();
  if (!value) return "none";
  if (value.startsWith("rest")) return "rest";
  if (value.startsWith("no log")) return "no-logs";
  if (value.startsWith("opened app")) return "app-open";
  return "attended";
}

const DAY_STYLE: Record<DayState, string> = {
  attended: "bg-emerald-100 text-emerald-800",
  "app-open": "bg-accent text-accent-foreground",
  "no-logs": "bg-red-100 text-red-700",
  rest: "bg-muted text-muted-foreground",
  none: "bg-secondary text-muted-foreground/60",
};

const DAY_LABEL: Record<DayState, string> = {
  attended: "In",
  "app-open": "Open",
  "no-logs": "None",
  rest: "Rest",
  none: "—",
};

function AttendanceReport() {
  useLiveAttendance();
  useAutoSproutSync();
  const { data: profile } = useMyProfile();
  const { data: cohorts = [] } = useCohorts();
  const { data: trainees = [] } = useTrainees();
  const { data, isLoading, isError, isFetching, refetch } = useLearningLab();
  const [search, setSearch] = useState("");
  const [cohortId, setCohortId] = useState("all");
  const [pathKey, setPathKey] = useState("all");

  const weeks = useMemo(() => {
    const current = weekStart(new Date(`${sproutToday()}T00:00:00Z`));
    return Array.from({ length: 5 }, (_, i) => addDays(current, -7 * i));
  }, []);
  const [week, setWeek] = useState(weeks[0] ?? weekStart(new Date()));
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week, i)), [week]);

  const cohortName = (id: string | null) =>
    cohorts.find((c) => c.id === id)?.name ?? "Unassigned cohort";
  const traineeCohort = new Map(trainees.map((t) => [t.id, t.cohort_id]));
  const traineePath = new Map(trainees.map((t) => [t.id, resolveTrainingPath(t).key]));

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data?.learners ?? [])
      .map((learner) => {
        const byDate = new Map(learner.attendance.map((d) => [d.date, d]));
        const days = weekDays.map((date) => {
          const entry = byDate.get(date);
          const state = classify(entry?.loginStatus ?? null);
          return {
            date,
            // Today's unpaired/in-progress shift is not a completed absence.
            state: date >= sproutToday() && state === "no-logs" ? "none" as const : state,
            login: entry?.loginStatus ?? null,
            logout: entry?.logoutStatus ?? null,
          };
        });
        const expected = days.filter((d) => d.state !== "rest" && d.state !== "none").length;
        return {
          ...learner,
          cohortId: learner.cohortId ?? traineeCohort.get(learner.traineeId) ?? null,
          days,
          attendedThisWeek: days.filter((d) => d.state === "attended" || d.state === "app-open").length,
          expectedThisWeek: expected,
        };
      })
      .filter((row) => (cohortId === "all" ? true : row.cohortId === cohortId))
      .filter((row) => (pathKey === "all" ? true : traineePath.get(row.traineeId) === pathKey))
      .filter((row) =>
        term ? row.name.toLowerCase().includes(term) || row.email.includes(term) : true,
      )
      .sort((a, b) => a.attendedThisWeek - b.attendedThisWeek || a.name.localeCompare(b.name));
  }, [data, weekDays, search, cohortId, pathKey, traineeCohort, traineePath]);

  const totals = useMemo(() => {
    const attended = rows.reduce((sum, r) => sum + r.attendedThisWeek, 0);
    const expected = rows.reduce((sum, r) => sum + r.expectedThisWeek, 0);
    return {
      attended,
      expected,
      rate: expected ? Math.round((attended / expected) * 100) : 0,
      xp: rows.reduce((sum, r) => sum + r.xp, 0),
      modules: rows.reduce((sum, r) => sum + r.coursesCompleted, 0),
    };
  }, [rows]);

  const isAdmin = profile?.role === "administrator" || profile?.role === "manager";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance & progress"
        subtitle="Shift attendance from Sprout timekeeping, alongside each learner's Doer GO module progress and XP."
        actions={<SproutAttendanceSync />}
      />


      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Learners" value={String(rows.length)} />
        <StatCard
          label="Attendance this selection"
          value={`${totals.rate}%`}
          hint={`${totals.attended} of ${totals.expected} scheduled days`}
        />
        <StatCard label="Modules completed" value={String(totals.modules)} />
        <StatCard label="Total XP" value={String(totals.xp)} />
      </div>

      <section className="panel space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <CalendarCheck className="size-4 text-muted-foreground" />
            <span className="sr-only">Week</span>
            <select
              value={week}
              onChange={(e) => setWeek(e.target.value)}
              className="rounded-md border border-input bg-background px-2 py-1.5 text-sm"
            >
              {weeks.map((w, i) => (
                <option key={w} value={w}>
                  {weekLabel(w, i)}
                </option>
              ))}
            </select>
          </label>

          <select
            value={cohortId}
            onChange={(e) => setCohortId(e.target.value)}
            className="rounded-md border border-input bg-background px-2 py-1.5 text-sm"
          >
            <option value="all">All cohorts</option>
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={pathKey}
            onChange={(e) => setPathKey(e.target.value)}
            aria-label="Filter by learning path"
            className="rounded-md border border-input bg-background px-2 py-1.5 text-sm"
          >
            <option value="all">All learning paths</option>
            {TRAINING_PATH_KEYS.filter((key) => key !== "RM").map((key) => (
              <option key={key} value={key}>
                {TRAINING_PATHS[key].label}
              </option>
            ))}
          </select>

          <div className="relative ml-auto">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search learner or email"
              className="w-56 rounded-md border border-input bg-background py-1.5 pl-8 pr-2 text-sm"
            />
          </div>
        </div>

        {data?.attendanceSource === "app-activity" && (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Sprout timekeeping is not available right now, so each day shows whether the learner
            opened Doer GO instead of a Sprout clock-in. Amber "Open" days are app opens, not
            confirmed Sprout attendance.
          </p>
        )}

        {data && !data.attendanceAvailable && data.attendanceSource !== "app-activity" && (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Sprout timekeeping could not be read right now, so attendance days are blank.
            {data.attendanceNote ? ` (${data.attendanceNote})` : ""}
          </p>
        )}

        {isLoading && <p className="text-sm text-muted-foreground">Loading attendance…</p>}
        {isError && (
          <Alert>
            <AlertTitle>{data ? "Attendance refresh interrupted" : "Attendance is unavailable right now"}</AlertTitle>
            <AlertDescription>
              {data ? "Showing the last loaded attendance. Your filters and session are unchanged." : "Your session is still open. Please try again."}
            </AlertDescription>
            <Button variant="outline" size="sm" disabled={isFetching} onClick={() => void refetch()}>
              <RefreshCcw />{isFetching ? "Retrying…" : "Retry attendance"}
            </Button>
          </Alert>
        )}

        {!isLoading && !isError && rows.length === 0 && (
          <EmptyState message="No learners match. Adjust the week, cohort, path or search." />
        )}

        {rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Learner</th>
                  {DAY_LABELS.map((d) => (
                    <th key={d} className="px-1 py-2 text-center font-medium">
                      {d}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-center font-medium">Attended</th>
                  <th className="px-3 py-2 text-center font-medium">Modules</th>
                  <th className="px-3 py-2 text-center font-medium">Progress</th>
                  <th className="px-3 py-2 text-center font-medium">XP</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.traineeId} className="border-b last:border-0">
                    <td className="py-2 pr-3">
                      <Link
                        to="/learners/$traineeId"
                        params={{ traineeId: row.traineeId }}
                        className="font-medium text-primary hover:underline"
                      >
                        {row.name}
                      </Link>
                      <div className="text-[11px] text-muted-foreground">
                        {cohortName(row.cohortId)} · {row.email}
                      </div>
                    </td>
                    {row.days.map((day) => (
                      <td key={day.date} className="px-1 py-2 text-center">
                        <span
                          title={`${day.date}${day.login ? ` · ${day.login}` : ""}${
                            day.logout ? ` – ${day.logout}` : ""
                          }`}
                          className={`inline-flex h-7 w-11 items-center justify-center rounded-md text-[10px] font-medium ${
                            DAY_STYLE[day.state]
                          }`}
                        >
                          {day.state === "attended"
                            ? (day.login ?? "In")
                            : day.state === "no-logs"
                              ? "None"
                              : day.state === "rest"
                                ? "Rest"
                                : day.state === "none" ? "—" : DAY_LABEL[day.state]}
                        </span>
                      </td>
                    ))}
                    <td className="px-3 py-2 text-center font-medium">
                      {row.attendedThisWeek}/{row.expectedThisWeek || "–"}
                    </td>
                    <td className="px-3 py-2 text-center">{row.coursesCompleted}</td>
                    <td className="px-3 py-2 text-center">{row.averageProgressPct}%</td>
                    <td className="px-3 py-2 text-center font-medium">{row.xp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <RosterImport />
      <CohortAssignmentSync />
      {isAdmin && <SproutEmailSync />}


    </div>
  );
}

/** Matches Doer GO learner accounts to their real Sprout email, by full name. */
function SproutAttendanceSync() {
  const queryClient = useQueryClient();
  const run = useServerFn(syncSproutAttendance);
  const mutation = useMutation({
    mutationFn: () => run({}),
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error(result.reason ?? "Sprout attendance could not be read right now.");
        return;
      }
      toast.success(`Synced ${result.daysStored} shift days for ${result.learnersMatched} learners.`);
      queryClient.invalidateQueries({ queryKey: ["learning-lab"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Sync failed."),
  });

  return (
    <Button size="sm" variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
      <RefreshCcw className={`mr-1.5 size-3.5 ${mutation.isPending ? "animate-spin" : ""}`} />
      {mutation.isPending ? "Syncing Sprout…" : "Sync Sprout logs"}
    </Button>
  );
}

function SproutEmailSync() {
  const queryClient = useQueryClient();
  const match = useServerFn(getSproutEmailMatches);
  const apply = useServerFn(applySproutEmailMatches);

  const { data, isFetching, refetch, isError, error } = useQuery({
    queryKey: ["sprout-email-matches"],
    queryFn: async () => (await match({ data: undefined })) as {
      matches: SproutEmailMatch[];
      unmatched: string[];
    },
  });

  const mutation = useMutation({
    mutationFn: async () => (await apply({ data: undefined })) as { updated: number; skipped: number },
    onSuccess: (result) => {
      toast.success(`${result.updated} learner emails updated from Sprout.`);
      void queryClient.invalidateQueries({ queryKey: ["trainees"] });
      void queryClient.invalidateQueries({ queryKey: ["learning-lab"] });
      void refetch();
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not update learner emails."),
  });

  const needsUpdate = (data?.matches ?? []).filter((m) => !m.alreadyMatches);

  return (
    <section className="panel space-y-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Sprout email match</h2>
          <p className="text-xs text-muted-foreground">
            Links each Doer GO account to its Sprout timekeeping record by name, so attendance lines
            up. Names with no active Sprout record are left untouched.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isFetching}>
            <RefreshCcw className="mr-1.5 size-3.5" /> Re-check
          </Button>
          <Button
            size="sm"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || needsUpdate.length === 0}
          >
            Apply {needsUpdate.length || ""} update{needsUpdate.length === 1 ? "" : "s"}
          </Button>
        </div>
      </div>

      {isFetching && <p className="text-sm text-muted-foreground">Checking Sprout records…</p>}
      {isError && (
        <p className="text-sm text-muted-foreground">
          {error instanceof Error ? error.message : "Could not read Sprout records."}
        </p>
      )}

      {data && (
        <>
          <p className="text-xs text-muted-foreground">
            {data.matches.length} matched · {needsUpdate.length} need updating ·{" "}
            {data.unmatched.length} with no active Sprout record
          </p>
          {needsUpdate.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Learner</th>
                    <th className="px-3 py-2 font-medium">Current email</th>
                    <th className="px-3 py-2 font-medium">Sprout email</th>
                    <th className="px-3 py-2 font-medium">Sprout role</th>
                  </tr>
                </thead>
                <tbody>
                  {needsUpdate.slice(0, 50).map((m) => (
                    <tr key={m.traineeId} className="border-b last:border-0">
                      <td className="py-2 pr-3 font-medium">{m.name}</td>
                      <td className="px-3 py-2 text-muted-foreground">{m.currentEmail ?? "—"}</td>
                      <td className="px-3 py-2">{m.sproutEmail}</td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {m.position} · {m.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/**
 * Staff-only: applies the company cohort records to every learner — onboarding
 * cohort number, intake type and training start date — then shows the training
 * path each learner lands on. Locked learners keep the trainer's own values.
 */
function CohortAssignmentSync() {
  const queryClient = useQueryClient();
  const run = useServerFn(syncAllCohortAssignments);
  const lock = useServerFn(setAssignmentLock);
  const [result, setResult] = useState<CohortAssignmentResult | null>(null);

  const mutation = useMutation({
    mutationFn: async () => (await run({})) as CohortAssignmentResult,
    onSuccess: (data) => {
      setResult(data);
      toast.success(
        `${data.matched} of ${data.learners} learners matched · ${data.updated} updated · ${data.locked} left as set by trainers.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["trainees"] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not read the cohort records."),
  });

  const lockMutation = useMutation({
    mutationFn: async (input: { traineeId: string; locked: boolean }) =>
      (await lock({ data: input })) as { locked: boolean },
    onSuccess: (data) => {
      toast.success(data.locked ? "Learner locked — sync will skip them." : "Learner unlocked.");
      void queryClient.invalidateQueries({ queryKey: ["trainees"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not update."),
  });

  return (
    <section className="panel space-y-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Cohort assignment</h2>
          <p className="text-xs text-muted-foreground">
            Fills each learner's onboarding cohort number, intake type and training start date from
            the company cohort records, then shows the path they land on. Learners you have locked
            keep exactly what you set.
          </p>
        </div>
        <Button size="sm" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
          <RefreshCcw className={`mr-1.5 size-3.5 ${mutation.isPending ? "animate-spin" : ""}`} />
          {mutation.isPending ? "Assigning…" : "Run cohort assignment"}
        </Button>
      </div>

      {result && (
        <>
          <p className="text-xs text-muted-foreground">
            {result.matched} matched · {result.updated} updated · {result.locked} locked ·{" "}
            {result.rows.filter((row) => row.status === "no-record").length} with no cohort record
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Learner</th>
                  <th className="px-3 py-2 font-medium">Cohort</th>
                  <th className="px-3 py-2 font-medium">Start date</th>
                  <th className="px-3 py-2 font-medium">Training path</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium" />
                </tr>
              </thead>
              <tbody>
                {result.rows.slice(0, 200).map((row) => (
                  <tr key={row.traineeId} className="border-b last:border-0">
                    <td className="py-2 pr-3">
                      <span className="font-medium">{row.name}</span>
                      <span className="block text-xs text-muted-foreground">{row.email}</span>
                    </td>
                    <td className="px-3 py-2">
                      {row.cohortNumber ? `Cohort ${row.cohortNumber}` : "—"}
                      {row.cohortLabel && (
                        <span className="block text-xs text-muted-foreground">{row.cohortLabel}</span>
                      )}
                    </td>
                    <td className="px-3 py-2">{row.startDate ?? "—"}</td>
                    <td className="px-3 py-2">{row.pathLabel}</td>
                    <td className="px-3 py-2 text-xs capitalize text-muted-foreground">
                      {row.status === "no-record" ? "No cohort record" : row.status}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={lockMutation.isPending}
                        onClick={() =>
                          lockMutation.mutate({
                            traineeId: row.traineeId,
                            locked: row.status !== "locked",
                          })
                        }
                      >
                        {row.status === "locked" ? "Unlock" : "Lock"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

const ROSTER_WINDOWS = [
  { value: "2026-01-01", label: "Cohorts from 2026" },
  { value: "2025-01-01", label: "Cohorts from 2025" },
  { value: "2015-01-01", label: "All cohorts on record" },
];

/**
 * Staff-only: creates Doer GO learner records for real Doers who hold live
 * Doers University enrollment and appear in the company cohort records.
 */
function RosterImport() {
  const queryClient = useQueryClient();
  const run = useServerFn(importDuRoster);
  const [since, setSince] = useState(ROSTER_WINDOWS[0]!.value);
  const [result, setResult] = useState<RosterImportResult | null>(null);

  const mutation = useMutation({
    mutationFn: async (preview: boolean) =>
      (await run({ data: { since, preview } })) as RosterImportResult,
    onSuccess: (data) => {
      setResult(data);
      if (data.preview) {
        toast.success(
          `${data.found} Doers found · ${data.rows.filter((r) => r.status === "created").length} to add · ${data.existing} already in Doer GO.`,
        );
        return;
      }
      toast.success(`${data.created} learners added across ${data.cohortsCreated} new cohorts.`);
      void queryClient.invalidateQueries({ queryKey: ["trainees"] });
      void queryClient.invalidateQueries({ queryKey: ["cohorts"] });
      void queryClient.invalidateQueries({ queryKey: ["learning-lab"] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not read the roster."),
  });

  const toAdd = (result?.rows ?? []).filter((row) => row.status === "created");

  return (
    <section className="panel space-y-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Add real trainees</h2>
          <p className="text-xs text-muted-foreground">
            Creates Doer GO accounts for Doers with live Doers University enrolment who appear in the
            company cohort records — with their cohort number, intake type and training start date.
            Learners already in Doer GO are left alone.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="h-9 rounded-md border bg-background px-2 text-sm"
            value={since}
            onChange={(event) => setSince(event.target.value)}
          >
            {ROSTER_WINDOWS.map((window) => (
              <option key={window.value} value={window.value}>
                {window.label}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate(true)}
          >
            Preview
          </Button>
          <Button
            size="sm"
            disabled={mutation.isPending || toAdd.length === 0}
            onClick={() => mutation.mutate(false)}
          >
            {mutation.isPending ? "Working…" : `Add ${toAdd.length || ""} learner${toAdd.length === 1 ? "" : "s"}`}
          </Button>
        </div>
      </div>

      {result && (
        <>
          <p className="text-xs text-muted-foreground">
            {result.found} Doers matched · {toAdd.length} to add · {result.existing} already in Doer GO
            {!result.preview && ` · ${result.created} added`}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Doer</th>
                  <th className="px-3 py-2 font-medium">Cohort</th>
                  <th className="px-3 py-2 font-medium">Start date</th>
                  <th className="px-3 py-2 font-medium text-center">DU courses</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.slice(0, 200).map((row) => (
                  <tr key={row.email} className="border-b last:border-0">
                    <td className="py-2 pr-3">
                      <span className="font-medium">{row.fullName}</span>
                      <span className="block text-xs text-muted-foreground">{row.email}</span>
                    </td>
                    <td className="px-3 py-2">{row.cohortLabel}</td>
                    <td className="px-3 py-2">{row.startDate ?? "—"}</td>
                    <td className="px-3 py-2 text-center">{row.duCourses}</td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">
                      {row.status === "existing" ? "Already in Doer GO" : "Will be added"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
