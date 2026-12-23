import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type RosterImportRow = {
  email: string;
  fullName: string;
  cohortLabel: string;
  cohortNumber: number | null;
  startDate: string | null;
  duCourses: number;
  status: "created" | "existing";
};

export type RosterImportResult = {
  /** People found in the cohort records with live Doers University enrollment. */
  found: number;
  created: number;
  existing: number;
  cohortsCreated: number;
  /** Preview flag — nothing is written when true. */
  preview: boolean;
  rows: RosterImportRow[];
};

/**
 * Staff-only: creates Doer GO learner records for real Doers who hold live
 * Doers University enrollment and appear in the company cohort records, from the
 * given cohort start date onwards. Each cohort label gets its own Doer GO cohort.
 * Existing learners are never touched, and `preview` lists the import without
 * writing anything.
 */
export const importDuRoster = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { since?: string; preview?: boolean }) => input)
  .handler(async ({ data, context }): Promise<RosterImportResult> => {
    const db = context.supabase;
    const staffCheck = await db.rpc("is_staff");
    if (staffCheck.data !== true) throw new Error("Only trainers can import learners.");

    const since = data.since ?? "2026-01-01";
    const preview = data.preview ?? false;

    const { fetchDuRoster } = await import("./learning-lab.server");
    const roster = await fetchDuRoster(since);

    const existingRes = await db.from("trainees").select("email").not("email", "is", null);
    if (existingRes.error) throw new Error(existingRes.error.message);
    const existingEmails = new Set(
      (existingRes.data ?? []).map((row) => ((row as { email: string }).email ?? "").toLowerCase()),
    );

    const rows: RosterImportRow[] = roster.map((entry) => ({
      email: entry.email,
      fullName: entry.fullName,
      cohortLabel: entry.cohortLabel,
      cohortNumber: entry.cohortNumber,
      startDate: entry.startDate,
      duCourses: entry.duCourses,
      status: existingEmails.has(entry.email) ? "existing" : "created",
    }));

    const toCreate = roster.filter((entry) => !existingEmails.has(entry.email));
    const existing = roster.length - toCreate.length;

    if (preview || toCreate.length === 0) {
      return {
        found: roster.length,
        created: 0,
        existing,
        cohortsCreated: 0,
        preview: true,
        rows,
      };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // One Doer GO cohort per cohort label, reusing any that already exist.
    const cohortRes = await supabaseAdmin.from("cohorts").select("id, name");
    if (cohortRes.error) throw new Error(cohortRes.error.message);
    const cohortIdByName = new Map(
      (cohortRes.data ?? []).map((row) => {
        const cohort = row as { id: string; name: string };
        return [cohort.name.toLowerCase(), cohort.id] as const;
      }),
    );

    let cohortsCreated = 0;
    const labels = Array.from(new Set(toCreate.map((entry) => entry.cohortLabel)));
    for (const label of labels) {
      if (cohortIdByName.has(label.toLowerCase())) continue;
      const startDate =
        toCreate.find((entry) => entry.cohortLabel === label)?.startDate ??
        new Date().toISOString().slice(0, 10);
      const insert = await supabaseAdmin
        .from("cohorts")
        .insert({ name: label, start_date: startDate, current_day: 1, status: "active" } as never)
        .select("id, name")
        .single();
      if (insert.error) {
        console.error("[roster-import] cohort insert failed:", insert.error.message);
        continue;
      }
      const created = insert.data as unknown as { id: string; name: string };
      cohortIdByName.set(created.name.toLowerCase(), created.id);
      cohortsCreated += 1;
    }

    const payload = toCreate
      .map((entry) => {
        const cohortId = cohortIdByName.get(entry.cohortLabel.toLowerCase());
        if (!cohortId) return null;
        return {
          cohort_id: cohortId,
          full_name: entry.fullName,
          email: entry.email,
          learning_path: "DU",
          onboarding_track: entry.ecommerce ? "EC" : "VMA",
          journey: "onboarding",
          ob_cohort_number: entry.cohortNumber,
          cohort_label: entry.cohortLabel,
          training_start_date: entry.startDate,
          cohort_source: "keap",
          cohort_synced_at: new Date().toISOString(),
          in_masterlist: true,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    let created = 0;
    for (let i = 0; i < payload.length; i += 200) {
      const chunk = payload.slice(i, i + 200);
      const write = await supabaseAdmin.from("trainees").insert(chunk as never);
      if (write.error) {
        console.error("[roster-import] learner insert failed:", write.error.message);
        throw new Error(write.error.message);
      }
      created += chunk.length;
    }

    return { found: roster.length, created, existing, cohortsCreated, preview: false, rows };
  });
