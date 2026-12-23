import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { assignTrainingPath, unlockTrainingPath } from "@/lib/path-assignment.functions";
import { setStatsExclusion, setTraineeCohort } from "@/lib/manual-overrides.functions";
import { resolveTrainingPath, TRAINING_PATHS } from "@/lib/training-paths";
import {
  useCoachingNotes,
  useCohort,
  useCohorts,
  useLearningProgress,
  useMyProfile,
  useProfiles,
  useQueueItems,
  useTableMutation,
  useTrainee,
} from "@/lib/data";
import {
  energyMeta,
  levelFromXp,
  pulseFor,
  todayIso,
  useLessonReflections,
  useMyCheckins,
  usePauses,
} from "@/lib/learner";
import { relativeDay } from "@/lib/trainer";
import { PageHeader, StatCard, EmptyState } from "@/components/stat-card";
import { ProgressBar, PulseBadge } from "@/components/learner-ui";
import { LearningLabPanel } from "@/components/learning-lab-panel";
import { LearnerActivityPanel } from "@/components/learner-activity-panel";

export const Route = createFileRoute("/_authenticated/learners/$traineeId")({
  head: () => ({
    meta: [
      { title: "Learner profile — Doer GO" },
      {
        name: "description",
        content:
          "One learner's journey: progress, wellbeing, reflections and coaching notes for trainers.",
      },
      { property: "og:title", content: "Learner profile — Doer GO" },
      {
        property: "og:description",
        content: "Everything a trainer needs before a coaching conversation.",
      },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LearnerProfile,
});

const CONFIDENCE_LABEL: Record<string, string> = {
  ready: "Ready to use it",
  practice: "Needs more practice",
  not_confident: "Not confident yet",
};

function LearnerProfile() {
  const { traineeId } = Route.useParams();
  const { data: trainee, isLoading, isError } = useTrainee(traineeId);
  const { data: cohort } = useCohort(trainee?.cohort_id ?? "");
  const { data: profiles = [] } = useProfiles();
  const { data: me } = useMyProfile();
  const { data: checkins = [] } = useMyCheckins(traineeId);
  const { data: pauses = [] } = usePauses(traineeId);
  const { data: reflections = [] } = useLessonReflections(traineeId);
  const { data: learning = [] } = useLearningProgress(traineeId);
  const { data: notes = [] } = useCoachingNotes(traineeId);
  const { data: queue = [] } = useQueueItems();

  const addNote = useTableMutation("coaching_notes", ["coaching-notes"]);
  const addQueueItem = useTableMutation("action_queue_items", ["queue"]);
  const updateQueueItem = useTableMutation("action_queue_items", ["queue"]);
  const [note, setNote] = useState("");
  const queryClient = useQueryClient();
  const runAssignPath = useServerFn(assignTrainingPath);
  const runUnlockPath = useServerFn(unlockTrainingPath);
  const [programme, setProgramme] = useState<string>("");
  const [subChoice, setSubChoice] = useState<string>("");
  const [obTrack, setObTrack] = useState<string>("OB-FT-VMA");
  const { data: allCohorts = [] } = useCohorts();
  const [pathSaving, setPathSaving] = useState(false);
  const runSetCohort = useServerFn(setTraineeCohort);
  const runSetExclusion = useServerFn(setStatsExclusion);
  const [overrideSaving, setOverrideSaving] = useState(false);
  const [excludeReason, setExcludeReason] = useState("");

  if (isError)
    return <EmptyState message="We couldn't load this learner's profile. Please try again." />;
  if (isLoading || !trainee) return <EmptyState message="Loading learner…" />;

  const learner = trainee as typeof trainee & {
    xp?: number;
    journey?: string;
    journey_step?: string | null;
    photo_url?: string | null;
    preferred_name?: string | null;
  };
  const pulse = pulseFor(trainee.risk_level);
  const facilitator = profiles.find((p) => p.id === cohort?.facilitator_id);
  const lastCheckin = checkins[0];
  const lastPause = pauses.find((p) => !p.skipped);
  const todayFocus = pauses.find((p) => p.reflection_date === todayIso() && p.commitment_text);
  const lastLesson = reflections[0];
  const avgProgress = learning.length
    ? Math.round(learning.reduce((s, l) => s + l.completion_pct, 0) / learning.length)
    : 0;
  const currentModule = [...learning].sort((a, b) => a.completion_pct - b.completion_pct)[0];
  const openFollowUp = queue.find((q) => q.trainee_id === traineeId && q.status === "open");
  const { level } = levelFromXp(learner.xp ?? 0);
  const currentPath = resolveTrainingPath(learner);
  const locked = Boolean((learner as { assignment_locked?: boolean }).assignment_locked);
  const excluded = Boolean(trainee.excluded_from_stats);

  const pathKey = programme === "OB" ? obTrack : programme;
  const pathReady = Boolean(programme) && (programme === "RF" || programme === "DU" || Boolean(subChoice));

  async function savePath() {
    if (!pathReady) return;
    setPathSaving(true);
    try {
      const result = await runAssignPath({
        data: {
          traineeId,
          pathKey: pathKey as "DU",
          ...(programme === "OB" ? { cohortId: subChoice } : {}),
          ...(programme === "RM" ? { rematchPath: subChoice as "A" } : {}),
        },
      });
      toast.success(`Training path set to ${result.label}${programme === "RM" ? ` · Path ${subChoice}` : ""}. Automatic sync won't override it.`);
      setProgramme("");
      setSubChoice("");
      await queryClient.invalidateQueries({ queryKey: ["trainee", traineeId] });
      await queryClient.invalidateQueries({ queryKey: ["trainees"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save the training path.");
    } finally {
      setPathSaving(false);
    }
  }

  async function moveCohort(cohortId: string) {
    if (!cohortId || cohortId === trainee!.cohort_id) return;
    setOverrideSaving(true);
    try {
      await runSetCohort({ data: { traineeId, cohortId } });
      const name = allCohorts.find((c) => c.id === cohortId)?.name ?? "the new cohort";
      toast.success(`Moved to ${name}. Automatic sync won't override it.`);
      await queryClient.invalidateQueries();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't change the cohort.");
    } finally {
      setOverrideSaving(false);
    }
  }

  async function toggleExclusion(next: boolean) {
    setOverrideSaving(true);
    try {
      const result = await runSetExclusion({
        data: { traineeId, excluded: next, reason: excludeReason || undefined },
      });
      const touched =
        result.flags || result.items
          ? ` ${next ? "Closed" : "Reopened"} ${result.flags} EWS flag(s) and ${result.items} queue item(s).`
          : "";
      toast.success(`${next ? "Excluded from cohort stats." : "Counted in cohort stats again."}${touched}`);
      setExcludeReason("");
      // Every cohort-wide query depends on who is counted, so refresh them all.
      await queryClient.invalidateQueries();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't update stats status.");
    } finally {
      setOverrideSaving(false);
    }
  }

  async function unlockPath() {
    setPathSaving(true);
    try {
      await runUnlockPath({ data: { traineeId } });
      toast.success("Assignment unlocked — automatic sync can manage this path again.");
      await queryClient.invalidateQueries({ queryKey: ["trainee", traineeId] });
      await queryClient.invalidateQueries({ queryKey: ["trainees"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't unlock the assignment.");
    } finally {
      setPathSaving(false);
    }
  }

  function saveNote() {
    if (!note.trim()) return;
    addNote.mutate(
      {
        action: "insert",
        values: {
          trainee_id: traineeId,
          author_name: me?.full_name ?? "Trainer",
          note: note.trim(),
        },
      },
      {
        onSuccess: () => {
          setNote("");
          toast.success("Coaching note added.");
        },
        onError: (e: Error) => toast.error(e.message),
      },
    );
  }

  function sendEncouragement() {
    addNote.mutate(
      {
        action: "insert",
        values: {
          trainee_id: traineeId,
          author_name: me?.full_name ?? "Trainer",
          note: `Sent encouragement: "You're doing great — keep going. I'm here if you need anything."`,
        },
      },
      {
        onSuccess: () => toast.success("Encouragement sent."),
        onError: (e: Error) => toast.error(e.message),
      },
    );
  }

  function scheduleCheckIn() {
    const due = new Date();
    due.setDate(due.getDate() + 3);
    addQueueItem.mutate(
      {
        action: "insert",
        values: {
          trainee_id: traineeId,
          cohort_id: trainee!.cohort_id,
          assignee_id: me?.id ?? null,
          item_type: "check_in",
          title: `Check-in with ${trainee!.full_name}`,
          priority: 2,
          status: "open",
          due_date: due.toISOString().slice(0, 10),
        },
      },
      {
        onSuccess: () => toast.success("Check-in scheduled for three days from now."),
        onError: (e: Error) => toast.error(e.message),
      },
    );
  }

  function completeFollowUp() {
    if (!openFollowUp) {
      toast.info("No open follow-up for this learner.");
      return;
    }
    updateQueueItem.mutate(
      { action: "update", id: openFollowUp.id, values: { status: "done" } },
      {
        onSuccess: () => toast.success("Follow-up marked complete."),
        onError: (e: Error) => toast.error(e.message),
      },
    );
  }

  return (
    <>
      <Link
        to="/learners"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground"
      >
        <ArrowLeft className="size-4" /> Back to my learners
      </Link>

      <PageHeader
        title={trainee.full_name}
        subtitle={`${cohort?.name ?? "Cohort"} · Trainer: ${facilitator?.full_name ?? "Unassigned"} · ${
          currentModule?.module_name ?? "No learning path yet"
        }`}
        actions={<PulseBadge pulse={pulse} />}
      />

      {todayFocus?.commitment_text && (
        <div className="panel border-primary/40 p-4">
          <div className="stat-label">Today&apos;s focus</div>
          <p className="mt-1 text-sm font-medium">“{todayFocus.commitment_text}”</p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Last energy check"
          value={lastCheckin ? energyMeta(lastCheckin.energy_level).emoji : "—"}
          hint={
            lastCheckin
              ? `${energyMeta(lastCheckin.energy_level).label} · ${relativeDay(lastCheckin.checkin_date)}`
              : "No check-ins yet"
          }
        />
        <StatCard
          label="Last reflection"
          value={lastPause ? relativeDay(lastPause.reflection_date) : "—"}
          hint={lastPause?.focus_text ?? "No reflections yet"}
        />
        <StatCard
          label="Last lesson"
          value={lastLesson ? relativeDay(lastLesson.created_at) : "—"}
          hint={lastLesson?.lesson_name ?? "No lessons completed yet"}
        />
        <StatCard label="Level" value={level} hint={`${learner.xp ?? 0} XP earned`} />
      </div>

      <LearnerActivityPanel traineeId={traineeId} lastSeen={(learner as { last_seen_at?: string | null }).last_seen_at} />

      <LearningLabPanel traineeId={traineeId} title="Learning Lab courses & attendance" />


      <section className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="panel p-5">
            <h2 className="text-sm font-semibold">Learning progress</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {currentModule
                ? `Current module: ${currentModule.module_name}`
                : "No modules assigned yet."}
            </p>
            <div className="mt-3">
              <ProgressBar value={avgProgress} />
            </div>
            <div className="mt-2 text-xs text-muted-foreground">
              {avgProgress}% overall
              {lastLesson
                ? ` · Latest confidence: ${CONFIDENCE_LABEL[lastLesson.confidence] ?? lastLesson.confidence}`
                : ""}
            </div>
            {learning.length > 0 && (
              <ul className="mt-4 divide-y divide-border">
                {learning.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="truncate">{l.module_name}</span>
                    <span className="tabular-nums text-muted-foreground">{l.completion_pct}%</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="panel p-5">
            <h2 className="text-sm font-semibold">Reflection history</h2>
            {pauses.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                No reflections have been submitted yet.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {pauses.slice(0, 8).map((p) => {
                  const energy = (p as { energy_level?: string | null }).energy_level;
                  return (
                    <li key={p.id} className="py-3">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{p.reflection_date}</span>
                        {energy && (
                          <span>
                            · {energyMeta(energy).emoji} {energyMeta(energy).label}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm">
                        {p.focus_text || p.commitment_text || "Reflection submitted."}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="panel p-5">
            <h2 className="text-sm font-semibold">Lesson reflections</h2>
            {reflections.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No lesson reflections yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {reflections.slice(0, 6).map((r) => (
                  <li key={r.id} className="py-3">
                    <div className="text-xs text-muted-foreground">
                      {r.created_at.slice(0, 10)} · {r.lesson_name}
                    </div>
                    <p className="mt-1 text-sm">{r.application}</p>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {CONFIDENCE_LABEL[r.confidence] ?? r.confidence}
                      {r.support_need ? ` · Support: ${r.support_need}` : ""}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="panel p-5">
            <h2 className="text-sm font-semibold">Coaching notes</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Private to trainers and administrators.
            </p>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="What did you discuss, and what happens next?"
              className="input-base mt-3 w-full"
            />
            <button
              className="mt-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
              onClick={saveNote}
              disabled={addNote.isPending || !note.trim()}
            >
              Add coaching note
            </button>
            {notes.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                No coaching notes have been added yet.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-border">
                {notes.map((n) => (
                  <li key={n.id} className="py-3">
                    <div className="text-xs text-muted-foreground">
                      {n.created_at.slice(0, 10)} · {n.author_name ?? "Trainer"}
                    </div>
                    <p className="mt-1 text-sm">{n.note}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="panel space-y-3 p-5">
            <h2 className="text-sm font-semibold">Cohort &amp; stats</h2>
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">Cohort (manual override)</span>
              <select
                value={trainee.cohort_id}
                onChange={(e) => moveCohort(e.target.value)}
                disabled={overrideSaving}
                className="input-base w-full"
                aria-label="Cohort"
              >
                {allCohorts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            {excluded ? (
              <div className="space-y-2 rounded-md border border-border bg-muted/40 p-3 text-xs">
                <p>
                  <span className="font-medium text-foreground">Excluded from cohort stats</span>
                  {trainee.excluded_reason ? ` — ${trainee.excluded_reason}` : ""}
                  {trainee.excluded_at ? ` · since ${trainee.excluded_at.slice(0, 10)}` : ""}
                </p>
                <p className="text-muted-foreground">
                  Not counted in cohort attendance, progress, EWS or the leaderboard. Their open EWS
                  flags and queue items were closed; including them again reopens those.
                </p>
                <button
                  className="w-full rounded-md border border-border px-3 py-2 text-sm hover:bg-muted/50 disabled:opacity-60"
                  onClick={() => toggleExclusion(false)}
                  disabled={overrideSaving}
                >
                  Include in stats again
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <input
                  value={excludeReason}
                  onChange={(e) => setExcludeReason(e.target.value)}
                  placeholder="Reason (default: Learning Lab access suspended)"
                  className="input-base w-full"
                  aria-label="Reason for excluding from stats"
                  maxLength={300}
                />
                <button
                  className="w-full rounded-md border border-border px-3 py-2 text-sm hover:bg-muted/50 disabled:opacity-60"
                  onClick={() => toggleExclusion(true)}
                  disabled={overrideSaving}
                >
                  Exclude from cohort stats
                </button>
              </div>
            )}
          </div>

          <div className="panel space-y-3 p-5">
            <h2 className="text-sm font-semibold">Training path</h2>
            <p className="text-xs text-muted-foreground">
              Currently on <span className="font-medium text-foreground">{currentPath.label}</span> — {currentPath.description}
              {locked ? " · locked (trainer-assigned)" : " · managed automatically"}.
            </p>
            <select
              value={programme}
              onChange={(e) => {
                setProgramme(e.target.value);
                setSubChoice("");
                setObTrack("OB-FT-VMA");
              }}
              className="input-base w-full"
              aria-label="Programme"
            >
              <option value="">Choose a programme…</option>
              <option value="RF">Refresher</option>
              <option value="DU">Doer's University</option>
              <option value="RM">Rematch</option>
              <option value="OB">Onboarding</option>
            </select>
            {programme === "OB" && (
              <>
                <select value={subChoice} onChange={(e) => setSubChoice(e.target.value)} className="input-base w-full" aria-label="Cohort">
                  <option value="">Choose a cohort…</option>
                  {allCohorts.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <select value={obTrack} onChange={(e) => setObTrack(e.target.value)} className="input-base w-full" aria-label="Onboarding track">
                  {(["OB-FT-VMA", "OB-FT-EC", "OB-PT-VMA", "OB-PT-EC"] as const).map((key) => (
                    <option key={key} value={key}>{TRAINING_PATHS[key].label}</option>
                  ))}
                </select>
              </>
            )}
            {programme === "RM" && (
              <select value={subChoice} onChange={(e) => setSubChoice(e.target.value)} className="input-base w-full" aria-label="Rematch path">
                <option value="">Choose a path…</option>
                <option value="A">Path A — Founder research (2 days)</option>
                <option value="B">Path B — Skills track (2 days)</option>
                <option value="C">Path C — Extended (3 days)</option>
              </select>
            )}
            <button
              className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"
              onClick={savePath}
              disabled={pathSaving || !pathReady}
            >
              {pathSaving ? "Saving…" : "Assign path"}
            </button>
            {locked && (
              <button
                className="w-full rounded-md border border-border px-3 py-2 text-sm hover:bg-muted/50 disabled:opacity-60"
                onClick={unlockPath}
                disabled={pathSaving}
              >
                Unlock — let automatic sync manage
              </button>
            )}
          </div>

          <div className="panel space-y-2 p-5">
            <h2 className="text-sm font-semibold">Quick actions</h2>
            <button
              className="w-full rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-muted/50"
              onClick={sendEncouragement}
            >
              Send encouragement
            </button>
            <button
              className="w-full rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-muted/50"
              onClick={scheduleCheckIn}
            >
              Schedule check-in
            </button>
            <button
              className="w-full rounded-md border border-border px-3 py-2 text-left text-sm hover:bg-muted/50"
              onClick={completeFollowUp}
            >
              Mark follow-up complete
            </button>
            <Link
              to="/trainees/$traineeId"
              params={{ traineeId }}
              className="block px-3 py-2 text-sm font-medium text-primary"
            >
              Open full operations record →
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
