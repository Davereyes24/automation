import { AlfredHelp } from "@/components/alfred-help";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { todayIso, useMyLearner } from "@/lib/learner";
import {
  GROUP_URL,
  useCommunityFeed,
  useCommunityReactions,
  useLeaderboard,
  useToggleReaction,
} from "@/lib/community";
import { checkSubmissionQuality, MIN_SUBMISSION_WORDS } from "@/lib/submission-quality";
import { LearnerEmpty } from "@/components/learner-ui";
import { cn } from "@/lib/utils";
import { effectiveCohortDay, useCohort } from "@/lib/data";
import { workbookChallengesForDay, type WorkbookChallengeAvailability } from "@/lib/workbook";
import { useSubmitWorkbookActivity, useWorkbookSubmissions } from "@/lib/workbook-activities";
import { Button } from "@/components/ui/button";
import { AlfredGuide } from "@/components/alfred-guide";

export const Route = createFileRoute("/_learner/community")({
  head: () => ({
    meta: [
      { title: "Community — Doer GO" },
      {
        name: "description",
        content:
          "See how other Doers are progressing, cheer them on, and take on mini challenges.",
      },
      { property: "og:title", content: "Community — Doer GO" },
      {
        property: "og:description",
        content: "Progress updates, rankings and mini challenges — usernames only.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CommunityPage,
});

function CommunityPage() {
  const { data: me } = useMyLearner();
  const { data: cohort } = useCohort(me?.cohort_id ?? "");
  const { data: board = [] } = useLeaderboard();
  const { data: feed = [] } = useCommunityFeed();
  const { data: reactions = [] } = useCommunityReactions();
  const react = useToggleReaction(me?.id);
  const submitWorkbook = useSubmitWorkbookActivity();
  const { data: workbookDone = [] } = useWorkbookSubmissions(me?.id);

  const [openChallenge, setOpenChallenge] = useState<WorkbookChallengeAvailability | null>(null);
  const [proof, setProof] = useState("");
  const [alfredFeedback, setAlfredFeedback] = useState("");

  const nameFor = (id: string) => board.find((b) => b.id === id)?.username ?? "A Doer";
  const ranked = [...board].sort((a, b) => b.xp - a.xp);
  const myStanding = board.find((b) => b.id === me?.id);
  const day = effectiveCohortDay(cohort, me);
  const today = todayIso();
  const dailyChallenges = workbookChallengesForDay(day);
  const acceptedCount = dailyChallenges.filter((challenge) =>
    workbookDone.some(
      (submission) => submission.workbook_id === challenge.id
        && submission.completed_on === today
        && submission.validation_status === "accepted",
    ),
  ).length;

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-3 lg:space-y-6">
      <header className="min-h-[46px]">
        <h1 className="font-display text-[25px] font-extrabold leading-none">Community</h1>
        <p className="mt-1 text-xs text-muted-foreground lg:text-sm">
          Your cohort is building alongside you.
        </p>
      </header>

      {/* This week's mission */}
      <section className="card-brand overflow-hidden rounded-[10px] bg-[linear-gradient(121deg,var(--color-primary),var(--color-primary-deep))] p-5 lg:p-7">
        <span className="inline-flex rounded-sm bg-accent px-3 py-1.5 text-xs font-bold uppercase text-accent-foreground">
          This week’s mission
        </span>
        <h2 className="mt-3 font-display text-xl font-bold leading-tight lg:text-2xl">
          Share one win in the Example Co group
        </h2>
        <p className="mt-1 text-xs text-primary-foreground/80 lg:text-sm">
          {board.length > 0 ? `${board.length} Doers from your cohort are in.` : "Your cohort is building alongside you."}
        </p>
        <Button asChild size="sm" className="mt-4 h-9 rounded-full bg-accent px-6 text-xs text-accent-foreground hover:bg-accent/90">
          <a href={GROUP_URL} target="_blank" rel="noreferrer" className="w-full">Open Example Co group</a>
        </Button>
      </section>

      {/* Mini challenges */}
      <section className="card-soft rounded-[11px] p-4 lg:p-6">
        <div className="mb-2 flex min-h-8 flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold lg:text-xl">Mini challenges<AlfredHelp title="Mini challenges">Respond in your own words with the action you took and a specific example. I’ll highlight what works or what detail is missing. Accepted challenges earn 5 XP once today and post a completion update in GO.</AlfredHelp></h2>
          {dailyChallenges.length > 0 && (
            <span className="stat-label">{acceptedCount}/{dailyChallenges.length} complete</span>
          )}
        </div>
        {alfredFeedback && <AlfredGuide compact className="mb-3">{alfredFeedback}</AlfredGuide>}
        {dailyChallenges.length === 0 ? (
          <LearnerEmpty message="There is no mini-challenge assigned for this programme day." />
        ) : (
          <div className="space-y-2">
            {dailyChallenges.map((c) => {
              const submissions = workbookDone.filter((item) => item.workbook_id === c.id);
              const accepted = submissions.find(
                (item) => item.completed_on === today && item.validation_status === "accepted",
              );
              const followup = submissions.find(
                (item) => item.completed_on === today && item.validation_status === "followup",
              );
              const isDone = Boolean(accepted);
              const open = openChallenge?.id === c.id;
              return (
                <article key={c.id} className="rounded-lg border border-border px-2.5 py-3">
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-sm font-bold break-words">{c.title}</h3>
                      <p className="mt-1 line-clamp-2 break-words text-xs text-muted-foreground">{c.action} +5XP</p>
                    </div>
                    {isDone ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-success">
                        <CheckCircle2 className="size-3.5" /> Accepted
                      </span>
                    ) : (
                      !open && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 shrink-0 rounded-full px-4 text-xs"
                          onClick={() => { setOpenChallenge(c); setProof(followup?.response_text ?? ""); }}
                        >
                          {followup ? "Revise" : "Submit response"}
                        </Button>
                      )
                    )}
                  </div>
                  {open && !isDone && (
                    <div className="mt-3 space-y-3 border-t border-border pt-3">
                      <label htmlFor={`challenge-${c.id}`} className="text-sm font-semibold">Your response</label>
                      <textarea
                        id={`challenge-${c.id}`}
                        className="input-base min-h-16"
                        value={proof}
                        onChange={(e) => setProof(e.target.value)}
                        placeholder={c.prompt}
                        disabled={submitWorkbook.isPending}
                      />
                      <p className="text-xs text-muted-foreground">
                        {c.prompt} Write at least {MIN_SUBMISSION_WORDS} words. Your answer is reviewed against today’s activity.
                      </p>
                      {followup && (
                        <div className="rounded-md bg-warning-soft p-3 text-sm text-warning-foreground" role="status">
                          <p className="font-semibold">Needs a little more detail</p>
                          <p className="mt-1">{followup.validation_reason ?? c.followup}</p>
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <Button
                          disabled={!proof.trim() || submitWorkbook.isPending}
                          onClick={() => {
                            const quality = checkSubmissionQuality(proof);
                            if (!quality.ok) {
                              toast.error(quality.reason ?? c.followup);
                              return;
                            }
                            submitWorkbook.mutate(
                              { activityType: "challenge", workbookId: c.id, dayNumber: day, responseText: proof },
                              {
                                onSuccess: (result) => {
                                  setAlfredFeedback(result.feedback ?? c.followup ?? "Keep going — add the specific action you took and what happened.");
                                  if (result.isCorrect) {
                                    toast.success("Challenge accepted · +5 XP");
                                    setProof("");
                                    setOpenChallenge(null);
                                  } else {
                                    toast.error(result.feedback ?? "Add the missing detail and try again.");
                                  }
                                },
                                onError: (e) => toast.error(e.message),
                              },
                            );
                          }}
                        >
                          {submitWorkbook.isPending ? "Checking response…" : followup ? "Submit revision" : "Submit challenge"}
                        </Button>
                        <Button type="button" variant="ghost" onClick={() => { setOpenChallenge(null); setProof(""); }}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Leaderboard */}
      <section className="card-soft rounded-[16px] p-5 lg:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold lg:text-xl">Leaderboard<AlfredHelp title="Leaderboard">Rankings use saved XP. Complete an eligible activity to improve your standing; repeat submissions don’t earn extra points. You’ll see Doers by their usernames.</AlfredHelp></h2>
          {myStanding && (
            <span className="stat-label">Top {myStanding.percentile ?? 100}% of active Doers</span>
          )}
        </div>
        {ranked.length === 0 ? (
          <LearnerEmpty message="Rankings appear as soon as Doers start earning XP." />
        ) : (
          <ol className="space-y-1">
            {ranked.map((row, index) => (
              <li
                key={row.id}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-2.5 py-2 text-xs",
                  row.id === me?.id ? "bg-primary-soft text-primary" : "bg-secondary/50",
                )}
              >
                <span className="w-6 shrink-0 font-bold tabular-nums">{index + 1}</span>
                <span className="flex size-[28px] shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-bold text-primary">
                  {row.username.charAt(0)}
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold">
                  @{row.username}{row.id === me?.id ? " · you" : ""}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{row.xp} XP</span>
              </li>
            ))}
          </ol>
        )}
      </section>


      {/* Cohort wins */}
      <section className="card-soft rounded-[16px] p-5 lg:p-6">
        <h2 className="mb-4 font-display text-base font-bold lg:text-xl">Cohort wins<AlfredHelp title="Cohort wins">Celebrate other Doers’ progress with applause. Accepted mini-challenges appear as completion updates; your training-team-managed username identifies you.</AlfredHelp></h2>
        {feed.length === 0 ? (
          <LearnerEmpty message="Progress updates will show up here as Doers complete their days." />
        ) : (
          <ul className="space-y-1">
            {feed.slice(0, 25).map((e, index) => {
              const mine = reactions.find((r) => r.event_id === e.id && r.trainee_id === me?.id);
              const count = reactions.filter((r) => r.event_id === e.id).length;
              return (
                <li key={e.id} className={cn("rounded-lg px-2 py-2", index > 2 && "hidden lg:block")}>
                  <div className="flex items-center gap-2">
                    <span className="flex size-[28px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-soft text-[11px] font-bold text-primary">
                      {nameFor(e.trainee_id).charAt(0)}
                    </span>
                    <p className="min-w-0 flex-1 break-words text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">@{nameFor(e.trainee_id)}</span> {e.message}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className={cn(
                        "h-9 shrink-0 rounded-full px-3 text-xs",
                        mine ? "border-primary bg-primary-soft text-primary" : "border-border",
                      )}
                      onClick={() => react.mutate({ eventId: e.id, mine: mine?.id ?? null })}
                    >
                      👏 {count}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
