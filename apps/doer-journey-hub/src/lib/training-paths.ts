import content from "@/data/workbook-content.json";

/**
 * Training paths straight from the workbook (Schedule - OB, RM, RF + DU):
 *  - Onboarding Full Time  · VMA (20 days) / EC (20 days)
 *  - Onboarding Part Time  · VMA (14 days) / EC (14 days)
 *  - Rematch: Path A (2d founder research), Path B (2d skills track),
 *    Path C (3d extended) — letters are trainer-assigned and stored on the trainee
 *  - Refresher (3 days)
 *  - Doers University (40 modules, 16 weeks)
 */
export type TrainingPathKey =
  | "OB-FT-VMA"
  | "OB-FT-EC"
  | "OB-PT-VMA"
  | "OB-PT-EC"
  | "RM"
  | "RM-A"
  | "RM-B"
  | "RM-C"
  | "RF"
  | "DU";

export type TrainingPathDay = { day: number; focus: string };

export type TrainingPath = {
  key: TrainingPathKey;
  label: string;
  shortLabel: string;
  description: string;
  kind: "OB" | "DU";
  workbookPath: string | null;
  cohort: string | null;
  days: TrainingPathDay[];
  totalDays: number;
};

function rowsFor(workbookPath: string, cohort: string): TrainingPathDay[] {
  const rows = content.schedules
    .filter((row) => row.path === workbookPath && row.cohort === cohort)
    .sort((a, b) => a.day - b.day);
  // Part-time sheets list each focus twice (two part-time days per full-time day):
  // keep both rows and number them as consecutive programme days.
  if (workbookPath.includes("Part Time")) return rows.map((row, index) => ({ day: index + 1, focus: row.focus }));
  return rows
    .filter((row, index, all) => all.findIndex((c) => c.day === row.day) === index)
    .map((row) => ({ day: row.day, focus: row.focus }));
}

function obPath(
  key: TrainingPathKey,
  label: string,
  shortLabel: string,
  description: string,
  workbookPath: string,
  cohort: string,
): TrainingPath {
  const days = rowsFor(workbookPath, cohort);
  return {
    key,
    label,
    shortLabel,
    description,
    kind: "OB",
    workbookPath,
    cohort,
    days,
    totalDays: days.length,
  };
}

export const TRAINING_PATHS: Record<TrainingPathKey, TrainingPath> = {
  "OB-FT-VMA": obPath(
    "OB-FT-VMA",
    "Onboarding Full Time · VMA",
    "Onboarding · VMA",
    "20-day full-time onboarding for virtual marketing assistants.",
    "Onboarding - Full Time",
    "VMA",
  ),
  "OB-FT-EC": obPath(
    "OB-FT-EC",
    "Onboarding Full Time · EC",
    "Onboarding · EC",
    "20-day full-time onboarding for ecommerce Doers.",
    "Onboarding - Full Time",
    "EC",
  ),
  "OB-PT-VMA": obPath(
    "OB-PT-VMA",
    "Onboarding Part Time · VMA",
    "Onboarding PT · VMA",
    "14-day part-time onboarding for virtual marketing assistants.",
    "Onboarding - Part Time",
    "VMA",
  ),
  "OB-PT-EC": obPath(
    "OB-PT-EC",
    "Onboarding Part Time · EC",
    "Onboarding PT · EC",
    "14-day part-time onboarding for ecommerce Doers.",
    "Onboarding - Part Time",
    "EC",
  ),
  "RM-A": rmPath(
    "RM-A",
    "Rematch · Path A",
    "Rematch A",
    "2-day rematch focused on founder research and launch preparation.",
    [
      { day: 1, focus: "Founder Research & Launch Preparation" },
      { day: 2, focus: "Founder Focus Training" },
    ],
  ),
  "RM-B": rmPath(
    "RM-B",
    "Rematch · Path B",
    "Rematch B",
    "2-day skills-track rematch retaking the founder skill exams.",
    [
      { day: 1, focus: "Skill Retake – Graphic Design & Social Media" },
      { day: 2, focus: "Skill Retake – Websites, SEO & Email" },
    ],
  ),
  "RM-C": rmPath(
    "RM-C",
    "Rematch · Path C",
    "Rematch C",
    "3-day extended rematch combining founder research, skill retakes and launch preparation.",
    [
      { day: 1, focus: "Founder Research & Launch Preparation" },
      { day: 2, focus: "Skill Retake – Graphic Design, Social Media & Websites" },
      { day: 3, focus: "Founder Focus Training & Launch" },
    ],
  ),
  RM: rmPath(
    "RM",
    "Rematch",
    "Rematch",
    "2-day founder research and launch preparation.",
    [
      { day: 1, focus: "Founder Research & Launch Preparation" },
      { day: 2, focus: "Founder Focus Training" },
    ],
  ),
  RF: obPath(
    "RF",
    "Refresher",
    "Refresher",
    "3-day founder exam refresher.",
    "Refresher",
    "Refresher",
  ),
  DU: {
    key: "DU",
    label: "Doers University (DU)",
    shortLabel: "Doers University",
    description: "40 named skill modules released week by week.",
    kind: "DU",
    workbookPath: null,
    cohort: null,
    days: [],
    totalDays: 40,
  },
};

