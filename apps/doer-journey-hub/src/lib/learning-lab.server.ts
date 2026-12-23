/**
 * Reads Learning Lab course progress (and shift attendance when available) from
 * the Example Co data warehouse via the BigQuery REST API, authenticated as the
 * service account in GOOGLE_SERVICE_ACCOUNT_KEY.
 * Server-only: never import this from client components.
 */

const BIGQUERY_API = "https://bigquery.googleapis.com/bigquery/v2";
const BIGQUERY_SCOPE = "https://www.googleapis.com/auth/bigquery";
const RUN_PROJECT = "example-project";
const MAX_BYTES = "3221225472"; // 3 GB guard

export type LearningLabCourse = {
  email: string;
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
};

export type LearningLabAttendanceDay = {
  email: string;
  date: string;
  loginStatus: string | null;
  logoutStatus: string | null;
};

type QueryRow = { f: { v: unknown }[] };

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

/** BigQuery returns timestamps as epoch seconds in a string. */
function timestamp(value: unknown): string | null {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return new Date(n * 1000).toISOString();
}

type ServiceAccountKey = { client_email: string; private_key: string; token_uri?: string };

let cachedToken: { value: string; expiresAt: number } | undefined;

function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Exchanges a self-signed service-account JWT for a short-lived OAuth token. */
async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt - 60_000 > Date.now()) return cachedToken.value;

  const raw = process.env["GOOGLE_SERVICE_ACCOUNT_KEY"];
  if (!raw) {
    throw new Error("The Learning Lab data connection is not configured for this project yet.");
  }
  if (!raw.trim().startsWith("{")) {
    throw new Error(
      "GOOGLE_SERVICE_ACCOUNT_KEY must be the whole service-account JSON file, not just its private key.",
    );
  }
  const account = JSON.parse(raw) as ServiceAccountKey;
  const tokenUri = account.token_uri ?? "https://oauth2.googleapis.com/token";
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => base64url(new TextEncoder().encode(JSON.stringify(value)));
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
    iss: account.client_email,
    scope: BIGQUERY_SCOPE,
    aud: tokenUri,
    iat: now,
    exp: now + 3600,
  })}`;

  const pem = account.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    "pkcs8",
    der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned)),
  );

  const res = await fetch(tokenUri, {
    method: "POST",
    signal: AbortSignal.timeout(15_000),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${base64url(signature)}`,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(`[learning-lab] token exchange failed [${res.status}]: ${body.slice(0, 400)}`);
    throw new Error(`Learning Lab data sign-in failed [${res.status}].`);
  }
  const token = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: token.access_token, expiresAt: Date.now() + token.expires_in * 1000 };
  return token.access_token;
}

async function bqFetch(path: string, init?: RequestInit) {
  const res = await fetch(`${BIGQUERY_API}${path}`, {
    ...init,
    signal: AbortSignal.timeout(30_000),
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${await accessToken()}`,
    },
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(`[learning-lab] query failed [${res.status}]: ${body.slice(0, 400)}`);
    throw new Error(`Learning Lab data request failed [${res.status}]: ${body.slice(0, 300)}`);
  }
  return res.json() as Promise<{
    rows?: QueryRow[];
    jobComplete?: boolean;
    jobReference?: { jobId: string; location?: string };
    pageToken?: string;
  }>;
}

async function runQuery(query: string): Promise<QueryRow[]> {
  let json = await bqFetch(`/projects/${RUN_PROJECT}/queries`, {
    method: "POST",
    body: JSON.stringify({ query, useLegacySql: false, maximumBytesBilled: MAX_BYTES }),
  });

  const jobId = json.jobReference?.jobId;
  const location = json.jobReference?.location ?? "us-east1";
  // Long-running queries and large result sets both need follow-up requests.
  const deadline = Date.now() + 170_000;
  while (json.jobComplete === false && Date.now() < deadline) {
    if (!jobId) throw new Error("Learning Lab query did not return a job reference.");
    await new Promise((resolve) => setTimeout(resolve, 2000));
    json = await bqFetch(
      `/projects/${RUN_PROJECT}/queries/${jobId}?location=${location}&timeoutMs=20000`,
    );
  }
  if (json.jobComplete === false) throw new Error("Learning Lab data request timed out — please try again.");
  const rows = [...(json.rows ?? [])];
  while (json.pageToken) {
    if (!jobId) throw new Error("Learning Lab results did not return a job reference.");
    json = await bqFetch(`/projects/${RUN_PROJECT}/queries/${jobId}?location=${encodeURIComponent(location)}&pageToken=${encodeURIComponent(json.pageToken)}`);
    rows.push(...(json.rows ?? []));
  }
  return rows;
}

function emailList(emails: string[]) {
  return emails
    .map((email) => `'${email.toLowerCase().replace(/'/g, "")}'`)
    .join(",");
}

