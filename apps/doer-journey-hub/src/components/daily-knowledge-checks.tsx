import { useState } from "react";
import { BookCheck, Check, Clock3, MessageSquareText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { checkSubmissionQuality, MIN_SUBMISSION_WORDS } from "@/lib/submission-quality";
import { WORKBOOK_QUESTION_LABELS, workbookQuestionsForDay, type WorkbookQuestion } from "@/lib/workbook";
import { useSubmitWorkbookActivity, useWorkbookSubmissions } from "@/lib/workbook-activities";
import { todayIso } from "@/lib/learner";
import { cn } from "@/lib/utils";
import { AlfredGuide } from "@/components/alfred-guide";

const TYPE_ICONS = {
  "Knowledge check": BookCheck,
  Scenario: MessageSquareText,
  Application: Check,
} as const;

export function DailyKnowledgeChecks({ traineeId, dayNumber }: { traineeId?: string | undefined; dayNumber: number }) {
  const questions = workbookQuestionsForDay(dayNumber);
  const { data: submissions = [] } = useWorkbookSubmissions(traineeId);
  const submit = useSubmitWorkbookActivity();
  const [active, setActive] = useState<WorkbookQuestion | null>(null);
  const [response, setResponse] = useState("");
  const [alfredFeedback, setAlfredFeedback] = useState("");
  const today = todayIso();

  if (questions.length === 0) return null;

  const acceptedCount = questions.filter((question) => submissions.some((item) =>
    item.workbook_id === question.id && item.completed_on === today && item.validation_status === "accepted",
  )).length;

  return (
    <section className="card-soft p-5" aria-labelledby="daily-checks-title">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <p className="stat-label">CFU and pop quizzes</p>
          <h2 id="daily-checks-title" className="font-display text-lg font-bold">Today’s knowledge checks</h2>
          <p className="mt-1 text-sm text-muted-foreground">Complete each short response using what you learned today.</p>
        </div>
        <span className="xp-pill shrink-0">{acceptedCount}/{questions.length} done</span>
      </div>

      {alfredFeedback && <AlfredGuide compact className="mb-4">{alfredFeedback}</AlfredGuide>}

      <div className="grid gap-3 xl:grid-cols-3">
        {questions.map((question) => {
          const accepted = submissions.find((item) => item.workbook_id === question.id && item.completed_on === today && item.validation_status === "accepted");
          const followup = submissions.find((item) => item.workbook_id === question.id && item.completed_on === today && item.validation_status !== "accepted");
          const Icon = TYPE_ICONS[question.type as keyof typeof TYPE_ICONS] ?? BookCheck;
          const open = active?.id === question.id;
          return (
            <article key={question.id} className={cn("rounded-lg border p-4", open && "xl:col-span-3", accepted ? "border-primary bg-primary-soft" : "border-border")}>
              <div className="flex items-start justify-between gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-primary"><Icon className="size-4" /></span>
                <span className="xp-pill shrink-0">+5 XP</span>
              </div>
              <p className="mt-3 stat-label text-primary">{WORKBOOK_QUESTION_LABELS[question.type] ?? question.type}</p>
              <h3 className="mt-1 text-sm font-bold">{question.topic}</h3>
              <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><Clock3 className="size-3.5" /> {question.minutes} min</div>

              {accepted ? (
                <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-primary"><Check className="size-4" /> Accepted today</p>
              ) : open ? (
                <div className="mt-4 space-y-3 border-t border-border pt-4 xl:col-span-3">
                  <p className="text-sm font-semibold">{question.question}</p>
                  <textarea
                    className="input-base min-h-28"
                    value={response}
                    onChange={(event) => setResponse(event.target.value)}
                    placeholder={`Answer in your own words using at least ${MIN_SUBMISSION_WORDS} words.`}
                  />
                  {followup?.validation_reason && <p className="rounded-lg bg-warning-soft p-3 text-sm text-warning">{followup.validation_reason}</p>}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      disabled={!response.trim() || submit.isPending}
                      onClick={() => {
                        const quality = checkSubmissionQuality(response);
                        if (!quality.ok) return void toast.error(quality.reason);
                        submit.mutate(
                          { activityType: "question", workbookId: question.id, dayNumber, responseText: response },
                          {
                            onSuccess: (result) => {
                              setAlfredFeedback(result.feedback ?? question.followup ?? "Keep going — add one specific detail from today's lesson.");
                              if (result.isCorrect) {
                                toast.success("Answer accepted · +5 XP");
                                setActive(null);
                                setResponse("");
                              } else toast.error(result.feedback ?? question.followup);
                            },
                            onError: (error) => toast.error(error.message),
                          },
                        );
                      }}
                    >
                      {submit.isPending ? "Checking…" : followup ? "Submit revision" : "Submit answer"}
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => { setActive(null); setResponse(""); }}>Cancel</Button>
                  </div>
                </div>
              ) : (
                <Button type="button" size="sm" variant="outline" className="mt-4 w-full" onClick={() => { setActive(question); setResponse(followup?.response_text ?? ""); }}>
                  {followup ? "Revise answer" : "Start"}
                </Button>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}