function rmPath(key: TrainingPathKey, label: string, shortLabel: string, description: string, days: TrainingPathDay[]): TrainingPath {
  return { key, label, shortLabel, description, kind: "OB", workbookPath: "Rematch", cohort: "Rematch", days, totalDays: days.length };
}

export const TRAINING_PATH_KEYS = Object.keys(TRAINING_PATHS) as TrainingPathKey[];

export type TrainingPathInput = {
  learning_path?: string | null;
  journey?: string | null;
  onboarding_track?: string | null;
  rematch_path?: string | null | undefined;
};

/** Resolves the learner's assigned training path from their stored fields. */
export function resolveTrainingPath(learner: TrainingPathInput | null | undefined): TrainingPath {
  const path = (learner?.learning_path ?? "").trim().toLowerCase();
  const journey = (learner?.journey ?? "").trim().toLowerCase();
  const track = (learner?.onboarding_track ?? "").trim().toLowerCase();
  const blob = `${path} ${journey} ${track}`;

  if (path === "du" || path.includes("university") || path.includes("doers u")) {
    return TRAINING_PATHS.DU;
  }
  if (blob.includes("rematch") || track === "rm") {
    const letter = (learner?.rematch_path ?? "").trim().toUpperCase();
    if (letter === "B") return TRAINING_PATHS["RM-B"];
    if (letter === "C") return TRAINING_PATHS["RM-C"];
    return TRAINING_PATHS["RM-A"];
  }
  if (blob.includes("refresher") || track === "rf") return TRAINING_PATHS.RF;

  const isEc = /(^|[^a-z])ec([^a-z]|$)|ecommerce|e-commerce/.test(blob);
  const isPartTime = /part[\s-]?time|(^|[^a-z])pt([^a-z]|$)/.test(blob);

  if (isPartTime) return isEc ? TRAINING_PATHS["OB-PT-EC"] : TRAINING_PATHS["OB-PT-VMA"];
  return isEc ? TRAINING_PATHS["OB-FT-EC"] : TRAINING_PATHS["OB-FT-VMA"];
}

export function trainingPathByKey(key: string | null | undefined): TrainingPath {
  return TRAINING_PATHS[(key ?? "") as TrainingPathKey] ?? TRAINING_PATHS["OB-FT-VMA"];
}

/** The focus for a given programme day on a path (clamped to the path length). */
export function trainingPathDay(path: TrainingPath, day: number): TrainingPathDay | null {
  if (!path.days.length) return null;
  return path.days.find((row) => row.day === day) ?? null;
}
