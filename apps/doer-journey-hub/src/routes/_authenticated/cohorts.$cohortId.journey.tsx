import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowLeft, BookOpenCheck, Check, Clock3, Minus, Search, Users } from "lucide-react";
import {
  useAttendance,
  useCohort,
  useCohortDays,
  useTrainees,
  useWorkbookActivitySubmissions,
  effectiveCohortDay,
} from "@/lib/data";
import { useCohortLessonReflections } from "@/lib/trainer";
import { useLiveScores } from "@/lib/scores";
import { useLearningLab } from "@/lib/learning-lab";
import { PHASES, type RiskLevel } from "@/lib/domain";
import { workbookScheduleForLearner } from "@/lib/workbook";
import { PageHeader, StatCard, EmptyState } from "@/components/stat-card";
import { RiskBadge } from "@/components/risk";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/cohorts/$cohortId/journey")({
  head: () => ({
    meta: [
      { title: "Trainer journey — Doer GO" },
      {
        name: "description",
        content: "Day-by-day learner progress, attendance, reflections and activity for facilitators.",
      },
      { property: "og:title", content: "Trainer journey — Doer GO" },
      {
        property: "og:description",
        content: "Compare every learner's progress across the 20-day Example Co journey.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrainerJourney,
});

type JourneyStatus = "complete" | "partial" | "missed" | "current" | "upcoming";

const STATUS_META: Record<JourneyStatus, { label: string; className: string }> = {
  complete: { label: "Complete", className: "bg-accent text-accent-foreground border-accent" },
  partial: { label: "In progress", className: "bg-warning-soft text-warning-foreground border-warning/40" },
  missed: { label: "Needs attention", className: "bg-danger-soft text-danger border-danger/30" },
  current: { label: "Today", className: "bg-primary-soft text-primary border-primary/40" },
  upcoming: { label: "Upcoming", className: "bg-muted text-muted-foreground border-border" },
};

function TrainerJourney() {
  const { cohortId } = Route.useParams();
  const { data: cohort, isLoading: cohortLoading } = useCohort(cohortId);
  const { data: roster = [] } = useTrainees(cohortId);
  const { data: days = [] } = useCohortDays();
  const { data: attendance = [] } = useAttendance({ cohortId });
  const { data: submissions = [] } = useWorkbookActivitySubmissions();
  const traineeIds = useMemo(() => roster.map((trainee) => trainee.id), [roster]);
  const { data: reflections = [] } = useCohortLessonReflections(traineeIds);
  const { data: lab } = useLearningLab(undefined, roster.length > 0);
  const { byId } = useLiveScores();
  const [query, setQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState("all");
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  if (cohortLoading) return <EmptyState message="Loading trainer journey…" />;
  if (!cohort) return <EmptyState message="This cohort could not be found." />;

  const currentDay = Math.max(1, Math.min(20, effectiveCohortDay(cohort)));
  const activeDay = selectedDay ?? currentDay;
  const rosterIds = new Set(traineeIds);
  const cohortSubmissions = submissions.filter((row) => rosterIds.has(row.trainee_id));
  const filteredRoster = roster.filter((trainee) => {
    const score = byId.get(trainee.id);
    const risk = score?.level ?? trainee.risk_level;
    return (
      trainee.full_name.toLowerCase().includes(query.trim().toLowerCase()) &&
      (riskFilter === "all" || risk === riskFilter)
    );
  });

  const statusFor = (traineeId: string, dayNumber: number): JourneyStatus => {
    if (dayNumber > currentDay) return "upcoming";
    const attendanceRow = attendance.find(
      (row) => row.trainee_id === traineeId && row.day_number === dayNumber,
    );
    const activityCount = new Set(
      cohortSubmissions
        .filter(
          (row) =>
            row.trainee_id === traineeId &&
            row.day_number === dayNumber &&
            row.validation_status === "accepted",
        )
        .map((row) => row.workbook_id),
    ).size;
    const reflected = reflections.some(
      (row) => row.trainee_id === traineeId && row.day_number === dayNumber,
    );
    const attended = Boolean(attendanceRow && attendanceRow.status !== "absent");
    if (attended && (activityCount >= 3 || reflected)) return "complete";
    if (attended || activityCount > 0 || reflected) return "partial";
    return dayNumber === currentDay ? "current" : "missed";
  };

  const elapsedCells = roster.flatMap((trainee) =>
    Array.from({ length: currentDay }, (_, index) => statusFor(trainee.id, index + 1)),
  );
  const completeCells = elapsedCells.filter((status) => status === "complete").length;
  const overallCompletion = elapsedCells.length
    ? Math.round((completeCells / elapsedCells.length) * 100)
    : 0;
  const attendanceRows = attendance.filter((row) => row.day_number <= currentDay);
  const attendedRows = attendanceRows.filter((row) => row.status !== "absent").length;
  const attendanceRate = attendanceRows.length
    ? Math.round((attendedRows / attendanceRows.length) * 100)
    : 0;
  const attentionCount = roster.filter((trainee) => {
    const level = byId.get(trainee.id)?.level ?? trainee.risk_level;
    return level !== "green";
  }).length;
  const labLearners = (lab?.learners ?? []).filter((learner) => rosterIds.has(learner.traineeId));
  const completedModules = labLearners.reduce((sum, learner) => sum + learner.coursesCompleted, 0);
  const selectedDayData = days.find((day) => day.day_number === activeDay);

  return (
    <div className="space-y-6">
      <Link
        to="/cohorts/$cohortId"
        params={{ cohortId }}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back to cohort
      </Link>

      <PageHeader
        title="Trainer Journey"
        subtitle={`${cohort.name} · Day ${currentDay} of 20 · ${roster.length} learners`}
        actions={
          <Button variant="outline" asChild>
            <Link to="/learners">Open learner profiles</Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Journey completion" value={`${overallCompletion}%`} hint="Completed elapsed learner-days" icon={<BookOpenCheck />} />
        <StatCard label="Recorded attendance" value={`${attendanceRate}%`} hint={`${attendedRows} of ${attendanceRows.length} recorded sessions attended`} icon={<Users />} />
        <StatCard label="Completed modules" value={completedModules} hint="Live Learning Lab total" icon={<Check />} />
        <StatCard label="Need attention" value={attentionCount} hint="Amber or red learners" tone={attentionCount ? "warning" : "success"} icon={<Clock3 />} />
      </div>

      <section className="panel overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-border p-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="stat-label">Cohort trajectory</span>
            <h2 className="mt-1 font-display text-xl font-bold">Day-by-day progress</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Select any day to review attendance, accepted activities, reflections, and the programme focus.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative block sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search learners"
                className="input-base pl-9"
              />
            </label>
            <Select value={riskFilter} onValueChange={setRiskFilter}>
              <SelectTrigger className="sm:w-40" aria-label="Filter by risk">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All RAG levels</SelectItem>
                <SelectItem value="green">On track</SelectItem>
                <SelectItem value="yellow">Watch</SelectItem>
                <SelectItem value="red">At risk</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="border-b border-border bg-secondary/40 px-5 py-3">
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
            {(Object.keys(STATUS_META) as JourneyStatus[]).map((status) => (
              <span key={status} className="inline-flex items-center gap-1.5">
                <span className={cn("size-3 rounded-sm border", STATUS_META[status].className)} />
                {STATUS_META[status].label}
              </span>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[1180px]">
            <div className="grid grid-cols-[240px_repeat(20,minmax(42px,1fr))] border-b border-border bg-card text-xs">
              <div className="sticky left-0 z-20 flex items-end bg-card px-5 py-3 font-semibold">Learner</div>
              {Array.from({ length: 20 }, (_, index) => index + 1).map((day) => (
                <Button
                  key={day}
                  type="button"
                  variant="ghost"
                  onClick={() => setSelectedDay(day)}
                  className={cn(
                    "h-12 min-w-0 rounded-none border-l border-border px-0 text-xs",
                    day === activeDay && "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
                  )}
                  aria-label={`Review day ${day}`}
                >
                  <span className="flex flex-col items-center leading-none">
                    <span className="text-[9px] font-medium opacity-70">DAY</span>
                    <span className="mt-1 tabular-nums">{day}</span>
                  </span>
                </Button>
              ))}
            </div>

            {filteredRoster.map((trainee) => {
              const score = byId.get(trainee.id);
              const level = (score?.level ?? trainee.risk_level) as RiskLevel;
              return (
                <div key={trainee.id} className="grid min-h-16 grid-cols-[240px_repeat(20,minmax(42px,1fr))] border-b border-border last:border-b-0 hover:bg-secondary/30">
                  <div className="sticky left-0 z-10 flex items-center justify-between gap-2 bg-card px-5 py-3">
                    <Link to="/learners/$traineeId" params={{ traineeId: trainee.id }} className="min-w-0">
                      <span className="block truncate text-sm font-semibold hover:text-primary">{trainee.full_name}</span>
                      <span className="mt-1 block text-[10px] text-muted-foreground">{trainee.learning_path ?? "OB"} · {trainee.onboarding_track ?? "VMA"}</span>
                    </Link>
                    <RiskBadge level={level} className="shrink-0 px-1.5 [&>span:not(:first-child)]:hidden" />
                  </div>
                  {Array.from({ length: 20 }, (_, index) => index + 1).map((day) => {
                    const status = statusFor(trainee.id, day);
                    const attendanceRow = attendance.find((row) => row.trainee_id === trainee.id && row.day_number === day);
                    const activityCount = new Set(cohortSubmissions.filter((row) => row.trainee_id === trainee.id && row.day_number === day && row.validation_status === "accepted").map((row) => row.workbook_id)).size;
                    const reflected = reflections.some((row) => row.trainee_id === trainee.id && row.day_number === day);
                    return (
                      <Button
                        key={day}
                        type="button"
                        variant="ghost"
                        onClick={() => setSelectedDay(day)}
                        title={`Day ${day}: ${STATUS_META[status].label} · Attendance ${attendanceRow?.status ?? "not recorded"} · ${activityCount} accepted activities${reflected ? " · reflection submitted" : ""}`}
                        className={cn("h-full min-h-16 min-w-0 rounded-none border-l border-border p-2", day === activeDay && "bg-primary-soft")}
                      >
                        <span className={cn("flex size-7 items-center justify-center rounded-full border", STATUS_META[status].className)}>
                          {status === "complete" ? <Check className="size-3.5" /> : status === "partial" ? <Minus className="size-3.5" /> : day}
                        </span>
                      </Button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
        {filteredRoster.length === 0 && <div className="p-8 text-center text-sm text-muted-foreground">No learners match these filters.</div>}
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.6fr)]">
        <div className="panel p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="stat-label">Day {activeDay}</span>
              <h2 className="mt-1 font-display text-lg font-bold">{selectedDayData?.learning_milestone ?? `Programme day ${activeDay}`}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{selectedDayData?.objective ?? "No cohort objective has been added for this day."}</p>
            </div>
            <span className="rounded-md bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary">
              {activeDay === currentDay ? "Current day" : activeDay < currentDay ? "Elapsed" : "Upcoming"}
            </span>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredRoster.map((trainee) => {
              const status = statusFor(trainee.id, activeDay);
              const attendanceRow = attendance.find((row) => row.trainee_id === trainee.id && row.day_number === activeDay);
              const activities = new Set(cohortSubmissions.filter((row) => row.trainee_id === trainee.id && row.day_number === activeDay && row.validation_status === "accepted").map((row) => row.workbook_id)).size;
              const reflection = reflections.find((row) => row.trainee_id === trainee.id && row.day_number === activeDay);
              const schedule = workbookScheduleForLearner(trainee.journey ?? "onboarding", trainee.onboarding_track ?? "VMA", activeDay, (trainee as { rematch_path?: string | null }).rematch_path);
              return (
                <article key={trainee.id} className="rounded-md border border-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <Link to="/learners/$traineeId" params={{ traineeId: trainee.id }} className="truncate text-sm font-semibold hover:text-primary">{trainee.full_name}</Link>
                    <span className={cn("shrink-0 rounded px-2 py-0.5 text-[10px] font-semibold", STATUS_META[status].className)}>{STATUS_META[status].label}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{schedule?.focus ?? selectedDayData?.learning_milestone ?? "Programme focus pending"}</p>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-[10px]">
                    <div><dt className="text-muted-foreground">Attendance</dt><dd className="mt-0.5 font-semibold capitalize">{attendanceRow?.status ?? "—"}</dd></div>
                    <div><dt className="text-muted-foreground">Activities</dt><dd className="mt-0.5 font-semibold">{activities}</dd></div>
                    <div><dt className="text-muted-foreground">Reflection</dt><dd className="mt-0.5 font-semibold">{reflection ? "Done" : "—"}</dd></div>
                  </dl>
                </article>
              );
            })}
          </div>
        </div>

        <aside className="panel p-5">
          <span className="stat-label">20-day structure</span>
          <h2 className="mt-1 font-display text-lg font-bold">Journey stages</h2>
          <ol className="mt-4 space-y-3">
            {PHASES.map((phase) => {
              const active = activeDay >= phase.start && activeDay <= phase.end;
              const done = currentDay > phase.end;
              return (
                <li key={phase.phase} className={cn("flex gap-3 rounded-md border p-3", active ? "border-primary bg-primary-soft" : "border-border")}>
                  <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold", done ? "bg-accent text-accent-foreground" : active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{done ? <Check className="size-3.5" /> : phase.phase}</span>
                  <div><p className="text-sm font-semibold">{phase.name}</p><p className="text-xs text-muted-foreground">{phase.days}</p></div>
                </li>
              );
            })}
          </ol>
        </aside>
      </section>
    </div>
  );
}