/**
 * Sends AI work to the Make.com scenario at MAKE_AI_WEBHOOK_URL as a JSON data
 * dump. Every request carries a `feature` field so one scenario can route it,
 * and `instructions` holding the prompt the scenario's AI module should follow.
 * The scenario answers through a "Webhook response" module with JSON.
 * Server-only: never import this from client components.
 */

export type MakeAiFeature = "daily_review" | "alfred_feedback" | "answer_check";

export const MAKE_AI_LABEL = "make.com";

export function makeAiConfigured() {
  return !!process.env["MAKE_AI_WEBHOOK_URL"];
}

/** Make AI modules often wrap JSON in markdown fences or return it as a string. */
function parseReply(text: string): Record<string, unknown> {
  const unfenced = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const parsed = JSON.parse(unfenced) as unknown;
  if (typeof parsed === "string") return parseReply(parsed);
  if (parsed && typeof parsed === "object") return parsed as Record<string, unknown>;
  throw new Error("Make.com returned a non-object reply.");
}

export async function callMakeAi<T extends object>(
  feature: MakeAiFeature,
  payload: Record<string, unknown>,
  timeoutMs: number,
): Promise<Partial<T>> {
  const url = process.env["MAKE_AI_WEBHOOK_URL"];
  if (!url) throw new Error("AI checks are not configured yet (MAKE_AI_WEBHOOK_URL is missing).");

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ feature, sent_at: new Date().toISOString(), ...payload }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Make.com ${feature} failed (${res.status}): ${text.slice(0, 300)}`);
  try {
    return parseReply(text) as Partial<T>;
  } catch {
    throw new Error(`Make.com ${feature} reply was not JSON: ${text.slice(0, 300)}`);
  }
}
