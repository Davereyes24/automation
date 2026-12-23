import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { learnerPathFields, learnerPathSchema } from "@/lib/learner-path-choice";

export const selectMyLearningPath = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => learnerPathSchema.parse(input))
  .handler(async ({ data, context }) => {
    // The caller cannot supply a trainee ID or change anyone else's assignment.
    const readOwn = () => context.supabase.from("trainees").select("id").eq("user_id", context.userId).maybeSingle();
    let own = await readOwn();
    if (own.error) throw new Error(own.error.message);
    if (!own.data) {
      await context.supabase.rpc("claim_my_trainee" as never);
      own = await readOwn();
    }
    if (!own.data) throw new Error("No learner profile linked yet.");
    // Assignment columns are protected against ordinary profile updates.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const saved = await supabaseAdmin.from("trainees")
      .update(learnerPathFields(data) as never)
      .eq("id", own.data.id).eq("user_id", context.userId)
      .select("id").single();
    if (saved.error) throw new Error(saved.error.message);
    return { ok: true };
  });