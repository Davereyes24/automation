import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import {
  useAttendance,
  useCoachingNotes,
  useCohort,
  useEngagement,
  useConcerns,
  useEwsFlags,
  useInterventions,
  useLearningProgress,
  useMyProfile,
  useQueueItems,
  useSubmissions,
  useTableMutation,
  useTrainee,
  effectiveCohortDay,
} from "@/lib/data";
import { useLiveScores } from "@/lib/scores";
import { energyMeta, useLessonReflections, useMyCheckins, usePauses } from "@/lib/learner";
import { PROTOCOLS, TREND_ICON, TREND_LABEL } from "@/lib/ews";
import { PageHeader, StatCard, EmptyState } from "@/components/stat-card";
import { HealthBar, RiskBadge } from "@/components/risk";

export const Route = createFileRoute("/_authenticated/trainees/$traineeId")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Trainee workspace — Doer GO" },
      {
        name: "description",
        content:
          "One view per trainee: attendance, learning, engagement, risk and intervention history.",
      },
      { property: "og:title", content: "Trainee workspace — Doer GO" },
      {
        property: "og:description",
        content: "Everything about a Example Co trainee in one place.",
      },
    ],
  }),
  component: TraineeWorkspace,
});

function TraineeWorkspace() {
  const { traineeId } = Route.useParams();
  const { data: trainee } = useTrainee(traineeId);
  const { data: cohort } = useCohort(trainee?.cohort_id ?? "");
  const { data: attendance = [] } = useAttendance({ traineeId });
  const { data: learning = [] } = useLearningProgress(traineeId);
  const { data: engagement = [] } = useEngagement(traineeId);
  const { data: submissions = [] } = useSubmissions(traineeId);
  const { data: interventions = [] } = useInterventions(traineeId);
  const { data: notes = [] } = useCoachingNotes(traineeId);
  const { data: flags = [] } = useEwsFlags(traineeId);
  const { data: concerns = [] } = useConcerns(traineeId);
  const { data: profile } = useMyProfile();
  const addNote = useTableMutation("coaching_notes", ["coaching-notes"]);
  const addConcern = useTableMutation("behavioral_concerns", ["concerns"]);
  const { byId } = useLiveScores();
  const [note, setNote] = useState("");
  const [concern, setConcern] = useState("");
  const [severity, setSeverity] = useState<"low" | "medium" | "high">("low");

  if (!trainee) return <EmptyState message="Loading trainee…" />;

  const ews = byId.get(traineeId);
  const attended = attendance.filter((a) => a.status !== "absent").length;

  return (
    <>
      <PageHeader
        title={trainee.full_name}
        subtitle={`${trainee.email ?? "no email"} · ${cohort?.name ?? "cohort"}${cohort ? ` · Day ${effectiveCohortDay(cohort)} of 20` : ""}`}
        actions={ews ? <RiskBadge level={ews.level} score={ews.score} /> : null}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Attendance"
          value={`${attendance.length ? Math.round((attended / attendance.length) * 100) : 0}%`}
          hint={`${attended} of ${attendance.length} sessions attended`}
        />
        <StatCard
          label="Learning Lab"
          value={`${learning.length ? Math.round(learning.reduce((sum, l) => sum + l.completion_pct, 0) / learning.length) : 0}%`}
          hint={`${learning.length} modules tracked`}
        />
        <StatCard
          label="Community engagement"
          value={engagement[0]?.engagement_score ?? 0}
          hint={`${engagement[0]?.community_posts ?? 0} posts · ${engagement[0]?.pop_quiz_participation ?? 0}% pop quiz`}
        />
        <StatCard
          label="Founder readiness"
          value={`${trainee.founder_readiness}%`}
          tone={
            trainee.founder_readiness >= 70
              ? "success"
              : trainee.founder_readiness >= 50
                ? "warning"
                : "danger"
          }
          hint={`Project: ${trainee.project_status.replace("_", " ")}`}
        />
      </div>

      <AgentView traineeId={traineeId} />

      <section className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <div className="panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Current risk classification</h2>
              {ews && (
                <span className="text-xs text-muted-foreground">
                  {ews.score}% health score · trend {TREND_ICON[ews.trend]} {TREND_LABEL[ews.trend]}
                  {ews.level !== "green" &&
                    ` · ${ews.days} day${ews.days === 1 ? "" : "s"} at this level`}
                </span>
              )}
            </div>

            {ews && (
              <>
                <div className="mt-3 space-y-2">
                  {ews.breakdown.map((b) => (
                    <div key={b.signal}>
                      <div className="flex justify-between text-xs">
                        <span>{b.label}</span>
                        <span className="font-mono">
                          {b.points}/{b.cap} pts
                        </span>
                      </div>
                      <HealthBar
                        value={(b.points / (b.cap || 1)) * 100}
                        level={b.status}
                      />
                    </div>
                  ))}
                </div>

                {ews.history.length > 1 && (
                  <div className="mt-4">
                    <div className="stat-label">Risk trend</div>
                    <svg
                      viewBox="0 0 100 30"
                      preserveAspectRatio="none"
                      className="mt-1 h-16 w-full"
                    >
                      <polyline
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        className="text-primary"
                        points={ews.history
                          .map((h, i, arr) => {
                            const x = arr.length === 1 ? 0 : (i / (arr.length - 1)) * 100;
                            const y = 30 - (Math.min(100, h.score) / 100) * 30;
                            return `${x.toFixed(1)},${y.toFixed(1)}`;
                          })
                          .join(" ")}
                      />
                    </svg>
                    <div className="flex justify-between text-[11px] text-muted-foreground">
                      <span>{ews.history[0]!.recorded_on}</span>
                      <span>{ews.history[ews.history.length - 1]!.recorded_on}</span>
                    </div>
                  </div>
                )}

                {ews.reasons.length > 0 && (
                  <ul className="mt-4 space-y-1 text-xs text-muted-foreground">
                    {ews.reasons.map((r) => (
                      <li key={r}>• {r}</li>
                    ))}
                  </ul>
                )}

                <div className="mt-4 rounded-md border border-border bg-secondary p-3">
                  <div className="stat-label">
                    {ews.level === "green" ? "Keep momentum" : PROTOCOLS[ews.level].name}
                  </div>
                  <ul className="mt-1 space-y-1 text-sm">
                    {(ews.level === "green"
                      ? [
                          "Acknowledge progress in the community thread",
                          "Confirm the project milestone is on schedule",
                          "Reassess at the next phase gate",
                        ]
                      : PROTOCOLS[ews.level].steps
                    ).map((a) => (
                      <li key={a}>• {a}</li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </div>

          <div className="panel p-5">
            <h2 className="text-sm font-semibold">Behavioural concerns</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Facilitator judgement counts towards the risk score alongside the automated signals.
            </p>
            <form
              className="mt-3 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!concern.trim()) return;
                addConcern.mutate(
                  {
                    action: "insert",
                    values: {
                      trainee_id: traineeId,
                      author_id: profile?.id ?? null,
                      severity,
                      note: concern,
                    },
                  },
                  {
                    onSuccess: () => {
                      setConcern("");
                      toast.success("Concern logged — it now affects the risk score");
                    },
                    onError: (err) => toast.error(err.message),
                  },
                );
              }}
            >
              <textarea
                className="input-base min-h-16"
                placeholder="What did you notice? (withdrawn, conflict, disengaged in breakout…)"
                value={concern}
                onChange={(e) => setConcern(e.target.value)}
              />
              <div className="flex items-center gap-2">
                <select
                  className="input-base max-w-40"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as "low" | "medium" | "high")}
                >
                  <option value="low">Low severity</option>
                  <option value="medium">Medium severity</option>
                  <option value="high">High severity</option>
                </select>
                <button className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">
                  Log concern
                </button>
              </div>
            </form>
            <ul className="mt-4 space-y-2 text-sm">
              {concerns.map((c) => (
                <li key={c.id} className="rounded-md border border-border p-3">
                  <div className="text-xs capitalize text-muted-foreground">
                    {c.severity} · {new Date(c.created_at).toLocaleDateString()}
                    {c.resolved ? " · resolved" : ""}
                  </div>
                  <p className="mt-1">{c.note}</p>
                  {!c.resolved && (
                    <button
                      className="mt-2 text-xs font-medium text-primary"
                      onClick={() =>
                        addConcern.mutate(
                          { action: "update", id: c.id, values: { resolved: true } },
                          { onSuccess: () => toast.success("Concern resolved") },
                        )
                      }
                    >
                      Mark resolved
                    </button>
                  )}
                </li>
              ))}
              {concerns.length === 0 && (
                <li className="text-muted-foreground">No concerns logged.</li>
              )}
            </ul>
          </div>

          <div className="panel p-5">
            <h2 className="text-sm font-semibold">Attendance record</h2>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {attendance.map((a) => (
                <span
                  key={a.id}
                  title={`Day ${a.day_number} · ${a.status} · ${a.zoom_minutes} min`}
                  className={`flex size-8 items-center justify-center rounded text-xs font-medium ${
                    a.status === "absent"
                      ? "bg-danger-soft text-danger"
                      : a.status === "late"
                        ? "bg-warning-soft text-warning-foreground"
                        : "bg-success-soft text-success"
                  }`}
                >
                  {a.day_number}
                </span>
              ))}
              {attendance.length === 0 && (
                <span className="text-sm text-muted-foreground">No sessions recorded yet.</span>
              )}
            </div>
          </div>

          <div className="panel p-5">
            <h2 className="text-sm font-semibold">Project & submissions</h2>
            <ul className="mt-3 divide-y divide-border text-sm">
              {submissions.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2">
                  <span>{s.title}</span>
                  <span className="text-xs capitalize text-muted-foreground">
                    {s.status.replace("_", " ")}
                    {s.score !== null ? ` · ${s.score}` : ""}
                  </span>
                </li>
              ))}
              {submissions.length === 0 && (
                <li className="py-2 text-muted-foreground">No submissions yet.</li>
              )}
            </ul>
          </div>
        </div>

        <div className="space-y-6">
          <div className="panel p-5">
            <h2 className="text-sm font-semibold">Intervention history</h2>
            <ol className="mt-3 space-y-3 border-l border-border pl-4 text-sm">
              {interventions.map((i) => (
                <li key={i.id} className="relative">
                  <span className="absolute -left-[21px] top-1.5 size-2 rounded-full bg-primary" />
                  <div className="font-medium capitalize">
                    {i.intervention_type.replace("_", " ")}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(i.created_at).toLocaleDateString()} · {i.status}
                  </div>
                  <p className="mt-1 text-muted-foreground">{i.summary}</p>
                </li>
              ))}
              {interventions.length === 0 && (
                <li className="text-muted-foreground">No interventions logged.</li>
              )}
            </ol>
            <Link
              to="/interventions"
              className="mt-4 inline-block text-xs font-medium text-primary"
            >
              Log an intervention →
            </Link>
          </div>

          <div className="panel p-5">
            <h2 className="text-sm font-semibold">Coaching notes</h2>
            <form
              className="mt-3 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!note.trim()) return;
                addNote.mutate(
                  {
                    action: "insert",
                    values: {
                      trainee_id: traineeId,
                      author_id: profile?.id ?? null,
                      author_name: profile?.full_name ?? "Unknown",
                      note,
                    },
                  },
                  {
                    onSuccess: () => {
                      setNote("");
                      toast.success("Coaching note saved");
                    },
                    onError: (err) => toast.error(err.message),
                  },
                );
              }}
            >
              <textarea
                className="input-base min-h-20"
                placeholder="What did you observe? What did you agree?"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <button className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">
                Add note
              </button>
            </form>
            <ul className="mt-4 space-y-3 text-sm">
              {notes.map((n) => (
                <li key={n.id} className="rounded-md border border-border p-3">
                  <div className="text-xs text-muted-foreground">
                    {n.author_name ?? "Team"} · {new Date(n.created_at).toLocaleDateString()}
                  </div>
                  <p className="mt-1">{n.note}</p>
                </li>
              ))}
              {notes.length === 0 && <li className="text-muted-foreground">No notes yet.</li>}
            </ul>
          </div>

          {flags.length > 0 && (
            <div className="panel p-5">
              <h2 className="text-sm font-semibold">EWS flag history</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {flags.map((f) => (
                  <li key={f.id} className="flex items-start justify-between gap-3">
                    <span className="text-muted-foreground">{f.reasons[0]}</span>
                    <RiskBadge level={f.level} score={f.score} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

/** Agent-level view: how the trainee is actually showing up day to day. */
function AgentView({ traineeId }: { traineeId: string }) {
  const { data: checkins = [] } = useMyCheckins(traineeId);
  const { data: pauses = [] } = usePauses(traineeId);
  const { data: reflections = [] } = useLessonReflections(traineeId);
  const { data: queue = [] } = useQueueItems();
  const tasks = queue.filter((q) => q.trainee_id === traineeId);

  return (
    <section className="grid gap-6 lg:grid-cols-3">
      <div className="panel p-5">
        <h2 className="text-sm font-semibold">Energy check-ins</h2>
        {checkins.length === 0 ? (
          <EmptyState message="No check-ins yet." />
        ) : (
          <ul className="mt-3 space-y-2 text-xs">
            {checkins.slice(0, 7).map((c) => {
              const meta = energyMeta(c.energy_level);
              return (
                <li key={c.id} className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">{c.checkin_date}</span>
                  <span className="font-medium">
                    {meta.emoji} {meta.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="panel p-5">
        <h2 className="text-sm font-semibold">Reflections</h2>
        {pauses.length === 0 && reflections.length === 0 ? (
          <EmptyState message="No reflections yet." />
        ) : (
          <ul className="mt-3 space-y-2 text-xs">
            {pauses.slice(0, 4).map((p) => (
              <li key={p.id}>
                <span className="text-muted-foreground">{p.reflection_date}</span>
                <p>{p.skipped ? "Skipped" : (p.focus_text ?? p.commitment_text ?? "—")}</p>
              </li>
            ))}
            {reflections.slice(0, 3).map((r) => (
              <li key={r.id}>
                <span className="text-muted-foreground">{r.lesson_name}</span>
                <p>
                  {r.confidence} · {r.application}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="panel p-5">
        <h2 className="text-sm font-semibold">Tasks on this trainee</h2>
        {tasks.length === 0 ? (
          <EmptyState message="No open tasks." />
        ) : (
          <ul className="mt-3 space-y-2 text-xs">
            {tasks.slice(0, 6).map((t) => (
              <li key={t.id} className="flex items-start justify-between gap-2">
                <span>{t.title}</span>
                <span className="text-muted-foreground">{t.due_date}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
