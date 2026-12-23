import { AlfredHelp } from "@/components/alfred-help";
import { useEffect, useMemo, useState } from "react";
import { AlarmClock, Check, Lock, X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  SPOT_QUIZ_TITLE,
  SPOT_QUIZ_XP,
  spotQuizDeadline,
  todayIso,
  useQuizAttempts,
  useRecordSpotQuiz,
} from "@/lib/learner";
import { cn } from "@/lib/utils";
import { AlfredGuide, alfredMoodFor } from "@/components/alfred-guide";

type SpotQuestion = { question: string; options: string[]; correctAnswer: number };

const SPOT_QUESTIONS: SpotQuestion[] = [
  {
    question: "What is the first thing a Doer does at the start of a shift?",
    options: [
      "Check the day’s priorities and log in on time",
      "Wait for a reminder",
      "Open social media",
      "Skip the check-in",
    ],
    correctAnswer: 0,
  },
  {
    question: "A client sends unclear instructions. What is the best move?",
    options: [
      "Guess and start working",
      "Ask a specific clarifying question",
      "Ignore the message",
      "Wait a day before replying",
    ],
    correctAnswer: 1,
  },
  {
    question: "Why does daily energy check-in matter?",
    options: [
      "It earns XP only",
      "It replaces your tasks",
      "It helps your coach support you early",
      "It is optional paperwork",
    ],
    correctAnswer: 2,
  },
  {
    question: "What makes a habit booster count?",
    options: [
      "Ticking the box quickly",
      "Logging what you actually did",
      "Asking a peer to log it",
      "Leaving it blank",
    ],
    correctAnswer: 1,
  },
  {
    question: "You will miss a deadline. What should you do?",
    options: [
      "Say nothing and hope",
      "Flag it early with a new timeline",
      "Deliver late without notice",
      "Blame the tools",
    ],
    correctAnswer: 1,
  },
];

function questionForDate(date: string): SpotQuestion {
  const seed = Number(date.replaceAll("-", ""));
  return SPOT_QUESTIONS[seed % SPOT_QUESTIONS.length]!;
}

function formatLeft(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

/** Morning spot quiz that closes at 9:01 AM local time. */
export function SpotQuizCard({
  traineeId,
  dayNumber,
  embedded = false,
}: {
  traineeId?: string | undefined;
  dayNumber?: number | null | undefined;
  embedded?: boolean;
}) {
  const today = todayIso();
  // Same local calendar date the server grades against.
  const localDate = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  const quiz = useMemo(() => questionForDate(localDate), [localDate]);
  const [serverCorrect, setServerCorrect] = useState<boolean | null>(null);
  const { data: attempts = [] } = useQuizAttempts(traineeId);
  const record = useRecordSpotQuiz(traineeId);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const deadline = spotQuizDeadline(new Date(now)).getTime();
  const msLeft = deadline - now;
  const expired = msLeft <= 0;

  const attempt = attempts.find(
    (a) => a.module_title === SPOT_QUIZ_TITLE && a.attempted_on === today,
  );
  const done = !!attempt;

  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const [alfredFeedback, setAlfredFeedback] = useState("");

  function reset(v: boolean) {
    if (!v) {
      setChoice(null);
      setAnswered(false);
      setAlfredFeedback("");
    }
    setOpen(v);
  }

  function submit() {
    if (choice === null) return;
    record.mutate(
      {
        day_number: dayNumber ?? null,
        question: quiz.question,
        selected_index: choice,
        correct_index: quiz.correctAnswer,
      },
      {
        onSuccess: (res) => {
          setAnswered(true);
          setServerCorrect(res.isCorrect);
          setAlfredFeedback(res.feedback ?? (res.isCorrect ? "Nice work — you identified the right answer." : "Good try — review the correct answer before continuing."));
          if (res.isCorrect) toast.success(`Correct! +${SPOT_QUIZ_XP.correct} XP`);
          else toast.error("Incorrect — no points for today’s spot quiz.");
        },
        onError: (err) => toast.error(err.message),
      },
    );
  }

  const locked = expired || done;

  return (
    <>
      <div
        className={cn(
          "rounded-[11px] border p-4 transition-colors lg:p-5",
          embedded && "rounded-none border-0 bg-transparent p-0",
          locked && !done && "border-border bg-muted/60 opacity-70",
          done && "border-primary bg-primary-soft",
          !locked && "border-primary/60 bg-primary-soft",
        )}
      >
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg",
              locked && !done ? "bg-muted text-muted-foreground" : "bg-primary/15 text-primary",
            )}
          >
            {done ? (
              <Check className="size-4" />
            ) : expired ? (
              <Lock className="size-4" />
            ) : (
              <AlarmClock className="size-4" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold lg:text-sm">Spot quiz - attendance<AlfredHelp title="Attendance spot quiz">Check the countdown before answering: this quiz closes at 9:01 AM local time. Correct answers earn points; an incorrect answer earns no XP. The quiz is separate from your Sprout attendance record.</AlfredHelp></p>
            <p className="mt-0.5 text-xs text-primary">
              {done
                ? attempt?.is_correct
                  ? `Answered correctly · +${attempt.xp_awarded} XP`
                  : "Answered · no points this time"
                : expired
                  ? "Expired — missed the 9:01 AM deadline"
                  : `Closes in ${formatLeft(msLeft)}`}
            </p>
          </div>
          {done ? (
            <button className="btn-ghost h-9 shrink-0 px-4 py-0 text-xs" disabled>Completed</button>
          ) : expired ? (
            <button className="btn-ghost h-9 shrink-0 px-4 py-0 text-xs" disabled>Expired</button>
          ) : (
            <button className="btn-primary h-9 shrink-0 px-5 py-0 text-xs" onClick={() => reset(true)}>Answer</button>
          )}
        </div>
      </div>

      <Dialog open={open} onOpenChange={reset}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-extrabold">
              Morning Spot Quiz
            </DialogTitle>
            <DialogDescription>
              {expired ? "This quiz has closed." : `${formatLeft(msLeft)} left before 9:01 AM`}
            </DialogDescription>
          </DialogHeader>

          <p className="text-sm font-semibold">{quiz.question}</p>

          <div className="space-y-2">
            {quiz.options.map((option, i) => {
              const isAnswer = i === quiz.correctAnswer;
              const picked = choice === i;
              return (
                <button
                  key={option}
                  disabled={answered || expired}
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
              {alfredFeedback && <AlfredGuide compact mood={alfredMoodFor(serverCorrect ?? choice === quiz.correctAnswer)}>{alfredFeedback}</AlfredGuide>}
              <p className="rounded-2xl bg-muted p-3 text-sm">
                {(serverCorrect ?? choice === quiz.correctAnswer)
                  ? `Nice — that's right. +${SPOT_QUIZ_XP.correct} XP added.`
                  : `The right answer is “${quiz.options[quiz.correctAnswer]}”. Spot quizzes award no points for a wrong answer.`}
              </p>
              <button className="btn-primary w-full" onClick={() => reset(false)}>
                Close
              </button>
            </div>
          ) : (
            <button
              className="btn-primary w-full"
              disabled={choice === null || record.isPending || expired}
              onClick={submit}
            >
              {expired ? "Expired — Missed Deadline" : record.isPending ? "Checking…" : "Submit answer"}
            </button>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
