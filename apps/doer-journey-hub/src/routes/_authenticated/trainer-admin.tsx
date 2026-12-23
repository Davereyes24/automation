import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useTrainees, useCohorts, useMyProfile } from "@/lib/data";
import { todayIso } from "@/lib/learner";
import { RiskBadge } from "@/components/risk";
import { PageHeader } from "@/components/stat-card";
import { DailyAiReport } from "@/components/daily-ai-report";
import type { RiskLevel } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { useLiveScores } from "@/lib/scores";

export const Route = createFileRoute("/_authenticated/trainer-admin")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Trainer Admin Dashboard — Doer GO" },
      {
        name: "description",
        content:
          "At-risk trainee tracking with daily XP, attendance status, and Red/Amber/Green early warning badges.",
      },
      { property: "og:title", content: "Trainer Admin Dashboard — Doer GO" },
      {
        property: "og:description",
        content:
          "Daily XP drives a live RAG early warning status for every trainee, with intervention notes.",
      },
    ],
  }),
  component: TrainerAdminPage,
});

type XpEvent = { trainee_id: string; xp: number; created_at: string };
type Attendance = { trainee_id: string; status: string; recorded_on: string };
type LearningProgress = { trainee_id: string; completion_pct: number; expected_pct: number; last_activity_on: string };
type Note = {
  id: string;
  trainee_id: string;
  note: string;
  created_at: string;
  author_name: string | null;
};

const RAG_LABEL: Record<RiskLevel, string> = {
  red: "High Risk",
  yellow: "Warning",
  green: "On Track",
};

