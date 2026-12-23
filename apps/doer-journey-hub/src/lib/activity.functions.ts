import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { awardDailyAppOpenXp } from "@/lib/app-open-xp";

/**
 * Records that the signed-in learner is active and which screen they opened.
 * Writes go through the admin client because learners cannot update their own
 * managed trainee fields directly.
 */
export const recordLearnerActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { screen: string; kind?: string }) => ({
    screen: String(input.screen).slice(0, 120),
    kind: input.kind ? String(input.kind).slice(0, 40) : "screen_view",
  }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const learner = await supabaseAdmin
      .from("trainees")
      .select("id")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (learner.error) throw new Error(learner.error.message);
    const row = learner.data as { id: string } | null;
    if (!row) return { recorded: false, xpAwarded: 0 };

    const seenAt = new Date().toISOString();
    const touched = await supabaseAdmin
      .from("trainees")
      .update({ last_seen_at: seenAt } as never)
      .eq("id", row.id);
    if (touched.error) throw new Error(touched.error.message);

    const event = await supabaseAdmin.from("learner_activity_events").insert({
      trainee_id: row.id,
      screen: data.screen,
      kind: data.kind,
      occurred_at: seenAt,
    } as never);
    if (event.error) throw new Error(event.error.message);

    const xpAwarded = await awardDailyAppOpenXp(context.supabase);
    return { recorded: true, at: seenAt, xpAwarded };
  });
