import { collectSubmissions } from "@/lib/ai-review.server";
import { callMakeAi, makeAiConfigured } from "@/lib/make-ai.server";

type AlfredInput = {
  traineeId: string;
  prompt: string;
  response: string;
  outcome?: "accepted" | "revision" | "saved";
  fallback: string;
};

const ALFRED_INSTRUCTIONS =
  "You are Alfred, Doer GO's supportive Hero Journey guide. Give one friendly, encouraging, helpful sentence of at most 24 words. Be specific to the learner's latest response and use the daily submission context only when it is relevant. Never invent facts, praise an action the learner did not state, mention scoring or risk, or reveal private review data. When the outcome is revision, give one clear next step. Return STRICT JSON only: {\"feedback\":\"...\"}";

/** Asks the Make.com scenario for Alfred's reply; the learner waits, so it falls back quickly. */
export async function generateAlfredFeedback(input: AlfredInput) {
  if (!makeAiConfigured()) return input.fallback;

  try {
    const date = new Date().toISOString().slice(0, 10);
    const dailyDump = (await collectSubmissions(date))
      .filter((item) => item.trainee_id === input.traineeId)
      .map((item) => ({ activity: item.prompt, response: item.response_text, type: item.source }));

    const reply = await callMakeAi<{ feedback: unknown }>(
      "alfred_feedback",
      {
        trainee_id: input.traineeId,
        instructions: ALFRED_INSTRUCTIONS,
        latest: { prompt: input.prompt, response: input.response, outcome: input.outcome ?? "saved" },
        daily_submission_dump: dailyDump,
      },
      20_000,
    );
    const feedback = typeof reply.feedback === "string" ? reply.feedback.trim() : "";
    return feedback || input.fallback;
  } catch (error) {
    console.error("[alfred] Make.com feedback failed:", error);
    return input.fallback;
  }
}
