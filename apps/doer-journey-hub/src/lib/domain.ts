export type RiskLevel = "green" | "yellow" | "red";

export const PHASES = [
  { phase: 1, name: "Welcome & Confidence", days: "Days 1–5", start: 1, end: 5 },
  { phase: 2, name: "Learn Together", days: "Days 6–10", start: 6, end: 10 },
  { phase: 3, name: "Build Resilience", days: "Days 11–15", start: 11, end: 15 },
  { phase: 4, name: "Launch Ready", days: "Days 16–20", start: 16, end: 20 },
] as const;

export function phaseForDay(day: number) {
  return PHASES.find((p) => day >= p.start && day <= p.end) ?? PHASES[0];
}

export const ROLE_LABELS: Record<string, string> = {
  training_facilitator: "Training Facilitator",
  lda: "Learning Development Associate",
  manager: "Manager",
  administrator: "Administrator",
};

export const riskDot: Record<RiskLevel, string> = {
  green: "🟢",
  yellow: "🟡",
  red: "🔴",
};

export const riskLabel: Record<RiskLevel, string> = {
  green: "On track",
  yellow: "Watch",
  red: "At risk",
};

/** Recommended next actions per the intervention framework. */
export const RECOMMENDED_ACTIONS: Record<RiskLevel, string[]> = {
  green: [
    "Keep momentum: acknowledge progress in the community thread",
    "Confirm project milestone is on schedule",
    "Reassess at the next phase gate",
  ],
  yellow: [
    "Reach out within 24 hours (message or short call)",
    "Agree one concrete catch-up commitment with a date",
    "Log a coaching note and set a 3-day reassess date",
  ],
  red: [
    "Call today — do not rely on messages",
    "Open a recovery plan with daily check-ins for one week",
    "Escalate to the Manager if no contact within 48 hours",
    "Document the conversation and set a 2-day reassess date",
  ],
};

/** Scoring types and the point engine now live in `@/lib/ews`. */

export const ACTION_LOOP = ["Identify", "Reach Out", "Support", "Document", "Reassess"] as const;

export const ITEM_TYPE_LABELS: Record<string, string> = {
  at_risk_contact: "At-risk contact",
  attendance_concern: "Attendance concern",
  missing_submission: "Missing submission",
  scheduled_followup: "Scheduled follow-up",
  founder_readiness: "Founder-readiness check",
  via_check_in: "VIA check-in",
};

export function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]!);
  const escape = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(","), ...rows.map((r) => headers.map((h) => escape(r[h])).join(","))].join(
    "\n",
  );
}

export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  const blob = new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
