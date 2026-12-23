export type ViaPathway = "shoutout" | "speak_up" | "idea";
export type ViaIntent = "awareness" | "consider" | "look_into";
export type ViaVisibility = "reviewers" | "hr_only" | "anonymous";
export type ViaContact = "yes" | "no" | "prefer_hr";
export type ViaTriage = "specialist" | "retention_risk" | "priority" | "routine";
export type ViaStatus =
  "new" | "under_review" | "referred" | "action_in_progress" | "completed" | "closed";
export type ViaDisposition =
  | "implemented"
  | "in_progress"
  | "under_consideration"
  | "referred"
  | "not_pursued"
  | "for_awareness";

export const VIA_PATHWAYS: { key: ViaPathway; label: string; purpose: string; prompt: string }[] = [
  {
    key: "shoutout",
    label: "Shoutout",
    purpose: "Recognise someone who made a difference.",
    prompt: "What did they do, and what difference did it make?",
  },
  {
    key: "speak_up",
    label: "Speak Up",
    purpose: "Raise a concern or share feedback.",
    prompt: "What happened, and what would help?",
  },
  {
    key: "idea",
    label: "Ideas",
    purpose: "Suggest an improvement.",
    prompt: "What would you change, and why would it help?",
  },
];

export const VIA_CATEGORIES: Record<ViaPathway, { key: string; label: string }[]> = {
  shoutout: [
    { key: "fellow_doer", label: "A fellow Doer" },
    { key: "dsl", label: "My DSL" },
    { key: "trainer", label: "A trainer" },
    { key: "founder", label: "My Founder" },
    { key: "support_staff", label: "Any Support Staff" },
  ],
  speak_up: [
    { key: "founder_placement", label: "My Founder and placement" },
    { key: "workload_hours", label: "Workload and hours" },
    { key: "pay_benefits", label: "Pay and benefits" },
    { key: "growth_training", label: "Growth and training" },
    { key: "dsl_support", label: "DSL support" },
    { key: "tools_systems", label: "Tools and systems" },
    { key: "community_culture", label: "Community and culture" },
  ],
  idea: [
    { key: "processes", label: "Processes" },
    { key: "training", label: "Training" },
    { key: "doer_experience", label: "Doer experience" },
    { key: "community", label: "Community" },
    { key: "tools", label: "Tools" },
  ],
};

export const VIA_INTENT_LABELS: Record<ViaIntent, string> = {
  awareness: "For awareness",
  consider: "Please consider it",
  look_into: "I'd like this looked into",
};

export const VIA_VISIBILITY_LABELS: Record<ViaVisibility, string> = {
  reviewers: "Reviewers",
  hr_only: "HR only",
  anonymous: "Anonymous",
};

export const VIA_CONTACT_LABELS: Record<ViaContact, string> = {
  yes: "Yes",
  no: "No",
  prefer_hr: "Prefer HR instead",
};

export const VIA_TRIAGE_LABELS: Record<ViaTriage, string> = {
  specialist: "Specialist",
  retention_risk: "Retention Risk",
  priority: "Priority",
  routine: "Routine",
};

export const VIA_DISPOSITION_LABELS: Record<ViaDisposition, string> = {
  implemented: "Implemented",
  in_progress: "In progress",
  under_consideration: "Under consideration",
  referred: "Referred",
  not_pursued: "Not pursued",
  for_awareness: "For awareness / Monitored",
};

export const VIA_LEARNER_STATUS: Record<ViaStatus, string> = {
  new: "Received",
  under_review: "Being reviewed",
  referred: "Passed to the right team",
  action_in_progress: "In progress",
  completed: "Done",
  closed: "Closed",
};

export type ViaDraft = {
  pathway: ViaPathway | null;
  category: string;
  about: string;
  details: string;
  intent: ViaIntent | null;
  visibility: ViaVisibility;
  contact_ok: ViaContact | null;
  recognition_consent: boolean;
};

export const VIA_DETAILS_MIN = 20;
export const VIA_DETAILS_MAX = 2000;

export function validateViaDraft(d: ViaDraft): Partial<Record<keyof ViaDraft, string>> {
  const errors: Partial<Record<keyof ViaDraft, string>> = {};
  if (!d.pathway) {
    errors.pathway = "Choose a pathway.";
    return errors;
  }
  if (!VIA_CATEGORIES[d.pathway].some((c) => c.key === d.category))
    errors.category = "Choose a category.";
  if (d.pathway === "shoutout" && !d.about.trim())
    errors.about = "Tell us who you are recognising.";
  const len = d.details.trim().length;
  if (len < VIA_DETAILS_MIN)
    errors.details = `Please write at least ${VIA_DETAILS_MIN} characters.`;
  else if (len > VIA_DETAILS_MAX)
    errors.details = `Please keep it under ${VIA_DETAILS_MAX} characters.`;
  if (!d.intent) errors.intent = "Choose what you would like us to do.";
  if (d.visibility === "anonymous" && d.pathway !== "speak_up")
    errors.visibility = "Only Speak Up can be anonymous.";
  if (d.visibility !== "anonymous" && !d.contact_ok)
    errors.contact_ok = "Tell us if someone can reach out.";
  return errors;
}

const RETENTION_SPEAK_UP_CATEGORIES = ["founder_placement", "workload_hours", "pay_benefits"];

export function isRetentionRisk(
  pathway: ViaPathway,
  category: string,
  intent: ViaIntent | null,
): boolean {
  return (
    intent === "look_into" ||
    (pathway === "speak_up" && RETENTION_SPEAK_UP_CATEGORIES.includes(category))
  );
}

const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Adds Mon-Fri days in Asia/Manila (UTC+8, no DST), keeping the Manila wall-clock time. */
export function addBusinessDays(from: Date, days: number): Date {
  const manila = new Date(from.getTime() + MANILA_OFFSET_MS);
  // A weekend start first rolls to Monday, so the count begins from the next weekday.
  while (manila.getUTCDay() === 0 || manila.getUTCDay() === 6)
    manila.setTime(manila.getTime() + DAY_MS);
  for (let i = 0; i < days; i++) {
    do {
      manila.setTime(manila.getTime() + DAY_MS);
    } while (manila.getUTCDay() === 0 || manila.getUTCDay() === 6);
  }
  return new Date(manila.getTime() - MANILA_OFFSET_MS);
}
