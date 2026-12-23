import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { submitLearnerAction } from "@/lib/learner-actions.functions";
import { weekdayStreak } from "@/lib/streak";

/** ---------- Energy levels ---------- */

export type EnergyLevel = "energized" | "ready" | "okay" | "tired" | "overwhelmed";

export const ENERGY_LEVELS: {
  key: EnergyLevel;
  emoji: string;
  label: string;
  positive: boolean;
}[] = [
  { key: "energized", emoji: "😊", label: "Energized", positive: true },
  { key: "ready", emoji: "🙂", label: "Ready", positive: true },
  { key: "okay", emoji: "😐", label: "Okay", positive: true },
  { key: "tired", emoji: "😴", label: "Tired", positive: false },
  { key: "overwhelmed", emoji: "😟", label: "Overwhelmed", positive: false },
];

export function energyMeta(level: string) {
  return ENERGY_LEVELS.find((e) => e.key === level) ?? ENERGY_LEVELS[2]!;
}

/** ---------- XP rewards ---------- */

export const XP = {
  checkin: 10,
  booster: 5,
  pause: 5,
  resumeJourney: 5,
  reflection: 20,
} as const;

export function levelFromXp(xp: number) {
  const level = Math.floor(xp / 100) + 1;
  const into = xp % 100;
  return { level, into, toNext: 100 - into };
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

/** ---------- Types ---------- */

export type LearnerProfile = {
  id: string;
  cohort_id: string;
  user_id: string | null;
  full_name: string;
  preferred_name: string | null;
  email: string | null;
  photo_url: string | null;
  journey: string;
  journey_step: string | null;
  learning_path: string;
  onboarding_track: string;
  xp: number;
  streak_days: number;
  onboarding_completed: boolean;
  first_login_at: string | null;
  project_status: string;
  founder_readiness: number;
  risk_level: string;
  risk_score: number;
};

export type Checkin = {
  id: string;
  trainee_id: string;
  checkin_date: string;
  energy_level: EnergyLevel;
  created_at: string;
};

export type Booster = {
  id: string;
  title: string;
  description: string;
  why_it_matters: string | null;
  category: string;
  xp_reward: number;
  active: boolean;
  display_order: number;
};

export type BoosterCompletion = {
  id: string;
  trainee_id: string;
  booster_id: string;
  completed_on: string;
  xp_awarded: number;
};

export type CoachMessage = {
  id: string;
  energy_level: EnergyLevel;
  headline: string;
  message: string;
};

export type Achievement = {
  id: string;
  key: string;
  name: string;
  description: string;
  icon: string;
  xp_threshold: number | null;
  streak_threshold: number | null;
  sort_order: number;
  kind?: string;
};

export type PauseReflection = {
  id: string;
  trainee_id: string;
  reflection_date: string;
  focus_text: string | null;
  commitment_text: string | null;
  skipped: boolean;
};

export type XpEvent = {
  id: string;
  trainee_id: string;
  action: string;
  xp: number;
  created_at: string;
};

function unwrap<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return (res.data ?? []) as T;
}

/** ---------- Queries ---------- */

/** The trainee record linked to the signed-in account, if any. */
export function myLearnerOptions(userId?: string) {
  return {
    queryKey: ["my-learner", userId ?? "session"],
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<LearnerProfile | null> => {
      const id = userId ?? (await supabase.auth.getSession()).data.session?.user.id;
      if (!id) return null;
      const read = async () => {
        const { data, error } = await supabase
          .from("trainees")
          .select("*")
          .eq("user_id", id)
          .maybeSingle();
        if (error) throw new Error(error.message);
        return (data as unknown as LearnerProfile) ?? null;
      };
      let row = await read();
      // Self-heal: link the learner record to this account when it is not linked yet,
      // so community actions never fail with "no learner profile linked".
      if (!row) {
        await supabase.rpc("claim_my_trainee" as never);
        row = await read();
      }
      return row;
    },
  };
}

export function useMyLearner() {
  return useQuery(myLearnerOptions());
}

export function useMyCheckins(traineeId?: string) {
  return useQuery({
    enabled: !!traineeId,
    queryKey: ["checkins", traineeId ?? ""],
    queryFn: async () =>
      unwrap<Checkin[]>(
        await supabase
          .from("daily_checkins")
          .select("*")
          .eq("trainee_id", traineeId!)
          .order("checkin_date", { ascending: false })
          .limit(30),
      ),
  });
}