/** Latest course-by-course progress snapshot for the given learner emails. */
export async function fetchCourseProgress(emails: string[]): Promise<LearningLabCourse[]> {
  const clean = emails.filter((e) => e && e.includes("@"));
  if (clean.length === 0) return [];

  const rows = await runQuery(`
    SELECT
      LOWER(user_email) AS email,
      p.course_id,
      COALESCE(c.course_title, p.course_id) AS course_title,
      COALESCE(c.slug, p.course_id) AS slug,
      p.status,
      p.progress_rate,
      p.completed_units,
      p.total_units,
      p.average_score_rate,
      p.time_on_course_seconds,
      p.enrolled_at,
      p.completed_at
    FROM \`${RUN_PROJECT}.learninglabs.users_progress_current\` p
    JOIN \`${RUN_PROJECT}.learninglabs.doers_university_catalog_current\` c
      ON p.course_id = c.course_id
    WHERE c.categories = 'Doers University'
      AND LOWER(p.user_email) IN (${emailList(clean)})
    ORDER BY email, p.enrolled_at, p.course_id
    LIMIT 2000
  `);

  return rows.map((row) => {
    const f = row.f;
    return {
      email: str(f[0]?.v),
      courseId: str(f[1]?.v),
      title: str(f[2]?.v),
      slug: str(f[3]?.v),
      status: str(f[4]?.v) || "not_started",
      progressPct: Math.round(num(f[5]?.v)),
      completedUnits: num(f[6]?.v),
      totalUnits: num(f[7]?.v),
      averageScorePct: f[8]?.v == null ? null : Math.round(num(f[8]?.v)),
      minutesOnCourse: Math.round(num(f[9]?.v) / 60),
      enrolledAt: timestamp(f[10]?.v),
      completedAt: timestamp(f[11]?.v),
    };
  });
}

/**
 * Emails enrolled in at least one Doers University course. Used to decide who
 * may access Doer GO.
 */
export async function fetchDuEnrollment(emails: string[]): Promise<Set<string>> {
  const clean = emails.filter((e) => e && e.includes("@"));
  if (clean.length === 0) return new Set();

  const rows = await runQuery(`
    SELECT DISTINCT LOWER(p.user_email) AS email
    FROM \`${RUN_PROJECT}.learninglabs.users_progress_current\` p
    JOIN \`${RUN_PROJECT}.learninglabs.doers_university_catalog_current\` c
      ON p.course_id = c.course_id
    WHERE c.categories = 'Doers University'
      AND LOWER(p.user_email) IN (${emailList(clean)})
    LIMIT 5000
  `);

  return new Set(rows.map((row) => str(row.f[0]?.v).toLowerCase()).filter(Boolean));
}

export type EnrollmentSignals = {
  email: string;
  /** Doers University courses the learner is enrolled in. */
  duCourses: number;
  /** Courses tagged E-commerce in the Doers University catalog. */
  ecommerceCourses: number;
  /** Courses tagged Marketing / Social Media / Sales in the catalog. */
  marketingCourses: number;
};

/**
 * Per-learner enrollment shape used to pick the training path: how many Doers
 * University courses they hold, and whether those courses skew e-commerce or
 * marketing (the catalog's category tags).
 */
