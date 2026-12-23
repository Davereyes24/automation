import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { readAllPages } from "./attendance-pagination";

export type SproutSyncResult = {
  ok: boolean;
  learnersMatched: number;
  daysStored: number;
  reason?: string;
};

/** Sprout biologs arrive as "10:45 PM" style clock-in times. */
const PRESENT = /^(present|logged in|on time|late|in)|\d{1,2}:\d{2}\s?[AP]M/i;

/**
 * Pull the last weeks of Sprout shift logs into the local mirror so the trainer
 * dashboard and learner panels can read attendance instantly. Callers must
 * authorize first (staff server fn, or the cron secret on the public route).
 */
export async function runSproutAttendanceSync(days = 35): Promise<SproutSyncResult> {
  const trainees = await readAllPages(async (from, to) => {
    const res = await supabaseAdmin.from("trainees").select("id, email").not("email", "is", null).order("id").range(from, to);
    if (res.error) throw new Error(res.error.message);
    return res.data ?? [];
  });
  const byEmail = new Map(
    trainees.filter((t) => t.email).map((t) => [(t.email as string).toLowerCase(), t.id] as const),
  );
  const emails = Array.from(byEmail.keys());
  if (emails.length === 0) return { ok: true, learnersMatched: 0, daysStored: 0 };

  const { fetchAttendance } = await import("./learning-lab.server");
  const attendance = await fetchAttendance(emails, days);
  if (!attendance.available) {
    return { ok: false, learnersMatched: 0, daysStored: 0, reason: attendance.reason };
  }

  const rows = attendance.days
    .map((day) => {
      const traineeId = byEmail.get(day.email.toLowerCase());
      if (!traineeId || !day.date) return null;
      const login = day.loginStatus ?? "";
      return {
        trainee_id: traineeId,
        email: day.email.toLowerCase(),
        day: day.date,
        login_status: day.loginStatus,
        logout_status: day.logoutStatus,
        attended: PRESENT.test(login),
        rest_day: login.toLowerCase().startsWith("rest"),
        synced_at: new Date().toISOString(),
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  let stored = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500);
    const write = await supabaseAdmin
      .from("sprout_attendance_days")
      .upsert(chunk, { onConflict: "trainee_id,day" });
    if (write.error) throw new Error(write.error.message);
    stored += chunk.length;
  }

  const result = {
    ok: true,
    learnersMatched: new Set(rows.map((r) => r.trainee_id)).size,
    daysStored: stored,
  };
  try {
    const { sendAttendanceReport } = await import("./ops-report.server");
    await sendAttendanceReport(new Date().toISOString().slice(0, 10), result);
  } catch (error) {
    console.error("[sprout-sync] report webhook failed:", error);
  }
  return result;
}
