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
import { quizForModule } from "@/lib/curriculum";
import { QUIZ_XP, useRecordQuiz } from "@/lib/learner";
import { cn } from "@/lib/utils";
import { workbookQuestionForDay } from "@/lib/workbook";
import { useSubmitWorkbookActivity } from "@/lib/workbook-activities";
import { checkSubmissionQuality } from "@/lib/submission-quality";
import { AlfredGuide, alfredMoodFor } from "@/components/alfred-guide";

export function QuizDialog({
  open,
  onOpenChange,
  moduleTitle,
  dayNumber,
  traineeId,
  onCompleted,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  moduleTitle: string;
  dayNumber?: number | null | undefined;
  traineeId?: string | undefined;
  onCompleted?: (() => void) | undefined;
}) {
  const quiz = quizForModule(moduleTitle);
  const workbookQuestion = workbookQuestionForDay(dayNumber ?? 1, "Application");
  const record = useRecordQuiz(traineeId);
  const submitWorkbook = useSubmitWorkbookActivity();
  const [choice, setChoice] = useState<number | null>(null);
  const [response, setResponse] = useState("");
  const [answered, setAnswered] = useState(false);
  const [alfredFeedback, setAlfredFeedback] = useState("");

  function reset(v: boolean) {
    if (!v) {
      setChoice(null);
      setResponse("");
      setAnswered(false);
      setAlfredFeedback("");
    }
    onOpenChange(v);
  }

  function submitWorkbookQuestion() {
    if (!workbookQuestion || !dayNumber) return;
    const quality = checkSubmissionQuality(response);
    if (!quality.ok) {
      toast.error(quality.reason);
      return;
    }
    submitWorkbook.mutate(
      { activityType: "question", workbookId: workbookQuestion.id, dayNumber, responseText: response },
      {
        onSuccess: (result) => {
          setAnswered(true);
          setAlfredFeedback(result.feedback ?? workbookQuestion.followup ?? "Keep going — add one specific detail from today's lesson.");
          result.isCorrect
            ? toast.success("Answer accepted · +5 XP")
            : toast.error(result.feedback ?? workbookQuestion.followup ?? "Add the missing detail and try again.");
          if (result.isCorrect) onCompleted?.();
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function submit() {
    if (choice === null) return;
    record.mutate(
      {
        module_title: moduleTitle,
        day_number: dayNumber ?? null,
        question: quiz.question,
        selected_index: choice,
        correct_index: quiz.correctAnswer,
      },
      {
        onSuccess: (res) => {
          setAnswered(true);
          setAlfredFeedback(res.feedback ?? (res.isCorrect ? "Nice work — you identified the right answer." : "Good try — review the correct answer before continuing."));
          toast.success(
            res.isCorrect
              ? `Correct! +${QUIZ_XP.correct} XP`
              : "Incorrect — no points awarded. The correct answer is shown below.",
          );
          onCompleted?.();
        },
        onError: (err) => toast.error(err.message),
      },
    );
  }

  const correct = choice === quiz.correctAnswer;

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogContent className="rounded-3xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-lg font-extrabold">Pop Quiz</DialogTitle>
          <DialogDescription>{moduleTitle}</DialogDescription>
        </DialogHeader>

        {workbookQuestion ? (
          <>
            <p className="stat-label">{workbookQuestion.topic} · {workbookQuestion.minutes} min</p>
            <p className="text-sm font-semibold">{workbookQuestion.question}</p>
            <textarea className="input-base min-h-28" value={response} onChange={(event) => setResponse(event.target.value)} placeholder="Write a specific answer using what you learned." disabled={answered && submitWorkbook.data?.isCorrect} />
            {answered && alfredFeedback && <AlfredGuide compact mood={alfredMoodFor(submitWorkbook.data?.isCorrect)}>{alfredFeedback}</AlfredGuide>}
            <button className="btn-primary w-full" disabled={!response.trim() || submitWorkbook.isPending || (answered && submitWorkbook.data?.isCorrect)} onClick={submitWorkbookQuestion}>
              {submitWorkbook.isPending ? "Checking…" : answered && !submitWorkbook.data?.isCorrect ? "Try again" : "Submit answer"}
            </button>
            {answered && submitWorkbook.data?.isCorrect && <button className="btn-ghost w-full" onClick={() => reset(false)}>Continue module</button>}
          </>
        ) : (<>
        <p className="text-sm font-semibold">{quiz.question}</p>

        <div className="space-y-2">
          {quiz.options.map((option, i) => {
            const isAnswer = i === quiz.correctAnswer;
            const picked = choice === i;
            return (
              <button
                key={option}
                disabled={answered}
                onClick={() => setChoice(i)}
                className={cn(
                  "flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-sm transition-colors",
                  answered && isAnswer && "border-primary bg-primary-soft text-primary",
                  answered && picked && !isAnswer && "border-destructive/50 bg-destructive/10",
                  !answered && picked && "border-primary bg-primary-soft",
                  !answered && !picked && "border-border hover:border-primary/50",
                )}
              >
                <span>{option}</span>
                {answered && isAnswer && <Check className="size-4 shrink-0" />}
                {answered && picked && !isAnswer && <X className="size-4 shrink-0" />}
              </button>
            );
          })}
        </div>

        {answered ? (
          <div className="space-y-3">
            {alfredFeedback && <AlfredGuide compact mood={alfredMoodFor(correct)}>{alfredFeedback}</AlfredGuide>}
            <p className="rounded-2xl bg-muted p-3 text-sm">
              {correct
                ? "Spot on — that's exactly it."
                : `Not quite. The right answer is “${quiz.options[quiz.correctAnswer]}”. You can still carry on — your progress is saved.`}
            </p>
            <button className="btn-primary w-full" onClick={() => reset(false)}>
              Continue module
            </button>
          </div>
        ) : (
          <button
            className="btn-primary w-full"
            disabled={choice === null || record.isPending}
            onClick={submit}
          >
            {record.isPending ? "Checking…" : "Submit answer"}
          </button>
        )}
        </>)}
      </DialogContent>
    </Dialog>
  );
}
