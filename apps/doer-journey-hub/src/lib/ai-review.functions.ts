import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Staff-triggered run of the end-of-day AI review of learner submissions. */
export const generateDailyAiReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => {
    const date = (data as { date?: unknown } | undefined)?.date;
    if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) return { date };
    return { date: undefined as string | undefined };
  })
  .handler(async ({ data, context }) => {
    const staffCheck = await context.supabase.rpc("is_staff");
    if (staffCheck.data !== true) {
      throw new Error("Only training staff can run the daily review.");
    }

    const { runDailyAiReview } = await import("./ai-review.server");
    return await runDailyAiReview(data.date);
  });
