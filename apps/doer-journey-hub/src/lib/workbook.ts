import content from "@/data/workbook-content.json";
import { resolveTrainingPath } from "@/lib/training-paths";

export type WorkbookBooster = (typeof content.boosters)[number];
export type WorkbookQuestion = (typeof content.questions)[number];
export type WorkbookChallenge = (typeof content.challenges)[number];
export type WorkbookSchedule = (typeof content.schedules)[number];

export type WorkbookChallengeAvailability = WorkbookChallenge & {
  availability: "daily" | "optional" | "recurring";
};

export const WORKBOOK_COUNTS = {
  boosters: content.boosters.length,
  questions: content.questions.length,
  challenges: content.challenges.length,
} as const;

export function workbookBoostersForDay(day: number) {
  return content.boosters.filter((item) => item.day === day).slice(0, 3);
}

export function workbookQuestionsForDay(day: number) {
  return content.questions.filter((item) => item.day === day);
}

export function workbookQuestionForDay(day: number, preferredType: string) {
  const rows = workbookQuestionsForDay(day);
  return rows.find((item) => item.type === preferredType) ?? rows[0] ?? null;
}

export const WORKBOOK_QUESTION_LABELS: Record<string, string> = {
  "Knowledge check": "Check for understanding",
  Scenario: "Scenario check",
  Application: "Pop quiz",
};

export function workbookChallengesForDay(day: number) {
  const programmeWeekday = ((Math.max(1, day) - 1) % 5) + 1;
  return content.challenges.flatMap((item): WorkbookChallengeAvailability[] => {
    if (item.day === day) {
      return [{
        ...item,
        availability: item.id.startsWith("MC-START-") ? "optional" : "daily",
      }];
    }

    const recurringToday =
      (item.id === "MC-REC-01" && (programmeWeekday === 3 || programmeWeekday === 4)) ||
      (item.id === "MC-REC-02" && programmeWeekday === 2 && day >= 7) ||
      (item.id === "MC-REC-03" && programmeWeekday === 5) ||
      (item.id === "MC-DV-01" && programmeWeekday === 1) ||
      (item.id === "MC-DV-02" && programmeWeekday === 5) ||
      (item.id === "MC-DV-03" && day === 20);

    return item.day === null && recurringToday
      ? [{ ...item, availability: "recurring" }]
      : [];
  });
}

export function workbookSchedule(track: string, day: number) {
  return content.schedules.find((item) => item.cohort === track && item.day === day) ?? null;
}

export function workbookScheduleTrackForLearner(journey: string, onboardingTrack: string, rematchPath?: string | null) {
  return resolveTrainingPath({ journey, onboarding_track: onboardingTrack, rematch_path: rematchPath }).cohort ?? "VMA";
}

export function workbookScheduleForLearner(journey: string, onboardingTrack: string, day: number, rematchPath?: string | null) {
  const path = resolveTrainingPath({ journey, onboarding_track: onboardingTrack, rematch_path: rematchPath });
  const row = path.days.find((item) => item.day === day);
  return row ? { path: path.workbookPath ?? "", cohort: path.cohort ?? "", day: row.day, focus: row.focus } : null;
}

export function workbookScheduleRowsForLearner(journey: string, onboardingTrack: string, rematchPath?: string | null) {
  const path = resolveTrainingPath({ journey, onboarding_track: onboardingTrack, rematch_path: rematchPath });
  return path.days.map((row) => ({
    path: path.workbookPath ?? "",
    cohort: path.cohort ?? "",
    day: row.day,
    focus: row.focus,
  }));
}
