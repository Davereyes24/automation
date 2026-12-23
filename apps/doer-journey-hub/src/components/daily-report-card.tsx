import { useState } from "react";
import { toast } from "sonner";
import { ClipboardList, Clock } from "lucide-react";
import {
  REPORT_XP,
  reportWindow,
  useMyDailyReports,
  useSubmitDailyReport,
  type ReportKind,
} from "@/lib/reports";
import { checkSubmissionQuality } from "@/lib/submission-quality";
import { SectionTitle } from "@/components/learner-ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const HEADINGS: Record<ReportKind, { title: string; blurb: string }> = {
  start: {
    title: "Start-of-day report",
    blurb: "Set the tone: what's done, what's blocking you, what's next.",
  },
  end: {
    title: "End-of-day report",
    blurb: "Close the day like a founder: Done / Blocked / Next.",
  },
};

function ReportForm({ traineeId, kind }: { traineeId?: string | undefined; kind: ReportKind }) {
  const { data: reports = [] } = useMyDailyReports(traineeId);
  const submit = useSubmitDailyReport(traineeId);
  const existing = reports.find((r) => r.kind === kind);
  const window = reportWindow(kind);
  const [done, setDone] = useState("");
  const [blocked, setBlocked] = useState("");
  const [next, setNext] = useState("");

  const heading = HEADINGS[kind];

  if (existing) {
    return (
      <div className={cn("rounded-[10px] border border-border p-3", !existing.on_time && "opacity-80")}>
        <p className="text-sm font-semibold">{heading.title} submitted</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {existing.on_time
            ? `On time · +${existing.xp_awarded} XP`
            : "Submitted late · 0 XP, but the training team can still see it"}
        </p>
        <dl className="mt-3 space-y-1.5 text-sm">
          <div>
            <dt className="stat-label">Done</dt>
            <dd>{existing.done_text || "—"}</dd>
          </div>
          <div>
            <dt className="stat-label">Blocked</dt>
            <dd>{existing.blocked_text || "—"}</dd>
          </div>
          <div>
            <dt className="stat-label">Next</dt>
            <dd>{existing.next_text || "—"}</dd>
          </div>
        </dl>
      </div>
    );
  }

  if (window.notOpenYet) {
    return (
      <div className="min-h-[144px] rounded-[10px] border border-dashed border-border bg-muted/50 p-3 opacity-70">
        <p className="text-sm font-semibold">{heading.title}</p>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Clock className="size-3.5" /> Opens at {window.opensLabel}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-[10px] border border-border p-3">
      <p className="text-sm font-semibold">{heading.title}</p>
      <p className="mt-1 text-xs text-muted-foreground">{heading.blurb}</p>
      <p
        className={cn(
          "mt-1 flex items-center gap-1.5 text-xs font-semibold",
          window.late ? "text-warning" : "text-muted-foreground",
        )}
      >
        <Clock className="size-3.5" />
        {window.late
          ? `Window closed at ${window.closesLabel} — submitting now records the report with 0 XP`
          : `On time until ${window.closesLabel} · +${REPORT_XP} XP`}
      </p>
      <div className="mt-3 space-y-2">
        <textarea
          className="input-base min-h-12 resize-none text-xs"
          placeholder="Done — what you completed"
          value={done}
          onChange={(e) => setDone(e.target.value)}
        />
        <textarea
          className="input-base min-h-12 resize-none text-xs"
          placeholder="Blocked — what's in the way (write 'nothing blocking' if clear)"
          value={blocked}
          onChange={(e) => setBlocked(e.target.value)}
        />
        <textarea
          className="input-base min-h-12 resize-none text-xs"
          placeholder="Next — your very next action"
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
      </div>
      <Button
        size="sm"
        className="mt-3"
        disabled={submit.isPending}
        onClick={() => {
          const check = checkSubmissionQuality([done, blocked, next].join(" "));
          if (!check.ok) {
            toast.error(check.reason ?? "Please write a real update before submitting.");
            return;
          }
          submit.mutate(
            { kind, done_text: done, blocked_text: blocked, next_text: next },
            {
              onSuccess: (res) =>
                toast.success(
                  res.onTime ? `Report submitted · +${res.xp} XP` : "Report recorded (late, 0 XP)",
                ),
              onError: (err) => toast.error(err.message),
            },
          );
        }}
      >
        Submit {kind === "start" ? "start-of-day" : "end-of-day"} report
      </Button>
    </div>
  );
}

export function DailyReportCard({ traineeId }: { traineeId?: string | undefined }) {
  return (
    <section className="card-soft p-5" aria-labelledby="reports-title">
      <SectionTitle action={<ClipboardList className="size-4 text-primary" />}>
        <span id="reports-title">Daily reports</span>
      </SectionTitle>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <ReportForm traineeId={traineeId} kind="start" />
        <ReportForm traineeId={traineeId} kind="end" />
      </div>
    </section>
  );
}
