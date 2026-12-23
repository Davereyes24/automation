import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DU_MODULES } from "@/lib/curriculum";
import { resolveTrainingPath, TRAINING_PATHS, type TrainingPathKey } from "@/lib/training-paths";

export type TrainingPathSync = {
  /** Workbook path key the learner is now on (e.g. "DU", "OB-PT-EC"). */
  path: TrainingPathKey;
  /** Human label for the resolved path. */
  label: string;
  /** True when the path (or stage/step) changed on this sync. */
  changed: boolean;
  modulesCompleted: number;
  /** 1-4 — the journey stage the learner is currently in. */
  stage: number;
  currentModule: string | null;
  xpAwarded: number;
};

/** DU journey stages: 20 modules across four five-module stages. */
const STAGE_JOURNEYS = ["onboarding", "foundations", "client_ready", "launch"] as const;
const MODULES_PER_STAGE = 5;
/** XP for finishing a Doers University module (mirrors reflection-level effort). */
const MODULE_COMPLETE_XP = 25;

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function isComplete(course: { status: string; progressPct: number }) {
  const status = course.status.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return status === "completed" || status === "complete" || course.progressPct >= 100;
}

/**
 * Auto-selects the learner's training path from the workbook path list using
 * their live Learning Lab enrollment, then keeps the journey stage, current
 * module and module-completion XP in step with the Learning Lab record.
 *
 * Selection rules:
 *  - Enrolled in any Doers University course -> the DU path.
 *  - Otherwise the workbook onboarding/rematch/refresher path from their record,
 *    with the VMA/EC track refined by the course categories they hold.
 * Idempotent: XP is awarded once per module via a unique `xp_events.source_key`.
 */
export const syncMyTrainingPath = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<TrainingPathSync> => {
    const db = context.supabase;

    const traineeRes = await db
      .from("trainees")
      .select("id, email, learning_path, onboarding_track, journey, journey_step, assignment_locked")
      .eq("user_id", context.userId)
      .maybeSingle();
    const trainee = traineeRes.data as
      | {
          id: string;
          email: string | null;
          learning_path: string;
          onboarding_track: string | null;
          journey: string;
          journey_step: string | null;
        }
      | null;

    const fallback = (): TrainingPathSync => {
      const resolved = resolveTrainingPath(trainee);
      return {
        path: resolved.key,
        label: resolved.label,
        changed: false,
        modulesCompleted: 0,
        stage: 1,
        currentModule: trainee?.journey_step ?? null,
        xpAwarded: 0,
      };
    };

    if (!trainee || (trainee as { assignment_locked?: boolean }).assignment_locked) return fallback();

    const email = (trainee.email ?? "").toLowerCase();
    if (!email) return fallback();

    const { fetchEnrollmentSignals, fetchCourseProgress } = await import("./learning-lab.server");

    let signals: Awaited<ReturnType<typeof fetchEnrollmentSignals>>;
    try {
      signals = await fetchEnrollmentSignals([email]);
    } catch (error) {
      console.error("[training-path] enrollment read failed:", error);
      return fallback();
    }
    const signal = signals.get(email);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // No Doers University enrollment: stay on the workbook onboarding path, but
    // let the course categories decide the VMA/EC track when they are conclusive.
    if (!signal || signal.duCourses === 0) {
      const resolved = resolveTrainingPath(trainee);
      return {
        path: resolved.key,
        label: resolved.label,
        changed: false,
        modulesCompleted: 0,
        stage: 1,
        currentModule: trainee.journey_step,
        xpAwarded: 0,
      };
    }

    // Track hint from the catalog categories the learner is actually enrolled in.
    const track =
      signal.ecommerceCourses > signal.marketingCourses
        ? "EC"
        : signal.marketingCourses > 0
          ? "VMA"
          : (trainee.onboarding_track ?? "VMA");

    let courses: Awaited<ReturnType<typeof fetchCourseProgress>>;
    try {
      courses = await fetchCourseProgress([email]);
    } catch (error) {
      console.error("[training-path] Learning Lab read failed:", error);
      return fallback();
    }

    // Line the live courses up with the published DU module order.
    const ordered = DU_MODULES.map((module) => {
      const slug = module.url.match(/[?&]courseid=([^&]+)/)?.[1]?.toLowerCase() ?? "";
      const course = courses.find(
        (candidate) =>
          (slug && (candidate.slug.toLowerCase() === slug || candidate.courseId.toLowerCase() === slug)) ||
          normalize(candidate.title) === normalize(module.title),
      );
      return { module, course };
    });

    const completed = ordered.filter((entry) => entry.course && isComplete(entry.course));
    const active = ordered.find((entry) => !entry.course || !isComplete(entry.course));
    const modulesCompleted = completed.length;
    const stage = Math.min(
      STAGE_JOURNEYS.length,
      Math.floor(modulesCompleted / MODULES_PER_STAGE) + 1,
    );
    const journey = STAGE_JOURNEYS[stage - 1] ?? "onboarding";
    const currentModule = active?.module.title ?? DU_MODULES[DU_MODULES.length - 1]?.title ?? null;

    // XP for newly completed modules — one event per module, ever.
    let xpAwarded = 0;
    for (const entry of completed) {
      const sourceKey = `du-module:${entry.course?.courseId ?? entry.module.order}`;
      const event = await supabaseAdmin
        .from("xp_events")
        .insert({
          trainee_id: trainee.id,
          action: `Completed ${entry.module.title}`,
          xp: MODULE_COMPLETE_XP,
          source_key: sourceKey,
        } as never);
      if (event.error) {
        // Unique violation = already awarded on an earlier sync.
        if (event.error.code === "23505") continue;
        console.error("[training-path] XP event failed:", event.error.message);
        continue;
      }
      const bump = await supabaseAdmin.rpc("increment_trainee_xp" as never, {
        p_trainee_id: trainee.id,
        p_amount: MODULE_COMPLETE_XP,
      } as never);
      if (bump.error) {
        console.error("[training-path] XP increment failed:", bump.error.message);
        continue;
      }
      xpAwarded += MODULE_COMPLETE_XP;
    }

    const needsUpdate =
      trainee.learning_path !== "DU" ||
      trainee.onboarding_track !== track ||
      trainee.journey !== journey ||
      trainee.journey_step !== currentModule;
    if (needsUpdate) {
      // Path/stage/step are trainer-managed fields, so write them server-side.
      const update = await supabaseAdmin
        .from("trainees")
        .update({
          learning_path: "DU",
          onboarding_track: track,
          journey,
          journey_step: currentModule,
        } as never)
        .eq("id", trainee.id)
        .eq("assignment_locked", false);
      if (update.error) console.error("[training-path] update failed:", update.error.message);
    }

    return {
      path: "DU",
      label: TRAINING_PATHS.DU.label,
      changed: needsUpdate || xpAwarded > 0,
      modulesCompleted,
      stage,
      currentModule,
      xpAwarded,
    };
  });