export async function fetchEnrollmentSignals(
  emails: string[],
): Promise<Map<string, EnrollmentSignals>> {
  const clean = emails.filter((e) => e && e.includes("@"));
  const out = new Map<string, EnrollmentSignals>();
  if (clean.length === 0) return out;

  const rows = await runQuery(`
    SELECT
      LOWER(p.user_email) AS email,
      COUNT(DISTINCT p.course_id) AS du_courses,
      COUNT(DISTINCT IF(c.categories LIKE '%E-commerce%', p.course_id, NULL)) AS ec_courses,
      COUNT(DISTINCT IF(
        c.categories LIKE '%Marketing Series%'
        OR c.categories LIKE '%Social Media Series%'
        OR c.categories LIKE '%Sales + Client Support%', p.course_id, NULL)) AS mk_courses
    FROM \`${RUN_PROJECT}.learninglabs.users_progress_current\` p
    JOIN \`${RUN_PROJECT}.learninglabs.doers_university_catalog_current\` c
      ON p.course_id = c.course_id
    WHERE c.categories LIKE '%Doers University%'
      AND LOWER(p.user_email) IN (${emailList(clean)})
    GROUP BY email
    LIMIT 5000
  `);

  for (const row of rows) {
    const email = str(row.f[0]?.v).toLowerCase();
    if (!email) continue;
    out.set(email, {
      email,
      duCourses: num(row.f[1]?.v),
      ecommerceCourses: num(row.f[2]?.v),
      marketingCourses: num(row.f[3]?.v),
    });
  }
  return out;
}

export type AttendanceResult =
  | { available: true; days: LearningLabAttendanceDay[] }
  | { available: false; reason: string };

/**
 * Shift attendance comes from the Sprout timekeeping data in the warehouse.
 * `attendance_logs_daily` is a view over schedules and biometric logs, keyed by
 * employee_id — join through `employee_current` to reach learners by email.
 * `biologs` is "NO LOGS" for missed days or "HH:MM AM TO HH:MM PM" in/out
 * times; `shift` can be "REST DAY".
 */
export async function fetchAttendance(emails: string[], sinceDays = 30): Promise<AttendanceResult> {
  const clean = emails.filter((e) => e && e.includes("@"));
  if (clean.length === 0) return { available: true, days: [] };

  // Sprout registers people as name@example.com while Doer GO accounts may use
  // another domain, so match on the part before the "@". Resolve employee ids
  // first: the daily view is expensive, so it must be filtered by id, not joined.
  try {
    const idRows = await runQuery(`
      WITH app_emails AS (
        SELECT LOWER(email) AS app_email, LOWER(SPLIT(email, '@')[OFFSET(0)]) AS local_part
        FROM UNNEST([${emailList(clean)}]) AS email
      )
      SELECT DISTINCT e.employee_id, m.app_email
      FROM \`${RUN_PROJECT}.sprout.employee_current\` e
      JOIN app_emails m
        ON LOWER(SPLIT(e.email, '@')[OFFSET(0)]) = m.local_part
      WHERE e.employee_id IS NOT NULL
    `);

    const emailById = new Map<string, string>();
    for (const row of idRows) {
      const id = str(row.f[0]?.v);
      if (id) emailById.set(id, str(row.f[1]?.v));
    }
    if (emailById.size === 0) return { available: true, days: [] };

    const idList = Array.from(emailById.keys())
      .map((id) => `'${id.replace(/'/g, "")}'`)
      .join(",");

    const rows = await runQuery(`
      SELECT
        a.employee_id,
        a.date AS day,
        CASE
          WHEN STARTS_WITH(a.shift, 'REST DAY') THEN 'Rest day'
          WHEN a.biologs IS NULL OR a.biologs = 'NO LOGS' THEN 'No logs'
          ELSE SPLIT(a.biologs, ' TO ')[SAFE_OFFSET(0)]
        END AS login_status,
        CASE
          WHEN STARTS_WITH(a.shift, 'REST DAY') OR a.biologs IS NULL OR a.biologs = 'NO LOGS' THEN NULL
          ELSE SPLIT(a.biologs, ' TO ')[SAFE_OFFSET(1)]
        END AS logout_status
      FROM \`${RUN_PROJECT}.sprout.attendance_logs_daily\` a
      WHERE a.employee_id IN (${idList})
        AND a.date BETWEEN DATE_SUB(CURRENT_DATE('Asia/Manila'), INTERVAL ${Math.max(1, Math.min(180, sinceDays))} DAY) AND CURRENT_DATE('Asia/Manila')
      ORDER BY day DESC
    `);

    return {
      available: true,
      days: rows
        .map((row) => ({
          email: emailById.get(str(row.f[0]?.v)) ?? "",
          date: str(row.f[1]?.v),
          loginStatus: str(row.f[2]?.v) || null,
          logoutStatus: str(row.f[3]?.v) || null,
        }))
        .filter((day) => day.email),
    };

  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return { available: false, reason: message };
  }
}

export type SproutEmployee = {
  email: string;
  localPart: string;
  fullName: string;
  position: string;
  department: string;
  status: string;
};

