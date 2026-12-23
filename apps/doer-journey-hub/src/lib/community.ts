import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { todayIso, type Booster } from "@/lib/learner";
import { QUIZ_BANK, type PopQuiz } from "@/lib/curriculum";
import { useServerFn } from "@tanstack/react-start";
import { submitLearnerAction } from "@/lib/learner-actions.functions";

/** ---------- Daily tool links ---------- */

export const GROUP_URL =
  "https://dashboard.example.com/groups/YOUR_GROUP_ID";

export type QuickLink = { label: string; url: string; emoji: string; internal?: boolean };

export const QUICK_LINKS: QuickLink[] = [
  { label: "Example Co Learning Lab", url: "https://learninglab.example.com", emoji: "🎓" },
  { label: "Sprout", url: "https://hr.example.com/EmployeeDashboard.aspx", emoji: "🌱" },
  { label: "ChatGPT", url: "https://chat.openai.com", emoji: "🤖" },
  { label: "Gmail", url: "https://mail.google.com", emoji: "✉️" },
  { label: "Calendar", url: "https://calendar.google.com", emoji: "📅" },
  { label: "TNF", url: "https://form.jotform.com/YOUR_FORM", emoji: "📝" },
  { label: "VIA Feedback Form", url: "/via", emoji: "💬", internal: true },
  { label: "Example Co Group", url: GROUP_URL, emoji: "👥" },
];

/** ---------- Types ---------- */

export type Announcement = {
  id: string;
  title: string;
  body: string;
  kind: string;
  link_url: string | null;
  starts_on: string;
  ends_on: string | null;
  pinned: boolean;
  active: boolean;
  created_at: string;
};

export type LeaderboardRow = {
  id: string;
  username: string;
  xp: number;
  relative_position?: number;
  percentile?: number;
};

export type CommunityEvent = {
  id: string;
  trainee_id: string;
  kind: string;
  message: string;
  xp: number;
  created_at: string;
};

export type CommunityReaction = {
  id: string;
  event_id: string;
  trainee_id: string;
  emoji: string;
};

function unwrap<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return (res.data ?? []) as T;
}

/** ---------- Announcements ---------- */

export function useAnnouncements() {
  return useQuery({
    queryKey: ["announcements"],
    queryFn: async () =>
      unwrap<Announcement[]>(
        await supabase
          .from("announcements")
          .select("*")
          .eq("active", true)
          .order("pinned", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(20),
      ),
  });
}

/** ---------- Leaderboard ---------- */

export function useLeaderboard() {
  return useQuery({
    queryKey: ["leaderboard"],
    queryFn: async (): Promise<LeaderboardRow[]> => {
      const { data, error } = await supabase.rpc("get_my_ranking");
      if (error) throw new Error(error.message);
      return (data ?? []) as LeaderboardRow[];
    },
  });
}

export function rankOf(rows: LeaderboardRow[], id?: string) {
  if (!id) return null;
  const mine = rows.find((r) => r.id === id);
  return mine ? { rank: mine.percentile ?? 100, total: 100 } : null;
}

/** ---------- Community feed ---------- */

export function useCommunityFeed() {
  return useQuery({
    queryKey: ["community-feed"],
    queryFn: async () =>
      unwrap<CommunityEvent[]>(
        await supabase
          .from("community_events")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(60),
      ),
  });
}

export function useCommunityReactions() {
  return useQuery({
    queryKey: ["community-reactions"],
    queryFn: async () =>
      unwrap<CommunityReaction[]>(
        await supabase.from("community_reactions").select("*").limit(1000),
      ),
  });
}

export function usePostCommunityEvent(traineeId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { kind: string; message: string; xp?: number }) => {
      if (!traineeId) throw new Error("No learner profile linked yet.");
      const { error } = await supabase.from("community_events").insert({
        trainee_id: traineeId,
        kind: input.kind,
        message: input.message,
        xp: input.xp ?? 0,
      } as never);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["community-feed"] }),
  });
}

export function useToggleReaction(traineeId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { eventId: string; mine: string | null; emoji?: string }) => {
      if (!traineeId) throw new Error("No learner profile linked yet.");
      if (input.mine) {
        const { error } = await supabase.from("community_reactions").delete().eq("id", input.mine);
        if (error) throw new Error(error.message);
        return;
      }
      const { error } = await supabase.from("community_reactions").insert({
        event_id: input.eventId,
        trainee_id: traineeId,
        emoji: input.emoji ?? "👏",
      } as never);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["community-reactions"] }),
  });
}

