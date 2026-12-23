import { Link } from "@tanstack/react-router";
import { BookOpen, CalendarCheck, CheckCircle2, Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useLearningLab, type LearningLabSnapshot } from "@/lib/learning-lab";
import { useAttendance } from "@/lib/data";
import { useLiveAttendance } from "@/lib/use-live-attendance";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const PRESENT_STATUSES = new Set(["present", "late", "partial"]);


type Learner = {
  id: string;
  full_name: string;
  cohort_id: string;
};

type Cohort = {
  id: string;
  name: string;
};

function ProgressBar({ value }: { value: number }) {
  const bounded = Math.max(0, Math.min(100, value));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
      <div className="h-full rounded-full bg-primary" style={{ width: `${bounded}%` }} />
    </div>
  );
}

function currentCourse(learner: LearningLabSnapshot["learners"][number]) {
  return (
    learner.courses.find((course) => course.progressPct > 0 && course.status !== "completed") ??
    learner.courses.find((course) => course.status !== "completed") ??
    learner.courses.at(-1)
  );
}

export function TrainerLearningLabTable({
  learners,
  cohorts,
}: {
  learners: Learner[];
  cohorts: Cohort[];
}) {
  useLiveAttendance();
  const { data, isLoading, isError, error } = useLearningLab(undefined, learners.length > 0);
  const { data: sessions = [] } = useAttendance();
  const [search, setSearch] = useState("");
  const [cohortId, setCohortId] = useState("all");

  /** Recorded session attendance per learner, from Doer GO's own session records. */
  const sessionsById = useMemo(() => {
    const map = new Map<string, { attended: number; total: number; lastOn: string | null }>();
    for (const row of sessions) {
      const entry = map.get(row.trainee_id) ?? { attended: 0, total: 0, lastOn: null };
      entry.total += 1;
      if (PRESENT_STATUSES.has(row.status)) {
        entry.attended += 1;
        if (!entry.lastOn || row.recorded_on > entry.lastOn) entry.lastOn = row.recorded_on;
      }
      map.set(row.trainee_id, entry);
    }
    return map;
  }, [sessions]);

  const liveById = useMemo(
    () => new Map((data?.learners ?? []).map((learner) => [learner.traineeId, learner])),
    [data?.learners],
  );

  const cohortById = useMemo(
    () => new Map(cohorts.map((cohort) => [cohort.id, cohort.name])),
    [cohorts],
  );
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return learners.filter(
      (learner) =>
        (cohortId === "all" || learner.cohort_id === cohortId) &&
        (!term || learner.full_name.toLowerCase().includes(term)),
    );
  }, [cohortId, learners, search]);

  const rosterRecords = learners
    .map((learner) => liveById.get(learner.id))
    .filter((learner): learner is LearningLabSnapshot["learners"][number] => learner !== undefined);
  const averageProgress = rosterRecords.length
    ? Math.round(
        rosterRecords.reduce((sum, learner) => sum + learner.averageProgressPct, 0) /
          rosterRecords.length,
      )
    : 0;
  const completedModules = rosterRecords.reduce(
    (sum, learner) => sum + learner.coursesCompleted,
    0,
  );
  const labAttendance = data?.attendanceAvailable ?? false;
  /** Prefer warehouse attendance when readable, otherwise Doer GO session records. */
  const attendanceFor = (traineeId: string) => {
    if (labAttendance) {
      const live = liveById.get(traineeId);
      return { attended: live?.attendedDays ?? 0, total: null as number | null, lastOn: live?.lastAttendedOn ?? null };
    }
    const local = sessionsById.get(traineeId);
    return { attended: local?.attended ?? 0, total: local?.total ?? 0, lastOn: local?.lastOn ?? null };
  };
  const attendedDays = learners.reduce((sum, learner) => sum + attendanceFor(learner.id).attended, 0);


  return (
    <section className="space-y-4" aria-labelledby="team-progress-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="team-progress-heading" className="font-display text-xl font-bold">
            Team programme progress
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Live Learning Lab progress and attendance for your assigned learners.
          </p>
        </div>
        {data?.fetchedAt && (
          <span className="text-xs text-muted-foreground">
            Updated {new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date(data.fetchedAt))}
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Summary icon={<BookOpen className="size-4" />} label="Average progress" value={`${averageProgress}%`} />
        <Summary icon={<CheckCircle2 className="size-4" />} label="Modules completed" value={String(completedModules)} />
        <Summary
          icon={<CalendarCheck className="size-4" />}
          label={labAttendance ? "Attendance days" : "Sessions attended"}
          value={String(attendedDays)}

        />
      </div>

      <div className="panel overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-border bg-background px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search learners"
              aria-label="Search learners"
              className="h-10 min-w-0 flex-1 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
            />
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <span>Cohort</span>
            <Select value={cohortId} onValueChange={setCohortId}>
              <SelectTrigger className="h-10 w-48 bg-background" aria-label="Filter by cohort">
                <SelectValue placeholder="All cohorts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All cohorts</SelectItem>
              {cohorts.map((cohort) => (
                  <SelectItem key={cohort.id} value={cohort.id}>{cohort.name}</SelectItem>
              ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <p className="p-6 text-sm text-muted-foreground">Loading team progress…</p>
        ) : isError ? (
          <p className="p-6 text-sm text-muted-foreground">
            {error instanceof Error ? error.message : "Team progress is unavailable right now."}
          </p>
        ) : visible.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No learners match these filters.</p>
        ) : (
          <>
            {!labAttendance && (
              <p className="border-b border-border bg-secondary px-4 py-3 text-xs text-muted-foreground">
                Attendance shown is from Doer GO session records. Sprout timekeeping data is not
                readable right now, so it is not included.
              </p>
            )}

            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-muted/60 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Learner</th>
                    <th className="px-4 py-3 font-medium">Progress</th>
                    <th className="px-4 py-3 font-medium">Attendance</th>
                    <th className="px-4 py-3 font-medium">Completed</th>
                    <th className="px-4 py-3 font-medium">Current module</th>
                    <th className="px-4 py-3 font-medium">Last attended</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visible.map((learner) => {
                    const live = liveById.get(learner.id);
                    const course = live ? currentCourse(live) : undefined;
                    const attend = attendanceFor(learner.id);

                    return (
                      <tr key={learner.id} className="transition-colors hover:bg-muted/40">
                        <td className="px-4 py-4">
                          <Link to="/learners/$traineeId" params={{ traineeId: learner.id }} className="font-medium text-primary hover:underline">
                            {learner.full_name}
                          </Link>
                          <div className="text-xs text-muted-foreground">{cohortById.get(learner.cohort_id) ?? "Cohort"}</div>
                        </td>
                        <td className="w-44 px-4 py-4">
                          <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                            <span>{live ? `${live.averageProgressPct}%` : "No record"}</span>
                          </div>
                          <ProgressBar value={live?.averageProgressPct ?? 0} />
                        </td>
                        <td className="px-4 py-4 tabular-nums">
                          {attend.total ? `${attend.attended}/${attend.total}` : attend.attended}
                        </td>

                        <td className="px-4 py-4 tabular-nums">{live?.coursesCompleted ?? 0}</td>
                        <td className="max-w-64 px-4 py-4">
                          <span className="block truncate">{course?.title ?? "No module started"}</span>
                          {course && <span className="text-xs text-muted-foreground">{course.progressPct}% complete</span>}
                        </td>
                        <td className="px-4 py-4 text-muted-foreground">{attend.lastOn ?? "No attendance"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-border lg:hidden">
              {visible.map((learner) => {
                const live = liveById.get(learner.id);
                const course = live ? currentCourse(live) : undefined;
                const attend = attendanceFor(learner.id);

                return (
                  <li key={learner.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link to="/learners/$traineeId" params={{ traineeId: learner.id }} className="font-medium text-primary">
                          {learner.full_name}
                        </Link>
                        <div className="text-xs text-muted-foreground">{cohortById.get(learner.cohort_id) ?? "Cohort"}</div>
                      </div>
                      <span className="shrink-0 text-sm font-semibold tabular-nums">{live?.averageProgressPct ?? 0}%</span>
                    </div>
                    <ProgressBar value={live?.averageProgressPct ?? 0} />
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div><span className="text-muted-foreground">Completed</span><div className="font-medium">{live?.coursesCompleted ?? 0} modules</div></div>
                      <div><span className="text-muted-foreground">Attendance</span><div className="font-medium">{attend.total ? `${attend.attended}/${attend.total} sessions` : `${attend.attended} days`}</div></div>
                    </div>
                    <div className="text-xs"><span className="text-muted-foreground">Current module · </span>{course?.title ?? "No module started"}</div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

function Summary({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="panel flex items-center gap-3 p-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-secondary text-primary">{icon}</span>
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="font-display text-xl font-bold tabular-nums">{value}</div>
      </div>
    </div>
  );
}