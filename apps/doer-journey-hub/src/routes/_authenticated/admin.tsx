import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { CohortFacilitatorTable } from "@/components/cohort-facilitator-table";
import { supabase } from "@/integrations/supabase/client";
import {
  useEwsRules,
  useEwsSettings,
  useProfiles,
  useRecalculate,
  useTableMutation,
  useTrainees,
} from "@/lib/data";
import { PageHeader, EmptyState } from "@/components/stat-card";
import { ROLE_LABELS } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { AttendanceFormSettings } from "@/components/attendance-form-card";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "System settings — Doer GO" },
      {
        name: "description",
        content:
          "Configure Early Warning thresholds and weights, review the team roster and import attendance data.",
      },
      { property: "og:title", content: "System settings — Doer GO" },
      {
        property: "og:description",
        content: "Tune risk rules without a rebuild — thresholds live in a config table.",
      },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { data: rules = [] } = useEwsRules();
  const { data: profiles = [] } = useProfiles();
  const { data: trainees = [] } = useTrainees();
  const { data: settings } = useEwsSettings();
  const updateRule = useTableMutation("ews_rules", ["ews-rules"]);
  const updateSettings = useTableMutation("ews_settings", ["ews-settings"]);
  const recalc = useRecalculate();
  const [tab, setTab] = useState<"rules" | "team" | "import">("rules");
  const [importing, setImporting] = useState(false);
  async function handleCsv(file: File) {
    setImporting(true);
    try {
      const text = await file.text();
      const [header, ...lines] = text.trim().split(/\r?\n/);
      const cols = header!.split(",").map((c) => c.trim().toLowerCase());
      const need = ["trainee_email", "day_number", "status", "zoom_minutes"];
      if (!need.every((n) => cols.includes(n))) {
        throw new Error(`CSV needs columns: ${need.join(", ")}`);
      }
      const rows = lines.map((line) => {
        const parts = line.split(",");
        const get = (k: string) => parts[cols.indexOf(k)]?.trim() ?? "";
        const trainee = trainees.find(
          (t) => t.email?.toLowerCase() === get("trainee_email").toLowerCase(),
        );
        if (!trainee) throw new Error(`Unknown trainee: ${get("trainee_email")}`);
        return {
          trainee_id: trainee.id,
          cohort_id: trainee.cohort_id,
          day_number: Number(get("day_number")),
          status: get("status") || "present",
          zoom_minutes: Number(get("zoom_minutes") || 0),
        };
      });
      const { error } = await supabase
        .from("attendance_records")
        .upsert(rows as never, { onConflict: "trainee_id,day_number" });
      if (error) throw new Error(error.message);
      toast.success(`Imported ${rows.length} attendance records`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  const groupedRules = Array.from(
    rules.reduce((map, r) => {
      const list = map.get(r.signal) ?? [];
      list.push(r);
      map.set(r.signal, list);
      return map;
    }, new Map<string, typeof rules>()),
  );

  return (
    <>
      <PageHeader
        title="System settings"
        subtitle="Review the fixed workbook EWS framework, escalation timing, team access, and attendance imports."
      />

      <AttendanceFormSettings />


      <div className="flex flex-wrap gap-2">
        {(
          [
            ["rules", "EWS rules"],
            ["team", "Team & cohorts"],
            ["import", "Data import"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-md border px-3 py-1.5 text-sm ${
              tab === key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-card"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "rules" && (
        <div className="space-y-5">
          <div className="panel space-y-3 p-5">
            <h2 className="text-sm font-semibold">Workbook EWS framework &amp; escalation</h2>
            <p className="text-sm text-muted-foreground">
              Health scores use fixed Green 90–100, Amber 85–89.99, and Red below 85 thresholds.
              Compliance weighs 35%, Task Delivery 40%, and Evaluation 25%; trainers retain the final decision.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["escalation_days", "Escalate red after (days)"],
                  ["red_no_improvement_days", "Escalate no-improvement after (days)"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="block">
                  <span className="stat-label">{label}</span>
                  <input
                    type="number"
                    className="input-base mt-1"
                    defaultValue={settings?.[key] ?? 0}
                    onBlur={(e) =>
                      updateSettings.mutate(
                        {
                          action: "update",
                          id: settings?.id ?? "",
                          values: { [key]: Number(e.target.value) },
                        },
                        { onSuccess: () => toast.success("Setting saved") },
                      )
                    }
                  />
                </label>
              ))}
            </div>
            <Button
              disabled={recalc.isPending}
              onClick={() =>
                recalc.mutate(undefined, {
                  onSuccess: (r) => toast.success(`Recalculated ${r.evaluated} trainees`),
                  onError: (err) => toast.error(err.message),
                })
              }
            >
              {recalc.isPending ? "Recalculating…" : "Apply to all trainees now"}
            </Button>
          </div>

          <div className="panel p-5">
            <h2 className="text-sm font-semibold">Legacy signal reference</h2>
            <p className="mt-1 text-sm text-muted-foreground">These historical rules remain visible as evidence references. They no longer change the weighted health score.</p>
          </div>
          {rules.length === 0 && <EmptyState message="No legacy signal references." />}
          {groupedRules.map(([signal, group]) => (
            <div key={signal} className="space-y-2">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold">{group[0]!.signal_label}</h3>
                <span className="text-xs text-muted-foreground">
                  Historical signal group
                </span>
              </div>
              {group.map((r) => (
                <div
                  key={r.id}
                  className="panel p-4"
                >
                  <div>
                    <div className="font-medium">{r.label}</div>
                    <div className="text-xs text-muted-foreground">{r.description}</div>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {tab === "team" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="panel overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-secondary text-left">
                <tr className="stat-label">
                  <th className="px-4 py-2">Team member</th>
                  <th className="px-4 py-2">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {profiles.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2">
                      {p.full_name}
                      <div className="text-xs text-muted-foreground">{p.email}</div>
                    </td>
                    <td className="px-4 py-2 text-muted-foreground">
                      {ROLE_LABELS[p.role] ?? p.role}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <CohortFacilitatorTable />
        </div>
      )}


      {tab === "import" && (
        <div className="panel max-w-xl space-y-3 p-5">
          <h2 className="text-sm font-semibold">Import attendance from CSV</h2>
          <p className="text-sm text-muted-foreground">
            Until Zoom and Learning Lab sync arrive, facilitators can bulk-load attendance. Required
            columns:
            <span className="font-mono text-xs">
              {" "}
              trainee_email, day_number, status, zoom_minutes
            </span>
            . Existing rows for the same trainee and day are updated.
          </p>
          <input
            type="file"
            accept=".csv"
            disabled={importing}
            className="input-base"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleCsv(file);
            }}
          />
          {importing && <p className="text-sm text-muted-foreground">Importing…</p>}
        </div>
      )}
    </>
  );
}
