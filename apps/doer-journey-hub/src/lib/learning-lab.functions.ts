import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { mapWithConcurrency, readAllPages, sproutToday } from "./attendance-pagination";
import { APP_OPEN_STATUS, buildAppOpenDays } from "./attendance-fallback";

export type DuAccess = {
  allowed: boolean;
  staff: boolean;
  email: string | null;
};

/**
 * Access gate: learners may use Doer GO only when their email is enrolled in
 * at least one Doers University course in the Learning Lab. Staff always pass.
 */
export const checkMyDuAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<DuAccess> => {
    const db = context.supabase;
    const staffCheck = await db.rpc("is_staff");
    if (staffCheck.data === true) return { allowed: true, staff: true, email: null };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userRes = await db.auth.getUser();
    const authEmail = (userRes.data.user?.email ?? "").toLowerCase();

    // Already-linked learners pass straight through (no warehouse round-trip).
    const linked = await supabaseAdmin
      .from("trainees")
      .select("id, email")
      .eq("user_id", context.userId)
      .limit(1);
    const linkedRow = linked.data?.[0];
    if (linkedRow) {
      return { allowed: true, staff: false, email: (linkedRow.email ?? authEmail).toLowerCase() };
    }

    const email = authEmail;
    if (!email) return { allowed: false, staff: false, email: null };

    // Claim an existing unlinked row (same email, or same name across company domains).
    await db.rpc("claim_my_trainee" as never);
    const claimed = await supabaseAdmin
      .from("trainees")
      .select("id")
      .eq("user_id", context.userId)
      .limit(1);
    if ((claimed.data ?? []).length > 0) return { allowed: true, staff: false, email };

    // Check DU enrollment under the sign-in email and its company-domain aliases.
    const COMPANY = ["example.org", "example.com", "example.edu"];
    const [local = "", domain = ""] = email.split("@");
    const candidates = COMPANY.includes(domain) ? COMPANY.map((d) => `${local}@${d}`) : [email];

    const { fetchDuEnrollment } = await import("./learning-lab.server");
    let enrolled: Set<string> | null = null;
    for (let attempt = 0; attempt < 2 && !enrolled; attempt++) {
      try {
        enrolled = await fetchDuEnrollment(candidates);
      } catch (error) {
        console.error("[learning-lab] DU access check failed:", error);
      }
    }
    if (!enrolled || enrolled.size === 0) return { allowed: false, staff: false, email };

    // Create the learner record server-side (the ranking trigger blocks client inserts).
    const { data: cohorts } = await supabaseAdmin
      .from("cohorts")
      .select("id")
      .order("current_day")
      .limit(1);
    const cohortId = cohorts?.[0]?.id;
    if (cohortId) {
      const meta = (userRes.data.user?.user_metadata ?? {}) as { full_name?: string };
      const { error } = await supabaseAdmin.from("trainees").insert({
        cohort_id: cohortId,
        user_id: context.userId,
        full_name: meta.full_name ?? local,
        email,
        journey: "onboarding",
        learning_path: "DU",
        onboarding_completed: true,
        first_login_at: new Date().toISOString(),
      } as never);
      if (error) console.error("[learning-lab] learner record create failed:", error.message);
    }
    return { allowed: true, staff: false, email };
  });

export type LearningLabSnapshot = {
  scope: "self" | "staff";
  learners: {
    traineeId: string;
    name: string;
    email: string;
    courses: {
      courseId: string;
      title: string;
      slug: string;
      status: string;
      progressPct: number;
      completedUnits: number;
      totalUnits: number;
    averageScorePct: number | null;
    minutesOnCourse: number;
    enrolledAt: string | null;
    completedAt: string | null;
    }[];
    averageProgressPct: number;
    coursesCompleted: number;
    attendedDays: number;
    lastAttendedOn: string | null;
    xp: number;
    cohortId: string | null;
    attendance: { date: string; loginStatus: string | null; logoutStatus: string | null }[];
  }[];
  attendanceAvailable: boolean;
  /** Where attendance days came from: Sprout shift logs, or app opens as fallback. */
  attendanceSource: "sprout" | "app-activity";
  attendanceNote: string | null;
  fetchedAt: string;
};

function titleFromCourseId(courseId: string) {
  return courseId
    .replace(/-/g, " ")
    .replace(/\b([a-z])/g, (m) => m.toUpperCase())
    .replace(/\bAi\b/g, "AI")
    .replace(/\bVma\b/g, "VMA")
    .replace(/\bGhl\b/g, "GHL")
    .replace(/\bSops\b/g, "SOPs");
}

/** Sprout biologs arrive as "10:45 PM" style clock-in times; sheets use words. */
const PRESENT = /^(present|logged in|on time|late|in)|\d{1,2}:\d{2}\s?[AP]M/i;

/**
 * Learning Lab course progress (plus shift attendance when the warehouse can
 * read it). Learners only ever receive their own record; staff can request one
 * learner or the whole roster.
 */
