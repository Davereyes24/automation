/**
 * Shared quality gate for typed learner submissions (mini challenges, proofs,
 * reflections). Blocks blank and obvious placeholder text before it is saved,
 * so the end-of-day AI review only sees real answers.
 */

export type QualityCheck = { ok: boolean; reason?: string };

export const MIN_SUBMISSION_CHARS = 25;
export const MIN_SUBMISSION_WORDS = 6;

const PLACEHOLDERS = [
  "test",
  "testing",
  "asdf",
  "asd",
  "qwerty",
  "n/a",
  "na",
  "none",
  "nothing",
  "idk",
  "i dont know",
  "i don't know",
  "done",
  "ok",
  "okay",
  "yes",
  "no",
  "sample",
  "placeholder",
  "lorem ipsum",
  "-",
  ".",
  "..",
  "...",
];

function normalise(text: string) {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

export function checkSubmissionQuality(text: string): QualityCheck {
  const raw = text.trim();
  if (!raw) return { ok: false, reason: "Please write your answer before posting." };

  const norm = normalise(raw);
  const words = norm.split(" ").filter(Boolean);

  if (raw.length < MIN_SUBMISSION_CHARS || words.length < MIN_SUBMISSION_WORDS) {
    return {
      ok: false,
      reason: `Add a bit more detail — at least ${MIN_SUBMISSION_WORDS} words about what you actually did.`,
    };
  }

  if (PLACEHOLDERS.includes(norm.replace(/[.!?]+$/g, ""))) {
    return { ok: false, reason: "That looks like placeholder text. Tell us what you did instead." };
  }

  if (/^(.)\1+$/.test(norm.replace(/ /g, ""))) {
    return { ok: false, reason: "That looks like random characters. Please write a real answer." };
  }

  const unique = new Set(words);
  if (unique.size <= 2 && words.length >= 4) {
    return { ok: false, reason: "Please write a real answer rather than repeating the same word." };
  }

  const letters = norm.replace(/[^a-z]/g, "").length;
  if (letters < raw.length * 0.4) {
    return { ok: false, reason: "Please write your answer in words." };
  }

  return { ok: true };
}
