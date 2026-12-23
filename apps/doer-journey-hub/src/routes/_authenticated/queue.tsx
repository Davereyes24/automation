import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import {
  useMyProfile,
  useQueueItems,
  useTableMutation,
  useTrainees,
  type QueueItem,
} from "@/lib/data";
import { PageHeader, StatCard, EmptyState } from "@/components/stat-card";
import { RiskDot } from "@/components/risk";
import { ITEM_TYPE_LABELS } from "@/lib/domain";
import { BLOCKER_CHECKLIST, queueRank, type ProtocolStep } from "@/lib/ews";

export const Route = createFileRoute("/_authenticated/queue")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Daily Action Queue — Doer GO" },
      {
        name: "description",
        content:
          "A prioritised daily task list per facilitator following the Identify to Reassess action loop.",
      },
      { property: "og:title", content: "Daily Action Queue — Doer GO" },
      {
        property: "og:description",
        content: "Complete, snooze or escalate today's facilitator actions.",
      },
    ],
  }),
  component: QueuePage,
});

function QueuePage() {
  const { data: profile } = useMyProfile();
  const { data: items = [] } = useQueueItems();
  const { data: trainees = [] } = useTrainees();
  const update = useTableMutation("action_queue_items", ["queue"]);
  const createEscalation = useTableMutation("escalations", ["escalations"]);
  const [completing, setCompleting] = useState<QueueItem | null>(null);
  const [documentation, setDocumentation] = useState("");
  const [reassess, setReassess] = useState("");
  const [tab, setTab] = useState<"open" | "snoozed" | "escalated" | "done">("open");

  const isTF = profile?.role === "training_facilitator";
  const mine = isTF && profile ? items.filter((i) => i.assignee_id === profile.id) : items;
  const shown = mine
    .filter((i) => i.status === tab)
    .sort((a, b) => queueRank(a) - queueRank(b) || a.due_date.localeCompare(b.due_date));
  const open = mine.filter((i) => i.status === "open");

  function snooze(item: QueueItem) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    update.mutate(
      {
        action: "update",
        id: item.id,
        values: { status: "snoozed", due_date: tomorrow.toISOString().slice(0, 10) },
      },
      { onSuccess: () => toast.success("Snoozed to tomorrow") },
    );
  }

  function escalate(item: QueueItem) {
    update.mutate(
      { action: "update", id: item.id, values: { status: "escalated", priority: 1 } },
      {
        onSuccess: () => {
          toast.success("Escalated to the Manager");
          if (item.trainee_id) {
            createEscalation.mutate({
              action: "insert",
              values: {
                trainee_id: item.trainee_id,
                cohort_id: item.cohort_id,
                reason: item.detail ?? item.title,
                status: "open",
              },
            });
          }
        },
      },
    );
  }

  function toggleStep(item: QueueItem, step: ProtocolStep) {
    const checklist = (item.checklist ?? []).map((c) =>
      c.step === step.step ? { ...c, done: !c.done } : c,
    );
    update.mutate({ action: "update", id: item.id, values: { checklist } });
  }

  return (
    <>
      <PageHeader
        title="Daily Action Queue"
        subtitle="Auto-generated priorities. Every item follows the action loop: Identify → Reach Out → Support → Document → Reassess."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Open today"
          value={open.length}
          tone={open.length > 8 ? "warning" : "default"}
        />
        <StatCard
          label="Urgent (priority 1)"
          value={open.filter((i) => i.priority === 1).length}
          tone="danger"
        />
        <StatCard
          label="Completed"
          value={mine.filter((i) => i.status === "done").length}
          tone="success"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {(["open", "snoozed", "escalated", "done"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-md border px-3 py-1.5 text-sm capitalize ${
              tab === t
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-card"
            }`}
          >
            {t} ({mine.filter((i) => i.status === t).length})
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <EmptyState message={`Nothing ${tab} right now.`} />
      ) : (
        <div className="space-y-3">
          {shown.map((item) => {
            const trainee = trainees.find((t) => t.id === item.trainee_id);
            return (
              <div key={item.id} className="panel p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <RiskDot level={item.priority === 1 ? "red" : "yellow"} className="mt-1.5" />
                    <div>
                      <div className="font-medium">{item.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {ITEM_TYPE_LABELS[item.item_type] ?? item.item_type} · due {item.due_date}
                        {trainee && (
                          <>
                            {" · "}
                            <Link
                              to="/trainees/$traineeId"
                              params={{ traineeId: trainee.id }}
                              className="text-primary"
                            >
                              open workspace
                            </Link>
                          </>
                        )}
                      </div>
                      {item.detail && (
                        <p className="mt-2 text-sm text-muted-foreground">{item.detail}</p>
                      )}
                      {item.documentation && (
                        <p className="mt-2 rounded-md bg-secondary p-2 text-sm">
                          {item.documentation}
                        </p>
                      )}
                      {item.reassess_date && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Reassess on {item.reassess_date}
                        </p>
                      )}
                    </div>
                  </div>

                  {item.status !== "done" && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
                        onClick={() => {
                          setCompleting(item);
                          setDocumentation("");
                          const d = new Date();
                          d.setDate(d.getDate() + (item.priority === 1 ? 2 : 3));
                          setReassess(d.toISOString().slice(0, 10));
                        }}
                      >
                        Complete
                      </button>
                      <button
                        className="rounded-md border border-input px-3 py-1.5 text-sm"
                        onClick={() => snooze(item)}
                      >
                        Snooze
                      </button>
                      <button
                        className="rounded-md border border-danger/40 px-3 py-1.5 text-sm text-danger"
                        onClick={() => escalate(item)}
                      >
                        Escalate
                      </button>
                    </div>
                  )}
                </div>

                {(item.checklist?.length ?? 0) > 0 && (
                  <div className="mt-3 rounded-md border border-border bg-secondary p-3">
                    <div className="stat-label">
                      {item.protocol ?? "Protocol"}
                      {item.level && item.days_at_level > 0
                        ? ` · ${item.days_at_level} day${item.days_at_level === 1 ? "" : "s"} at ${item.level}`
                        : ""}
                    </div>
                    <ul className="mt-2 space-y-1 text-sm">
                      {item.checklist.map((c) => (
                        <li key={c.step}>
                          <label className="flex items-start gap-2">
                            <input
                              type="checkbox"
                              className="mt-1"
                              checked={c.done}
                              disabled={item.status === "done"}
                              onChange={() => toggleStep(item, c)}
                            />
                            <span className={c.done ? "text-muted-foreground line-through" : ""}>
                              {c.label}
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {completing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
          <div className="panel w-full max-w-md p-5">
            <h2 className="font-semibold">Document & reassess</h2>
            <p className="mt-1 text-sm text-muted-foreground">{completing.title}</p>
            <div className="mt-4 rounded-md border border-border bg-secondary p-3 text-xs">
              <div className="stat-label">Blocker check — cover all four</div>
              <ul className="mt-1 space-y-0.5">
                {BLOCKER_CHECKLIST.map((b) => (
                  <li key={b}>• {b}</li>
                ))}
              </ul>
            </div>
            <label className="mt-3 block">
              <span className="stat-label">What happened? (required)</span>
              <textarea
                className="input-base mt-1 min-h-24"
                value={documentation}
                onChange={(e) => setDocumentation(e.target.value)}
                placeholder="Reached out by phone. Trainee committed to catching up modules 3–4 by Friday."
              />
            </label>
            <label className="mt-3 block">
              <span className="stat-label">Reassess date</span>
              <input
                type="date"
                className="input-base mt-1"
                value={reassess}
                onChange={(e) => setReassess(e.target.value)}
              />
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button
                className="rounded-md border border-input px-3 py-2 text-sm"
                onClick={() => setCompleting(null)}
              >
                Cancel
              </button>
              <button
                className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
                onClick={() => {
                  if (!documentation.trim()) {
                    toast.error("Documentation is required to close an action.");
                    return;
                  }
                  if ((completing.checklist ?? []).some((c) => !c.done)) {
                    toast.error("Work through every protocol step before closing this action.");
                    return;
                  }
                  if (!reassess) {
                    toast.error("Set a reassess date before closing this action.");
                    return;
                  }
                  update.mutate(
                    {
                      action: "update",
                      id: completing.id,
                      values: { status: "done", documentation, reassess_date: reassess || null },
                    },
                    {
                      onSuccess: () => {
                        toast.success("Action documented and closed");
                        setCompleting(null);
                      },
                      onError: (err) => toast.error(err.message),
                    },
                  );
                }}
              >
                Save & complete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
