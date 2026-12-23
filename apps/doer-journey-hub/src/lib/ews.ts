import type { RiskLevel } from "./domain";

/** ---------- Types ---------- */

export type EwsRule = {
  id: string;
  rule_key: string;
  signal: string;
  signal_label: string;
  label: string;
  description: string | null;
  points: number;
  signal_cap: number;
  sort_order: number;
  enabled: boolean;
};

export type EwsSettings = {
  id?: string;
  yellow_min: number;
  red_min: number;
  escalation_days: number;
  red_no_improvement_days: number;
  max_score: number;
};

export const DEFAULT_SETTINGS: EwsSettings = {
  yellow_min: 25,
  red_min: 55,
  escalation_days: 3,
  red_no_improvement_days: 5,
  max_score: 100,
};

export type AttendanceRow = {
  day_number: number;
  status: string;
  zoom_minutes: number;
  camera_on: boolean;
  participated: boolean;
};

export type LearningRow = {
  module_name: string;
  completion_pct: number;
  expected_pct: number;
  last_activity_on: string;
};

export type EngagementRow = {
  recorded_on: string;
  community_posts: number;
  pop_quiz_participation: number;
  engagement_score: number;
  quiz_taken: boolean;
  quiz_score: number | null;
};

export type SubmissionRow = {
  status: string;
  score: number | null;
  submitted_at: string | null;
  due_date: string | null;
};

export type ConcernRow = {
  severity: string;
  resolved: boolean;
};

export type ComplianceEventRow = {
  event_type: "infraction" | "intent_to_resign" | "intent_withdrawn";
  review_status: "pending" | "confirmed" | "dismissed";
  effective_on: string;
};

export type ScoreInput = {
  attendance: AttendanceRow[];
  learning: LearningRow[];
  engagement: EngagementRow[];
  submissions: SubmissionRow[];
  concerns: ConcernRow[];
  complianceEvents: ComplianceEventRow[];
  currentDay: number;
  validatedActivities: number;
  assignedActivities: number;
  inactiveExpectedDays: number;
  cohortAvgEngagement: number;
  today?: string;
};

export type FiredRule = {
  rule_key: string;
  signal: string;
  signal_label: string;
  label: string;
  points: number;
};

export type SignalBreakdown = {
  signal: string;
  label: string;
  points: number;
  cap: number;
  status: RiskLevel;
};

export type ScoreResult = {
  score: number;
  level: RiskLevel;
  fired: FiredRule[];
  reasons: string[];
  breakdown: SignalBreakdown[];
};

/** ---------- Helpers ---------- */

const dayMs = 86_400_000;

