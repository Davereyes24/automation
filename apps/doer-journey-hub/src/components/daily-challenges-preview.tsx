import { AlfredHelp } from "@/components/alfred-help";
import { Link } from "@tanstack/react-router";
import { Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { workbookChallengesForDay } from "@/lib/workbook";
import { useWorkbookSubmissions } from "@/lib/workbook-activities";

export function DailyChallengesPreview({ traineeId, dayNumber }: { traineeId: string | undefined; dayNumber: number }) {
  const { data: submissions = [] } = useWorkbookSubmissions(traineeId);
  const challenges = workbookChallengesForDay(dayNumber);

  if (challenges.length === 0) return null;

  return (
    <section className="card-soft rounded-xl p-4 lg:p-6" aria-labelledby="daily-challenges-title">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase text-primary">Community</p>
          <h2 id="daily-challenges-title" className="font-display text-base font-bold lg:text-xl">
            Today’s mini challenges<AlfredHelp title="Today’s mini challenges">These challenges reinforce today’s learning. Start opens Community, where you can read the full prompt and submit your response.</AlfredHelp>
          </h2>
        </div>
        <Sparkles className="size-5 text-primary" aria-hidden="true" />
      </div>

      <div className="space-y-2">
        {challenges.map((challenge, index) => {
          const completed = submissions.some(
            (submission) => submission.workbook_id === challenge.id && submission.validation_status === "accepted",
          );

          return (
            <div
              key={challenge.id}
              className="flex min-h-16 items-center gap-3 rounded-lg border border-border px-3 py-3"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                {completed ? <Check className="size-3.5" aria-hidden="true" /> : index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-xs font-bold lg:text-sm">{challenge.title}</p>
                <p className="line-clamp-2 break-words text-xs text-muted-foreground">{challenge.focus} · +5 XP</p>
              </div>
              <Button asChild size="sm" variant={completed ? "ghost" : "outline"}>
                <Link to="/community">{completed ? "View" : "Start"}</Link>
              </Button>
            </div>
          );
        })}
      </div>
    </section>
  );
}