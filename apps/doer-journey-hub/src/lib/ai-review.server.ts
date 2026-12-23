/**
 * End-of-day review: dumps every typed learner submission from one day to the
 * Make.com AI scenario, which flags weak/placeholder or concerning answers and
 * returns an amber/red report for the training team.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { checkSubmissionQuality } from "./submission-quality";
import { callMakeAi, MAKE_AI_LABEL } from "./make-ai.server";

const MODEL = MAKE_AI_LABEL;

export type Submission = {
  ref: string;
  trainee_id: string;
  learner: string;
  source: "mini_challenge" | "reflection" | "habit_booster" | "lesson_reflection" | "daily_report" | "workbook_activity";
  source_id: string | null;
  prompt: string;
  response_text: string;
  context: {
    cohort: string;
    journey: string;
    day: number | null;
    progress: string;
    attendance: string;
    xp_today: number;
    prior_rag: string;
    open_interventions: number;
  };
};

type Verdict = { ref: string; flag: "green" | "amber" | "red"; concern: string };

function today() {
  return new Date().toISOString().slice(0, 10);
}

export async function collectSubmissions(date: string): Promise<Submission[]> {
  const [trainees, cohorts, challenges, completions, reflections, boosters, boosterDone, lessons, reports, progress, attendance, xpEvents, ews, interventions] =
    await Promise.all([
      supabaseAdmin.from("trainees").select("id, full_name, username, cohort_id, journey"),
      supabaseAdmin.from("cohorts").select("id, name, current_day"),
      supabaseAdmin.from("mini_challenges").select("id, title, description"),
      supabaseAdmin
        .from("challenge_completions")
        .select("id, trainee_id, challenge_id, proof")
        .eq("completed_on", date),
      supabaseAdmin
        .from("pause_reflections")
        .select("id, trainee_id, focus_text, commitment_text")
        .eq("reflection_date", date),
      supabaseAdmin.from("doer_boosters").select("id, title, measure_label"),
      supabaseAdmin
        .from("booster_completions")
        .select("id, trainee_id, booster_id, measure_value")
        .eq("completed_on", date),
      supabaseAdmin
        .from("lesson_reflections")
        .select("id, trainee_id, lesson_name, application, support_need")
        .gte("created_at", `${date}T00:00:00Z`)
        .lte("created_at", `${date}T23:59:59Z`),
      supabaseAdmin
        .from("daily_reports")
        .select("id, trainee_id, kind, done_text, blocked_text, next_text, on_time")
        .eq("report_date", date),
      supabaseAdmin.from("learning_progress").select("trainee_id, completion_pct, expected_pct"),
      supabaseAdmin.from("attendance_records").select("trainee_id, status").eq("recorded_on", date),
      supabaseAdmin.from("xp_events").select("trainee_id, xp").gte("created_at", `${date}T00:00:00Z`).lte("created_at", `${date}T23:59:59Z`),
      supabaseAdmin.from("ews_score_history").select("trainee_id, level, recorded_on").lte("recorded_on", date).order("recorded_on", { ascending: false }),
      supabaseAdmin.from("interventions").select("trainee_id, status").neq("status", "completed"),
    ]);

  const name = (id: string) => {
    const t = (trainees.data ?? []).find((x) => x.id === id);
    return t?.username || t?.full_name || "Unknown learner";
  };
  const challengeTitle = (id: string) =>
    (challenges.data ?? []).find((c) => c.id === id)?.title ?? "Mini challenge";
  const boosterTitle = (id: string) =>
    (boosters.data ?? []).find((b) => b.id === id)?.title ?? "Daily habit";
  const context = (id: string): Submission["context"] => {
    const trainee = (trainees.data ?? []).find((item) => item.id === id);
    const cohort = (cohorts.data ?? []).find((item) => item.id === trainee?.cohort_id);
    const learnerProgress = (progress.data ?? []).filter((item) => item.trainee_id === id);
    const complete = learnerProgress.length ? Math.round(learnerProgress.reduce((sum, item) => sum + item.completion_pct, 0) / learnerProgress.length) : 0;
    const expected = learnerProgress.length ? Math.round(learnerProgress.reduce((sum, item) => sum + item.expected_pct, 0) / learnerProgress.length) : 0;
    return {
      cohort: cohort?.name ?? "Unassigned",
      journey: trainee?.journey ?? "Unknown",
      day: cohort?.current_day ?? null,
      progress: `${complete}% completed / ${expected}% expected`,
      attendance: (attendance.data ?? []).find((item) => item.trainee_id === id)?.status ?? "no record",
      xp_today: (xpEvents.data ?? []).filter((item) => item.trainee_id === id).reduce((sum, item) => sum + item.xp, 0),
      prior_rag: (ews.data ?? []).find((item) => item.trainee_id === id)?.level ?? "none",
      open_interventions: (interventions.data ?? []).filter((item) => item.trainee_id === id).length,
    };
  };

  const out: Submission[] = [];

  const workbookRows = await supabaseAdmin
    .from("workbook_activity_submissions")
    .select("id,trainee_id,activity_type,workbook_id,response_text,validation_status,validation_reason")
    .eq("completed_on", date);
  for (const row of workbookRows.data ?? []) {
    if (!row.response_text?.trim()) continue;
    out.push({
      ref: `workbook:${row.id}`,
      trainee_id: row.trainee_id,
      learner: name(row.trainee_id),
      source: "workbook_activity",
      source_id: row.workbook_id,
      prompt: `${row.activity_type} ${row.workbook_id} · validation: ${row.validation_status}${row.validation_reason ? ` · ${row.validation_reason}` : ""}`,
      response_text: row.response_text,
      context: context(row.trainee_id),
    });
  }

  for (const c of completions.data ?? []) {
    if (!c.proof?.trim()) continue;
    out.push({
      ref: `challenge:${c.id}`,
      trainee_id: c.trainee_id,
      learner: name(c.trainee_id),
      source: "mini_challenge",
      source_id: c.challenge_id,
      prompt: challengeTitle(c.challenge_id),
      response_text: c.proof,
      context: context(c.trainee_id),
    });
  }

  for (const r of reflections.data ?? []) {
    const text = [r.focus_text, r.commitment_text].filter(Boolean).join(" — ");
    if (!text.trim()) continue;
    out.push({
      ref: `reflection:${r.id}`,
      trainee_id: r.trainee_id,
      learner: name(r.trainee_id),
      source: "reflection",
      source_id: r.id,
      prompt: "Daily reflection",
      response_text: text,
      context: context(r.trainee_id),
    });
  }

  for (const b of boosterDone.data ?? []) {
    const value = (b as { measure_value?: string | null }).measure_value;
    if (!value?.trim()) continue;
    out.push({
      ref: `booster:${b.id}`,
      trainee_id: b.trainee_id,
      learner: name(b.trainee_id),
      source: "habit_booster",
      source_id: b.booster_id,
      prompt: boosterTitle(b.booster_id),
      response_text: value,
      context: context(b.trainee_id),
    });
  }

  for (const l of lessons.data ?? []) {
    const text = [l.application, l.support_need].filter(Boolean).join(" — ");
    if (!text.trim()) continue;
    out.push({
      ref: `lesson:${l.id}`,
      trainee_id: l.trainee_id,
      learner: name(l.trainee_id),
      source: "lesson_reflection",
      source_id: l.id,
      prompt: `Lesson reflection: ${l.lesson_name}`,
      response_text: text,
      context: context(l.trainee_id),
    });
  }

  for (const r of reports.data ?? []) {
    const text = [
      r.done_text ? `Done: ${r.done_text}` : null,
      r.blocked_text ? `Blocked: ${r.blocked_text}` : null,
      r.next_text ? `Next: ${r.next_text}` : null,
    ]
      .filter(Boolean)
      .join(" | ");
    if (!text.trim()) continue;
    out.push({
      ref: `report:${r.id}`,
      trainee_id: r.trainee_id,
      learner: name(r.trainee_id),
      source: "daily_report",
      source_id: r.id,
      prompt: `${r.kind === "start" ? "Start" : "End"}-of-day report${r.on_time ? "" : " (late)"}`,
      response_text: text,
      context: context(r.trainee_id),
    });
  }

  return out;
}

const SYSTEM_PROMPT = `You review short written submissions from learners in a 20-day onboarding programme.
For each submission decide a flag:
- "red": blank-equivalent, placeholder/gibberish/copy-paste of the prompt, or content showing real distress, burnout, quitting, or a safety concern.
- "amber": on-topic but thin, vague, low effort, confused, or hinting at struggle/needing help.
- "green": a genuine, specific answer.
Return STRICT JSON only, no markdown:
{"verdicts":[{"ref":"...","flag":"green|amber|red","concern":"one short sentence, empty string when green"}],"summary":"3-5 sentences for the training team naming the learners needing attention today and why."}`;

/** Small enough that one reply's verdicts stay well under the Make AI module's output token limit. */
const BATCH_SIZE = 40;