async function addXp(traineeId: string, action: string, xp: number) {
  await supabase.from("xp_events").insert({ trainee_id: traineeId, action, xp } as never);
  const { data } = await supabase.from("trainees").select("xp").eq("id", traineeId).maybeSingle();
  const total = ((data as { xp?: number } | null)?.xp ?? 0) + xp;
  await supabase
    .from("trainees")
    .update({ xp: total } as never)
    .eq("id", traineeId);
  return total;
}

/** ---------- Check For Understanding ---------- */

export const CFU_XP = { correct: 15, wrong: 0 } as const;

export { cfuForStep } from "@/lib/curriculum";

export function useCfuAttempts(traineeId?: string) {
  return useQuery({
    enabled: !!traineeId,
    queryKey: ["cfu-attempts", traineeId ?? ""],
    queryFn: async () =>
      unwrap<{ id: string; attempted_on: string; is_correct: boolean; question: string }[]>(
        await supabase
          .from("cfu_attempts")
          .select("id, attempted_on, is_correct, question")
          .eq("trainee_id", traineeId!)
          .order("created_at", { ascending: false })
          .limit(50),
      ),
  });
}

export function useRecordCfu(traineeId?: string) {
  const qc = useQueryClient();
  const submit = useServerFn(submitLearnerAction);
  return useMutation({
    mutationFn: async (input: {
      question: string;
      step: string;
      selected_index: number;
      correct_index: number;
      day_number?: number | null;
    }) => {
      if (!traineeId) throw new Error("No learner profile linked yet.");
      return await submit({ data: { kind: "cfu", step: input.step, dayNumber: input.day_number, selectedIndex: input.selected_index } });
    },
    onSuccess: () => {
      ["cfu-attempts", "my-learner", "xp-events", "leaderboard"].forEach((k) =>
        qc.invalidateQueries({ queryKey: [k] }),
      );
    },
  });
}

/** ---------- Feedback ---------- */

export function useSendAppFeedback(traineeId?: string) {
  return useMutation({
    mutationFn: async (input: { rating: number; category: string; message: string }) => {
      const { error } = await supabase.from("app_feedback").insert({
        trainee_id: traineeId ?? null,
        rating: input.rating,
        category: input.category,
        message: input.message,
      } as never);
      if (error) throw new Error(error.message);
    },
  });
}

export function useAppFeedbackList() {
  return useQuery({
    queryKey: ["app-feedback"],
    queryFn: async () =>
      unwrap<
        {
          id: string;
          rating: number | null;
          category: string;
          message: string;
          created_at: string;
        }[]
      >(
        await supabase
          .from("app_feedback")
          .select("id, rating, category, message, created_at")
          .order("created_at", { ascending: false })
          .limit(50),
      ),
  });
}

/** ---------- Profile fields (username, cohort number, schedule, avatar) ---------- */

export const OB_COHORT_NUMBERS = Array.from({ length: 52 }, (_, i) => i + 1);

export function suggestUsername(fullName: string) {
  const [first = "", last = ""] = fullName.trim().split(/\s+/);
  const initial = last ? ` ${last.charAt(0).toUpperCase()}.` : "";
  return `${first.charAt(0).toUpperCase()}${first.slice(1)}${initial}`;
}

export function useUpdateLearner(traineeId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Record<string, unknown>) => {
      if (!traineeId) throw new Error("No learner profile linked yet.");
      const { error } = await supabase
        .from("trainees")
        .update(patch as never)
        .eq("id", traineeId);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      ["my-learner", "leaderboard", "trainees"].forEach((k) =>
        qc.invalidateQueries({ queryKey: [k] }),
      );
    },
  });
}

/** ---------- Daily boosters: exactly three, rotating ---------- */

export function dailyBoosters(boosters: Booster[], date = todayIso(), count = 3) {
  if (boosters.length === 0) return [];
  const pool = [...boosters].sort((a, b) => a.display_order - b.display_order);
  const seed = Number(date.replaceAll("-", ""));
  const picked: Booster[] = [];
  for (let i = 0; i < Math.min(count, pool.length); i++) {
    picked.push(pool[(seed + i * 7) % pool.length]!);
  }
  return picked.filter((b, i, arr) => arr.findIndex((x) => x.id === b.id) === i);
}

