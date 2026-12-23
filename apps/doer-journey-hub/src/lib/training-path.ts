import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { syncMyTrainingPath, type TrainingPathSync } from "@/lib/training-path.functions";
import { syncMyCohortAssignment } from "@/lib/cohort-assignment.functions";

/**
 * Keeps the learner's cohort assignment (onboarding cohort number, intake and
 * training start date from the company records) plus their training path,
 * journey stage, current module and module-completion XP aligned with their live
 * Doers University enrollment. Runs once per session load for the signed-in
 * learner. Trainer-locked records are left untouched by the server functions.
 */
export function useTrainingPathSync(enabled: boolean) {
  const run = useServerFn(syncMyTrainingPath);
  const runCohort = useServerFn(syncMyCohortAssignment);
  const qc = useQueryClient();
  const done = useRef(false);

  useEffect(() => {
    if (!enabled || done.current) return;
    done.current = true;
    let cancelled = false;
    void (async () => {
      try {
        // Cohort assignment first: it decides the intake (VMA/EC) the path uses.
        await runCohort({});
      } catch (error) {
        console.error("[cohort-assignment] sync failed", error);
      }
      if (cancelled) return;
      try {
        const result = (await run({})) as TrainingPathSync;
        if (cancelled) return;
        await qc.invalidateQueries({ queryKey: ["my-learner"] });
        if (result.changed) await qc.invalidateQueries({ queryKey: ["learning-lab"] });
      } catch (error) {
        console.error("[training-path] sync failed", error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, qc, run, runCohort]);
}

