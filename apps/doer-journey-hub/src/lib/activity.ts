import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { recordLearnerActivity } from "@/lib/activity.functions";
import { toast } from "sonner";

export type ActivityEvent = {
  id: string;
  trainee_id: string;
  kind: string;
  screen: string;
  occurred_at: string;
};

const HEARTBEAT_MS = 5 * 60_000;
const SCREEN_THROTTLE_MS = 60_000;

/** Marks the learner active and logs the screens they open. */
export function useActivityTracker(enabled: boolean) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const record = useServerFn(recordLearnerActivity);
  const queryClient = useQueryClient();
  const lastSent = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const send = (kind: string) => {
      const now = Date.now();
      const key = `${kind}:${pathname}`;
      if (now - (lastSent.current[key] ?? 0) < SCREEN_THROTTLE_MS) return;
      lastSent.current[key] = now;
      void record({ data: { screen: pathname, kind } }).then((result) => {
        if (result.xpAwarded > 0) {
          ["my-learner", "xp-events", "trainees", "leaderboard", "daily-xp"].forEach((queryKey) => {
            void queryClient.invalidateQueries({ queryKey: [queryKey] });
          });
          toast.success(`+${result.xpAwarded} XP for opening Doer GO today`);
        }
      }).catch(() => {
        if (!cancelled) lastSent.current[key] = 0;
      });
    };

    send("screen_view");
    const timer = window.setInterval(() => send("heartbeat"), HEARTBEAT_MS);
    const onFocus = () => send("heartbeat");
    window.addEventListener("focus", onFocus);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [enabled, pathname, record, queryClient]);
}

/** Recent activity across all learners the signed-in staff member can see. */
export function useRecentLearnerActivity(days = 14) {
  return useQuery({
    queryKey: ["learner-activity", days],
    refetchInterval: 60_000,
    queryFn: async (): Promise<ActivityEvent[]> => {
      const since = new Date(Date.now() - days * 86_400_000).toISOString();
      const { data, error } = await supabase
        .from("learner_activity_events")
        .select("id, trainee_id, kind, screen, occurred_at")
        .gte("occurred_at", since)
        .order("occurred_at", { ascending: false })
        .limit(2000);
      if (error) throw new Error(error.message);
      return (data as unknown as ActivityEvent[]) ?? [];
    },
  });
}

export function useTraineeActivity(traineeId?: string, days = 14) {
  return useQuery({
    queryKey: ["learner-activity", traineeId, days],
    enabled: !!traineeId,
    refetchInterval: 60_000,
    queryFn: async (): Promise<ActivityEvent[]> => {
      const since = new Date(Date.now() - days * 86_400_000).toISOString();
      const { data, error } = await supabase
        .from("learner_activity_events")
        .select("id, trainee_id, kind, screen, occurred_at")
        .eq("trainee_id", traineeId!)
        .gte("occurred_at", since)
        .order("occurred_at", { ascending: false })
        .limit(500);
      if (error) throw new Error(error.message);
      return (data as unknown as ActivityEvent[]) ?? [];
    },
  });
}

export const SCREEN_LABELS: Record<string, string> = {
  "/home": "Today",
  "/journey": "Journey",
  "/growth": "Growth",
  "/community": "Community",
  "/me": "Profile",
  "/pause": "Pause & reflect",
};

export function screenLabel(screen: string) {
  return SCREEN_LABELS[screen] ?? (screen.replace(/^\//, "") || "App");
}

export type ActiveState = "online" | "today" | "recent" | "idle" | "never";

export function activeState(lastSeen?: string | null): ActiveState {
  if (!lastSeen) return "never";
  const diff = Date.now() - new Date(lastSeen).getTime();
  if (diff < 10 * 60_000) return "online";
  if (diff < 24 * 3_600_000) return "today";
  if (diff < 3 * 86_400_000) return "recent";
  return "idle";
}

export const ACTIVE_META: Record<ActiveState, { label: string; dot: string; text: string }> = {
  online: { label: "Active now", dot: "bg-success", text: "text-success" },
  today: { label: "Active today", dot: "bg-success/70", text: "text-muted-foreground" },
  recent: { label: "Active this week", dot: "bg-warning", text: "text-muted-foreground" },
  idle: { label: "Not active 3+ days", dot: "bg-destructive", text: "text-destructive" },
  never: { label: "Never opened the app", dot: "bg-muted-foreground/40", text: "text-muted-foreground" },
};

export function lastSeenLabel(lastSeen?: string | null) {
  if (!lastSeen) return "Never opened the app";
  const diff = Date.now() - new Date(lastSeen).getTime();
  const minutes = Math.round(diff / 60_000);
  if (minutes < 2) return "Active now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