export function useBoosters() {
  return useQuery({
    queryKey: ["boosters"],
    queryFn: async () =>
      unwrap<Booster[]>(
        await supabase.from("doer_boosters").select("*").eq("active", true).order("display_order"),
      ),
  });
}

export function useBoosterCompletions(traineeId?: string) {
  return useQuery({
    enabled: !!traineeId,
    queryKey: ["booster-completions", traineeId ?? ""],
    queryFn: async () =>
      unwrap<BoosterCompletion[]>(
        await supabase
          .from("booster_completions")
          .select("*")
          .eq("trainee_id", traineeId!)
          .order("completed_on", { ascending: false })
          .limit(60),
      ),
  });
}

export function useCoachMessages() {
  return useQuery({
    queryKey: ["coach-messages"],
    queryFn: async () =>
      unwrap<CoachMessage[]>(await supabase.from("coach_messages").select("*").order("sort_order")),
  });
}

export function useAchievements() {
  return useQuery({
    queryKey: ["achievements"],
    queryFn: async () =>
      unwrap<Achievement[]>(await supabase.from("achievements").select("*").order("sort_order")),
  });
}

export function usePauses(traineeId?: string) {
  return useQuery({
    enabled: !!traineeId,
    queryKey: ["pauses", traineeId ?? ""],
    queryFn: async () =>
      unwrap<PauseReflection[]>(
        await supabase
          .from("pause_reflections")
          .select("*")
          .eq("trainee_id", traineeId!)
          .order("reflection_date", { ascending: false })
          .limit(30),
      ),
  });
}

export function useXpEvents(traineeId?: string) {
  return useQuery({
    enabled: !!traineeId,
    queryKey: ["xp-events", traineeId ?? ""],
    queryFn: async () =>
      unwrap<XpEvent[]>(
        await supabase
          .from("xp_events")
          .select("*")
          .eq("trainee_id", traineeId!)
          .order("created_at", { ascending: false })
          .limit(50),
      ),
  });
}

/** ---------- Mutations ---------- */

/** Streak = consecutive weekdays (weekends skipped) with a check-in, counting back from today. */
export function streakFrom(dates: string[], today = todayIso()) {
  return weekdayStreak(dates, today);
}


export function useLearnerActions(traineeId?: string) {
  const qc = useQueryClient();
  const submit = useServerFn(submitLearnerAction);
  const invalidate = () => {
    ["my-learner", "checkins", "booster-completions", "pauses", "xp-events", "trainees"].forEach(
      (key) => qc.invalidateQueries({ queryKey: [key] }),
    );
  };

  const checkIn = useMutation({
    mutationFn: async (energy: EnergyLevel) => {
      if (!traineeId) throw new Error("No learner profile linked yet.");
      const { error } = await supabase
        .from("daily_checkins")
        .upsert({ trainee_id: traineeId, energy_level: energy, checkin_date: todayIso() } as never, {
          onConflict: "trainee_id,checkin_date",
        });
      if (error) throw new Error(error.message);
      await submit({ data: { kind: "award_checkin", date: todayIso() } as never });
    },
    onSuccess: invalidate,
  });

  const completeBooster = useMutation({
    mutationFn: async (booster: Booster) => {
      if (!traineeId) throw new Error("No learner profile linked yet.");
      const { error } = await supabase.from("booster_completions").insert({
        trainee_id: traineeId,
        booster_id: booster.id,
        completed_on: todayIso(),
        xp_awarded: booster.xp_reward,
      } as never);
      // 23505: already saved today (e.g. a retry after the XP step failed) — award XP anyway.
      if (error && error.code !== "23505") throw new Error(error.message);
      await submit({ data: { kind: "award_booster", boosterId: booster.id, date: todayIso() } as never });
    },
    onSuccess: invalidate,
  });

  const savePause = useMutation({
    mutationFn: async (input: {
      focus: string;
      commitment: string;
      skipped?: boolean;
      energy_level?: string | null;
      prompt?: string | null;
    }) => {
      if (!traineeId) throw new Error("No learner profile linked yet.");
      const { error } = await supabase.from("pause_reflections").upsert(
        {
          trainee_id: traineeId,
          reflection_date: todayIso(),
          focus_text: input.focus || null,
          commitment_text: input.commitment || null,
          skipped: input.skipped ?? false,
          energy_level: input.energy_level ?? null,
          prompt: input.prompt ?? null,
        } as never,
        { onConflict: "trainee_id,reflection_date" } as never,
      );
      if (error) throw new Error(error.message);
      if (input.skipped) return { feedback: "I'll be here when you're ready to pause and reflect." };
      const fallback = "Thanks for pausing to reflect — your next step is clearer because you named it.";
      // The reflection is saved at this point; XP and Alfred feedback must not turn it into an error.
      try {
        await submit({ data: { kind: "award_pause", date: todayIso() } as never });
      } catch (awardError) {
        console.error("[pause] XP award failed:", awardError);
      }
      try {
        return await submit({
          data: {
            kind: "alfred_feedback",
            prompt: input.prompt ?? "Daily reflection",
            responseText: [input.focus, input.commitment].filter(Boolean).join(" — "),
            outcome: "saved",
            fallback,
          },
        });
      } catch (feedbackError) {
        console.error("[pause] Alfred feedback failed:", feedbackError);
        return { feedback: fallback };
      }
    },
    onSuccess: invalidate,
  });

  const continueJourney = useMutation({
    mutationFn: async (step: string) => {
      if (!traineeId) throw new Error("No learner profile linked yet.");
      return await submit({ data: { kind: "continue_journey", step } });
    },
    onSuccess: invalidate,
  });

  return { checkIn, completeBooster, savePause, continueJourney };
}