export function useCompleteMeasuredBooster(traineeId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { booster: Booster; value: string }) => {
      if (!traineeId) throw new Error("No learner profile linked yet.");
      const { error } = await supabase.from("booster_completions").insert({
        trainee_id: traineeId,
        booster_id: input.booster.id,
        completed_on: todayIso(),
        xp_awarded: input.booster.xp_reward,
        measure_value: input.value || null,
      } as never);
      if (error) throw new Error(error.message);
      await addXp(traineeId, "doer_booster", input.booster.xp_reward);
    },
    onSuccess: () => {
      ["booster-completions", "my-learner", "xp-events", "leaderboard"].forEach((k) =>
        qc.invalidateQueries({ queryKey: [k] }),
      );
    },
  });
}

/** ---------- Schedule + break reminders ---------- */

export const DEFAULT_SHIFT = { start: "23:00", end: "07:00" };

export function formatTime(t?: string | null) {
  if (!t) return "—";
  const [h = "0", m = "00"] = t.split(":");
  const hour = Number(h);
  const suffix = hour >= 12 ? "pm" : "am";
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve}:${m} ${suffix}`;
}

function minutes(t?: string | null) {
  if (!t) return 0;
  const [h = "0", m = "0"] = t.split(":");
  return Number(h) * 60 + Number(m);
}

/** Break sits at the midpoint of the shift. Returns copy for the reminder card. */
export function scheduleInfo(
  shiftStart = DEFAULT_SHIFT.start,
  shiftEnd = DEFAULT_SHIFT.end,
  breakMinutes = 60,
  now = new Date(),
) {
  const start = minutes(shiftStart);
  const end = minutes(shiftEnd);
  const length = (end - start + 1440) % 1440 || 1440;
  const breakStart = (start + Math.round(length / 2)) % 1440;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const untilBreak = (breakStart - nowMin + 1440) % 1440;
  const onBreak = untilBreak === 0 || untilBreak > 1440 - breakMinutes;
  const breakLabel = `${formatTime(`${String(Math.floor(breakStart / 60)).padStart(2, "0")}:${String(breakStart % 60).padStart(2, "0")}`)}`;
  return {
    shiftLabel: `${formatTime(shiftStart)} – ${formatTime(shiftEnd)}`,
    breakLabel,
    breakMinutes,
    onBreak,
    minutesToBreak: untilBreak,
  };
}

/** ---------- Reminders / notifications feed ---------- */

export type Reminder = {
  id: string;
  tone: "info" | "warn" | "good";
  status: "upcoming" | "delayed" | "overdue";
  title: string;
  detail: string;
};

export function buildReminders(input: {
  checkedInToday: boolean;
  reflectedToday: boolean;
  boostersDoneToday: number;
  boostersTotal: number;
  quizzesToday: number;
  modulesToday: number;
  openChallenges: number;
  announcements: Announcement[];
  breakLabel: string;
}): Reminder[] {
  const out: Reminder[] = [];
  if (!input.checkedInToday)
    out.push({
      id: "checkin",
      tone: "warn",
      status: new Date().getHours() >= 9 ? "overdue" : "upcoming",
      title: "Energy check-in due",
      detail: "It takes five seconds and opens today's modules.",
    });
  if (input.checkedInToday && !input.reflectedToday)
    out.push({
      id: "reflection",
      tone: "info",
      status: "delayed",
      title: "Reflection not saved yet",
      detail: "Write today's goal and one thing you're grateful for.",
    });
  if (input.boostersDoneToday < input.boostersTotal)
    out.push({
      id: "boosters",
      tone: "info",
      status: "upcoming",
      title: `${input.boostersTotal - input.boostersDoneToday} habit${
        input.boostersTotal - input.boostersDoneToday === 1 ? "" : "s"
      } left today`,
      detail: "Each one takes a few minutes and earns points.",
    });
  if (input.modulesToday > 0 && input.quizzesToday < input.modulesToday)
    out.push({
      id: "quiz",
      tone: "warn",
      status: "overdue",
      title: "Module quiz outstanding",
      detail: "Finish the quiz to complete today's module.",
    });
  if (input.openChallenges > 0)
    out.push({
      id: "challenge",
      tone: "info",
      status: "upcoming",
      title: `${input.openChallenges} mini challenge${input.openChallenges === 1 ? "" : "s"} open`,
      detail: "Bonus points for taking one on today.",
    });
  out.push({
    id: "break",
    tone: "good",
    status: "upcoming",
    title: `Break at ${input.breakLabel}`,
    detail: "Step away from the screen — you'll come back sharper.",
  });
  for (const a of input.announcements.slice(0, 3))
    out.push({ id: `ann-${a.id}`, tone: "good", status: "upcoming", title: a.title, detail: a.body });
  return out;
}
