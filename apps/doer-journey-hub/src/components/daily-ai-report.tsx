import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { generateDailyAiReview } from "@/lib/ai-review.functions";
import { useTrainees } from "@/lib/data";
import { todayIso } from "@/lib/learner";
import { cn } from "@/lib/utils";

type Review = {
  id: string;
  trainee_id: string;
  report_date: string;
  source: string;
  prompt: string | null;
  response_text: string;
  flag: string;
  concern: string | null;
};

type Report = {
  report_date: string;
  summary: string;
  submissions_reviewed: number;
  red_count: number;
  amber_count: number;
  green_count: number;
  generated_at: string;
};

const SOURCE_LABEL: Record<string, string> = {
  mini_challenge: "Mini challenge",
  reflection: "Daily reflection",
  habit_booster: "Daily habit",
  lesson_reflection: "Lesson reflection",
};

/** Staff panel: end-of-day AI read of every typed submission, amber/red first. */
export function DailyAiReport() {
  const today = todayIso();
  const [date, setDate] = useState(today);
  const queryClient = useQueryClient();
  const { data: trainees = [] } = useTrainees();
  const run = useServerFn(generateDailyAiReview);

  const { data: report } = useQuery({
    queryKey: ["daily-ai-report", date],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("daily_ai_reports")
        .select("*")
        .eq("report_date", date)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data ?? null) as Report | null;
    },
  });

  const { data: reviews = [] } = useQuery({
    queryKey: ["submission-reviews", date],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("submission_reviews")
        .select("*")
        .eq("report_date", date)
        .order("created_at");
      if (error) throw new Error(error.message);
      return (data ?? []) as Review[];
    },
  });

  const generate = useMutation({
    mutationFn: async () => await run({ data: { date } }),
    onSuccess: (result) => {
      toast.success(
        `Reviewed ${result.reviewed} submission${result.reviewed === 1 ? "" : "s"} — ${result.red} red, ${result.amber} amber`,
      );
      void queryClient.invalidateQueries({ queryKey: ["daily-ai-report", date] });
      void queryClient.invalidateQueries({ queryKey: ["submission-reviews", date] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const nameFor = useMemo(() => {
    const map = new Map(trainees.map((t) => [t.id, t.full_name]));
    return (id: string) => map.get(id) ?? "Unknown learner";
  }, [trainees]);

  const flagged = reviews
    .filter((r) => r.flag !== "green")
    .sort((a, b) => (a.flag === "red" ? -1 : 0) - (b.flag === "red" ? -1 : 0));

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="size-4 text-primary" /> AI review of written submissions
        </h2>
        <div className="flex items-center gap-2">
          <input
            type="date"
            className="input-base h-8 w-auto text-xs"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
          />
          <button
            className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-60"
            disabled={generate.isPending}
            onClick={() => generate.mutate()}
          >
            {generate.isPending ? "Reviewing…" : "Run review"}
          </button>
        </div>
      </div>

      <div className="card-soft space-y-3 p-4">
        {!report ? (
          <p className="text-sm text-muted-foreground">
            No review yet for this day. Run it to check every typed answer for blank, placeholder or
            concerning text.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap gap-4 text-xs">
              <span className="font-semibold text-danger">{report.red_count} red</span>
              <span className="font-semibold text-warning">{report.amber_count} amber</span>
              <span className="font-semibold text-success">{report.green_count} green</span>
              <span className="text-muted-foreground">
                {report.submissions_reviewed} submissions reviewed
              </span>
            </div>
            {report.summary && <p className="text-sm">{report.summary}</p>}
          </>
        )}

        {flagged.length > 0 && (
          <ul className="divide-y divide-border">
            {flagged.map((r) => (
              <li key={r.id} className="space-y-1 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-bold uppercase",
                      r.flag === "red"
                        ? "bg-danger-soft text-danger"
                        : "bg-warning-soft text-warning",
                    )}
                  >
                    {r.flag}
                  </span>
                  <span className="text-sm font-medium">{nameFor(r.trainee_id)}</span>
                  <span className="text-xs text-muted-foreground">
                    {SOURCE_LABEL[r.source] ?? r.source} · {r.prompt}
                  </span>
                </div>
                {r.concern && <p className="text-xs text-muted-foreground">{r.concern}</p>}
                <p className="text-xs italic">“{r.response_text.slice(0, 240)}”</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
