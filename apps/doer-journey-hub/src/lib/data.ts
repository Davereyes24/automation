import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import type { RiskLevel } from "./domain";
import { DEFAULT_SETTINGS, type EwsRule, type EwsSettings } from "./ews";
import { recalculateEws } from "./ews.functions";
import { readAllPages } from "./attendance-pagination";

export type Profile = {
  id: string;
  user_id: string | null;
  full_name: string;
  email: string | null;
  role: string;
};

export type Cohort = {
  id: string;
  name: string;
  start_date: string;
  current_day: number;
  status: string;
  facilitator_id: string | null;
};

export { effectiveCohortDay } from "./cohort-day";

/** Every trainer sees every cohort; a Training Facilitator's own cohorts are listed first. */
export function cohortsMineFirst<C extends Pick<Cohort, "facilitator_id">>(
  cohorts: C[],
  profile: { id: string; role: string } | null | undefined,
): C[] {
  if (profile?.role !== "training_facilitator") return cohorts;
  const isMine = (c: C) => c.facilitator_id === profile.id;
  return [...cohorts.filter(isMine), ...cohorts.filter((c) => !isMine(c))];
}

/** Boosters and challenges follow the 20-day workbook; later days reuse the last day's set. */
export function workbookDay(day: number) {
  return Math.max(1, Math.min(20, day));
}

export type Trainee = {
  id: string;
  cohort_id: string;
  full_name: string;
  email: string | null;
  project_status: string;
  founder_readiness: number;
  risk_level: RiskLevel;
  risk_score: number;
  journey?: string;
  learning_path?: string;
  onboarding_track?: string;
  last_seen_at?: string | null;
  /** Left out of cohort stats, e.g. Learning Lab access suspended. */
  excluded_from_stats?: boolean;
  excluded_reason?: string | null;
  excluded_at?: string | null;
};

export type QueueItem = {
  id: string;
  assignee_id: string | null;
  trainee_id: string | null;
  cohort_id: string | null;
  item_type: string;
  title: string;
  detail: string | null;
  priority: number;
  status: string;
  due_date: string;
  reassess_date: string | null;
  documentation: string | null;
  protocol: string | null;
  level: string | null;
  checklist: { step: string; label: string; done: boolean }[];
  days_at_level: number;
  ews_flag_id?: string | null;
};

export type Intervention = {
  id: string;
  trainee_id: string;
  facilitator_id: string | null;
  intervention_type: string;
  summary: string;
  outcome: string | null;
  status: string;
  follow_up_date: string | null;
  created_at: string;
};

function unwrap<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return (res.data ?? []) as T;
}

export function myProfileOptions(userId?: string) {
  return {
    queryKey: ["my-profile", userId ?? "session"],
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<Profile | null> => {
      const id = userId ?? (await supabase.auth.getSession()).data.session?.user.id;
      if (!id) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as unknown as Profile) ?? null;
    },
  };
}

export function useMyProfile() {
  return useQuery(myProfileOptions());
}

export function useProfiles() {
  return useQuery({
    queryKey: ["profiles"],
    queryFn: async () =>
      unwrap<Profile[]>(await supabase.from("profiles").select("*").order("full_name")),
  });
}

export function useCohorts() {
  return useQuery({
    queryKey: ["cohorts"],
    queryFn: async () =>
      unwrap<Cohort[]>(await supabase.from("cohorts").select("*").order("current_day")),
  });
}

export function useCohort(id: string) {
  return useQuery({
    enabled: !!id,
    queryKey: ["cohort", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("cohorts").select("*").eq("id", id).maybeSingle();
      if (error) throw new Error(error.message);
      return (data as unknown as Cohort) ?? null;
    },
  });
}

/**
 * Learners in Doer GO. Doers excluded from stats (e.g. Learning Lab access
 * suspended) are left out unless `includeExcluded` is set, so cohort counts,
 * attendance rates and progress averages skip them by default.
 */
