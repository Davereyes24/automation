import { useMemo } from "react";
import {
  useConcerns,
  useEngagement,
  useEwsRules,
  useEwsSettings,
  useEwsComplianceEvents,
  useScoreHistory,
  useSubmissions,
  useTrainees,
  useCohorts,
  useWorkbookActivitySubmissions,
  useFirstActiveDays,
  type Trainee,
  effectiveCohortDay,
} from "./data";
import {
  DEFAULT_SETTINGS,
  daysAtLevel,
  scoreTrainee,
  trendFor,
  type HistoryRow,
  type ScoreResult,
  type Trend,
} from "./ews";
import { useLearningLab } from "./learning-lab";
import { learningLabRows, rosterShiftDays, sproutAttendanceRows, workbookEngagement } from "./score-inputs";
import { sproutToday } from "./attendance-pagination";

export type LiveScore = ScoreResult & {
  trainee: Trainee;
  trend: Trend;
  days: number;
  history: HistoryRow[];
};

/** Live, config-driven risk scores for every trainee, computed from current data. */
export function useLiveScores() {
  const { data: trainees = [] } = useTrainees();
  const { data: learningLab } = useLearningLab();
  const { data: engagement = [] } = useEngagement();
  const { data: submissions = [] } = useSubmissions();
  const { data: concerns = [] } = useConcerns();
  const { data: history = [] } = useScoreHistory();
  const { data: rules = [] } = useEwsRules();
  const { data: settings = DEFAULT_SETTINGS } = useEwsSettings();
  const { data: complianceEvents = [] } = useEwsComplianceEvents();
  const { data: workbookSubmissions = [] } = useWorkbookActivitySubmissions();
  const { data: cohorts = [] } = useCohorts();
  const { data: firstActiveDays = [] } = useFirstActiveDays();

  return useMemo(() => {
    const cohortAvg = new Map<string, number>();
    for (const t of trainees) {
      const rows = engagement.filter((e) => e.trainee_id === t.id);
      if (!rows.length) continue;
      const mine = rows.reduce((s, r) => s + (r.engagement_score ?? 0), 0) / rows.length;
      const prev = cohortAvg.get(t.cohort_id);
      cohortAvg.set(t.cohort_id, prev === undefined ? mine : (prev + mine) / 2);
    }

    // Attendance and course completion come from Sprout and Learning Lab; app opens
    // aren't shifts, so they don't count as attendance.
    const today = sproutToday();
    const lab = new Map((learningLab?.learners ?? []).map((l) => [l.traineeId, l] as const));
    const sproutDays = learningLab?.attendanceSource === "sprout";
    const shiftDays = rosterShiftDays(
      sproutDays ? (learningLab?.learners ?? []).flatMap((l) => l.attendance.map((d) => ({ date: d.date, loginStatus: d.loginStatus }))) : [],
    );
    const firstActive = new Map(firstActiveDays.map((row) => [row.trainee_id, row.first_day] as const));

    const scores: LiveScore[] = trainees.map((t) => {
      const cohort = cohorts.find((c) => c.id === t.cohort_id);
      const currentDay = effectiveCohortDay(cohort);
      const startIso = (t as { training_start_date?: string | null }).training_start_date ?? cohort?.start_date;
      const workbookActivity = workbookEngagement(
        firstActive.get(t.id),
        startIso,
        workbookSubmissions.filter((row) => row.trainee_id === t.id),
        today,
      );
      const hist = history
        .filter((h) => h.trainee_id === t.id)
        .map((h) => ({ recorded_on: h.recorded_on, score: h.score, level: h.level }));
      const result = scoreTrainee(
        {
          attendance: sproutAttendanceRows(
            sproutDays ? (lab.get(t.id)?.attendance ?? []).map((d) => ({ date: d.date, loginStatus: d.loginStatus })) : [],
            startIso,
            today,
            shiftDays,
          ),
          learning: learningLabRows(lab.get(t.id)?.courses ?? [], today),
          engagement: engagement
            .filter((e) => e.trainee_id === t.id)
            .map((e) => ({
              recorded_on: e.recorded_on,
              community_posts: e.community_posts,
              pop_quiz_participation: e.pop_quiz_participation,
              engagement_score: e.engagement_score,
              quiz_taken: e.quiz_taken ?? true,
              quiz_score: e.quiz_score ?? null,
            })),
          submissions: submissions
            .filter((s) => s.trainee_id === t.id)
            .map((s) => ({ status: s.status, score: s.score, submitted_at: s.submitted_at, due_date: s.due_date })),
          concerns: concerns
            .filter((c) => c.trainee_id === t.id)
            .map((c) => ({ severity: c.severity, resolved: c.resolved })),
          cohortAvgEngagement: cohortAvg.get(t.cohort_id) ?? 0,
          complianceEvents: complianceEvents.filter((row) => row.trainee_id === t.id),
          currentDay,
          ...workbookActivity,
        },
        rules,
        settings,
      );
      return {
        ...result,
        trainee: t,
        history: hist,
        trend: trendFor(result.score, hist),
        days: daysAtLevel(result.level, hist),
      };
    });

    const byId = new Map(scores.map((s) => [s.trainee.id, s]));
    return { scores, byId, settings, rules };
  }, [trainees, learningLab, engagement, submissions, concerns, history, rules, settings, complianceEvents, workbookSubmissions, cohorts, firstActiveDays]);
}