/** Dumps the day's submissions to the Make.com scenario in batches; a failed batch is left for manual review. */
async function askModel(date: string, submissions: Submission[]) {
  const batches: Submission[][] = [];
  for (let i = 0; i < submissions.length; i += BATCH_SIZE) batches.push(submissions.slice(i, i + BATCH_SIZE));
  const results = await Promise.allSettled(batches.map((batch) => askModelBatch(date, batch)));
  const verdicts: Verdict[] = [];
  const summaries: string[] = [];
  for (const result of results) {
    if (result.status === "rejected") {
      console.error("[daily-ai-review]", result.reason instanceof Error ? result.reason.message : result.reason);
      continue;
    }
    verdicts.push(...result.value.verdicts);
    if (result.value.summary) summaries.push(result.value.summary);
  }
  if (summaries.length === 0) throw new Error("Make.com daily_review failed for every batch.");
  return { verdicts, summary: summaries.join("\n\n") };
}

async function askModelBatch(date: string, submissions: Submission[]) {
  const reply = await callMakeAi<{ verdicts: unknown; summary: unknown }>(
    "daily_review",
    {
      date,
      instructions: SYSTEM_PROMPT,
      submissions: submissions.map((s) => ({
        ref: s.ref,
        learner: s.learner,
        activity: s.prompt,
        type: s.source,
        answer: s.response_text.slice(0, 1200),
        context: s.context,
      })),
    },
    170_000,
  );
  const flags = new Set(["green", "amber", "red"]);
  const verdicts = (Array.isArray(reply.verdicts) ? (reply.verdicts as Partial<Verdict>[]) : []).filter(
    (v): v is Verdict => typeof v.ref === "string" && flags.has(v.flag ?? ""),
  );
  return { verdicts, summary: typeof reply.summary === "string" ? reply.summary : "" };
}

