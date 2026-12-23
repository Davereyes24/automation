import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  DEFAULT_SETTINGS,
  buildChecklist,
  daysAtLevel,
  levelFor,
  scoreTrainee,
  todayIso,
  PROTOCOLS,
  type EwsRule,
  type EwsSettings,
  type HistoryRow,
} from "./ews";
import { hasOpenEwsItem, type EwsQueueItem } from "./ews-open-item";
import { readAllPages, sproutToday } from "./attendance-pagination";
import { effectiveCohortDay } from "./cohort-day";
import { learningLabRows, rosterShiftDays, SCORE_ATTENDANCE_WINDOW_DAYS, sproutAttendanceRows, workbookEngagement } from "./score-inputs";

type Row = Record<string, unknown>;

function addDays(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Recalculates every active trainee's risk score from live data, stores a daily
 * snapshot, applies auto-escalation, and creates protocol-driven queue items.
 */
export const recalculateEws = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = context.supabase;
    const today = todayIso();

    const [
      rulesRes,
      settingsRes,
      traineesRes,
      engRes,
      subRes,
      concernRes,
      histRes,
      queueRes,
      intervRes,
      profilesRes,
      escRes,
      cohortRes,
      complianceRes,
    ] = await Promise.all([
      db.from("ews_rules").select("*").order("sort_order"),
      db.from("ews_settings").select("*").maybeSingle(),
      db.from("trainees").select("*").eq("excluded_from_stats" as never, false as never),
      db.from("engagement_scores").select("*"),
      db.from("project_submissions").select("*"),
      db.from("behavioral_concerns").select("*"),
      db.from("ews_score_history").select("*"),
      db.from("action_queue_items").select("*"),
      db.from("interventions").select("*"),
      db.from("profiles").select("*"),
      db.from("escalations").select("*"),
      db.from("cohorts").select("*"),
      db.from("ews_compliance_events").select("*"),
    ]);

    const rules = (rulesRes.data ?? []) as unknown as EwsRule[];
    const settings = (settingsRes.data as unknown as EwsSettings) ?? DEFAULT_SETTINGS;
    const trainees = (traineesRes.data ?? []) as Row[];
    const engagement = (engRes.data ?? []) as Row[];
    const submissions = (subRes.data ?? []) as Row[];
    const concerns = (concernRes.data ?? []) as Row[];
    const history = (histRes.data ?? []) as Row[];
    const queue = (queueRes.data ?? []) as Row[];
    const interventions = (intervRes.data ?? []) as Row[];
    const profiles = (profilesRes.data ?? []) as Row[];
    const escalations = (escRes.data ?? []) as Row[];
    const cohorts = (cohortRes.data ?? []) as Row[];
    const complianceEvents = (complianceRes.data ?? []) as Row[];

    // Attendance from the Sprout shift mirror and course completion from Learning
    // Lab, the same feeds the live browser scores use.
    const emailOf = (t: Row) => String(t["email"] ?? "").toLowerCase();
    const emails = trainees.map(emailOf).filter(Boolean);
    const shiftsFrom = new Date(Date.now() - (SCORE_ATTENDANCE_WINDOW_DAYS + 1) * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const { fetchCourseProgress } = await import("./learning-lab.server");
    const [shiftRows, courseRows, firstActiveRows, workbookSubmissions] = await Promise.all([
      readAllPages(async (from, to) => {
        const result = await db
          .from("sprout_attendance_days")
          .select("email, day, login_status")
          .gte("day", shiftsFrom)
          .lte("day", sproutToday())
          .order("id")
          .range(from, to);
        if (result.error) throw new Error(result.error.message);
        return result.data ?? [];
      }),
      fetchCourseProgress(emails).catch((error: unknown) => {
        console.error("[ews] Learning Lab course progress failed:", error);
        return [] as Awaited<ReturnType<typeof fetchCourseProgress>>;
      }),
      db.rpc("ews_first_active_days" as never).then((result) => {
        if (result.error) throw new Error(result.error.message);
        return (result.data ?? []) as unknown as { trainee_id: string; first_day: string }[];
      }),
      readAllPages(async (from, to) => {
        const result = await db
          .from("workbook_activity_submissions")
          .select("trainee_id,workbook_id,validation_status,completed_on")
          .order("id")
          .range(from, to);
        if (result.error) throw new Error(result.error.message);
        return (result.data ?? []) as Row[];
      }),
    ]);
    const firstActive = new Map(firstActiveRows.map((row) => [row.trainee_id, row.first_day] as const));
    const shiftDays = rosterShiftDays(
      shiftRows.map((row) => ({ date: String(row.day), loginStatus: row.login_status ?? null })),
    );
    const shiftsByEmail = new Map<string, { date: string; loginStatus: string | null }[]>();
    for (const row of shiftRows) {
      const email = String(row.email ?? "").toLowerCase();
      const list = shiftsByEmail.get(email) ?? [];
      list.push({ date: String(row.day), loginStatus: row.login_status ?? null });
      shiftsByEmail.set(email, list);
    }
    const coursesByEmail = new Map<string, typeof courseRows>();
    for (const course of courseRows) {
      const list = coursesByEmail.get(course.email) ?? [];
      list.push(course);
      coursesByEmail.set(course.email, list);
    }

    const startDateFor = (t: Row) =>
      (t["training_start_date"] as string | null) ??
      (cohorts.find((c) => c["id"] === t["cohort_id"])?.["start_date"] as string | null) ??
      null;

    const cohortDayFor = (t: Row) =>
      effectiveCohortDay(
        cohorts.find((c) => c["id"] === t["cohort_id"]) as
          | { current_day: number; start_date: string }
          | undefined,
      );

    const facilitatorFor = new Map<string, string | null>(
      cohorts.map((c) => [String(c["id"]), (c["facilitator_id"] as string | null) ?? null]),
    );

    const managers = profiles.filter(
      (p) => p["role"] === "manager" || p["role"] === "administrator",
    );

    // Cohort engagement averages, used by the "below cohort average" rule.
    const cohortAvg = new Map<string, number>();
    for (const t of trainees) {
      const rows = engagement.filter((e) => e["trainee_id"] === t["id"]);
      const key = String(t["cohort_id"]);
      const prev = cohortAvg.get(key) ?? 0;
      const mine = rows.length
        ? rows.reduce((s, r) => s + Number(r["engagement_score"] ?? 0), 0) / rows.length
        : 0;
      cohortAvg.set(key, prev === 0 ? mine : (prev + mine) / 2);
    }

    const snapshots: Row[] = [];
    const newQueueItems: Row[] = [];
    const newFlags: Row[] = [];
    const newEscalations: Row[] = [];
    const newNotifications: Row[] = [];
    let escalated = 0;

    for (const t of trainees) {
      const id = String(t["id"]);
      const mineHistory = history
        .filter((h) => h["trainee_id"] === id && h["recorded_on"] !== today)
        .map((h) => ({
          recorded_on: String(h["recorded_on"]),
          score: Number(h["score"]),
          level: String(h["level"]),
        })) as HistoryRow[];

      const result = scoreTrainee(
        {
          attendance: sproutAttendanceRows(
            shiftsByEmail.get(emailOf(t)) ?? [],
            startDateFor(t),
            sproutToday(),
            shiftDays,
          ),
          learning: learningLabRows(coursesByEmail.get(emailOf(t)) ?? [], today),
          engagement: engagement
            .filter((e) => e["trainee_id"] === id)
            .map((e) => ({
              recorded_on: String(e["recorded_on"]),
              community_posts: Number(e["community_posts"] ?? 0),
              pop_quiz_participation: Number(e["pop_quiz_participation"] ?? 0),
              engagement_score: Number(e["engagement_score"] ?? 0),
              quiz_taken: Boolean(e["quiz_taken"]),
              quiz_score: e["quiz_score"] === null ? null : Number(e["quiz_score"]),
            })),
          submissions: submissions
            .filter((s) => s["trainee_id"] === id)
            .map((s) => ({
              status: String(s["status"]),
              score: s["score"] === null ? null : Number(s["score"]),
              submitted_at: (s["submitted_at"] as string | null) ?? null,
              due_date: (s["due_date"] as string | null) ?? null,
            })),
          concerns: concerns
            .filter((c) => c["trainee_id"] === id)
            .map((c) => ({ severity: String(c["severity"]), resolved: Boolean(c["resolved"]) })),
          cohortAvgEngagement: cohortAvg.get(String(t["cohort_id"])) ?? 0,
          complianceEvents: complianceEvents
            .filter((event) => event["trainee_id"] === id)
            .map((event) => ({
              event_type: String(event["event_type"]) as "infraction" | "intent_to_resign" | "intent_withdrawn",
              review_status: String(event["review_status"]) as "pending" | "confirmed" | "dismissed",
              effective_on: String(event["effective_on"]),
            })),
          currentDay: cohortDayFor(t),
          ...workbookEngagement(
            firstActive.get(id),
            startDateFor(t),
            workbookSubmissions
              .filter((row) => row["trainee_id"] === id)
              .map((row) => ({
                workbook_id: String(row["workbook_id"]),
                validation_status: String(row["validation_status"]),
                completed_on: (row["completed_on"] as string | null) ?? null,
              })),
            sproutToday(),
          ),
          today,
        },
        rules,
        settings,
      );

      let level = result.level;
      let score = result.score;
      const reasons = [...result.reasons];

      const previousLevel = mineHistory
        .slice()
        .sort((a, b) => b.recorded_on.localeCompare(a.recorded_on))[0]?.level;
      const yellowDays = daysAtLevel("yellow", mineHistory);
      const hasRecentIntervention = interventions.some(
        (i) =>
          i["trainee_id"] === id &&
          String(i["created_at"]).slice(0, 10) >= addDays(-settings.escalation_days),
      );

      // Auto-escalation: yellow for N+ days with no logged intervention.
      if (level === "yellow" && yellowDays >= settings.escalation_days && !hasRecentIntervention) {
        level = "red";
        score = Math.min(score, 84);
        reasons.push(`Auto-escalated: ${yellowDays} days at Watch with no logged intervention`);
        escalated++;
        for (const m of managers) {
          newNotifications.push({
            recipient_id: m["id"],
            recipient_role: m["role"],
            trainee_id: id,
            title: `Auto-escalation: ${t["full_name"]} moved to At risk`,
            body: `${yellowDays} consecutive days at Watch with no logged intervention. Score ${score}.`,
          });
        }
      }

      const redDays = level === "red" ? daysAtLevel("red", mineHistory) : 0;
      const openEscalation = escalations.find(
        (e) => e["trainee_id"] === id && e["status"] === "open",
      );
      if (level === "red" && redDays >= settings.red_no_improvement_days && !openEscalation) {
        newEscalations.push({
          trainee_id: id,
          cohort_id: t["cohort_id"],
          reason: `No improvement after ${redDays} days at At risk (score ${score}).`,
        });
        for (const m of managers) {
          newNotifications.push({
            recipient_id: m["id"],
            recipient_role: m["role"],
            trainee_id: id,
            title: `Manager decision needed: ${t["full_name"]}`,
            body: `At risk for ${redDays} days with no improvement. Decide: continue, extend or exit conversation.`,
          });
        }
      }

      snapshots.push({
        trainee_id: id,
        cohort_id: t["cohort_id"],
        score,
        level,
        reasons,
        recorded_on: today,
      });

      if (Number(t["risk_score"]) !== score || t["risk_level"] !== level) {
        await db.from("trainees").update({ risk_score: score, risk_level: level }).eq("id", id);
      }

      // Flags + protocol queue item on a level change into yellow/red.
      const changed = previousLevel !== level;
      if (level !== "green") {
        const hasOpenItem = hasOpenEwsItem(queue as unknown as EwsQueueItem[], id, level);
        if (changed || !hasOpenItem) {
          newFlags.push({ trainee_id: id, score, level, reasons });
          if (!hasOpenItem) {
            const protocol = PROTOCOLS[level];
            newQueueItems.push({
              assignee_id: facilitatorFor.get(String(t["cohort_id"])) ?? null,

              trainee_id: id,
              cohort_id: t["cohort_id"],
              item_type: level === "red" ? "at_risk_contact" : "attendance_concern",
              level,
              protocol: protocol.name,
              checklist: buildChecklist(level),
              days_at_level: level === "red" ? Math.max(1, redDays) : yellowDays,
              title: `${protocol.name}: ${t["full_name"]}`,
              detail: reasons.join("; "),
              priority: level === "red" ? 1 : 2,
              due_date: today,
              reassess_date: addDays(protocol.reassessDays),
            });
          }
        }
      }
    }

    if (snapshots.length) {
      await db
        .from("ews_score_history")
        .upsert(snapshots as never, { onConflict: "trainee_id,recorded_on" });
    }
    if (newFlags.length) await db.from("ews_flags").insert(newFlags as never);
    if (newQueueItems.length) await db.from("action_queue_items").insert(newQueueItems as never);
    if (newEscalations.length) await db.from("escalations").insert(newEscalations as never);
    if (newNotifications.length) await db.from("notifications").insert(newNotifications as never);

    return {
      evaluated: trainees.length,
      escalated,
      queued: newQueueItems.length,
      escalations: newEscalations.length,
      levelCounts: snapshots.reduce<Record<string, number>>((acc, s) => {
        const k = String(s["level"]);
        acc[k] = (acc[k] ?? 0) + 1;
        return acc;
      }, {}),
    };
  });

/** Recomputes the level of a single score against current settings (used by the UI). */
export function classify(score: number, settings: EwsSettings) {
  return levelFor(score, settings);
}
