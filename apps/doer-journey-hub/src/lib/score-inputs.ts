/**
 * Turns the real data feeds into health-score inputs: Sprout shift logs for
 * attendance and Learning Lab enrollments for course completion. Shared by the
 * live browser scores and the server recalculation so both agree.
 */
import type { AttendanceRow, LearningRow } from "./ews";
import { weekdaysBetween } from "./cohort-day";
import workbook from "@/data/workbook-content.json";

/** Attendance is judged on recent shifts, not the whole tenure. */
export const SCORE_ATTENDANCE_WINDOW_DAYS = 28;
/** A course still incomplete this long after enrollment counts as behind. */
export const COURSE_GRACE_DAYS = 14;

const CLOCKED_IN = /^(present|logged in|on time|late|in)\b|\d{1,2}:\d{2}\s?[AP]M/i;
const NO_SHOW = /^(no logs?|absent|awol|no show)\b/i;

function isoDaysAgo(today: string, days: number) {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/**
 * Days that were real shifts for the roster: at least half of everyone logged
 * clocked in. Holidays, today's not-yet-worked shift and days Sprout hasn't
 * finished syncing show "No logs" for nearly everyone and must not read as
 * individual absences.
 */
export function rosterShiftDays(allDays: { date: string; loginStatus: string | null }[]): Set<string> {
  const tally = new Map<string, { clocked: number; total: number }>();
  for (const d of allDays) {
    const row = tally.get(d.date) ?? { clocked: 0, total: 0 };
    row.total += 1;
    if (CLOCKED_IN.test((d.loginStatus ?? "").trim())) row.clocked += 1;
    tally.set(d.date, row);
  }
  return new Set([...tally].filter(([, row]) => row.clocked * 2 >= row.total).map(([date]) => date));
}

/**
 * One row per roster shift day in the window: a clock-in time is present,
 * "No logs" is absent, and rest days or leave are left out.
 */
export function sproutAttendanceRows(
  days: { date: string; loginStatus: string | null }[],
  startIso: string | null | undefined,
  today: string,
  shiftDays: Set<string>,
): AttendanceRow[] {
  const windowStart = isoDaysAgo(today, SCORE_ATTENDANCE_WINDOW_DAYS);
  const from = startIso && startIso > windowStart ? startIso : windowStart;
  return days
    .filter((d) => d.date >= from && d.date <= today && shiftDays.has(d.date))
    .map((d) => {
      const login = (d.loginStatus ?? "").trim();
      if (CLOCKED_IN.test(login)) return { date: d.date, status: "present" };
      if (NO_SHOW.test(login)) return { date: d.date, status: "absent" };
      return null;
    })
    .filter((d): d is { date: string; status: string } => d !== null)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d, index) => ({
      day_number: index + 1,
      status: d.status,
      zoom_minutes: 0,
      camera_on: true,
      participated: true,
    }));
}

/** Completed courses are on time; an open course is expected done once its grace period passes. */
export function learningLabRows(
  courses: {
    title: string;
    status: string;
    progressPct: number;
    enrolledAt: string | null;
    completedAt: string | null;
  }[],
  today: string,
): LearningRow[] {
  const graceCutoff = isoDaysAgo(today, COURSE_GRACE_DAYS);
  return courses.map((course) => {
    const status = course.status.trim().toLowerCase().replace(/[\s-]+/g, "_");
    const complete = status === "completed" || status === "complete" || course.progressPct >= 100;
    const enrolledOn = course.enrolledAt?.slice(0, 10) ?? null;
    const overdue = !complete && enrolledOn !== null && enrolledOn <= graceCutoff;
    return {
      module_name: course.title,
      completion_pct: complete ? 100 : course.progressPct,
      expected_pct: complete || overdue ? 100 : course.progressPct,
      last_activity_on: (course.completedAt ?? course.enrolledAt ?? today).slice(0, 10),
    };
  });
}

/** Workbook activities the score expects by a given workbook day. */
function activitiesThroughDay(day: number) {
  return new Set([
    ...workbook.boosters.filter((row) => row.day <= day).map((row) => row.id),
    ...workbook.questions
      .filter((row) => row.day <= day && (row.type === "Knowledge check" || row.type === "Application"))
      .map((row) => row.id),
    ...workbook.challenges.filter((row) => row.day !== null && row.day <= day).map((row) => row.id),
  ]).size;
}

/**
 * Workbook engagement counted from the Doer's first day in Doer GO (or their
 * training start, if later), so days before they had the app aren't held
 * against them. A Doer who has never used Doer GO gets no engagement signal.
 */
export function workbookEngagement(
  firstDay: string | null | undefined,
  startIso: string | null | undefined,
  submissions: { workbook_id: string; validation_status: string; completed_on: string | null }[],
  today: string,
): { validatedActivities: number; assignedActivities: number; inactiveExpectedDays: number } {
  if (!firstDay) return { validatedActivities: 0, assignedActivities: 0, inactiveExpectedDays: 0 };
  const from = startIso && startIso > firstDay ? startIso : firstDay;
  const expectedDays = Math.max(1, Math.min(20, weekdaysBetween(from, today)));
  const assignedActivities = activitiesThroughDay(expectedDays);
  const accepted = submissions.filter(
    (row) => row.validation_status === "accepted" && (row.completed_on ?? "").slice(0, 10) >= from,
  );
  const validatedActivities = Math.min(assignedActivities, new Set(accepted.map((row) => row.workbook_id)).size);
  const lastAccepted = accepted.map((row) => (row.completed_on ?? "").slice(0, 10)).sort().at(-1);
  // Weekdays since the last accepted answer, not counting that day itself.
  const inactiveExpectedDays = lastAccepted
    ? Math.max(0, weekdaysBetween(lastAccepted, today) - 1)
    : weekdaysBetween(from, today);
  return { validatedActivities, assignedActivities, inactiveExpectedDays };
}