export function useTrainees(cohortId?: string, opts?: { includeExcluded?: boolean }) {
  const includeExcluded = opts?.includeExcluded ?? false;
  return useQuery({
    queryKey: ["trainees", cohortId ?? "all", includeExcluded ? "with-excluded" : "counted"],
    queryFn: async () => {
      let q = supabase.from("trainees").select("*").order("full_name");
      if (cohortId) q = q.eq("cohort_id", cohortId);
      if (!includeExcluded) q = q.eq("excluded_from_stats" as never, false as never);
      return unwrap<Trainee[]>(await q);
    },
  });
}

/** IDs of Doers excluded from stats. */
async function fetchExcludedTraineeIds(): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("trainees")
    .select("id")
    .eq("excluded_from_stats" as never, true as never);
  if (error) throw new Error(error.message);
  return new Set(((data ?? []) as unknown as { id: string }[]).map((r) => r.id));
}

/** Drops excluded Doers' rows from cohort-wide data; a single Doer's own query keeps everything. */
async function withoutExcluded<T extends { trainee_id: string }>(rows: T[], traineeId?: string): Promise<T[]> {
  if (traineeId) return rows;
  const excluded = await fetchExcludedTraineeIds();
  return excluded.size ? rows.filter((r) => !excluded.has(r.trainee_id)) : rows;
}

export function useTrainee(id: string) {
  return useQuery({
    queryKey: ["trainee", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("trainees")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as unknown as Trainee) ?? null;
    },
  });
}

export function useCohortDays() {
  return useQuery({
    queryKey: ["cohort-days"],
    queryFn: async () =>
      unwrap<
        {
          id: string;
          day_number: number;
          phase: number;
          phase_name: string;
          objective: string;
          facilitator_activities: string[];
          community_activities: string[];
          learning_milestone: string;
        }[]
      >(await supabase.from("cohort_days").select("*").order("day_number")),
  });
}

export function useAttendance(filter?: { traineeId?: string; cohortId?: string }) {
  return useQuery({
    queryKey: ["attendance", filter?.traineeId ?? "", filter?.cohortId ?? ""],
    queryFn: async () => {
      let q = supabase.from("attendance_records").select("id, trainee_id, cohort_id, day_number, status, zoom_minutes, recorded_on, camera_on, participated");
      if (filter?.traineeId) q = q.eq("trainee_id", filter.traineeId);
      if (filter?.cohortId) q = q.eq("cohort_id", filter.cohortId);
      return unwrap<
        {
          id: string;
          trainee_id: string;
          cohort_id: string;
          day_number: number;
          status: string;
          zoom_minutes: number;
          recorded_on: string;
          camera_on: boolean;
          participated: boolean;
        }[]
      >( { data: await withoutExcluded(await readAllPages(async (from, to) => {
        const result = await q.order("day_number").order("id").range(from, to);
        if (result.error) throw new Error(result.error.message);
        return result.data ?? [];
      }), filter?.traineeId), error: null });
    },
  });
}

export function useLearningProgress(traineeId?: string) {
  return useQuery({
    queryKey: ["learning", traineeId ?? "all"],
    queryFn: async () => {
      let q = supabase.from("learning_progress").select("*");
      if (traineeId) q = q.eq("trainee_id", traineeId);
      return withoutExcluded(unwrap<
        {
          id: string;
          trainee_id: string;
          module_name: string;
          completion_pct: number;
          quiz_score: number | null;
          expected_pct: number;
          last_activity_on: string;
        }[]
      >(await q), traineeId);
    },
  });
}

export function useEngagement(traineeId?: string) {
  return useQuery({
    queryKey: ["engagement", traineeId ?? "all"],
    queryFn: async () => {
      let q = supabase.from("engagement_scores").select("*");
      if (traineeId) q = q.eq("trainee_id", traineeId);
      return withoutExcluded(unwrap<
        {
          id: string;
          trainee_id: string;
          community_posts: number;
          pop_quiz_participation: number;
          engagement_score: number;
          recorded_on: string;
          quiz_taken: boolean;
          quiz_score: number | null;
        }[]
      >(await q), traineeId);
    },
  });
}