function daysBetween(a: string, b: string) {
  return Math.round((new Date(a).getTime() - new Date(b).getTime()) / dayMs);
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function longestRun<T>(rows: T[], test: (row: T) => boolean) {
  let best = 0;
  let run = 0;
  for (const row of rows) {
    run = test(row) ? run + 1 : 0;
    if (run > best) best = run;
  }
  return best;
}

/** Which rule conditions currently hold for this trainee. */
export function firedConditions(input: ScoreInput): Set<string> {
  const today = input.today ?? todayIso();
  const hits = new Set<string>();

  // Attendance
  const att = [...input.attendance].sort((a, b) => a.day_number - b.day_number);
  const missed = att.filter((a) => a.status === "absent").length;
  const late = att.filter((a) => a.status === "late").length;
  if (missed >= 3) hits.add("att_missed_3plus");
  else if (missed >= 1) hits.add("att_missed_1");
  if (longestRun(att, (a) => a.status === "absent") >= 2) hits.add("att_missed_2_consec");
  if (late >= 3) hits.add("att_late_3plus");

  // Zoom engagement
  if (att.filter((a) => !a.camera_on).length >= 2) hits.add("zoom_camera_off_2");
  if (longestRun(att, (a) => !a.participated) >= 2) hits.add("zoom_no_participation_2");
  const eng = [...input.engagement].sort((a, b) => a.recorded_on.localeCompare(b.recorded_on));
  if (eng.filter((e) => e.engagement_score < input.cohortAvgEngagement).length >= 3)
    hits.add("zoom_below_avg_3");

  // Pop quizzes
  const missedQuiz = eng.filter((e) => !e.quiz_taken).length;
  if (missedQuiz >= 2) hits.add("quiz_missed_2plus");
  else if (missedQuiz === 1) hits.add("quiz_missed_1");
  if (eng.filter((e) => e.quiz_score !== null && e.quiz_score < 50).length >= 2)
    hits.add("quiz_low_score_2");

  // Learning Lab
  if (input.learning.length > 0) {
    const avgDone =
      input.learning.reduce((s, l) => s + l.completion_pct, 0) / input.learning.length;
    const avgExpected =
      input.learning.reduce((s, l) => s + l.expected_pct, 0) / input.learning.length;
    const gap = avgExpected - avgDone;
    if (gap >= 15) hits.add("lab_behind_2plus");
    else if (gap >= 7) hits.add("lab_behind_1");
    const latest = input.learning
      .map((l) => l.last_activity_on)
      .sort()
      .at(-1);
    if (latest && daysBetween(today, latest) >= 2) hits.add("lab_inactive_2");
  }

  // Project completion
  for (const s of input.submissions) {
    if (s.status === "rejected" || s.status === "needs_rework") hits.add("proj_rework");
    if (s.due_date && !s.submitted_at && daysBetween(today, s.due_date) > 0)
      hits.add("proj_missing");
    if (s.due_date && s.submitted_at && s.submitted_at.slice(0, 10) > s.due_date)
      hits.add("proj_late");
  }

  // Community
  if (eng.length > 0) {
    let quietRun = 0;
    for (let i = eng.length - 1; i >= 0; i--) {
      if (eng[i]!.community_posts === 0) quietRun++;
      else break;
    }
    if (quietRun >= 3) hits.add("comm_no_posts_3");
    if (eng.every((e) => e.community_posts === 0)) hits.add("comm_none_phase");
  }

  // Behavioural concerns (manual)
  const open = input.concerns.filter((c) => !c.resolved);
  if (open.some((c) => c.severity === "high")) hits.add("behavior_high");
  else if (open.some((c) => c.severity === "medium")) hits.add("behavior_medium");
  else if (open.some((c) => c.severity === "low")) hits.add("behavior_low");

  return hits;
}

export function levelFor(score: number, _settings?: EwsSettings): RiskLevel {
  if (score >= 90) return "green";
  if (score >= 85) return "yellow";
  return "red";
}

/** Weighted workbook EWS: health attainment, where higher scores are healthier. */
export function scoreTrainee(
  input: ScoreInput,
  _rules: EwsRule[] = [],
  _settings: EwsSettings = DEFAULT_SETTINGS,
): ScoreResult {
  const latePhase = input.currentDay >= 14;
  const metric = (signal: string, label: string, cap: number, status: RiskLevel): SignalBreakdown => ({
    signal,
    label,
    cap,
    status,
    points: status === "green" ? cap : status === "yellow" ? cap / 2 : 0,
  });
  // Attendance rows cover each expected shift (absences included), so the row count is the expectation.
  const expectedAttendanceDays = Math.max(1, input.attendance.length);
  const attendanceCredits = input.attendance.reduce((sum, row) => {
    if (row.status === "present") return sum + 1;
    if (row.status === "late") return sum + 0.5;
    return sum;
  }, 0);
  const attendanceRate = (attendanceCredits / expectedAttendanceDays) * 100;
  const attendanceStatus: RiskLevel = input.attendance.length === 0
    ? "yellow"
    : attendanceRate >= 95
      ? "green"
      : attendanceRate >= 90
        ? "yellow"
        : "red";
  const confirmedInfractions = input.complianceEvents.filter((row) => row.event_type === "infraction" && row.review_status === "confirmed").length;
  const infractionStatus: RiskLevel = confirmedInfractions === 0 ? "green" : confirmedInfractions === 1 ? "yellow" : "red";
  const scoredProjects = input.submissions.filter((row) => row.score !== null);
  const projectAverage = scoredProjects.length
    ? scoredProjects.reduce((sum, row) => sum + Number(row.score), 0) / scoredProjects.length
    : 100;
  const projectStatus: RiskLevel = scoredProjects.length === 0
    ? "yellow"
    : projectAverage >= 90
      ? "green"
      : projectAverage >= 85
        ? "yellow"
        : "red";
  const courseIssues = input.learning.filter((row) => row.completion_pct < row.expected_pct).length;
  const courseStatus: RiskLevel = input.learning.length === 0
    ? "yellow"
    : courseIssues === 0
      ? "green"
      : courseIssues === 1
        ? "yellow"
        : "red";
  const engagementRate = input.assignedActivities > 0
    ? (input.validatedActivities / input.assignedActivities) * 100
    : 100;
  const engagementStatus: RiskLevel = input.inactiveExpectedDays >= 3 || engagementRate < 50
    ? "red"
    : engagementRate < 80
      ? "yellow"
      : "green";
  // A signal with no data yet is left out and the rest rescaled to 100, so a
  // missing feed doesn't read as risk.
  const breakdown = [
    input.attendance.length > 0 && metric("attendance", "Attendance", 20, attendanceStatus),
    metric("infractions", "Validated conduct", 15, infractionStatus),
    scoredProjects.length > 0 && metric("projects", "Projects performance", latePhase ? 30 : 25, projectStatus),
    input.learning.length > 0 && metric("courses", "On-time course completion", latePhase ? 10 : 15, courseStatus),
    input.assignedActivities > 0 && metric("engagement", "AI-validated engagement", 25, engagementStatus),
  ].filter((row): row is SignalBreakdown => row !== false);
  const totalCap = breakdown.reduce((sum, row) => sum + row.cap, 0);
  const score = Math.round((breakdown.reduce((sum, row) => sum + row.points, 0) / totalCap) * 100);
  const activeResignation = input.complianceEvents
    .filter((row) => row.review_status === "confirmed")
    .sort((a, b) => b.effective_on.localeCompare(a.effective_on))
    .find((row) => row.event_type === "intent_to_resign" || row.event_type === "intent_withdrawn")
    ?.event_type === "intent_to_resign";
  const reasons = breakdown
    .filter((row) => row.status !== "green")
    .map((row) => `${row.label}: ${row.status === "yellow" ? "Amber" : "Red"}`);
  if (activeResignation) reasons.unshift("Confirmed intent to resign — automatic Red escalation");

  return {
    score,
    level: activeResignation ? "red" : levelFor(score),
    fired: [],
    reasons,
    breakdown,
  };
}

/** ---------- Trend ---------- */

export type Trend = "up" | "down" | "flat";

export type HistoryRow = { recorded_on: string; score: number; level: string };

/** Compares today's score with the closest snapshot at least 3 days old. */
export function trendFor(score: number, history: HistoryRow[], lookbackDays = 3): Trend {
  const today = todayIso();
  const past = history
    .filter((h) => daysBetween(today, h.recorded_on) >= lookbackDays)
    .sort((a, b) => b.recorded_on.localeCompare(a.recorded_on))[0];
  if (!past) return "flat";
  if (score > past.score + 2) return "up";
  if (score < past.score - 2) return "down";
  return "flat";
}

export const TREND_ICON: Record<Trend, string> = { up: "↑", down: "↓", flat: "→" };
export const TREND_LABEL: Record<Trend, string> = {
  up: "improving",
  down: "worsening",
  flat: "stable",
};

/** Consecutive days (including today) the trainee has been at this level. */
export function daysAtLevel(level: RiskLevel, history: HistoryRow[]): number {
  const sorted = [...history].sort((a, b) => b.recorded_on.localeCompare(a.recorded_on));
  let days = 1;
  const today = todayIso();
  for (const row of sorted) {
    if (row.recorded_on === today) continue;
    if (row.level !== level) break;
    days++;
  }
  return days;
}

/** ---------- Intervention protocols ---------- */

export type ProtocolStep = { step: string; label: string; done: boolean };

export const PROTOCOLS: Record<
  "yellow" | "red",
  { name: string; steps: string[]; reassessDays: number }
> = {
  yellow: {
    name: "Check-In Protocol",
    reassessDays: 2,
    steps: [
      "Identify: review the flagged signals and score history",
      "Reach Out: contact within 24 hours (Slack or call)",
      "Support: find the blocker — understanding, motivation, personal circumstances, technical issues",
      "Support: agree one concrete next step with the trainee",
      "Document: write up the conversation below",
      "Reassess: set the reassess date (default 2 days)",
    ],
  },
  red: {
    name: "Recovery Protocol",
    reassessDays: 3,
    steps: [
      "Identify: review the flagged signals and score history",
      "Reach Out: run a same-day 1:1 coaching session",
      "Support: create a recovery plan — root cause, committed actions, support needed, target date",
      "Support: notify the Manager and log the intervention",
      "Support: daily follow-up until back to Yellow",
      "Document: write up the session and the recovery plan below",
      "Reassess: set the reassess date (default 3 days)",
    ],
  },
};

export const BLOCKER_CHECKLIST = [
  "Understanding — is the content clear?",
  "Motivation — is the goal still meaningful?",
  "Personal circumstances — anything going on outside the programme?",
  "Technical issues — device, data, platform access?",
];

export function buildChecklist(level: "yellow" | "red"): ProtocolStep[] {
  return PROTOCOLS[level].steps.map((label, i) => ({ step: `s${i + 1}`, label, done: false }));
}

export const LEVEL_PRIORITY: Record<string, number> = { red: 1, yellow: 2, green: 3 };

/** Queue ordering: red escalations → new reds → yellow 3+ days → new yellows → routine. */
export function queueRank(item: {
  status: string;
  level: string | null;
  days_at_level: number;
  priority: number;
}): number {
  if (item.status === "escalated") return 0;
  if (item.level === "red") return 1;
  if (item.level === "yellow" && item.days_at_level >= 3) return 2;
  if (item.level === "yellow") return 3;
  return 4 + item.priority;
}