/** Deterministic booster of the day so everyone sees the same one. */
export function boosterOfTheDay(boosters: Booster[], date = todayIso()) {
  if (boosters.length === 0) return null;
  const seed = Number(date.replaceAll("-", ""));
  return boosters[seed % boosters.length]!;
}

export const JOURNEY_SUBTITLES: Record<string, string> = {
  onboarding: "You're getting set up. One small step at a time.",
  foundations: "Building the habits that make a great Doer.",
  client_ready: "Getting you ready to work with real clients.",
  launch: "The final stretch — you're nearly there.",
};

export function journeyLabel(journey: string) {
  return journey
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/** ---------- Success Pulse (SPS-001) ---------- */

export type PulseKey = "on_track" | "attention" | "intervention";

export const PULSE: Record<PulseKey, { dot: string; label: string; meaning: string }> = {
  on_track: {
    dot: "🟢",
    label: "On Track",
    meaning: "You're progressing well. Keep doing what you're doing.",
  },
  attention: {
    dot: "🟡",
    label: "Needs Attention",
    meaning: "A little extra support could help right now.",
  },
  intervention: {
    dot: "🔴",
    label: "Needs Intervention",
    meaning: "Your trainer will reach out — support is on the way.",
  },
};

export function pulseFor(riskLevel?: string | null): PulseKey {
  if (riskLevel === "red") return "intervention";
  if (riskLevel === "yellow") return "attention";
  return "on_track";
}

/** ---------- Extra types ---------- */

export type MotivationMessage = {
  id: string;
  energy_level: EnergyLevel;
  question: string;
  coach_message: string;
  category: string;
  active: boolean;
  display_order: number;
};

export type LessonReflection = {
  id: string;
  trainee_id: string;
  lesson_name: string;
  day_number: number | null;
  confidence: "ready" | "practice" | "not_confident";
  application: string;
  support_need: string | null;
  created_at: string;
};

export type LearnerPreferences = {
  trainee_id: string;
  learning_reminders: boolean;
  booster_reminders: boolean;
  reflection_reminders: boolean;
  announcements: boolean;
  font_size: string;
};

export const CONFIDENCE_OPTIONS = [
  { key: "ready", label: "I'm ready to use it." },
  { key: "practice", label: "I need a little more practice." },
  { key: "not_confident", label: "I'm still not confident." },
] as const;

export const SUPPORT_OPTIONS = [
  "Review lesson again",
  "More examples",
  "Practice activity",
  "Talk to my Trainer",
  "Other",
] as const;

/** ---------- Extra queries ---------- */

export function useMotivationMessages() {
  return useQuery({
    queryKey: ["motivation-messages"],
    queryFn: async () =>
      unwrap<MotivationMessage[]>(
        await supabase
          .from("motivation_messages")
          .select("*")
          .eq("active", true)
          .order("display_order"),
      ),
  });
}

export function useLessonReflections(traineeId?: string) {
  return useQuery({
    enabled: !!traineeId,
    queryKey: ["lesson-reflections", traineeId ?? ""],
    queryFn: async () =>
      unwrap<LessonReflection[]>(
        await supabase
          .from("lesson_reflections")
          .select("*")
          .eq("trainee_id", traineeId!)
          .order("created_at", { ascending: false })
          .limit(50),
      ),
  });
}

export function useLearnerPreferences(traineeId?: string) {
  return useQuery({
    enabled: !!traineeId,
    queryKey: ["learner-preferences", traineeId ?? ""],
    queryFn: async (): Promise<LearnerPreferences | null> => {
      const { data, error } = await supabase
        .from("learner_preferences")
        .select("*")
        .eq("trainee_id", traineeId!)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as unknown as LearnerPreferences) ?? null;
    },
  });
}