export function useSubmissions(traineeId?: string) {
  return useQuery({
    queryKey: ["submissions", traineeId ?? "all"],
    queryFn: async () => {
      let q = supabase.from("project_submissions").select("*");
      if (traineeId) q = q.eq("trainee_id", traineeId);
      return withoutExcluded(unwrap<
        {
          id: string;
          trainee_id: string;
          title: string;
          status: string;
          score: number | null;
          feedback: string | null;
          submitted_at: string | null;
          due_date: string | null;
        }[]
      >(await q), traineeId);
    },
  });
}

export function useEwsRules() {
  return useQuery({
    queryKey: ["ews-rules"],
    queryFn: async () =>
      unwrap<EwsRule[]>(await supabase.from("ews_rules").select("*").order("sort_order")),
  });
}

export function useEwsFlags(traineeId?: string) {
  return useQuery({
    queryKey: ["ews-flags", traineeId ?? "all"],
    queryFn: async () => {
      let q = supabase.from("ews_flags").select("*").order("created_at", { ascending: false });
      if (traineeId) q = q.eq("trainee_id", traineeId);
      return unwrap<
        {
          id: string;
          trainee_id: string;
          score: number;
          level: RiskLevel;
          reasons: string[];
          resolved: boolean;
          created_at: string;
        }[]
      >(await q);
    },
  });
}

export function useQueueItems(assigneeId?: string) {
  return useQuery({
    queryKey: ["queue", assigneeId ?? "all"],
    queryFn: async () => {
      let q = supabase.from("action_queue_items").select("*").order("priority").order("due_date");
      if (assigneeId) q = q.eq("assignee_id", assigneeId);
      return unwrap<QueueItem[]>(await q);
    },
  });
}

export function useInterventions(traineeId?: string) {
  return useQuery({
    queryKey: ["interventions", traineeId ?? "all"],
    queryFn: async () => {
      let q = supabase.from("interventions").select("*").order("created_at", { ascending: false });
      if (traineeId) q = q.eq("trainee_id", traineeId);
      return unwrap<Intervention[]>(await q);
    },
  });
}

export function useCoachingNotes(traineeId: string) {
  return useQuery({
    queryKey: ["coaching-notes", traineeId],
    queryFn: async () =>
      unwrap<
        {
          id: string;
          trainee_id: string;
          author_name: string | null;
          note: string;
          created_at: string;
        }[]
      >(
        await supabase
          .from("coaching_notes")
          .select("*")
          .eq("trainee_id", traineeId)
          .order("created_at", { ascending: false }),
      ),
  });
}

export function useTableMutation(table: string, invalidate: string[]) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (op: {
      action: "insert" | "update";
      values: Record<string, unknown>;
      id?: string;
    }) => {
      const builder = supabase.from(table as never);
      const query =
        op.action === "insert"
          ? builder.insert(op.values as never)
          : builder.update(op.values as never).eq("id" as never, op.id! as never);
      const { error } = await query;
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      invalidate.forEach((key) => qc.invalidateQueries({ queryKey: [key] }));
    },
  });
}

export function useEwsSettings() {
  return useQuery({
    queryKey: ["ews-settings"],
    queryFn: async (): Promise<EwsSettings> => {
      const { data, error } = await supabase.from("ews_settings").select("*").maybeSingle();
      if (error) throw new Error(error.message);
      return (data as unknown as EwsSettings) ?? DEFAULT_SETTINGS;
    },
  });
}

export type ScoreHistoryRow = {
  id: string;
  trainee_id: string;
  cohort_id: string | null;
  score: number;
  level: RiskLevel;
  reasons: string[];
  recorded_on: string;
};

export function useScoreHistory(traineeId?: string) {
  return useQuery({
    queryKey: ["score-history", traineeId ?? "all"],
    queryFn: async () => {
      let q = supabase.from("ews_score_history").select("*").order("recorded_on");
      if (traineeId) q = q.eq("trainee_id", traineeId);
      return unwrap<ScoreHistoryRow[]>(await q);
    },
  });
}

