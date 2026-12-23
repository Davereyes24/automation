import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function requireStaff(db: { rpc: (fn: "is_staff") => PromiseLike<{ data: unknown }> }) {
  const check = await db.rpc("is_staff");
  if (check.data !== true) throw new Error("Only trainers can change this.");
}

/**
 * Staff-only: creates an empty cohort. Names are unique ignoring case so the
 * roster import reuses this cohort when a Doer's cohort label matches it.
 */
export const createCohort = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        name: z.string().trim().min(1).max(120),
        startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        facilitatorId: z.string().uuid().nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<{ cohortId: string }> => {
    await requireStaff(context.supabase as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const existing = await supabaseAdmin.from("cohorts").select("id").ilike("name", data.name.replace(/[\\%_]/g, "\\$&")).limit(1);
    if (existing.error) throw new Error(existing.error.message);
    if ((existing.data ?? []).length > 0) throw new Error(`A cohort named "${data.name}" already exists.`);

    const insert = await supabaseAdmin
      .from("cohorts")
      .insert({
        name: data.name,
        start_date: data.startDate,
        current_day: 1,
        status: "active",
        facilitator_id: data.facilitatorId,
      } as never)
      .select("id")
      .single();
    if (insert.error) throw new Error(insert.error.message);
    return { cohortId: (insert.data as unknown as { id: string }).id };
  });

/** Staff-only: assigns (or clears) the Training Facilitator for a cohort. */
export const setCohortFacilitator = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        cohortId: z.string().uuid(),
        facilitatorId: z.string().uuid().nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<{ facilitatorId: string | null }> => {
    await requireStaff(context.supabase as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    if (data.facilitatorId) {
      const profile = await supabaseAdmin
        .from("profiles")
        .select("id, role")
        .eq("id", data.facilitatorId)
        .maybeSingle();
      if (profile.error) throw new Error(profile.error.message);
      if (!profile.data) throw new Error("That trainer profile no longer exists.");
    }

    const write = await supabaseAdmin
      .from("cohorts")
      .update({ facilitator_id: data.facilitatorId } as never)
      .eq("id", data.cohortId);
    if (write.error) throw new Error(write.error.message);
    return { facilitatorId: data.facilitatorId };
  });

/**
 * Staff-only: moves a Doer to a cohort without changing their training path.
 * Locks the assignment so the automatic Keap/Learning Lab sync won't undo it.
 */
export const setTraineeCohort = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ traineeId: z.string().uuid(), cohortId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }): Promise<{ cohortId: string }> => {
    await requireStaff(context.supabase as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const write = await supabaseAdmin
      .from("trainees")
      .update({ cohort_id: data.cohortId, assignment_locked: true, cohort_source: "manual" } as never)
      .eq("id", data.traineeId);
    if (write.error) throw new Error(write.error.message);
    return { cohortId: data.cohortId };
  });

/**
 * Staff-only: excludes a Doer from cohort stats (or includes them again).
 * Used when Learning Lab access is suspended so the Doer doesn't skew
 * cohort attendance and progression.
 */
export const setStatsExclusion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        traineeId: z.string().uuid(),
        excluded: z.boolean(),
        reason: z.string().trim().max(300).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<{ excluded: boolean; flags: number; items: number }> => {
    await requireStaff(context.supabase as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const me = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("user_id", context.userId)
      .maybeSingle();

    const patch = data.excluded
      ? {
          excluded_from_stats: true,
          excluded_reason: data.reason || "Learning Lab access suspended",
          excluded_at: new Date().toISOString(),
          excluded_by: (me.data as { id: string } | null)?.id ?? null,
        }
      : { excluded_from_stats: false, excluded_reason: null, excluded_at: null, excluded_by: null };

    const write = await supabaseAdmin
      .from("trainees")
      .update(patch as never)
      .eq("id", data.traineeId);
    if (write.error) throw new Error(write.error.message);

    // Close (or restore) the Doer's EWS flags and queue items. Each closed
    // item remembers its old status so re-inclusion puts it back as it was.
    let flags = 0;
    let items = 0;
    if (data.excluded) {
      const flagRes = await supabaseAdmin
        .from("ews_flags")
        .update({ resolved: true, resolved_by_exclusion: true } as never)
        .eq("trainee_id", data.traineeId)
        .eq("resolved", false)
        .select("id");
      if (flagRes.error) throw new Error(flagRes.error.message);
      flags = flagRes.data?.length ?? 0;

      for (const status of OPEN_QUEUE_STATUSES) {
        const res = await supabaseAdmin
          .from("action_queue_items")
          .update({ status: "done", status_before_exclusion: status } as never)
          .eq("trainee_id", data.traineeId)
          .eq("status", status)
          .select("id");
        if (res.error) throw new Error(res.error.message);
        items += res.data?.length ?? 0;
      }
    } else {
      const flagRes = await supabaseAdmin
        .from("ews_flags")
        .update({ resolved: false, resolved_by_exclusion: false } as never)
        .eq("trainee_id", data.traineeId)
        .eq("resolved_by_exclusion" as never, true as never)
        .select("id");
      if (flagRes.error) throw new Error(flagRes.error.message);
      flags = flagRes.data?.length ?? 0;

      for (const status of OPEN_QUEUE_STATUSES) {
        const res = await supabaseAdmin
          .from("action_queue_items")
          .update({ status, status_before_exclusion: null } as never)
          .eq("trainee_id", data.traineeId)
          .eq("status_before_exclusion" as never, status as never)
          .select("id");
        if (res.error) throw new Error(res.error.message);
        items += res.data?.length ?? 0;
      }
    }

    return { excluded: data.excluded, flags, items };
  });

/** Queue statuses that still need a trainer; exclusion closes these. */
const OPEN_QUEUE_STATUSES = ["open", "snoozed", "escalated"] as const;