/** ---------- Extra mutations ---------- */

export function useSavePreferences(traineeId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<LearnerPreferences>) => {
      if (!traineeId) throw new Error("No learner profile linked yet.");
      const { error } = await supabase
        .from("learner_preferences")
        .upsert(
          { trainee_id: traineeId, ...patch } as never,
          { onConflict: "trainee_id" } as never,
        );
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["learner-preferences"] }),
  });
}

export function useSupportRequest(traineeId?: string) {
  return useMutation({
    mutationFn: async (input: { kind: string; message: string }) => {
      if (!traineeId) throw new Error("No learner profile linked yet.");
      const { error } = await supabase
        .from("support_requests")
        .insert({ trainee_id: traineeId, kind: input.kind, message: input.message } as never);
      if (error) throw new Error(error.message);
    },
  });
}

export function useSaveLessonReflection(traineeId?: string) {
  const qc = useQueryClient();
  const submit = useServerFn(submitLearnerAction);
  return useMutation({
    mutationFn: async (input: {
      lesson_name: string;
      day_number?: number | null;
      confidence: LessonReflection["confidence"];
      application: string;
      support_need?: string | null;
    }) => {
      if (!traineeId) throw new Error("No learner profile linked yet.");
      const { error } = await supabase.from("lesson_reflections").insert({
        trainee_id: traineeId,
        lesson_name: input.lesson_name,
        day_number: input.day_number ?? null,
        confidence: input.confidence,
        application: input.application,
        support_need: input.support_need ?? null,
      } as never);
      if (error) throw new Error(error.message);
      await submit({ data: { kind: "award_reflection", date: todayIso() } as never });
      if (input.confidence === "not_confident" || input.support_need === "Talk to my Trainer") {
        await supabase.from("behavioral_concerns").insert({
          trainee_id: traineeId,
          severity: input.confidence === "not_confident" ? "medium" : "low",
          note: `Support requested after "${input.lesson_name}": ${input.support_need ?? "low confidence"}`,
        } as never);
      }
      return await submit({
        data: {
          kind: "alfred_feedback",
          prompt: `How will you apply ${input.lesson_name}?`,
          responseText: [input.application, input.support_need].filter(Boolean).join(" — "),
          outcome: "saved",
          fallback: "Great reflection — you connected today's lesson to a practical next step.",
        },
      });
    },
    onSuccess: () => {
      ["lesson-reflections", "my-learner", "xp-events", "trainees"].forEach((key) =>
        qc.invalidateQueries({ queryKey: [key] }),
      );
    },
  });
}

/** ---------- Helpers ---------- */

/** Longest run of consecutive days in a set of ISO dates. */
export function bestStreak(dates: string[]) {
  const sorted = [...new Set(dates)].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    if (prev) {
      const gap = (Date.parse(`${d}T00:00:00Z`) - Date.parse(`${prev}T00:00:00Z`)) / 86400000;
      run = gap === 1 ? run + 1 : 1;
    } else {
      run = 1;
    }
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export function withinLastDays(iso: string, days: number, today = todayIso()) {
  const diff =
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(iso.slice(0, 10) + "T00:00:00Z")) / 86400000;
  return diff >= 0 && diff < days;
}

