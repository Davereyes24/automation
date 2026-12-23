import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

/** Vercel Cron calls with GET and `Authorization: Bearer $CRON_SECRET`. */
async function authenticateVercelCron(request: Request): Promise<Response | null> {
  const secret = process.env["CRON_SECRET"];
  if (!secret) return new Response("Server configuration error", { status: 500 });
  const token = /^Bearer ([^\s,]+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return new Response("Unauthorized", { status: 401 });
  const { createHash, timingSafeEqual } = await import("node:crypto");
  const digest = (value: string) => createHash("sha256").update(value, "utf8").digest();
  return timingSafeEqual(digest(token), digest(secret)) ? null : new Response("Unauthorized", { status: 401 });
}

/** Reviews everything submitted so far today; repeated runs replace that day's verdicts. */
async function runReview() {
  const { runDailyAiReview } = await import("@/lib/ai-review.server");
  try {
    const result = await runDailyAiReview();
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[daily-ai-review]", message);
    return Response.json({ error: message }, { status: 500 });
  }
}

/** Scheduled AI review of the day's typed submissions (Vercel Cron, see vercel.json). */
export const Route = createFileRoute("/api/public/daily-ai-review")({
  server: {
    handlers: {
      GET: async ({ request }) => (await authenticateVercelCron(request)) ?? runReview(),
      POST: async ({ request }) => (await authenticateCronRequest(request)) ?? runReview(),
    },
  },
});
