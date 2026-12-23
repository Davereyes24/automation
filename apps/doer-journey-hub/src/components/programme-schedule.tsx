import { AlfredHelp } from "@/components/alfred-help";
import { useState } from "react";
import { Check, Lock } from "lucide-react";
import { resolveTrainingPath } from "@/lib/training-paths";
import { DU_MODULES, type LearningPath } from "@/lib/curriculum";
import { isLearningLabCourseComplete, type LearningLabSnapshot } from "@/lib/learning-lab";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";



type LiveCourse = LearningLabSnapshot["learners"][number]["courses"][number];
type ScheduleRow = {
  key: string;
  label: string;
  focus: string;
  position: number;
  url?: string | undefined;
  status?: string;
  progressPct?: number;
  enrolledAt?: string | null;
  completedAt?: string | null;
};

const STAGE_NAMES = ["Foundations", "Founder Operations", "Growth Skills", "Founder Ready"];

export function ProgrammeSchedule({
  journey,
  onboardingTrack,
  rematchPath,
  dayNumber,
  learningPath = "OB",
  liveCourses,
  liveLoading = false,
  full = false,
  onOpenCurrent,
}: {
  journey: string;
  onboardingTrack: string;
  rematchPath?: string | null | undefined;
  dayNumber: number;
  learningPath?: LearningPath;
  liveCourses?: LiveCourse[];
  liveLoading?: boolean;
  full?: boolean;
  onOpenCurrent?: ((row: { title: string; position: number; url?: string }) => void) | undefined;
}) {
  const [showCompleted, setShowCompleted] = useState(false);
  const isDu = learningPath === "DU";
  // Onboarding learners always follow their OB day-by-day schedule, never the
  // Learning Lab course list (that belongs to the Doers University path).
  const hasLiveProgramme = isDu && Boolean(liveCourses?.length);
  // DU sheet: 40 sessions in order, 2 days each (Doer GO > DU schedule).
  const duSession = Math.min(DU_MODULES.length, Math.max(1, Math.ceil(dayNumber / 2)));

  let heading: string;
  let rows: ScheduleRow[];
  let current: ScheduleRow | undefined;
  let currentLabel: string;

  if (hasLiveProgramme) {
    heading = isDu ? "Doers University" : "Learning Lab programme";
    // Keep only Doers University curriculum courses and show them in the
    // published module order, so learners never see unrelated courses.
    const curriculumIndex = (course: LiveCourse) =>
      DU_MODULES.findIndex(
        (module) =>
          module.url.includes(`courseid=${course.slug}`) ||
          module.title.trim().toLowerCase() === course.title.trim().toLowerCase(),
      );
    const seenTitles = new Set<string>();
    const orderedCourses = (liveCourses ?? [])
      .map((course) => ({ course, order: curriculumIndex(course) }))
      .filter((entry) => entry.order >= 0)
      .sort((a, b) => a.order - b.order)
      .filter((entry) => {
        const title = entry.course.title.trim().toLowerCase();
        if (seenTitles.has(title)) return false;
        seenTitles.add(title);
        return true;
      })
      .map((entry) => entry.course);

    rows = orderedCourses.map((course, index) => ({
      key: course.courseId,
      label: course.enrolledAt ? formatProgrammeDate(course.enrolledAt) : "Date pending",
      focus: course.title,
      position: index + 1,
      url: DU_MODULES.find((module) => module.url.includes(`courseid=${course.slug}`))?.url,
      status: course.status,
      progressPct: course.progressPct,
      enrolledAt: course.enrolledAt,
      completedAt: course.completedAt,
    }));
    const activeLiveIndex = orderedCourses.findIndex((course) => !isLearningLabCourseComplete(course));
    const livePosition = activeLiveIndex >= 0 ? activeLiveIndex + 1 : rows.length;
    currentLabel = "Current session";
    current = rows[Math.max(0, livePosition - 1)];
  } else if (isDu) {
    heading = "Doers University";
    rows = DU_MODULES.map((module) => ({
          key: `du-${module.order}`,
          label: `Week ${module.week} · Days ${(module.order - 1) * module.durationDays + 1}–${module.order * module.durationDays}`,
          focus: module.title,
          position: module.order,
          url: module.url,
        }));
    currentLabel = `Day ${dayNumber} · Today`;
    current = rows.find((row) => row.position === duSession);
  } else {
    const trainingPath = resolveTrainingPath({ journey, onboarding_track: onboardingTrack, rematch_path: rematchPath });
    heading = trainingPath.shortLabel;
    rows = trainingPath.days.map((row) => ({
      key: `${trainingPath.key}-${row.day}`,
      label: `Day ${row.day}`,
      focus: row.focus,
      position: row.day,
    }));
    const today = trainingPath.days.find((row) => row.day === dayNumber);
    currentLabel = `Day ${dayNumber} · Today`;
    current = today ? { key: "today", label: currentLabel, focus: today.focus, position: dayNumber } : undefined;
  }

  const activePosition = hasLiveProgramme ? current?.position ?? 1 : isDu ? duSession : dayNumber;
  const uniqueRows = isDu
    ? rows.filter((row, index) => index === rows.findIndex((candidate) => candidate.focus === row.focus))
    : rows;
  const currentIndex = Math.max(0, uniqueRows.findIndex((row) => row.position >= activePosition));
  const completedCount = hasLiveProgramme
    ? uniqueRows.filter((row) => {
        const course = (liveCourses ?? []).find((candidate) => candidate.courseId === row.key);
        return course ? isLearningLabCourseComplete(course) : false;
      }).length
    : uniqueRows.filter((row) => row.position < activePosition).length;
  const programmeLength = uniqueRows.length;
  const progress = programmeLength ? Math.round((completedCount / programmeLength) * 100) : 0;
  const stageSize = Math.max(1, Math.ceil(uniqueRows.length / 4));
  const stages = Array.from({ length: 4 }, (_, index) => ({
    name: STAGE_NAMES[index] ?? `Stage ${index + 1}`,
    rows: uniqueRows.slice(index * stageSize, Math.min((index + 1) * stageSize, uniqueRows.length)),
    rangeStart: index * stageSize + 1,
    rangeEnd: Math.min((index + 1) * stageSize, programmeLength),
  })).filter((stage) => isDu || stage.rows.length > 0);
  const activeStageIndex = Math.max(0, Math.min(stages.length - 1, Math.floor(currentIndex / stageSize)));
  const unitLabel = isDu ? "modules" : "days";
  const activeStage = stages[activeStageIndex];
  const activeStageCompletedRows = activeStage?.rows.filter((row) => {
    const course = (liveCourses ?? []).find((candidate) => candidate.courseId === row.key);
    return hasLiveProgramme ? Boolean(course && isLearningLabCourseComplete(course)) : row.position < activePosition;
  }) ?? [];
  const activeRow = activeStage?.rows.find((row) => {
    const course = (liveCourses ?? []).find((candidate) => candidate.courseId === row.key);
    return hasLiveProgramme ? Boolean(course && !isLearningLabCourseComplete(course)) : row.position === activePosition;
  }) ?? activeStage?.rows[activeStage.rows.length - 1];
  const activeRowIndex = activeStage?.rows.findIndex((row) => row.key === activeRow?.key) ?? -1;
  const followingDuModule = activeRow
    ? DU_MODULES.find((module) => module.order === activeRow.position + 1)
    : undefined;
  const nextRow = activeStage && activeRow && activeRowIndex >= 0
    ? activeStage.rows[activeRowIndex + 1] ?? (isDu
      ? followingDuModule
        ? {
            key: `du-next-${activeRow.position + 1}`,
            label: `Module ${activeRow.position + 1}`,
            focus: followingDuModule.title,
            position: activeRow.position + 1,
          }
        : undefined
      : undefined)
    : undefined;

  return (
    <section
      className={cn("mx-auto w-full", !full && "max-w-[698px]", full && "lg:py-1")}
      aria-labelledby="programme-schedule-title"
    >
      <div className="mb-2.5 lg:mb-4">
        <h2 id="programme-schedule-title" className="font-display text-[25px] font-extrabold leading-none lg:text-[32px]">
          My Journey<AlfredHelp title="My Journey">Follow your assigned training path and current session. Doers University uses your Learning Lab progress when available; other paths follow your programme day. If the path looks wrong, ask your trainer.</AlfredHelp>
        </h2>
        <p className="mt-1 text-[11px] text-muted-foreground lg:text-[13px]">
          {completedCount} of {programmeLength} {unitLabel} complete
        </p>
        {liveLoading && <p className="mt-1 text-xs text-muted-foreground">Loading your Learning Lab programme…</p>}
        <div className="mt-3 h-[7px] overflow-hidden rounded-full bg-card shadow-sm">
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      </div>
      <div className="space-y-2.5 lg:space-y-3">
        {activeStage && (
          <section className="rounded-[11px] bg-card px-[13px] py-[15px] shadow-panel lg:px-5 lg:py-5">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <h3 className="truncate text-[13px] font-bold lg:text-[16px]">
                Stage {activeStageIndex + 1} - {activeStage.name}
              </h3>
              <span className="shrink-0 rounded-sm bg-accent px-2 py-1 text-[8px] font-bold uppercase text-accent-foreground lg:text-[9px]">
                 {isDu ? "Modules" : "Days"} {activeStage.rangeStart}-{activeStage.rangeEnd}
              </span>
            </div>

            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowCompleted((value) => !value)}
              aria-expanded={showCompleted}
              className="mt-3 grid h-9 w-full grid-cols-[auto_minmax(0,1fr)_auto] rounded-lg bg-accent-soft px-2.5 text-accent-foreground hover:bg-accent-soft lg:h-10"
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent">
                <Check className="size-3" aria-hidden />
              </span>
              <span className="min-w-0 truncate text-left text-[10px] font-semibold lg:text-xs">
                {activeStageCompletedRows.length} {activeStageCompletedRows.length === 1 ? unitLabel.slice(0, -1) : unitLabel} completed
              </span>
              <span className="text-[9px] font-semibold text-primary lg:text-[10px]">{showCompleted ? "Hide" : "Show"}</span>
            </Button>

            {showCompleted && activeStageCompletedRows.length > 0 && (
              <ol className="mt-2 space-y-1.5">
                {activeStageCompletedRows.map((row) => (
                  <li key={row.key} className="grid min-h-9 grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5 rounded-lg bg-accent-soft px-2.5 py-2">
                    <span className="flex size-5 items-center justify-center rounded-full bg-accent text-accent-foreground"><Check className="size-3" /></span>
                    <span className="truncate text-[10px] font-medium lg:text-xs">{row.focus}</span>
                  </li>
                ))}
              </ol>
            )}

            {activeRow && (
              <div className="relative mt-6">
                <span className="absolute -top-4 left-5 h-4 border-l border-border" aria-hidden />
                <div className="min-h-24 rounded-[10px] border border-primary bg-card px-2.5 py-3 shadow-lift lg:min-h-28 lg:px-4 lg:py-4">
                  <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2.5">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground lg:size-6 lg:text-[10px]">{activeRow.position}</span>
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-bold lg:text-[14px]">{activeRow.focus}</p>
                      <p className="mt-1 text-[9px] text-muted-foreground lg:text-[11px]">
                        {hasLiveProgramme ? `${currentLabel} · ${activeRow.progressPct ?? 0}% complete` : currentLabel}
                      </p>
                    </div>
                  </div>
                  {(activeRow.url || onOpenCurrent) && (
                    onOpenCurrent ? (
                      <Button
                        type="button"
                        size="sm"
                        className="mt-3 h-7 rounded-full bg-accent px-4 text-[11px] text-accent-foreground hover:bg-accent/90 lg:h-8 lg:text-xs"
                        onClick={() => onOpenCurrent({
                          title: activeRow.focus,
                          position: activeRow.position,
                          ...(activeRow.url ? { url: activeRow.url } : {}),
                        })}
                      >
                        Open {isDu ? "Module" : "Day"} {activeRow.position}
                      </Button>
                    ) : (
                      <Button asChild size="sm" className="mt-3 h-7 rounded-full bg-accent px-4 text-[11px] text-accent-foreground hover:bg-accent/90 lg:h-8 lg:text-xs">
                        <a href={activeRow.url} target="_blank" rel="noreferrer">Open {isDu ? "Module" : "Day"} {activeRow.position}</a>
                      </Button>
                    )
                  )}
                </div>
                <span className="absolute -bottom-4 left-5 h-4 border-l border-border" aria-hidden />
              </div>
            )}

            {nextRow && (
              <div className="mt-6 grid min-h-9 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[10px] border border-dashed border-border px-2.5 py-2">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[9px] font-bold text-muted-foreground">{nextRow.position}</span>
                <span className="min-w-0 truncate text-[11px] text-muted-foreground lg:text-[12px]">{nextRow.focus}</span>
                <span className="text-[9px] text-muted-foreground">Locked</span>
              </div>
            )}
          </section>
        )}

        {stages.map((stage, stageIndex) => {
          if (stageIndex === activeStageIndex) return null;
          const complete = stageIndex < activeStageIndex;
          return (
            <section key={stage.name} className="grid min-h-[54px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[11px] border border-border bg-card px-[13px] py-2.5 lg:min-h-16 lg:px-5 lg:py-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex size-4 shrink-0 items-center justify-center text-muted-foreground/70">
                  {complete ? <Check className="size-3.5" aria-hidden /> : <Lock className="size-3.5" aria-hidden />}
                </span>
                <div className="min-w-0 text-muted-foreground">
                  <h3 className="truncate text-[11px] font-bold lg:text-[13px]">Stage {stageIndex + 1} - {stage.name}</h3>
                   <p className="mt-0.5 text-[9px] lg:text-[10px]">{isDu ? "Modules" : "Days"} {stage.rangeStart}-{stage.rangeEnd}</p>
                </div>
              </div>
              <span className="shrink-0 text-[9px] text-muted-foreground lg:text-[10px]">
                {complete ? "Complete" : stageIndex === activeStageIndex + 1 ? `Unlocks after Stage ${activeStageIndex + 1}` : "Locked"}
              </span>
            </section>
          );
        })}
      </div>
    </section>
  );
}

function formatProgrammeDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}