/** Send the finished report, with attendance and activity, to the training team's n8n workflow. */
async function sendReportWebhook(payload: { report_date: string } & Record<string, unknown>) {
  const { sendReportWebhook: send, collectOpsSummary } = await import("./ops-report.server");
  const ops = await collectOpsSummary(payload.report_date).catch(() => null);
  return send("daily_report", payload.report_date, { ...payload, ...(ops ?? {}) });
}

export async function runDailyAiReview(date = today()) {
  const submissions = await collectSubmissions(date);

  if (submissions.length === 0) {
    await supabaseAdmin.from("daily_ai_reports").upsert(
      {
        report_date: date,
        model: MODEL,
        summary: "No written submissions were posted on this day.",
        submissions_reviewed: 0,
        red_count: 0,
        amber_count: 0,
        green_count: 0,
        generated_at: new Date().toISOString(),
      } as never,
      { onConflict: "report_date" },
    );
    const webhook = await sendReportWebhook({
      report_date: date,
      summary: "No written submissions were posted on this day.",
      submissions_reviewed: 0,
      counts: { red: 0, amber: 0, green: 0 },
      concerns: [],
    });
    return { date, reviewed: 0, red: 0, amber: 0, green: 0, summary: "No submissions.", webhook };
  }

  const { verdicts, summary } = await askModel(date, submissions);
  const byRef = new Map(verdicts.map((v) => [v.ref, v]));

  const rows = submissions.map((s) => {
    const local = checkSubmissionQuality(s.response_text);
    const ai = byRef.get(s.ref);
    let flag: "green" | "amber" | "red" = ai?.flag ?? "amber";
    let concern = ai?.concern ?? "Not reviewed by the model — please read it manually.";
    if (!local.ok) {
      flag = "red";
      concern = local.reason ?? "Submission looks blank or placeholder.";
    }
    return {
      trainee_id: s.trainee_id,
      report_date: date,
      source: s.source,
      source_id: s.source_id,
      prompt: s.prompt,
      response_text: s.response_text.slice(0, 4000),
      flag,
      concern: flag === "green" ? null : concern,
    };
  });

  await supabaseAdmin.from("submission_reviews").delete().eq("report_date", date);
  const insert = await supabaseAdmin.from("submission_reviews").insert(rows as never);
  if (insert.error) throw new Error(insert.error.message);

  const counts = {
    red: rows.filter((r) => r.flag === "red").length,
    amber: rows.filter((r) => r.flag === "amber").length,
    green: rows.filter((r) => r.flag === "green").length,
  };

  const report = await supabaseAdmin.from("daily_ai_reports").upsert(
    {
      report_date: date,
      model: MODEL,
      summary,
      submissions_reviewed: rows.length,
      red_count: counts.red,
      amber_count: counts.amber,
      green_count: counts.green,
      generated_at: new Date().toISOString(),
    } as never,
    { onConflict: "report_date" },
  );
  if (report.error) throw new Error(report.error.message);

  const nameById = new Map(submissions.map((s) => [s.trainee_id, s.learner]));
  const webhook = await sendReportWebhook({
    report_date: date,
    model: MODEL,
    summary,
    submissions_reviewed: rows.length,
    counts,
    concerns: rows
      .filter((r) => r.flag !== "green")
      .map((r) => ({
        learner: nameById.get(r.trainee_id) ?? "Unknown",
        trainee_id: r.trainee_id,
        flag: r.flag,
        source: r.source,
        prompt: r.prompt,
        concern: r.concern,
        response_excerpt: r.response_text.slice(0, 500),
        context: submissions.find((s) => s.trainee_id === r.trainee_id)?.context,
      })),
  });

  return { date, reviewed: rows.length, ...counts, summary, webhook };
}