export const getLearningLabSnapshot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { traineeId?: string | undefined } | undefined) => ({
    traineeId: typeof data?.traineeId === "string" ? data.traineeId : undefined,
  }))
  .handler(async ({ data, context }): Promise<LearningLabSnapshot> => {
    const db = context.supabase;
    const staffCheck = await db.rpc("is_staff");
    const isStaff = staffCheck.data === true;

    let query = db
      .from("trainees")
      .select("id, full_name, email, user_id, xp, cohort_id")
      .not("email", "is", null);
    if (isStaff) {
      if (data.traineeId) query = query.eq("id", data.traineeId);
    } else {
      query = query.eq("user_id", context.userId);
    }
    const trainees = await readAllPages(async (from, to) => {
      const result = await query.order("id").range(from, to);
      if (result.error) throw new Error(result.error.message);
      return result.data ?? [];
    }) as {
      id: string;
      full_name: string;
      email: string | null;
      xp: number | null;
      cohort_id: string | null;
    }[];
    const emails = trainees.map((t) => (t.email ?? "").toLowerCase()).filter(Boolean);

    type AttendanceDay = {
      email: string;
      date: string;
      loginStatus: string | null;
      logoutStatus: string | null;
    };


    // Shift attendance comes from the cached Sprout mirror. Chunked because a
    // single .in() with hundreds of emails builds a URL large enough for the
    // request to fail outright, and run in parallel so a big roster stays fast
    // enough that the browser does not abort the request.
    const CHUNK = 100;
    const slices: string[][] = [];
    for (let i = 0; i < emails.length; i += CHUNK) slices.push(emails.slice(i, i + CHUNK));

    const loadAttendance = async (slice: string[]): Promise<AttendanceDay[]> => {
        const cached = await readAllPages(async (from, to) => {
          const result = await db
          .from("sprout_attendance_days")
          .select("email, day, login_status, logout_status")
          .in("email", slice)
          .lte("day", sproutToday())
          .order("day", { ascending: false }).order("id").range(from, to);
          if (result.error) throw new Error(result.error.message);
          return result.data ?? [];
        });
        return cached.map((row) => ({
          email: (row.email ?? "").toLowerCase(),
          date: row.day as string,
          loginStatus: row.login_status ?? null,
          logoutStatus: row.logout_status ?? null,
        }));
    };

    const { fetchCourseProgress } = await import("./learning-lab.server");
    const [courses, attendanceChunks] = await Promise.all([
      fetchCourseProgress(emails).catch((error: unknown) => {
        console.error("[learning-lab] course progress failed:", error);
        return [] as Awaited<ReturnType<typeof fetchCourseProgress>>;
      }),
      // Reserve one of the six outbound slots for course progress.
      mapWithConcurrency(slices, 5, loadAttendance),
    ]);
    const attendanceDays = attendanceChunks.flat();

    // When Sprout is not synced yet, fall back to app opens so the attendance
    // views still say something real instead of showing blank days.
    let attendanceSource: "sprout" | "app-activity" = attendanceDays.length > 0 ? "sprout" : "app-activity";
    if (attendanceSource === "app-activity" && trainees.length > 0) {
      const traineeChunks: string[][] = [];
      const ids = trainees.map((t) => t.id);
      for (let i = 0; i < ids.length; i += CHUNK) traineeChunks.push(ids.slice(i, i + CHUNK));
      const since = new Date(Date.now() - 14 * 86_400_000).toISOString();
      const openChunks = await mapWithConcurrency(
        traineeChunks, 6, async (chunk) => readAllPages(async (from, to) => {
          const result = await db
            .from("learner_activity_events")
            .select("trainee_id, occurred_at")
            .in("trainee_id", chunk)
            .gte("occurred_at", since)
            .lte("occurred_at", new Date().toISOString())
            .order("id").range(from, to);
          if (result.error) throw new Error(result.error.message);
          return (result.data ?? []) as { trainee_id: string; occurred_at: string }[];
        }),
      );
      const emailById = new Map(trainees.map((t) => [t.id, (t.email ?? "").toLowerCase()] as const));
      attendanceDays.push(
        ...buildAppOpenDays(openChunks.flat(), emailById, sproutToday()),
      );
    }

    const attendance = {
      available: attendanceDays.length > 0,
      reason: attendanceSource === "app-activity"
        ? "Sprout timekeeping has not synced yet, so days show whether the learner opened Doer GO."
        : "Sprout attendance has not been synced yet — run a sync to load shift logs.",
    };


    const learners = trainees.map((t) => {
      const email = (t.email ?? "").toLowerCase();
      const own = courses
        .filter((c) => c.email === email)
        .map((c) => ({
          courseId: c.courseId,
          title: c.title || titleFromCourseId(c.courseId),
          slug: c.slug,
          status: c.status,
          progressPct: c.progressPct,
          completedUnits: c.completedUnits,
          totalUnits: c.totalUnits,
          averageScorePct: c.averageScorePct,
          minutesOnCourse: c.minutesOnCourse,
          enrolledAt: c.enrolledAt,
          completedAt: c.completedAt,
        }))
        .sort((a, b) => {
          const byDate = (a.enrolledAt ?? "").localeCompare(b.enrolledAt ?? "");
          return byDate || a.title.localeCompare(b.title);
        });
      const started = own.filter((c) => c.progressPct > 0);
      const allDays = attendanceDays.filter((d) => d.email === email);
      const myDays = allDays.filter((d) =>
        d.loginStatus === APP_OPEN_STATUS || PRESENT.test(d.loginStatus ?? ""),
      );
      return {
        traineeId: t.id,
        name: t.full_name,
        email,
        courses: own,
        averageProgressPct: started.length
          ? Math.round(started.reduce((sum, c) => sum + c.progressPct, 0) / started.length)
          : 0,
        coursesCompleted: own.filter((c) => {
          const status = c.status.trim().toLowerCase().replace(/[\s-]+/g, "_");
          return status === "completed" || status === "complete" || c.progressPct >= 100;
        }).length,
        attendedDays: myDays.length,
        lastAttendedOn: myDays[0]?.date ?? null,
        xp: t.xp ?? 0,
        cohortId: t.cohort_id ?? null,
        attendance: allDays.map((d) => ({
          date: d.date,
          loginStatus: d.loginStatus,
          logoutStatus: d.logoutStatus,
        })),
      };
    });

    return {
      scope: isStaff ? "staff" : "self",
      learners,
      attendanceAvailable: attendance.available,
      attendanceSource,
      attendanceNote: attendance.available
        ? attendanceSource === "app-activity" ? attendance.reason : null
        : attendance.reason,
      fetchedAt: new Date().toISOString(),
    };
  });

