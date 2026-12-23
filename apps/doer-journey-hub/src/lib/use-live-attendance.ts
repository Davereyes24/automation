import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { batchNotifications } from "./request-coalescing";

/**
 * Keeps attendance views current without a manual refresh.
 * Doer GO session records arrive over realtime; Sprout timekeeping lives in the
 * warehouse and is mirrored locally. Batch row bursts by source so updating
 * Sprout does not repeatedly reload unrelated session attendance.
 */
export function useLiveAttendance() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const sessions = batchNotifications(() => {
      void queryClient.invalidateQueries({ queryKey: ["attendance"] });
    });
    const shifts = batchNotifications(() => {
      void queryClient.invalidateQueries({ queryKey: ["learning-lab"] });
    });

    const channel = supabase
      .channel("attendance-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "attendance_records" },
        sessions.schedule,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sprout_attendance_days" },
        shifts.schedule,
      )
      .subscribe();

    return () => {
      sessions.cancel();
      shifts.cancel();
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);
}
