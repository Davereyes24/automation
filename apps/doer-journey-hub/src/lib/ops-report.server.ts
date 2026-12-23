import { supabaseAdmin } from "@/integrations/supabase/client.server";

const DEFAULT_WEBHOOK = "https://your-n8n.example.com/webhook/YOUR_WEBHOOK_ID";
const MAX_DATA_CHARS = 6000;

/** Attendance + activity snapshot for one day, shared by the AI report and Sprout syncs. */
export async function collectOpsSummary(date: string) {
  const [trainees, attendance, activity] = await Promise.all([
    supabaseAdmin.from("trainees").select("id, full_name, last_seen_at"),
    supabaseAdmin.from("sprout_attendance_days").select("trainee_id, attended, rest_day, login_status").eq("day", date),
    supabaseAdmin
      .from("learner_activity_events")
      .select("trainee_id, screen")
      .gte("occurred_at", `${date}T00:00:00Z`)
      .lt("occurred_at", `${date}T23:59:59Z`)
      .limit(10000),
  ]);
  const people = (trainees.data ?? []) as { id: string; full_name: string }[];
  const name = new Map(people.map((p) => [p.id, p.full_name]));
  const att = (attendance.data ?? []) as { trainee_id: string; attended: boolean; rest_day: boolean; login_status: string | null }[];
  const events = (activity.data ?? []) as { trainee_id: string; screen: string }[];
  const activeIds = new Set(events.map((e) => e.trainee_id));
  const absent = att.filter((a) => !a.attended && !a.rest_day);

  return {
    attendance: {
      logs: att.length,
      present: att.filter((a) => a.attended).length,
      rest_days: att.filter((a) => a.rest_day).length,
      absent: absent.length,
      absent_learners: absent.slice(0, 40).map((a) => ({ learner: name.get(a.trainee_id) ?? "Unknown", status: a.login_status })),
    },
    activity: {
      learners_total: people.length,
      active_learners: activeIds.size,
      screen_visits: events.length,
      quiet_present_learners: att
        .filter((a) => a.attended && !activeIds.has(a.trainee_id))
        .slice(0, 40)
        .map((a) => name.get(a.trainee_id) ?? "Unknown"),
    },
  };
}

/**
 * Deliver a report to the training team's n8n workflow. The n8n webhook is a GET
 * trigger, so headline figures go as query params and the full detail as `data` JSON.
 * Never throws — delivery failures are logged and returned.
 */
export async function sendReportWebhook(type: string, date: string, payload: Record<string, unknown>) {
  const url = new URL(process.env["DAILY_REPORT_WEBHOOK_URL"] || DEFAULT_WEBHOOK);
  url.searchParams.set("type", type);
  url.searchParams.set("report_date", date);
  url.searchParams.set("sent_at", new Date().toISOString());
  if (typeof payload["summary"] === "string") url.searchParams.set("summary", (payload["summary"] as string).slice(0, 1000));
  let data = JSON.stringify(payload);
  if (data.length > MAX_DATA_CHARS) data = data.slice(0, MAX_DATA_CHARS);
  url.searchParams.set("data", data);
  try {
    let res = await fetch(url, { method: "GET", signal: AbortSignal.timeout(15_000) });
    if (res.status === 404) {
      // Fall back to POST in case the workflow is switched to a POST trigger later.
      res = await fetch(url.origin + url.pathname, {
        method: "POST",
        signal: AbortSignal.timeout(15_000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, report_date: date, ...payload }),
      });
    }
    if (!res.ok) {
      console.error(`[report-webhook] ${type} failed [${res.status}]: ${(await res.text()).slice(0, 300)}`);
      return { sent: false, reason: `Webhook responded ${res.status}` };
    }
    return { sent: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[report-webhook] error:", message);
    return { sent: false, reason: message };
  }
}

/** After an attendance sync, push today's attendance/activity report to n8n. */
export async function sendAttendanceReport(date: string, sync: Record<string, unknown>) {
  const ops = await collectOpsSummary(date);
  return sendReportWebhook("attendance_sync", date, {
    summary: `${ops.attendance.present} present, ${ops.attendance.absent} absent, ${ops.activity.active_learners} active in Doer GO.`,
    sync,
    ...ops,
  });
}
