import { resolveTrainingPath } from "@/lib/training-paths";

/** Weekdays from one ISO date to another, both inclusive (Saturday/Sunday are not training days). */
export function weekdaysBetween(fromIso: string, toIso: string): number {
  const cursor = new Date(`${fromIso}T00:00:00Z`);
  const end = new Date(`${toIso}T00:00:00Z`);
  let count = 0;
  while (cursor <= end) {
    const dow = cursor.getUTCDay();
    if (dow !== 0 && dow !== 6) count++;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return count;
}

/** Training days elapsed since start, counting weekdays only. */
function weekdaysSince(startIso: string, now = new Date()): number {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (new Date(`${startIso}T00:00:00Z`) > today) return 0;
  return Math.max(1, weekdaysBetween(startIso, today.toISOString().slice(0, 10)));
}

type DayLearner = { training_start_date?: string | null; learning_path?: string | null; journey?: string | null; onboarding_track?: string | null } | null | undefined;

/**
 * The learner's current programme day. Uses the learner's own training start
 * date (from Keap/trainer) before the cohort start, skips weekends, and caps at
 * the length of their assigned path (DU = 40 sessions x 2 days = 80 days).
 */
export function effectiveCohortDay(
  cohort: { current_day: number; start_date: string } | null | undefined,
  learner?: DayLearner,
): number {
  const path = learner ? resolveTrainingPath(learner) : null;
  const max = path ? (path.kind === "DU" ? path.totalDays * 2 : Math.max(1, path.totalDays)) : 20;
  const start = learner?.training_start_date || cohort?.start_date;
  if (start) {
    const elapsed = weekdaysSince(start);
    if (elapsed >= 1) return Math.min(max, elapsed);
  }
  return Math.max(1, Math.min(max, cohort?.current_day ?? 1));
}
