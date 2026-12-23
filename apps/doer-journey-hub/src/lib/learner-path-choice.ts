import { z } from "zod";

export const learnerPathSchema = z.object({
  path: z.enum(["DU", "OB-FT-VMA", "OB-FT-EC", "OB-PT", "RM", "RF"]),
  track: z.enum(["VMA", "EC"]).optional(),
  rematchPath: z.enum(["A", "B", "C"]).optional(),
});

export type LearnerPathChoice = z.infer<typeof learnerPathSchema>;

export function learnerPathFields(input: LearnerPathChoice) {
  const choice = learnerPathSchema.parse(input);
  return {
    learning_path: choice.path === "DU" ? "DU" : choice.path === "OB-PT" ? "OB-PT" : choice.path.startsWith("OB-FT") ? "OB-FT" : choice.path,
    onboarding_track: choice.path === "RM" ? "RM" : choice.path === "RF" ? "RF" : choice.path === "OB-FT-EC" ? "EC" : choice.path === "OB-PT" ? (choice.track ?? "VMA") : "VMA",
    rematch_path: choice.path === "RM" ? (choice.rematchPath ?? "A") : null,
    journey: "onboarding",
    journey_step: null,
    assignment_locked: true,
    cohort_source: "manual",
  };
}