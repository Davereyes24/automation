/**
 * Streak = consecutive weekdays with a check-in. Saturdays and Sundays are
 * skipped: they never add to a streak and never break it.
 */
export function weekdayStreak(dates: Iterable<string>, today: string): number {
  const set = new Set(dates);
  const cursor = new Date(`${today}T00:00:00Z`);
  const isWeekend = () => cursor.getUTCDay() === 0 || cursor.getUTCDay() === 6;
  const back = () => cursor.setUTCDate(cursor.getUTCDate() - 1);
  // Starting on a weekend: step back to Friday (a weekend check-in still counts as bonus-free).
  while (isWeekend()) back();
  let streak = 0;
  // Today not checked in yet does not break the streak; start from the previous weekday.
  if (!set.has(cursor.toISOString().slice(0, 10)) && cursor.toISOString().slice(0, 10) === today) {
    back();
    while (isWeekend()) back();
  }
  while (set.has(cursor.toISOString().slice(0, 10))) {
    streak++;
    back();
    while (isWeekend()) back();
  }
  return streak;
}
