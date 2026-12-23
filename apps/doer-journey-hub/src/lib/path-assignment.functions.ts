import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { TRAINING_PATHS, type TrainingPathKey } from "@/lib/training-paths";

/**
 * Manual training-path assignment for trainers. Sets the learner's path fields
 * and locks the assignment so the automatic Keap/Learning Lab sync never
 * overrides the trainer's choice. Staff only.
 */
export const assignTrainingPath = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        traineeId: z.string().uuid(),
        pathKey: z.enum([
          "OB-FT-VMA",
          "OB-FT-EC",
          "OB-PT-VMA",
          "OB-PT-EC",
          "RM",
          "RF",
          "DU",
        ]),
        cohortId: z.string().uuid().optional(),
        rematchPath: z.enum(["A", "B", "C"]).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: isStaff } = await context.supabase.rpc("is_staff" as never);
    if (!isStaff) throw new Error("Only trainers can assign training paths.");

    const path = TRAINING_PATHS[data.pathKey as TrainingPathKey];
    const fields =
      path.key === "DU"
        ? { learning_path: "DU", onboarding_track: "VMA", journey: "onboarding", journey_step: null }
        : path.key === "RM"
          ? { learning_path: "RM", onboarding_track: "RM", journey: "onboarding", journey_step: null }
          : path.key === "RF"
            ? { learning_path: "RF", onboarding_track: "RF", journey: "onboarding", journey_step: null }
            : {
                learning_path: path.key.startsWith("OB-PT") ? "OB-PT" : "OB-FT",
                onboarding_track: path.key.endsWith("EC") ? "EC" : "VMA",
                journey: "onboarding",
                journey_step: null,
              };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const update = await supabaseAdmin
      .from("trainees")
      .update({
        ...fields,
        ...(data.cohortId ? { cohort_id: data.cohortId } : {}),
        rematch_path: path.key === "RM" ? (data.rematchPath ?? null) : null,
        assignment_locked: true,
        cohort_source: "manual",
      } as never)
      .eq("id", data.traineeId);
    if (update.error) throw new Error(update.error.message);

    return { ok: true, label: path.label };
  });

/** Unlocks a learner's assignment so automatic sync can manage it again. */
export const unlockTrainingPath = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ traineeId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: isStaff } = await context.supabase.rpc("is_staff" as never);
    if (!isStaff) throw new Error("Only trainers can change training paths.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const update = await supabaseAdmin
      .from("trainees")
      .update({ assignment_locked: false, cohort_source: "keap" } as never)
      .eq("id", data.traineeId);
    if (update.error) throw new Error(update.error.message);

    return { ok: true };
  });
