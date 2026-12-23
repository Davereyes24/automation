import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

/** Scheduled pull of Sprout shift logs into the local attendance mirror. */
export const Route = createFileRoute("/api/public/sprout-attendance-sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const unauthorized = await authenticateCronRequest(request);
        if (unauthorized) return unauthorized;

        const { runSproutAttendanceSync } = await import("@/lib/sprout-sync.server");
        try {
          const result = await runSproutAttendanceSync();
          return Response.json(result);
        } catch (error) {
          const message = error instanceof Error ? error.message : "Unknown error";
          console.error("[sprout-attendance-sync]", message);
          return Response.json({ error: message }, { status: 500 });
        }
      },
    },
  },
});
