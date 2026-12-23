import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { PULSE, todayIso, useAllQuizAttempts, type PulseKey } from "@/lib/learner";
import type { Trainee } from "@/lib/data";

type CheckinRow = { trainee_id: string; checkin_date: string; energy_level: string };

const LOW_ENERGY = new Set(["tired", "overwhelmed"]);

/** Maps reported energy + quiz participation to a Green / Amber / Red status. */
export function ewsStatus(input: {
  recentEnergy: string[];
  quizzesThisWeek: number;
  checkedInToday: boolean;
}): { pulse: PulseKey; reason: string } {
  const low = input.recentEnergy.filter((e) => LOW_ENERGY.has(e)).length;
  const overwhelmed = input.recentEnergy.filter((e) => e === "overwhelmed").length;

  if (overwhelmed >= 2 || (low >= 3 && input.quizzesThisWeek === 0)) {
    return { pulse: "intervention", reason: "Low energy repeatedly and no quiz activity" };
  }
  if (low >= 2) return { pulse: "attention", reason: "Reported low energy more than once" };
  if (input.quizzesThisWeek === 0)
    return { pulse: "attention", reason: "No quizzes attempted yet" };
  if (!input.checkedInToday) return { pulse: "attention", reason: "Has not checked in today" };
  return { pulse: "on_track", reason: "Checking in and taking quizzes" };
}

export function EwsTable({
  learners,
  checkins,
  cohortName,
}: {
  learners: Trainee[];
  checkins: CheckinRow[];
  cohortName: (id: string) => string;
}) {
  const { data: attempts = [] } = useAllQuizAttempts();
  const today = todayIso();

  const rows = useMemo(() => {
    return learners
      .map((t) => {
        const mine = checkins.filter((c) => c.trainee_id === t.id).slice(0, 7);
        const quizzes = attempts.filter((a) => a.trainee_id === t.id).length;
        const status = ewsStatus({
          recentEnergy: mine.map((c) => c.energy_level),
          quizzesThisWeek: quizzes,
          checkedInToday: mine.some((c) => c.checkin_date === today),
        });
        return {
          trainee: t,
          latestEnergy: mine[0]?.energy_level ?? "—",
          quizzes,
          correct: attempts.filter((a) => a.trainee_id === t.id && a.is_correct).length,
          ...status,
        };
      })
      .sort((a, b) => {
        const rank = { intervention: 0, attention: 1, on_track: 2 } as const;
        return rank[a.pulse] - rank[b.pulse];
      });
  }, [learners, checkins, attempts, today]);

  if (rows.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold">Early Warning System</h2>
      <div className="panel overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2 font-medium">Trainee</th>
              <th className="px-4 py-2 font-medium">Cohort</th>
              <th className="px-4 py-2 font-medium">Latest energy</th>
              <th className="px-4 py-2 font-medium">Quizzes</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2 font-medium">Why</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.trainee.id}>
                <td className="px-4 py-2 font-medium">
                  <Link to="/learners/$traineeId" params={{ traineeId: r.trainee.id }}>
                    {r.trainee.full_name}
                  </Link>
                </td>
                <td className="px-4 py-2 text-muted-foreground">
                  {cohortName(r.trainee.cohort_id)}
                </td>
                <td className="px-4 py-2 capitalize">{r.latestEnergy}</td>
                <td className="px-4 py-2">
                  {r.quizzes} taken · {r.correct} correct
                </td>
                <td className="whitespace-nowrap px-4 py-2">
                  {PULSE[r.pulse].dot} {PULSE[r.pulse].label}
                </td>
                <td className="px-4 py-2 text-muted-foreground">{r.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