/**
 * Looks up Sprout employee records for the given people by name, so a Doer GO
 * account can be matched to its real timekeeping email. Only active records are
 * returned — nothing is invented when there is no match.
 */
export async function fetchSproutEmployeesByName(names: string[]): Promise<SproutEmployee[]> {
  const clean = Array.from(
    new Set(
      names
        .map((n) => n.trim().toLowerCase().replace(/\s+/g, " "))
        .filter((n) => n.length > 2),
    ),
  ).slice(0, 500);
  if (clean.length === 0) return [];

  const list = clean.map((n) => `'${n.replace(/'/g, "")}'`).join(",");
  const rows = await runQuery(`
    SELECT
      LOWER(e.email) AS email,
      LOWER(CONCAT(e.first_name, ' ', e.last_name)) AS full_name,
      e.position,
      e.department,
      e.employee_status
    FROM \`${RUN_PROJECT}.sprout.employee_current\` e
    WHERE e.email IS NOT NULL
      AND LOWER(REGEXP_REPLACE(CONCAT(e.first_name, ' ', e.last_name), r'\\s+', ' ')) IN (${list})
      AND LOWER(e.employee_status) NOT IN ('terminated', 'resigned', 'ojt ended')
    LIMIT 1000
  `);

  return rows.map((row) => {
    const email = str(row.f[0]?.v);
    return {
      email,
      localPart: email.split("@")[0] ?? "",
      fullName: str(row.f[1]?.v),
      position: str(row.f[2]?.v),
      department: str(row.f[3]?.v),
      status: str(row.f[4]?.v),
    };
  });
}

export type KeapCohort = {
  /** The Doer GO account email this record was matched to. */
  email: string;
  /** Raw cohort label from the company records, e.g. "Doer Cohort 16 - 2026". */
  label: string;
  /** Onboarding cohort number (1-52) when the label carries one. */
  cohortNumber: number | null;
  /** True when the cohort label marks an ecommerce intake. */
  ecommerce: boolean;
  /** Cohort date — used as the learner's training start date (YYYY-MM-DD). */
  startDate: string | null;
};

/** "Doer Cohort 10 eCommerce - 2025" -> { cohortNumber: 10, ecommerce: true } */
export function parseCohortLabel(label: string): { cohortNumber: number | null; ecommerce: boolean } {
  const match = label.match(/cohort\s*(\d{1,2})/i);
  const cohortNumber = match ? Number(match[1]) : null;
  return {
    cohortNumber: cohortNumber && cohortNumber >= 1 && cohortNumber <= 52 ? cohortNumber : null,
    ecommerce: /e-?commerce/i.test(label),
  };
}

/**
 * Onboarding cohort, intake type and training start date from the company cohort
 * records (`portal.doer_cohort_keap`). Accounts may sit on a different email
 * domain than the cohort record, so match on the part before the "@" as well.
 */
export async function fetchKeapCohorts(emails: string[]): Promise<Map<string, KeapCohort>> {
  const clean = emails.filter((e) => e && e.includes("@"));
  const out = new Map<string, KeapCohort>();
  if (clean.length === 0) return out;

  const rows = await runQuery(`
    WITH app_emails AS (
      SELECT LOWER(email) AS app_email, LOWER(SPLIT(email, '@')[OFFSET(0)]) AS local_part
      FROM UNNEST([${emailList(clean)}]) AS email
    )
    SELECT
      m.app_email,
      k.latest_cohort,
      FORMAT_TIMESTAMP('%Y-%m-%d', k.latest_cohort_date) AS start_date
    FROM \`${RUN_PROJECT}.portal.doer_cohort_keap\` k
    JOIN app_emails m
      ON LOWER(k.email) = m.app_email
      OR LOWER(SPLIT(k.email, '@')[OFFSET(0)]) = m.local_part
    WHERE k.latest_cohort IS NOT NULL
      AND REGEXP_CONTAINS(k.latest_cohort, r'(?i)(doer|tenured)\\s+cohort\\s*\\d')
    QUALIFY ROW_NUMBER() OVER (
      PARTITION BY m.app_email ORDER BY k.latest_cohort_date DESC
    ) = 1
    LIMIT 5000
  `);

  for (const row of rows) {
    const email = str(row.f[0]?.v).toLowerCase();
    const label = str(row.f[1]?.v);
    if (!email || !label) continue;
    const parsed = parseCohortLabel(label);
    out.set(email, {
      email,
      label,
      cohortNumber: parsed.cohortNumber,
      ecommerce: parsed.ecommerce,
      startDate: str(row.f[2]?.v) || null,
    });
  }
  return out;
}

