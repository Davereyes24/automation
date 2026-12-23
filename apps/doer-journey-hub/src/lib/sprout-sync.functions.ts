import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type SproutSyncResult = {
  ok: boolean;
  learnersMatched: number;
  daysStored: number;
  reason?: string;
};

/**
 * Staff-only manual run of the same sync the scheduled job performs.
 */
export const syncSproutAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SproutSyncResult> => {
    const staffCheck = await context.supabase.rpc("is_staff");
    if (staffCheck.data !== true) throw new Error("Only trainers can sync Sprout attendance.");

    const { runSproutAttendanceSync } = await import("./sprout-sync.server");
    return runSproutAttendanceSync();
  });

export type SproutAutoSyncResult = SproutSyncResult & { skipped: boolean; lastSyncedAt: string | null };

/** Sprout's warehouse scan is slow, so only refresh when the mirror is stale. */
const STALE_AFTER_MS = 60 * 60 * 1000;

/**
 * Staff-triggered automatic refresh: runs the sync only when the local mirror
 * is older than an hour, so simply opening the dashboard keeps it current.
 */
export const autoSyncSproutAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SproutAutoSyncResult> => {
    const staffCheck = await context.supabase.rpc("is_staff");
    if (staffCheck.data !== true) {
      return { ok: true, skipped: true, learnersMatched: 0, daysStored: 0, lastSyncedAt: null };
    }

    const latest = await context.supabase
      .from("sprout_attendance_days")
      .select("synced_at")
      .order("synced_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const lastSyncedAt = latest.data?.synced_at ?? null;

    if (lastSyncedAt && Date.now() - new Date(lastSyncedAt).getTime() < STALE_AFTER_MS) {
      return { ok: true, skipped: true, learnersMatched: 0, daysStored: 0, lastSyncedAt };
    }

    const { runSproutAttendanceSync } = await import("./sprout-sync.server");
    const result = await runSproutAttendanceSync();
    return { ...result, skipped: false, lastSyncedAt };
  });
