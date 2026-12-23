import { useLearningLab } from "@/lib/learning-lab";
import { useLiveAttendance } from "@/lib/use-live-attendance";

const STATUS_LABEL: Record<string, string> = {
  completed: "Completed",
  not_completed: "In progress",
  not_started: "Not started",
};

function Bar({ value }: { value: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
      <div
        className="h-full rounded-full bg-primary"
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

/**
 * Live Learning Lab course progress and shift attendance for one person.
 * Learners see their own record; trainers can pass a traineeId.
 */
export function LearningLabPanel({
  traineeId,
  title = "Learning Lab progress",
}: {
  traineeId?: string;
  title?: string;
}) {
  useLiveAttendance();
  const { data, isLoading, isError, error } = useLearningLab(traineeId);
  const learner = data?.learners[0];

  return (
    <section className="panel space-y-3 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        {learner && (
          <span className="text-xs text-muted-foreground">
            {learner.coursesCompleted} completed · {learner.averageProgressPct}% average
          </span>
        )}
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Loading course records…</p>}

      {isError && (
        <p className="text-sm text-muted-foreground">
          {error instanceof Error
            ? error.message
            : "Course records are unavailable right now. Please try again."}
        </p>
      )}

      {!isLoading && !isError && !learner && (
        <p className="text-sm text-muted-foreground">
          No Learning Lab record is linked to this email address yet.
        </p>
      )}

      {learner && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Courses started" value={String(learner.courses.filter((c) => c.progressPct > 0).length)} />
            <Stat label="Courses completed" value={String(learner.coursesCompleted)} />
            <Stat
              label="Days attended"
              value={data?.attendanceAvailable ? String(learner.attendedDays) : "—"}
              hint={
                data?.attendanceAvailable
                  ? learner.lastAttendedOn
                    ? `Last on ${learner.lastAttendedOn}`
                    : "Last 30 days"
                  : "Not available yet"
              }
            />
          </div>

          {data?.attendanceSource === "app-activity" && (
            <p className="rounded-md bg-secondary p-3 text-xs text-muted-foreground">
              Sprout timekeeping is not available right now, so "Days attended" counts the days this
              learner opened Doer GO, not Sprout clock-ins.
            </p>
          )}

          {!data?.attendanceAvailable && data?.attendanceSource !== "app-activity" && data?.attendanceNote && (
            <p className="rounded-md bg-secondary p-3 text-xs text-muted-foreground">
              {data.attendanceNote}
            </p>
          )}

          {learner.courses.length === 0 ? (
            <p className="text-sm text-muted-foreground">No courses enrolled yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {learner.courses.slice(0, 12).map((course) => (
                <li key={course.courseId} className="space-y-1.5 py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-medium">{course.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {STATUS_LABEL[course.status] ?? course.status} · {course.progressPct}%
                    </span>
                  </div>
                  <Bar value={course.progressPct} />
                  <div className="text-xs text-muted-foreground">
                    {course.completedUnits}/{course.totalUnits} lessons
                    {course.averageScorePct != null && ` · score ${course.averageScorePct}%`}
                    {course.minutesOnCourse > 0 && ` · ${course.minutesOnCourse} min`}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <div className="stat-label">{label}</div>
      <div className="font-display text-lg font-bold tabular-nums">{value}</div>
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}