export type SproutEmailMatch = {
  traineeId: string;
  name: string;
  currentEmail: string | null;
  sproutEmail: string;
  position: string;
  department: string;
  status: string;
  alreadyMatches: boolean;
};

/** Staff-only: proposed Sprout email for each learner, matched by full name. */
export const getSproutEmailMatches = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ matches: SproutEmailMatch[]; unmatched: string[] }> => {
    const db = context.supabase;
    const staffCheck = await db.rpc("is_staff");
    if (staffCheck.data !== true) throw new Error("Only trainers can match Sprout records.");

    const res = await db.from("trainees").select("id, full_name, email");
    if (res.error) throw new Error(res.error.message);
    const trainees = (res.data ?? []) as { id: string; full_name: string; email: string | null }[];

    const { fetchSproutEmployeesByName } = await import("./learning-lab.server");
    const employees = await fetchSproutEmployeesByName(trainees.map((t) => t.full_name));
    const byName = new Map(employees.map((e) => [e.fullName, e]));

    const matches: SproutEmailMatch[] = [];
    const unmatched: string[] = [];
    for (const t of trainees) {
      const key = t.full_name.trim().toLowerCase().replace(/\s+/g, " ");
      const hit = byName.get(key);
      if (!hit) {
        unmatched.push(t.full_name);
        continue;
      }
      const current = (t.email ?? "").toLowerCase();
      matches.push({
        traineeId: t.id,
        name: t.full_name,
        currentEmail: t.email,
        sproutEmail: hit.email,
        position: hit.position,
        department: hit.department,
        status: hit.status,
        alreadyMatches: current.split("@")[0] === hit.localPart,
      });
    }
    return { matches, unmatched };
  });

/** Staff-only: write the matched Sprout emails onto the learner records. */
export const applySproutEmailMatches = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ updated: number; skipped: number }> => {
    const db = context.supabase;
    const staffCheck = await db.rpc("is_staff");
    if (staffCheck.data !== true) throw new Error("Only trainers can update learner emails.");

    const res = await db.from("trainees").select("id, full_name, email");
    if (res.error) throw new Error(res.error.message);
    const trainees = (res.data ?? []) as { id: string; full_name: string; email: string | null }[];

    const { fetchSproutEmployeesByName } = await import("./learning-lab.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const employees = await fetchSproutEmployeesByName(trainees.map((t) => t.full_name));
    const byName = new Map(employees.map((e) => [e.fullName, e]));

    let updated = 0;
    let skipped = 0;
    for (const t of trainees) {
      const hit = byName.get(t.full_name.trim().toLowerCase().replace(/\s+/g, " "));
      if (!hit) {
        skipped += 1;
        continue;
      }
      if ((t.email ?? "").toLowerCase() === hit.email) {
        skipped += 1;
        continue;
      }
      const write = await supabaseAdmin.from("trainees").update({ email: hit.email }).eq("id", t.id);
      if (write.error) {
        skipped += 1;
        continue;
      }
      updated += 1;
    }
    return { updated, skipped };
  });
