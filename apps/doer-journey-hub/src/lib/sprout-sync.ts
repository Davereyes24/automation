import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { autoSyncSproutAttendance } from "./sprout-sync.functions";

/**
 * Keeps the Sprout attendance mirror fresh without a manual click: on mount and
 * every 15 minutes the server refreshes it, but only when it is over an hour old.
 */
export function useAutoSproutSync(enabled = true) {
  const run = useServerFn(autoSyncSproutAttendance);
  const queryClient = useQueryClient();
  const busy = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const tick = async () => {
      if (busy.current || document.visibilityState === "hidden") return;
      busy.current = true;
      try {
        const result = await run({});
        if (!cancelled && !result.skipped && result.daysStored > 0) {
          queryClient.invalidateQueries({ queryKey: ["learning-lab"] });
          queryClient.invalidateQueries({ queryKey: ["attendance"] });
        }
      } catch {
        // A warehouse hiccup should never break the dashboard.
      } finally {
        busy.current = false;
      }
    };

    void tick();
    const timer = window.setInterval(() => void tick(), 15 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [enabled, run, queryClient]);
}
