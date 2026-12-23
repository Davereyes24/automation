import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import {
  useCohorts,
  useEwsFlags,
  useInterventions,
  useMyProfile,
  useProfiles,
  useTableMutation,
  useTrainees,
} from "@/lib/data";
import { PageHeader, StatCard, EmptyState } from "@/components/stat-card";

export const Route = createFileRoute("/_authenticated/interventions")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Intervention Center — Doer GO" },
      {
        name: "description",
        content:
          "Log coaching sessions, follow-ups, escalations and recovery plans, and track their outcomes.",
      },
      { property: "og:title", content: "Intervention Center — Doer GO" },
      {
        property: "og:description",
        content: "Every intervention linked to a trainee and their risk flag.",
      },
    ],
  }),
  component: InterventionCenter,
});

const TYPES = [
  { value: "coaching_session", label: "Coaching session" },
  { value: "follow_up", label: "Follow-up" },
  { value: "escalation", label: "Escalation" },
  { value: "recovery_plan", label: "Recovery plan" },
];

function InterventionCenter() {
  const { data: profile } = useMyProfile();
  const { data: interventions = [] } = useInterventions();
  const { data: trainees = [] } = useTrainees();
  const { data: cohorts = [] } = useCohorts();
  const { data: profiles = [] } = useProfiles();
  const { data: flags = [] } = useEwsFlags();
  const save = useTableMutation("interventions", ["interventions"]);

  const [open, setOpen] = useState(false);
  const [traineeId, setTraineeId] = useState("");
  const [type, setType] = useState("coaching_session");
  const [summary, setSummary] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const shown = interventions.filter((i) => statusFilter === "all" || i.status === statusFilter);

  return (
    <>
      <PageHeader
        title="Intervention Center"
        subtitle="Coaching sessions, follow-ups, escalations and recovery plans — linked to trainees and their risk flags."
        actions={
          <button
            className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
            onClick={() => setOpen(true)}
          >
            Log intervention
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Ongoing"
          value={interventions.filter((i) => i.status === "ongoing").length}
          tone="warning"
        />
        <StatCard
          label="Resolved"
          value={interventions.filter((i) => i.status === "resolved").length}
          tone="success"
        />
        <StatCard
          label="Escalated"
          value={interventions.filter((i) => i.status === "escalated").length}
          tone="danger"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {["all", "ongoing", "resolved", "escalated"].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`rounded-md border px-3 py-1.5 text-sm capitalize ${
              statusFilter === s
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-card"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <EmptyState message="No interventions logged yet." />
      ) : (
        <div className="panel overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-secondary text-left">
              <tr className="stat-label">
                <th className="px-4 py-2">Trainee</th>
                <th className="px-4 py-2">Type</th>
                <th className="px-4 py-2">Summary</th>
                <th className="px-4 py-2">Owner</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((i) => {
                const t = trainees.find((x) => x.id === i.trainee_id);
                const owner = profiles.find((p) => p.id === i.facilitator_id);
                const flag = flags.find((f) => f.trainee_id === i.trainee_id);
                return (
                  <tr key={i.id} className="align-top">
                    <td className="px-4 py-3">
                      {t ? (
                        <Link
                          to="/trainees/$traineeId"
                          params={{ traineeId: t.id }}
                          className="font-medium text-primary"
                        >
                          {t.full_name}
                        </Link>
                      ) : (
                        "—"
                      )}
                      <div className="text-xs text-muted-foreground">
                        {cohorts.find((c) => c.id === t?.cohort_id)?.name}
                        {flag ? ` · flag ${flag.level}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3 capitalize">
                      {i.intervention_type.replace("_", " ")}
                    </td>
                    <td className="max-w-sm px-4 py-3 text-muted-foreground">{i.summary}</td>
                    <td className="px-4 py-3">{owner?.full_name ?? "—"}</td>
                    <td className="px-4 py-3">
                      <select
                        className="input-base py-1 text-xs"
                        value={i.status}
                        onChange={(e) =>
                          save.mutate(
                            { action: "update", id: i.id, values: { status: e.target.value } },
                            { onSuccess: () => toast.success("Outcome updated") },
                          )
                        }
                      >
                        <option value="ongoing">ongoing</option>
                        <option value="resolved">resolved</option>
                        <option value="escalated">escalated</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{i.outcome ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4">
          <div className="panel w-full max-w-md p-5">
            <h2 className="font-semibold">Log an intervention</h2>
            <label className="mt-4 block">
              <span className="stat-label">Trainee</span>
              <select
                className="input-base mt-1"
                value={traineeId}
                onChange={(e) => setTraineeId(e.target.value)}
              >
                <option value="">Select a trainee…</option>
                {trainees.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-3 block">
              <span className="stat-label">Type</span>
              <select
                className="input-base mt-1"
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                {TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-3 block">
              <span className="stat-label">Summary</span>
              <textarea
                className="input-base mt-1 min-h-24"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="What was discussed and agreed?"
              />
            </label>
            <label className="mt-3 block">
              <span className="stat-label">Follow-up date</span>
              <input
                type="date"
                className="input-base mt-1"
                value={followUp}
                onChange={(e) => setFollowUp(e.target.value)}
              />
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <button
                className="rounded-md border border-input px-3 py-2 text-sm"
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>
              <button
                className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
                onClick={() => {
                  if (!traineeId || !summary.trim()) {
                    toast.error("Pick a trainee and add a summary.");
                    return;
                  }
                  const flag = flags.find((f) => f.trainee_id === traineeId);
                  save.mutate(
                    {
                      action: "insert",
                      values: {
                        trainee_id: traineeId,
                        facilitator_id: profile?.id ?? null,
                        ews_flag_id: flag?.id ?? null,
                        intervention_type: type,
                        summary,
                        follow_up_date: followUp || null,
                      },
                    },
                    {
                      onSuccess: () => {
                        toast.success("Intervention logged");
                        setOpen(false);
                        setSummary("");
                        setTraineeId("");
                        setFollowUp("");
                      },
                      onError: (err) => toast.error(err.message),
                    },
                  );
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
