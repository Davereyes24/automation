import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Checkin, LessonReflection, PauseReflection } from "./learner";

/** Recent learner signals across a trainer's cohorts (DG-006 / DG-007). */

export type SupportRequest = {
  id: string;
  trainee_id: string;
  kind: string;
  message: string;
  status: string;
  created_at: string;
};

export type BoosterCompletionRow = {
  id: string;
  trainee_id: string;
  booster_id: string;
  completed_on: string;
  xp_awarded: number;
};

function unwrap<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return (res.data ?? []) as T;
}

export function useRecentCheckins() {
  return useQuery({
    queryKey: ["all-checkins"],
    queryFn: async () =>
      unwrap<Checkin[]>(
        await supabase
          .from("daily_checkins")
          .select("*")
          .order("checkin_date", { ascending: false })
          .limit(300),
      ),
  });
}

export function useRecentPauses() {
  return useQuery({
    queryKey: ["all-pauses"],
    queryFn: async () =>
      unwrap<(PauseReflection & { energy_level: string | null; created_at: string })[]>(
        await supabase
          .from("pause_reflections")
          .select("*")
          .order("reflection_date", { ascending: false })
          .limit(300),
      ),
  });
}

export function useRecentLessonReflections() {
  return useQuery({
    queryKey: ["all-lesson-reflections"],
    queryFn: async () =>
      unwrap<LessonReflection[]>(
        await supabase
          .from("lesson_reflections")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(300),
      ),
  });
}

/** Lesson reflections across the trainer's visible roster for journey comparisons. */
export function useCohortLessonReflections(cohortTraineeIds: string[]) {
  const stableIds = [...cohortTraineeIds].sort();
  return useQuery({
    enabled: stableIds.length > 0,
    queryKey: ["cohort-lesson-reflections", stableIds],
    queryFn: async () =>
      unwrap<LessonReflection[]>(
        await supabase
          .from("lesson_reflections")
          .select("*")
          .in("trainee_id", stableIds)
          .order("created_at", { ascending: false }),
      ),
  });
}

export function useSupportRequests() {
  return useQuery({
    queryKey: ["support-requests"],
    queryFn: async () =>
      unwrap<SupportRequest[]>(
        await supabase
          .from("support_requests")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(200),
      ),
  });
}

export function useRecentBoosterCompletions() {
  return useQuery({
    queryKey: ["all-booster-completions"],
    queryFn: async () =>
      unwrap<BoosterCompletionRow[]>(
        await supabase
          .from("booster_completions")
          .select("*")
          .order("completed_on", { ascending: false })
          .limit(300),
      ),
  });
}

/** Days between an ISO date and today. */
export function daysSince(iso?: string | null, today = new Date()) {
  if (!iso) return null;
  const then = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  const now = new Date(`${today.toISOString().slice(0, 10)}T00:00:00Z`);
  return Math.round((now.getTime() - then.getTime()) / 86_400_000);
}

export function relativeDay(iso?: string | null) {
  const d = daysSince(iso);
  if (d === null) return "No activity yet";
  if (d <= 0) return "Today";
  if (d === 1) return "Yesterday";
  return `${d} days ago`;
}

/** A short, human reason why a learner needs the trainer's attention. */
export function attentionReason(input: {
  lastCheckin?: string | null;
  lowConfidence?: boolean;
  supportRequested?: boolean;
  riskLevel?: string | null;
}): string | null {
  if (input.supportRequested) return "Requested trainer support";
  if (input.lowConfidence) return "Low confidence after latest lesson";
  const gap = daysSince(input.lastCheckin ?? null);
  if (gap === null) return "Has not checked in yet";
  if (gap >= 3) return `No activity for ${gap} days`;
  if (input.riskLevel === "red") return "Needs immediate coaching";
  if (input.riskLevel === "yellow") return "May benefit from extra support";
  return null;
}
