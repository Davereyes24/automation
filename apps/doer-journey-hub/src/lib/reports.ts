/**
 * Timed start-of-day and end-of-day reports (Done / Blocked / Next).
 * Late or past-day submissions are recorded for visibility but award zero XP.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { todayIso } from "@/lib/learner";
import { useServerFn } from "@tanstack/react-start";
import { submitLearnerAction } from "@/lib/learner-actions.functions";

export type ReportKind = "start" | "end";

export type DailyReport = {
  id: string;
  trainee_id: string;
  report_date: string;
  kind: ReportKind;
  done_text: string | null;
  blocked_text: string | null;
  next_text: string | null;
  on_time: boolean;
  xp_awarded: number;
  created_at: string;
};

export const REPORT_XP = 10;

/** Windows are local time and deliberately simple for the MVP. */
export const REPORT_WINDOWS: Record<
  ReportKind,
  { opensHour: number; opensMinute: number; closesHour: number; closesMinute: number; label: string }
> = {
  start: { opensHour: 0, opensMinute: 0, closesHour: 9, closesMinute: 1, label: "Start-of-day" },
  end: { opensHour: 16, opensMinute: 0, closesHour: 23, closesMinute: 59, label: "End-of-day" },
};

function at(now: Date, hour: number, minute: number) {
  const d = new Date(now);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function fmt(d: Date) {
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function reportWindow(kind: ReportKind, now: Date = new Date()) {
  const w = REPORT_WINDOWS[kind]!;
  const opens = at(now, w.opensHour, w.opensMinute);
  const closes = at(now, w.closesHour, w.closesMinute);
  return {
    label: w.label,
    opens,
    closes,
    opensLabel: fmt(opens),
    closesLabel: fmt(closes),
    notOpenYet: now < opens,
    onTime: now >= opens && now <= closes,
    late: now > closes,
  };
}

export function useMyDailyReports(traineeId?: string, date: string = todayIso()) {
  return useQuery({
    queryKey: ["daily-reports", traineeId, date],
    enabled: !!traineeId,
    queryFn: async (): Promise<DailyReport[]> => {
      const { data, error } = await supabase
        .from("daily_reports")
        .select("*")
        .eq("trainee_id", traineeId!)
        .eq("report_date", date);
      if (error) throw new Error(error.message);
      return (data ?? []) as DailyReport[];
    },
  });
}

export function useSubmitDailyReport(traineeId?: string) {
  const qc = useQueryClient();
  const submit = useServerFn(submitLearnerAction);
  return useMutation({
    mutationFn: async (input: {
      kind: ReportKind;
      done_text: string;
      blocked_text: string;
      next_text: string;
    }) => {
      if (!traineeId) throw new Error("No learner profile found.");
      return await submit({ data: {
        kind: "daily_report",
        reportKind: input.kind,
        doneText: input.done_text,
        blockedText: input.blocked_text,
        nextText: input.next_text,
        timezoneOffset: new Date().getTimezoneOffset(),
      } });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["daily-reports"] });
      void qc.invalidateQueries({ queryKey: ["my-learner"] });
      void qc.invalidateQueries({ queryKey: ["xp-events"] });
      void qc.invalidateQueries({ queryKey: ["daily-xp"] });
      void qc.invalidateQueries({ queryKey: ["leaderboard"] });
    },
  });
}
