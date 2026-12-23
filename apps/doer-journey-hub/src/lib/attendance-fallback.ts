/**
 * Fallback attendance signal for when Sprout timekeeping cannot be read.
 * Each day is derived from whether the learner opened Doer GO, bucketed on the
 * Philippine calendar Sprout uses.
 */

export type ActivityEventRow = {
  trainee_id: string;
  occurred_at: string;
};

export type AttendanceDayRow = {
  email: string;
  date: string;
  loginStatus: string | null;
  logoutStatus: string | null;
};

/** The login status value that marks a day as an app open rather than a Sprout clock-in. */
export const APP_OPEN_STATUS = "Opened app";

/** Manila calendar day (YYYY-MM-DD) for an instant. */
export function manilaDay(occurredAt: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(occurredAt));
}

/**
 * One attendance day per learner per Manila day on which they opened the app.
 * Future days are never produced, so pending schedules cannot pass as opens.
 */
export function buildAppOpenDays(
  events: ActivityEventRow[],
  emailById: Map<string, string>,
  today: string,
): AttendanceDayRow[] {
  const openDays = new Map<string, Set<string>>();
  for (const event of events) {
    const email = emailById.get(event.trainee_id);
    if (!email) continue;
    const day = manilaDay(event.occurred_at);
    if (day > today) continue;
    let days = openDays.get(email);
    if (!days) {
      days = new Set();
      openDays.set(email, days);
    }
    days.add(day);
  }
  const rows: AttendanceDayRow[] = [];
  for (const [email, days] of openDays) {
    for (const day of days) {
      rows.push({ email, date: day, loginStatus: APP_OPEN_STATUS, logoutStatus: null });
    }
  }
  return rows;
}
