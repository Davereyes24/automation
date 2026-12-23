import { AlfredHelp } from "@/components/alfred-help";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import {
  ENERGY_LEVELS,
  JOURNEY_SUBTITLES,
  XP,
  journeyLabel,
  todayIso,
  useBoosterCompletions,
  useLearnerActions,
  useMyCheckins,
  useMyLearner,
  usePauses,
} from "@/lib/learner";
import { type MeasurableBooster } from "@/components/booster-list";
import { BoostersCard } from "@/components/boosters-card";
import { AttendanceFormCard } from "@/components/attendance-form-card";
import { effectiveCohortDay, useCohort, workbookDay } from "@/lib/data";
import {
  cannedResponse,
  modulesForDay,
  type LearningPath,
} from "@/lib/curriculum";
import { LearnerEmpty } from "@/components/learner-ui";
import { SpotQuizCard } from "@/components/spot-quiz-card";
import { DailyChallengesPreview } from "@/components/daily-challenges-preview";
import { Button } from "@/design-system/cozy-code-library-0dea18";
import { workbookBoostersForDay } from "@/lib/workbook";
import { resolveTrainingPath } from "@/lib/training-paths";

export const Route = createFileRoute("/_learner/home")({
  head: () => ({
    meta: [
      { title: "Learner Dashboard — Doer GO" },
      {
        name: "description",
        content: "Track your energy, growth, XP ranking, daily habits and Learning Lab modules.",
      },
      { property: "og:title", content: "Learner Dashboard — Doer GO" },
      {
        property: "og:description",
        content: "Your gamified daily dashboard for the Doer GO learning journey.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LearnerHome,
});

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function LearnerHome() {
  const { data: me, isLoading } = useMyLearner();
  const { data: cohort } = useCohort(me?.cohort_id ?? "");
  const { data: checkins = [] } = useMyCheckins(me?.id);
  const { data: completions = [] } = useBoosterCompletions(me?.id);
  const { data: pauses = [] } = usePauses(me?.id);
  const { checkIn, savePause } = useLearnerActions(me?.id);

  const [goal, setGoal] = useState("");

  const today = todayIso();
  const todayCheckin = checkins.find((checkin) => checkin.checkin_date === today);
  const todayPause = pauses.find((pause) => pause.reflection_date === today && !pause.skipped);
  const doneToday = new Set(
    completions.filter((completion) => completion.completed_on === today).map((completion) => completion.booster_id),
  );
  const path = resolveTrainingPath(me).kind as LearningPath;
  const day = effectiveCohortDay(cohort, me);
  const habits = workbookBoostersForDay(workbookDay(day)) as MeasurableBooster[];
  const modules = modulesForDay(path, day, me?.onboarding_track ?? "VMA", me?.journey ?? "onboarding", (me as { rematch_path?: string | null })?.rematch_path);
  const name = me?.preferred_name || me?.full_name?.split(" ")[0] || "there";
  const record = me as unknown as
    | {
        tutorial_seen?: boolean | null;
        whats_new_seen?: string | null;
        username?: string | null;
      }
    | undefined;
  const completedHabits = habits.filter((habit) => doneToday.has(habit.id)).length;
  void completedHabits;
  const activeMission: "energy" | "reflection" | "journey" = !todayCheckin ? "energy" : !todayPause ? "reflection" : "journey";

  if (isLoading) return <LearnerEmpty message="Getting your day ready…" />;

  const activeMissionCard = activeMission === "energy" ? (
    <section className="mission-active" aria-labelledby="energy-mission-title">
      <MissionBadge>Mission 1 of 3</MissionBadge>
      <h2 id="energy-mission-title" className="mt-3 font-display text-lg font-bold lg:text-2xl">How’s your energy?<AlfredHelp title="Energy check-in" inverse>Hi, I’m Alfred! Choose how you feel right now, not how you think you should feel. Your check-in opens today’s reflection and earns points once today.</AlfredHelp></h2>
      <p className="mt-1 text-sm text-primary-foreground/85">Five seconds — this opens your day. +{XP.checkin}XP</p>
      <div className="mt-4 flex max-w-xl flex-wrap gap-2">
        {ENERGY_LEVELS.map((option) => (
          <Button key={option.key} type="button" variant="secondary" disabled={checkIn.isPending} onClick={() => checkIn.mutate(option.key, { onSuccess: () => toast.success(`${cannedResponse(option.key)} +${XP.checkin} XP`), onError: (error) => toast.error(error.message) })}>
            <span aria-hidden="true">{option.emoji}</span> {option.label}
          </Button>
        ))}
      </div>
    </section>
  ) : activeMission === "reflection" ? (
    <section className="mission-active">
      <MissionBadge>Mission 2 of 3</MissionBadge>
      <h2 className="mt-3 font-display text-lg font-bold lg:text-2xl">Quick reflection<AlfredHelp title="Quick reflection" inverse>Tell me one practical way you’ll use today’s learning with your Founder. A specific task or example is more useful than repeating the lesson.</AlfredHelp></h2>
      <p className="mt-1 text-sm text-primary-foreground/85">One line — how will you use your learning today? +{XP.pause}XP</p>
      <textarea className="mt-4 min-h-20 w-full rounded-md border-0 bg-card px-4 py-3 text-sm text-card-foreground outline-none ring-primary focus:ring-2 lg:min-h-24" maxLength={500} value={goal} onChange={(event) => setGoal(event.target.value)} placeholder="e.g. I’ll apply today’s module to my first client task…" />
      <Button type="button" size="sm" className="mt-3 h-9 px-6 text-xs" disabled={!goal.trim() || savePause.isPending} onClick={() => savePause.mutate({ focus: "", commitment: goal, energy_level: todayCheckin?.energy_level ?? "okay", prompt: "How will you use your learning today?" }, { onSuccess: () => toast.success(`Reflection saved · +${XP.pause} XP`), onError: (error) => toast.error(error.message) })}>Submit</Button>
    </section>
  ) : (
    <section className="mission-active">
      <MissionBadge>Final mission</MissionBadge>
      <h2 className="mt-3 font-display text-lg font-bold lg:text-2xl">Continue your Journey<AlfredHelp title="Continue your Journey" inverse>Pick up your current learning session in Journey. If you’re moving to another module, you may be asked to complete a knowledge check first.</AlfredHelp></h2>
      <p className="mt-1 text-sm text-primary-foreground/85">{me?.journey_step ?? modules[0]?.title ?? journeyLabel(me?.journey ?? "onboarding")}. Pick up where you left off.</p>
      <Button asChild size="sm" className="mt-4 h-9 bg-accent px-6 text-xs text-accent-foreground hover:bg-accent/90"><Link to="/journey">Continue your journey · +5XP</Link></Button>
    </section>
  );

  const missionBoard = (
    <section className="card-soft p-4 lg:p-6" aria-labelledby="missions-title">
      <div className="mb-2 flex min-h-8 flex-wrap items-center justify-between gap-3">
        <h2 id="missions-title" className="font-display text-base font-extrabold lg:text-xl">Today’s missions<AlfredHelp title="Today’s missions">Start with your energy check-in, then your reflection, then your Journey. Boosters and mini-challenges have their own sections below.</AlfredHelp></h2>
        <span className="inline-flex h-6 items-center rounded-sm bg-accent px-3 text-xs font-bold uppercase text-accent-foreground">{me?.streak_days ?? 0}-day streak</span>
      </div>
      <div className="space-y-2">
        {todayCheckin && <MissionDone title="Energy Check in" xp={XP.checkin} />}
        {todayPause && <MissionDone title="Quick reflection" xp={XP.pause} />}
        {activeMissionCard}
        {activeMission === "energy" && <MissionLocked number={2} title="Quick reflection" status="Up next" />}
        {activeMission !== "journey" && <MissionLocked number={3} title="Continue your journey" status="Locked" />}
      </div>
    </section>
  );

  return (
    <div className="space-y-3 lg:space-y-8">
      <header className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 lg:min-h-16 lg:border-b lg:border-border lg:pb-5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground lg:text-sm">{greeting()},</p>
          <h1 className="truncate font-display text-2xl font-extrabold leading-tight lg:text-3xl">{name}</h1>
          <p className="mt-1 hidden text-sm text-muted-foreground lg:block">{JOURNEY_SUBTITLES[me?.journey ?? "onboarding"] ?? "Let's take the next step together."}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 text-right">
          <div>
          <p className="rounded-full bg-primary-soft px-3 py-1.5 font-display text-xs font-bold text-primary lg:text-sm">Day {day}</p>
          </div>
        </div>
      </header>


      <div className="mx-auto w-full max-w-5xl space-y-3 lg:space-y-6">
        <AttendanceFormCard pathKind={resolveTrainingPath(me).key === "RF" ? "RF" : path} />
        <SpotQuizCard traineeId={me?.id} dayNumber={day} />
        {missionBoard}
        <BoostersCard traineeId={me?.id} dayNumber={day} doneIds={doneToday} />
        <DailyChallengesPreview traineeId={me?.id} dayNumber={day} />
      </div>
    </div>
  );
}

function MissionBadge({ children }: { children: string }) {
  return <span className="inline-flex h-6 items-center rounded-sm bg-accent px-3 text-xs font-bold uppercase text-accent-foreground">{children}</span>;
}

function MissionDone({ title, xp }: { title: string; xp: number }) {
  return (
    <div className="grid min-h-11 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg bg-accent-soft px-3">
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground"><Check className="size-3" /></span>
      <p className="truncate text-sm font-semibold">{title}</p>
      <span className="text-xs font-bold text-primary">+{xp} XP</span>
    </div>
  );
}

function MissionLocked({ number, title, status }: { number: number; title: string; status: string }) {
  return (
    <div className="grid min-h-11 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-dashed border-border px-3 text-muted-foreground">
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">{number}</span>
      <p className="truncate text-sm">{title}</p>
      <span className="text-xs">{status}</span>
    </div>
  );
}
