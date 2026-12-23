import { useState } from "react";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CFU_XP, cfuForStep, useRecordCfu } from "@/lib/community";
import { cn } from "@/lib/utils";
import { workbookQuestionForDay } from "@/lib/workbook";
import { useSubmitWorkbookActivity } from "@/lib/workbook-activities";
import { checkSubmissionQuality } from "@/lib/submission-quality";
import { AlfredGuide, alfredMoodFor } from "@/components/alfred-guide";

export function CfuDialog({
  open,
  onOpenChange,
  step,
  dayNumber,
  traineeId,
  onPassed,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  step: string;
  dayNumber?: number | null | undefined;
  traineeId?: string | undefined;
  onPassed?: (() => void) | undefined;
}) {
  const quiz = cfuForStep(step);
  const workbookQuestion = workbookQuestionForDay(dayNumber ?? 1, "Knowledge check");
  const record = useRecordCfu(traineeId);
  const submitWorkbook = useSubmitWorkbookActivity();
  const [picked, setPicked] = useState<number | null>(null);
  const [response, setResponse] = useState("");
  const [answered, setAnswered] = useState(false);
  const [alfredFeedback, setAlfredFeedback] = useState("");

  function submit(index: number) {
    if (answered) return;
    setPicked(index);
    record.mutate(
      {
        question: quiz.question,
        step,
        selected_index: index,
        correct_index: quiz.correctAnswer,
        day_number: dayNumber ?? null,
      },
      {
        onSuccess: (r) => {
          setAnswered(true);
          setAlfredFeedback(r.feedback ?? (r.isCorrect ? "Nice work — you identified the right answer." : "Good try — review the correct answer before continuing."));
          toast.success(
            r.isCorrect ? `Correct · +${CFU_XP.correct} XP` : "Incorrect · 0 XP. Review the correct answer below.",
          );
        },
        onError: (e) => toast.error(e.message),
      },
    );
  }

  const correct = picked === quiz.correctAnswer;

  function submitWorkbookQuestion() {
    if (!workbookQuestion || !dayNumber) return;
    const quality = checkSubmissionQuality(response);
    if (!quality.ok) return void toast.error(quality.reason);
    submitWorkbook.mutate(
      { activityType: "question", workbookId: workbookQuestion.id, dayNumber, responseText: response },
      {
        onSuccess: (result) => {
          setAnswered(true);
          setAlfredFeedback(result.feedback ?? workbookQuestion.followup ?? "Keep going — add one specific detail from today's lesson.");
          result.isCorrect ? toast.success("Answer accepted · +5 XP") : toast.error(result.feedback ?? workbookQuestion.followup);
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Check for understanding</DialogTitle>
          <DialogDescription>
            Answer before you continue. You can move on after any answer — Alfred will show you what to review.
          </DialogDescription>
        </DialogHeader>

        {workbookQuestion ? (<>
          <p className="stat-label">{workbookQuestion.topic} · {workbookQuestion.minutes} min</p>
          <p className="text-sm font-semibold">{workbookQuestion.question}</p>
          <textarea className="input-base min-h-28" value={response} onChange={(event) => setResponse(event.target.value)} placeholder="Answer in your own words with specific detail." disabled={answered && submitWorkbook.data?.isCorrect} />
          {answered && alfredFeedback && <AlfredGuide compact mood={alfredMoodFor(submitWorkbook.data?.isCorrect)}>{alfredFeedback}</AlfredGuide>}
          {answered ? (
            <button className="btn-primary w-full" onClick={() => { onPassed?.(); onOpenChange(false); }}>Continue your journey</button>
          ) : (
            <button className="btn-primary w-full" disabled={!response.trim() || submitWorkbook.isPending} onClick={submitWorkbookQuestion}>{submitWorkbook.isPending ? "Checking…" : answered ? "Try again" : "Submit answer"}</button>
          )}
        </>) : (<>
        <p className="text-sm font-semibold">{quiz.question}</p>
        <div className="space-y-2">
          {quiz.options.map((o, i) => {
            const isCorrect = answered && i === quiz.correctAnswer;
            const isWrongPick = answered && i === picked && !correct;
            return (
              <button
                key={o}
                disabled={answered || record.isPending}
                onClick={() => submit(i)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-2xl border px-4 py-3 text-left text-sm transition-colors",
                  isCorrect && "border-primary bg-primary-soft text-primary",
                  isWrongPick && "border-destructive text-destructive",
                  !answered && "hover:border-primary",
                )}
              >
                {isCorrect && <Check className="size-4 shrink-0" />}
                {isWrongPick && <X className="size-4 shrink-0" />}
                <span>{o}</span>
              </button>
            );
          })}
        </div>

        {answered && (
          <div className="space-y-3">
          {alfredFeedback && <AlfredGuide compact mood={alfredMoodFor(correct)}>{alfredFeedback}</AlfredGuide>}
          <button
            className="btn-primary w-full"
            onClick={() => {
              onPassed?.();
              onOpenChange(false);
            }}
          >
            Continue your journey
          </button>
          </div>
        )}
        </>)}
      </DialogContent>
    </Dialog>
  );
}