export type Concern = {
  id: string;
  trainee_id: string;
  author_id: string | null;
  severity: "low" | "medium" | "high";
  note: string;
  resolved: boolean;
  created_at: string;
};

export function useConcerns(traineeId?: string) {
  return useQuery({
    queryKey: ["concerns", traineeId ?? "all"],
    queryFn: async () => {
      let q = supabase
        .from("behavioral_concerns")
        .select("*")
        .order("created_at", { ascending: false });
      if (traineeId) q = q.eq("trainee_id", traineeId);
      return unwrap<Concern[]>(await q);
    },
  });
}

export type EwsComplianceEvent = {
  id: string;
  trainee_id: string;
  event_type: "infraction" | "intent_to_resign" | "intent_withdrawn";
  review_status: "pending" | "confirmed" | "dismissed";
  effective_on: string;
  notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
};

export function useEwsComplianceEvents(traineeId?: string) {
  return useQuery({
    queryKey: ["ews-compliance-events", traineeId ?? "all"],
    queryFn: async () => {
      let q = supabase.from("ews_compliance_events").select("*").order("effective_on", { ascending: false });
      if (traineeId) q = q.eq("trainee_id", traineeId);
      return unwrap<EwsComplianceEvent[]>(await q);
    },
  });
}

export function useWorkbookActivitySubmissions() {
  return useQuery({
    queryKey: ["all-workbook-submissions"],
    queryFn: async () => unwrap<{
      trainee_id: string;
      workbook_id: string;
      day_number: number | null;
      validation_status: string;
      completed_on: string;
    }[]>({
      data: await readAllPages(async (from, to) => {
        const result = await supabase
          .from("workbook_activity_submissions")
          .select("trainee_id,workbook_id,day_number,validation_status,completed_on")
          .order("id")
          .range(from, to);
        if (result.error) throw new Error(result.error.message);
        return result.data ?? [];
      }),
      error: null,
    }),
  });
}

/** Each Doer's first day in Doer GO; the health score expects workbook engagement from then. */
export function useFirstActiveDays() {
  return useQuery({
    queryKey: ["ews-first-active-days"],
    staleTime: 10 * 60 * 1000,
    queryFn: async () =>
      unwrap<{ trainee_id: string; first_day: string }[]>(
        await supabase.rpc("ews_first_active_days" as never),
      ),
  });
}

export type Escalation = {
  id: string;
  trainee_id: string;
  cohort_id: string | null;
  reason: string;
  status: string;
  decision: string | null;
  decision_note: string | null;
  opened_on: string;
  created_at: string;
};

export function useEscalations() {
  return useQuery({
    queryKey: ["escalations"],
    queryFn: async () =>
      unwrap<Escalation[]>(
        await supabase.from("escalations").select("*").order("created_at", { ascending: false }),
      ),
  });
}

export type Notification = {
  id: string;
  recipient_id: string | null;
  trainee_id: string | null;
  title: string;
  body: string | null;
  read: boolean;
  created_at: string;
};

export function useNotifications(recipientId?: string) {
  return useQuery({
    queryKey: ["notifications", recipientId ?? "all"],
    queryFn: async () => {
      let q = supabase.from("notifications").select("*").order("created_at", { ascending: false });
      if (recipientId) q = q.eq("recipient_id", recipientId);
      return unwrap<Notification[]>(await q);
    },
  });
}

/** Recalculates every trainee's risk score, snapshots, escalations and queue items. */
export function useRecalculate() {
  const qc = useQueryClient();
  const run = useServerFn(recalculateEws);
  return useMutation({
    mutationFn: async () => await run({}),
    onSuccess: () => {
      [
        "trainees",
        "trainee",
        "score-history",
        "ews-flags",
        "queue",
        "escalations",
        "notifications",
      ].forEach((key) => qc.invalidateQueries({ queryKey: [key] }));
    },
  });
}