export type DuRosterEntry = {
  email: string;
  fullName: string;
  cohortLabel: string;
  cohortNumber: number | null;
  ecommerce: boolean;
  startDate: string | null;
  duCourses: number;
};

/**
 * Roster of real Doers who hold live Doers University enrollment AND appear in
 * the company cohort records, from `since` (a YYYY-MM-DD cohort date) onwards.
 * Names come from the Sprout employee record when there is one, since the
 * Learning Lab display names are often duplicated first names.
 */
export async function fetchDuRoster(since: string): Promise<DuRosterEntry[]> {
  const safeSince = /^\d{4}-\d{2}-\d{2}$/.test(since) ? since : "2026-01-01";

  const rows = await runQuery(`
    WITH du AS (
      SELECT
        LOWER(p.user_email) AS email,
        ANY_VALUE(p.user_name) AS lab_name,
        COUNT(DISTINCT p.course_id) AS du_courses
      FROM \`${RUN_PROJECT}.learninglabs.users_progress_current\` p
      JOIN \`${RUN_PROJECT}.learninglabs.doers_university_catalog_current\` c
        ON p.course_id = c.course_id
      WHERE c.categories = 'Doers University'
      GROUP BY email
    ),
    keap AS (
      SELECT LOWER(k.email) AS email, k.latest_cohort AS label, k.latest_cohort_date AS cohort_date
      FROM \`${RUN_PROJECT}.portal.doer_cohort_keap\` k
      WHERE REGEXP_CONTAINS(k.latest_cohort, r'(?i)(doer|tenured)\\s+cohort\\s*\\d')
        AND k.latest_cohort_date >= TIMESTAMP('${safeSince}')
      QUALIFY ROW_NUMBER() OVER (
        PARTITION BY LOWER(k.email) ORDER BY k.latest_cohort_date DESC
      ) = 1
    ),
    sprout AS (
      SELECT
        LOWER(SPLIT(e.email, '@')[OFFSET(0)]) AS local_part,
        ANY_VALUE(CONCAT(e.first_name, ' ', e.last_name)) AS full_name
      FROM \`${RUN_PROJECT}.sprout.employee_current\` e
      WHERE e.email IS NOT NULL
        AND LOWER(e.employee_status) NOT IN ('terminated', 'resigned', 'ojt ended')
      GROUP BY local_part
    )
    SELECT
      du.email,
      COALESCE(s.full_name, du.lab_name) AS full_name,
      k.label,
      FORMAT_TIMESTAMP('%Y-%m-%d', k.cohort_date) AS start_date,
      du.du_courses
    FROM du
    JOIN keap k
      ON k.email = du.email
      OR LOWER(SPLIT(k.email, '@')[OFFSET(0)]) = LOWER(SPLIT(du.email, '@')[OFFSET(0)])
    LEFT JOIN sprout s
      ON s.local_part = LOWER(SPLIT(du.email, '@')[OFFSET(0)])
    ORDER BY k.cohort_date DESC, du.email
    LIMIT 3000
  `);

  return rows
    .map((row) => {
      const label = str(row.f[2]?.v);
      const parsed = parseCohortLabel(label);
      return {
        email: str(row.f[0]?.v).toLowerCase(),
        fullName: str(row.f[1]?.v).replace(/\s+/g, " ").trim(),
        cohortLabel: label,
        cohortNumber: parsed.cohortNumber,
        ecommerce: parsed.ecommerce,
        startDate: str(row.f[3]?.v) || null,
        duCourses: num(row.f[4]?.v),
      };
    })
    .map((entry) => ({ ...entry, fullName: tidyName(entry.fullName) }))
    // Skip test aliases such as name+test@… — they are not real trainees.
    .filter((entry) => entry.email && entry.fullName && !entry.email.includes("+"));
}

/** "Virgella Virgella" -> "Virgella": Learning Lab repeats names when no surname. */
function tidyName(name: string): string {
  const words = name.split(" ").filter(Boolean);
  const out: string[] = [];
  for (const word of words) {
    if (!out.some((seen) => seen.toLowerCase() === word.toLowerCase())) out.push(word);
  }
  return out.join(" ");
}
