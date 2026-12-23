import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveTrainingPath } from "@/lib/training-paths";

export type CohortAssignmentRow = {
  traineeId: string;
  name: string;
  email: string;
  /** Cohort label from the company records, when matched. */
  cohortLabel: string | null;
  cohortNumber: number | null;
  startDate: string | null;
  /** Resolved training path after the assignment is applied. */
  path: string;
  pathLabel: string;
  status: "assigned" | "unchanged" | "locked" | "no-record";
};

export type CohortAssignmentResult = {
  learners: number;
  matched: number;
  updated: number;
  locked: number;
  rows: CohortAssignmentRow[];
};

type TraineeRow = {
  id: string;
  full_name: string;
  email: string | null;
  learning_path: string;
  onboarding_track: string | null;
  journey: string | null;
  ob_cohort_number: number | null;
  cohort_label: string | null;
  training_start_date: string | null;
  assignment_locked: boolean | null;
};

const SELECT =
  "id, full_name, email, learning_path, onboarding_track, journey, ob_cohort_number, cohort_label, training_start_date, assignment_locked";

/**
 * Applies the company cohort records to the given learners: onboarding cohort
 * number, intake type (VMA/EC) and training start date. Learners with
 * `assignment_locked` are left exactly as the trainer set them.
 */
async function applyAssignments(trainees: TraineeRow[]): Promise<CohortAssignmentResult> {
  const withEmail = trainees.filter((t) => t.email);
  const emails = withEmail.map((t) => (t.email as string).toLowerCase());
  if (emails.length === 0) {
    return { learners: trainees.length, matched: 0, updated: 0, locked: 0, rows: [] };
  }

  const { fetchKeapCohorts } = await import("./learning-lab.server");
  const cohorts = await fetchKeapCohorts(emails);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const rows: CohortAssignmentRow[] = [];
  let matched = 0;
  let updated = 0;
  let locked = 0;

  for (const trainee of withEmail) {
    const email = (trainee.email as string).toLowerCase();
    const record = cohorts.get(email);
    const base = {
      traineeId: trainee.id,
      name: trainee.full_name,
      email,
      cohortLabel: record?.label ?? trainee.cohort_label ?? null,
      cohortNumber: record?.cohortNumber ?? trainee.ob_cohort_number ?? null,
      startDate: record?.startDate ?? trainee.training_start_date ?? null,
    };

    if (!record) {
      const resolved = resolveTrainingPath(trainee);
      rows.push({ ...base, path: resolved.key, pathLabel: resolved.label, status: "no-record" });
      continue;
    }
    matched += 1;

    if (trainee.assignment_locked) {
      locked += 1;
      const resolved = resolveTrainingPath(trainee);
      rows.push({
        ...base,
        cohortLabel: trainee.cohort_label,
        cohortNumber: trainee.ob_cohort_number,
        startDate: trainee.training_start_date,
        path: resolved.key,
        pathLabel: resolved.label,
        status: "locked",
      });
      continue;
    }

    // The cohort label only distinguishes the ecommerce intake; the Doers
    // University path itself is decided by live Learning Lab enrollment.
    const track = record.ecommerce ? "EC" : (trainee.onboarding_track ?? "VMA");
    const patch = {
      ob_cohort_number: record.cohortNumber,
      cohort_label: record.label,
      training_start_date: record.startDate,
      onboarding_track: track,
      cohort_source: "keap",
      cohort_synced_at: new Date().toISOString(),
    };

    const changed =
      trainee.ob_cohort_number !== patch.ob_cohort_number ||
      trainee.cohort_label !== patch.cohort_label ||
      trainee.training_start_date !== patch.training_start_date ||
      trainee.onboarding_track !== track;

    const write = await supabaseAdmin
      .from("trainees")
      .update(patch as never)
      .eq("id", trainee.id)
      .eq("assignment_locked", false);
    if (write.error) {
      console.error("[cohort-assignment] update failed:", write.error.message);
    } else if (changed) {
      updated += 1;
    }

    const resolved = resolveTrainingPath({ ...trainee, onboarding_track: track });
    rows.push({
      ...base,
      path: resolved.key,
      pathLabel: resolved.label,
      status: changed ? "assigned" : "unchanged",
    });
  }

  rows.sort((a, b) => a.name.localeCompare(b.name));
  return { learners: trainees.length, matched, updated, locked, rows };
}

/** Fills the signed-in learner's cohort, intake and start date at sign-in. */
export const syncMyCohortAssignment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CohortAssignmentRow | null> => {
    const res = await context.supabase
      .from("trainees")
      .select(SELECT)
      .eq("user_id", context.userId)
      .maybeSingle();
    const trainee = res.data as TraineeRow | null;
    if (!trainee?.email) return null;
    try {
      const result = await applyAssignments([trainee]);
      return result.rows[0] ?? null;
    } catch (error) {
      console.error("[cohort-assignment] sign-in sync failed:", error);
      return null;
    }
  });

/** Staff-only: applies the cohort records to every learner in Doer GO. */
export const syncAllCohortAssignments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CohortAssignmentResult> => {
    const db = context.supabase;
    const staffCheck = await db.rpc("is_staff");
    if (staffCheck.data !== true) throw new Error("Only trainers can run the cohort sync.");

    const res = await db.from("trainees").select(SELECT).not("email", "is", null);
    if (res.error) throw new Error(res.error.message);
    return await applyAssignments((res.data ?? []) as TraineeRow[]);
  });

/** Staff-only: locks or unlocks a learner so the sync leaves their record alone. */
export const setAssignmentLock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { traineeId: string; locked: boolean }) => input)
  .handler(async ({ data, context }): Promise<{ locked: boolean }> => {
    const staffCheck = await context.supabase.rpc("is_staff");
    if (staffCheck.data !== true) throw new Error("Only trainers can change this.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const write = await supabaseAdmin
      .from("trainees")
      .update({ assignment_locked: data.locked, cohort_source: data.locked ? "manual" : "keap" } as never)
      .eq("id", data.traineeId);
    if (write.error) throw new Error(write.error.message);
    return { locked: data.locked };
  });