function TrainerAdminPage() {
  const { data: trainees = [] } = useTrainees();
  const { data: cohorts = [] } = useCohorts();
  const { data: profile } = useMyProfile();
  const { scores } = useLiveScores();
  const [showDemo, setShowDemo] = useState(false);
  const [search, setSearch] = useState("");
  const [cohortFilter, setCohortFilter] = useState("all");
  const [ragFilter, setRagFilter] = useState<"all" | RiskLevel>("all");
  const [attendanceFilter, setAttendanceFilter] = useState("all");
  const queryClient = useQueryClient();
  const today = todayIso();

  const { data: xpEvents = [] } = useQuery({
    queryKey: ["daily-xp", today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("xp_events")
        .select("trainee_id, xp, created_at")
        .gte("created_at", `${today}T00:00:00Z`);
      if (error) throw new Error(error.message);
      return (data ?? []) as XpEvent[];
    },
  });

  const { data: attendance = [] } = useQuery({
    queryKey: ["attendance-today", today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("attendance_records")
        .select("trainee_id, status, recorded_on")
        .eq("recorded_on", today);
      if (error) throw new Error(error.message);
      return (data ?? []) as Attendance[];
    },
  });

  const { data: notes = [] } = useQuery({
    queryKey: ["intervention-notes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("coaching_notes")
        .select("id, trainee_id, note, created_at, author_name")
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as Note[];
    },
  });

  const { data: progress = [] } = useQuery({
    queryKey: ["trainer-learning-progress"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("learning_progress")
        .select("trainee_id, completion_pct, expected_pct, last_activity_on");
      if (error) throw new Error(error.message);
      return (data ?? []) as LearningProgress[];
    },
  });

  const addNote = useMutation({
    mutationFn: async (input: { trainee_id: string; note: string }) => {
      const { error } = await supabase.from("coaching_notes").insert({
        trainee_id: input.trainee_id,
        note: input.note,
        author_id: profile?.id ?? null,
        author_name: profile?.full_name ?? null,
      } as never);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["intervention-notes"] });
      toast.success("Intervention note logged");
    },
    onError: (err) => toast.error(err.message),
  });

  const addComplianceEvent = useMutation({
    mutationFn: async (input: { trainee_id: string; event_type: "infraction" | "intent_to_resign" | "intent_withdrawn" }) => {
      const { error } = await supabase.from("ews_compliance_events").insert({
        trainee_id: input.trainee_id,
        event_type: input.event_type,
        review_status: "confirmed",
        reviewed_by: profile?.id ?? null,
        reviewed_at: new Date().toISOString(),
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["ews-compliance-events"] });
      toast.success("EWS review updated");
    },
    onError: (err) => toast.error(err.message),
  });

  const cohortName = useMemo(() => {
    const map = new Map(cohorts.map((c) => [c.id, c.name]));
    return (id: string) => map.get(id) ?? "—";
  }, [cohorts]);

  const realTrainees = useMemo(
    () =>
      trainees.filter(
        (t) => (t as unknown as { user_id?: string | null }).user_id != null,
      ),
    [trainees],
  );
  const demoCount = trainees.length - realTrainees.length;
  const visible = showDemo ? trainees : realTrainees;

  const rows = useMemo(() => {
    const xpByTrainee = new Map<string, number>();
    for (const e of xpEvents) {
      xpByTrainee.set(e.trainee_id, (xpByTrainee.get(e.trainee_id) ?? 0) + e.xp);
    }
    const attByTrainee = new Map(attendance.map((a) => [a.trainee_id, a.status]));
    const progressByTrainee = new Map<string, LearningProgress[]>();
    for (const item of progress) {
      const list = progressByTrainee.get(item.trainee_id) ?? [];
      list.push(item);
      progressByTrainee.set(item.trainee_id, list);
    }

    return visible
      .map((t) => {
        const dailyXp = xpByTrainee.get(t.id) ?? 0;
        const learnerProgress = progressByTrainee.get(t.id) ?? [];
        const completion = learnerProgress.length
          ? Math.round(learnerProgress.reduce((sum, item) => sum + item.completion_pct, 0) / learnerProgress.length)
          : 0;
        const expected = learnerProgress.length
          ? Math.round(learnerProgress.reduce((sum, item) => sum + item.expected_pct, 0) / learnerProgress.length)
          : 0;
        const attendanceStatus = attByTrainee.get(t.id) ?? "no record";
        const liveScore = scores.find((item) => item.trainee.id === t.id);
        const rag = liveScore?.level ?? "red";
        const reasons = liveScore?.reasons ?? ["EWS evidence is still loading"];
        return {
          trainee: t,
          dailyXp,
          attendance: attendanceStatus,
          completion,
          expected,
          reasons,
          rag,
          ewsScore: liveScore?.score ?? 0,
          breakdown: liveScore?.breakdown ?? [],
        };
      })
      .filter((row) => !search || row.trainee.full_name.toLowerCase().includes(search.toLowerCase()))
      .filter((row) => cohortFilter === "all" || row.trainee.cohort_id === cohortFilter)
      .filter((row) => ragFilter === "all" || row.rag === ragFilter)
      .filter((row) => attendanceFilter === "all" || row.attendance === attendanceFilter)
      .sort((a, b) => {
        const rank: Record<RiskLevel, number> = { red: 0, yellow: 1, green: 2 };
        return rank[a.rag] - rank[b.rag] || a.dailyXp - b.dailyXp;
      });
  }, [visible, xpEvents, attendance, progress, scores, search, cohortFilter, ragFilter, attendanceFilter]);

  const counts = useMemo(() => {
    const c = { red: 0, yellow: 0, green: 0 };
    for (const r of rows) c[r.rag] += 1;
    return c;
  }, [rows]);

  return (
    <>
      <PageHeader
        title="Trainer Admin Dashboard"
        subtitle="Review learner activity, supporting evidence, and early-warning signals. Final interventions remain human-owned."
      />

      <section className="panel p-5">
        <p className="stat-label">Workbook EWS framework</p>
        <h2 className="mt-1 font-display text-lg font-bold">Weighted competency review</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-xl bg-secondary p-3"><strong>Compliance · 35%</strong><p className="mt-1 text-xs text-muted-foreground">Attendance 20% plus validated behavioral records 15%.</p></div>
          <div className="rounded-xl bg-secondary p-3"><strong>Task Delivery · 40%</strong><p className="mt-1 text-xs text-muted-foreground">Projects 25–30% plus on-time course completion 10–15%.</p></div>
          <div className="rounded-xl bg-secondary p-3"><strong>Evaluation · 25%</strong><p className="mt-1 text-xs text-muted-foreground">AI-validated engagement, with trainer review of concerns.</p></div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Overall: Green 90–100%, Amber 85–89.99%, Red below 85%. Active intent to resign escalates to Red. XP is supporting context, not the weighted score.</p>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="panel flex items-center justify-between p-4">
          <span className="stat-label">High Risk</span>
          <RiskBadge level="red" score={counts.red} />
        </div>
        <div className="panel flex items-center justify-between p-4">
          <span className="stat-label">Warning</span>
          <RiskBadge level="yellow" score={counts.yellow} />
        </div>
        <div className="panel flex items-center justify-between p-4">
          <span className="stat-label">On Track</span>
          <RiskBadge level="green" score={counts.green} />
        </div>
      </div>

      <section className="space-y-3">
        <div className="grid gap-2 md:grid-cols-4">
          <input className="input-base" placeholder="Search learners" value={search} onChange={(event) => setSearch(event.target.value)} />
          <select className="input-base" value={cohortFilter} onChange={(event) => setCohortFilter(event.target.value)}>
            <option value="all">All cohorts</option>
            {cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
          </select>
          <select className="input-base" value={ragFilter} onChange={(event) => setRagFilter(event.target.value as "all" | RiskLevel)}>
            <option value="all">All statuses</option><option value="red">High Risk</option><option value="yellow">Warning</option><option value="green">On Track</option>
          </select>
          <select className="input-base" value={attendanceFilter} onChange={(event) => setAttendanceFilter(event.target.value)}>
            <option value="all">All attendance</option><option value="present">Present</option><option value="late">Late</option><option value="absent">Absent</option><option value="no record">No record</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">
            At-Risk Trainees{" "}
            <span className="font-normal text-muted-foreground">
              ({rows.length} {showDemo ? "records" : "real accounts"})
            </span>
          </h2>
          {demoCount > 0 && (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={showDemo}
                onChange={(e) => setShowDemo(e.target.checked)}
              />
              Include {demoCount} sample records
            </label>
          )}
        </div>
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[920px] text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">Name</th>
                <th className="px-4 py-2 font-medium">Cohort</th>
                <th className="px-4 py-2 font-medium">Supporting Evidence</th>
                <th className="px-4 py-2 font-medium">EWS Status</th>
                <th className="px-4 py-2 font-medium">Reasons</th>
                <th className="min-w-72 px-4 py-2 font-medium">Human Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.length === 0 && (
                <tr>
                    <td className="px-4 py-6 text-center text-muted-foreground" colSpan={6}>
                    No trainee accounts yet. Rows appear here as soon as learners sign in and start
                    earning points.
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={r.trainee.id}>
                  <td className="px-4 py-2 font-medium">{r.trainee.full_name}</td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {cohortName(r.trainee.cohort_id)}
                  </td>
                  <td className="px-4 py-2 text-xs leading-5 text-muted-foreground">
                    <div><span className="font-medium text-foreground">{r.dailyXp}</span> XP today</div>
                    <div className="capitalize">{r.attendance} attendance</div>
                    <div>{r.completion}% / {r.expected}% planned progress</div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2">
                    <span
                      className={
                        r.rag === "red" ? "font-bold" : undefined
                      }
                    >
                      <RiskBadge level={r.rag} />
                      <span className="ml-2 text-xs text-muted-foreground">
                        {RAG_LABEL[r.rag]}
                      </span>
                    </span>
                    <div className="mt-1 text-xs tabular-nums text-muted-foreground" title={r.breakdown.map((item) => `${item.label}: ${item.points}/${item.cap}`).join(" · ")}>{r.ewsScore}% health</div>
                  </td>
                  <td className="px-4 py-2 text-xs text-muted-foreground">{r.reasons.join(" · ") || "No concerns"}</td>
                  <td className="px-4 py-2">
                    <NoteCell
                      traineeId={r.trainee.id}
                      notes={notes.filter((n) => n.trainee_id === r.trainee.id)}
                      onSave={(note) => addNote.mutate({ trainee_id: r.trainee.id, note })}
                      saving={addNote.isPending}
                    />
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button asChild size="sm" variant="outline"><Link to="/learners/$traineeId" params={{ traineeId: r.trainee.id }}>View</Link></Button>
                      <Button asChild size="sm" variant="outline"><Link to="/interventions">Intervene</Link></Button>
                      <select
                        className="input-base h-9 w-36 text-xs"
                        aria-label={`Record EWS event for ${r.trainee.full_name}`}
                        defaultValue=""
                        disabled={addComplianceEvent.isPending}
                        onChange={(event) => {
                          const eventType = event.target.value as "infraction" | "intent_to_resign" | "intent_withdrawn";
                          if (eventType) addComplianceEvent.mutate({ trainee_id: r.trainee.id, event_type: eventType });
                          event.target.value = "";
                        }}
                      >
                        <option value="" disabled>Record event</option>
                        <option value="infraction">Confirmed infraction</option>
                        <option value="intent_to_resign">Intent to resign</option>
                        <option value="intent_withdrawn">Intent withdrawn</option>
                      </select>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <DailyAiReport />

    </>
  );
}

function NoteCell({
  traineeId,
  notes,
  onSave,
  saving,
}: {
  traineeId: string;
  notes: Note[];
  onSave: (note: string) => void;
  saving: boolean;
}) {
  const [draft, setDraft] = useState("");
  void traineeId;
  const latest = notes[0];

  return (
    <div className="space-y-1.5">
      {latest && (
        <p className="text-xs text-muted-foreground" title={latest.note}>
          {latest.note.length > 60 ? `${latest.note.slice(0, 60)}…` : latest.note}
        </p>
      )}
      <div className="flex gap-1.5">
        <input
          className="input-base h-8 text-xs"
          placeholder="Log intervention…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && draft.trim()) {
              onSave(draft.trim());
              setDraft("");
            }
          }}
        />
        <Button
          size="sm"
          disabled={saving || !draft.trim()}
          onClick={() => {
            onSave(draft.trim());
            setDraft("");
          }}
        >
          Save
        </Button>
      </div>
    </div>
  );
}