/** Rotate matching prompts by date so learners don't see the same one daily. */
export function promptFor(
  messages: MotivationMessage[],
  energy: EnergyLevel | undefined,
  date = todayIso(),
) {
  const pool = messages.filter((m) => m.energy_level === (energy ?? "okay"));
  if (pool.length === 0) return null;
  const seed = Number(date.replaceAll("-", ""));
  return pool[seed % pool.length]!;
}

/** ---------- Journey path + pop quizzes ---------- */

export type QuizAttempt = {
  id: string;
  trainee_id: string;
  module_title: string;
  day_number: number | null;
  question: string;
  selected_index: number;
  correct_index: number;
  is_correct: boolean;
  xp_awarded: number;
  attempted_on: string;
  created_at: string;
};

export const QUIZ_XP = { correct: 20, wrong: 0 } as const;

export function useQuizAttempts(traineeId?: string) {
  return useQuery({
    enabled: !!traineeId,
    queryKey: ["quiz-attempts", traineeId ?? ""],
    queryFn: async () =>
      unwrap<QuizAttempt[]>(
        await supabase
          .from("quiz_attempts")
          .select("*")
          .eq("trainee_id", traineeId!)
          .order("created_at", { ascending: false })
          .limit(100),
      ),
  });
}

/** All recent attempts across trainees — used by the trainer Early Warning table. */
export function useAllQuizAttempts() {
  return useQuery({
    queryKey: ["quiz-attempts-all"],
    queryFn: async () =>
      unwrap<QuizAttempt[]>(
        await supabase
          .from("quiz_attempts")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(400),
      ),
  });
}

export function useRecordQuiz(traineeId?: string) {
  const qc = useQueryClient();
  const submit = useServerFn(submitLearnerAction);
  return useMutation({
    mutationFn: async (input: {
      module_title: string;
      day_number?: number | null;
      question: string;
      selected_index: number;
      correct_index: number;
    }) => {
      if (!traineeId) throw new Error("No learner profile linked yet.");
      return await submit({ data: { kind: "quiz", moduleTitle: input.module_title, dayNumber: input.day_number, selectedIndex: input.selected_index } });
    },
    onSuccess: () => {
      ["quiz-attempts", "quiz-attempts-all", "my-learner", "xp-events", "trainees"].forEach((key) =>
        qc.invalidateQueries({ queryKey: [key] }),
      );
    },
  });
}

/** ---------- Morning spot quiz (expires 9:01 AM, wrong answers earn nothing) ---------- */

export const SPOT_QUIZ_TITLE = "Morning Spot Quiz";
export const SPOT_QUIZ_XP = { correct: 10, wrong: 0 } as const;
/** Local cut-off: 9:01 AM. */
export const SPOT_QUIZ_DEADLINE = { hour: 9, minute: 1 } as const;

export function spotQuizDeadline(now = new Date()) {
  const d = new Date(now);
  d.setHours(SPOT_QUIZ_DEADLINE.hour, SPOT_QUIZ_DEADLINE.minute, 0, 0);
  return d;
}

export function useRecordSpotQuiz(traineeId?: string) {
  const qc = useQueryClient();
  const submit = useServerFn(submitLearnerAction);
  return useMutation({
    mutationFn: async (input: {
      day_number?: number | null;
      question: string;
      selected_index: number;
      correct_index: number;
    }) => {
      if (!traineeId) throw new Error("No learner profile linked yet.");
      if (Date.now() >= spotQuizDeadline().getTime()) {
        throw new Error("The morning spot quiz has closed for today.");
      }
      return await submit({ data: { kind: "spot_quiz", dayNumber: input.day_number, selectedIndex: input.selected_index, timezoneOffset: new Date().getTimezoneOffset() } });
    },
    onSuccess: () => {
      ["quiz-attempts", "quiz-attempts-all", "my-learner", "xp-events", "trainees", "daily-xp"].forEach((key) =>
        qc.invalidateQueries({ queryKey: [key] }),
      );
    },
  });
}

export function useSetLearningPath(traineeId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: { learning_path?: string; onboarding_track?: string }) => {
      if (!traineeId) throw new Error("No learner profile linked yet.");
      const { error } = await supabase
        .from("trainees")
        .update(patch as never)
        .eq("id", traineeId);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-learner"] }),
  });
}
