import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Coffee, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  XP,
  promptFor,
  useLearnerActions,
  useMotivationMessages,
  useMyCheckins,
  useMyLearner,
  todayIso,
} from "@/lib/learner";
import { ErrorState, ScreenSkeleton } from "@/components/learner-ui";
import { AlfredGuide } from "@/components/alfred-guide";

export const Route = createFileRoute("/_learner/pause")({
  head: () => ({
    meta: [
      { title: "Take a 60-Second Pause — Doer GO" },
      {
        name: "description",
        content:
          "A minute of reflection can help you move forward with clarity. Reflect, get encouragement, commit to one action.",
      },
      { property: "og:title", content: "Take a 60-Second Pause — Doer GO" },
      {
        property: "og:description",
        content: "Reflect, receive coaching, and commit to one small action today.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PausePage,
});

const MAX = 500;

function PausePage() {
  const { data: me, isLoading: loadingMe } = useMyLearner();
  const { data: checkins = [] } = useMyCheckins(me?.id);
  const { data: messages = [], isLoading, isError, refetch } = useMotivationMessages();
  const { savePause } = useLearnerActions(me?.id);
  const navigate = useNavigate();

  const today = checkins.find((c) => c.checkin_date === todayIso());
  const prompt = promptFor(messages, today?.energy_level);

  const [response, setResponse] = useState("");
  const [commitment, setCommitment] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(false);
  const [alfredFeedback, setAlfredFeedback] = useState("");

  if (loadingMe || isLoading) return <ScreenSkeleton rows={3} />;
  if (isError)
    return (
      <ErrorState
        message="We couldn't load your reflection prompt. Please try again."
        onRetry={refetch}
      />
    );

  if (done) {
    return (
      <div className="card-brand pulse-in space-y-3 p-8 text-center">
        <Sparkles className="mx-auto size-8" />
        <h1 className="font-display text-2xl font-extrabold">+{XP.pause} XP</h1>
        <p className="text-sm opacity-90">
          Nice work. Small moments of reflection build stronger habits.
        </p>
        <AlfredGuide className="bg-card text-left">{alfredFeedback || "Thanks for pausing to reflect — your next step is clearer because you named it."}</AlfredGuide>
        <button
          className="btn-ghost bg-card text-foreground"
          onClick={() => navigate({ to: "/home" })}
        >
          Back to Home
        </button>
      </div>
    );
  }

  const question =
    prompt?.question ??
    "Take a moment to think about one thing that will help you move forward today.";

  return (
    <div className="space-y-6">
      <header>
        <p className="stat-label inline-flex items-center gap-1.5">
          <Coffee className="size-3.5" /> Pause
        </p>
        <h1 className="font-display text-2xl font-extrabold">Take a 60-Second Pause</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          A minute of reflection can help you move forward with clarity.
        </p>
      </header>

      <section className="card-soft space-y-4 p-5">
        <div>
          <span className="stat-label">Reflection prompt</span>
          <h2 className="font-display text-lg font-bold">{question}</h2>
        </div>
        <label className="block">
          <span className="sr-only">Your response</span>
          <textarea
            className="input-base min-h-28"
            maxLength={MAX}
            value={response}
            onChange={(e) => setResponse(e.target.value)}
            onBlur={() => setRevealed(true)}
            placeholder="Anything at all — this is just for you."
          />
        </label>
        <div className="text-right text-xs text-muted-foreground">
          {response.length}/{MAX}
        </div>

        {(revealed || response.length > 0) && prompt && (
          <AlfredGuide compact>{prompt.coach_message}</AlfredGuide>
        )}

        <label className="block">
          <span className="stat-label">Today I will…</span>
          <input
            className="input-base mt-1"
            value={commitment}
            onChange={(e) => setCommitment(e.target.value)}
            placeholder="Finish today's lesson."
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            className="btn-primary"
            disabled={savePause.isPending}
            onClick={() =>
              savePause.mutate(
                {
                  focus: response,
                  commitment,
                  energy_level: today?.energy_level ?? null,
                  prompt: prompt?.question ?? null,
                },
                {
                  onSuccess: (result) => {
                    setAlfredFeedback(result.feedback ?? "Thanks for pausing to reflect — your next step is clearer because you named it.");
                    setDone(true);
                  },
                  onError: () => toast.error("We couldn't save your reflection. Please try again."),
                },
              )
            }
          >
            {savePause.isPending ? "Saving…" : "Complete Reflection"}
          </button>
          <button className="btn-ghost" onClick={() => navigate({ to: "/home" })}>
            Maybe later
          </button>
        </div>
      </section>
    </div>
  );
}
