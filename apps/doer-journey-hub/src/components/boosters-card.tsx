import { AlfredHelp } from "@/components/alfred-help";
import { BoosterList, type MeasurableBooster } from "@/components/booster-list";
import { LearnerEmpty } from "@/components/learner-ui";
import { workbookBoostersForDay } from "@/lib/workbook";
import { useWorkbookSubmissions } from "@/lib/workbook-activities";
import { todayIso } from "@/lib/learner";

export function BoostersCard({ traineeId, dayNumber, doneIds }: { traineeId?: string | undefined; dayNumber: number; doneIds: Set<string> }) {
  const habits = workbookBoostersForDay(dayNumber) as MeasurableBooster[];
  const { data: submissions = [] } = useWorkbookSubmissions(traineeId);
  const today = todayIso();
  const done = habits.filter(
    (h) =>
      doneIds.has(h.id) ||
      submissions.some((s) => s.workbook_id === h.id && s.completed_on === today && s.validation_status === "accepted"),
  ).length;
  return (
    <section className="card-soft rounded-[11px] p-4 lg:p-6" aria-labelledby="boosters-title">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h2 id="boosters-title" className="font-display text-base font-extrabold lg:text-xl">Today’s boosters<AlfredHelp title="Today’s boosters">Complete each of today’s three habits, then describe what you actually did. An accepted response earns 5 XP once per booster today; just opening it doesn’t count.</AlfredHelp></h2>
        <span className="text-xs font-semibold text-muted-foreground">{done} of {habits.length} done · +5 XP each</span>
      </div>
      {habits.length ? <BoosterList boosters={habits} doneIds={doneIds} traineeId={traineeId} dayNumber={dayNumber} /> : <LearnerEmpty message="Your boosters for today are on the way." />}
    </section>
  );
}
