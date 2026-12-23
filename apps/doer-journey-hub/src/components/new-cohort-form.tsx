import { useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { createCohort } from "@/lib/manual-overrides.functions";
import { useProfiles } from "@/lib/data";
import { ROLE_LABELS } from "@/lib/domain";

/** Lets any trainer set up a cohort before its Doers are imported. */
export function NewCohortForm() {
  const { data: profiles = [] } = useProfiles();
  const queryClient = useQueryClient();
  const runCreate = useServerFn(createCohort);
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [facilitatorId, setFacilitatorId] = useState("");
  const [saving, setSaving] = useState(false);
  const facilitators = profiles.filter((p) => p.role === "training_facilitator");
  const otherStaff = profiles.filter(
    (p) => p.role !== "training_facilitator" && p.role in ROLE_LABELS,
  );

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await runCreate({
        data: { name: name.trim(), startDate, facilitatorId: facilitatorId || null },
      });
      toast.success(`Cohort "${name.trim()}" created.`);
      setName("");
      setStartDate("");
      setFacilitatorId("");
      await queryClient.invalidateQueries({ queryKey: ["cohorts"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't create the cohort.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="panel grid gap-3 p-4 sm:grid-cols-[2fr_1fr_1.5fr_auto] sm:items-end">
      <label className="space-y-1 text-sm">
        <span className="stat-label">Cohort name</span>
        <input
          className="input-base w-full"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Doer Cohort 30"
          maxLength={120}
          required
        />
      </label>
      <label className="space-y-1 text-sm">
        <span className="stat-label">Start date</span>
        <input
          type="date"
          className="input-base w-full"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          required
        />
      </label>
      <label className="space-y-1 text-sm">
        <span className="stat-label">Training Facilitator</span>
        <select
          className="input-base w-full"
          value={facilitatorId}
          onChange={(e) => setFacilitatorId(e.target.value)}
        >
          <option value="">Unassigned</option>
          <optgroup label="Training Facilitators">
            {facilitators.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </optgroup>
          {otherStaff.length > 0 && (
            <optgroup label="Other staff">
              {otherStaff.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} · {ROLE_LABELS[p.role] ?? p.role}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>
      <Button type="submit" disabled={saving || !name.trim() || !startDate}>
        {saving ? "Creating…" : "Create cohort"}
      </Button>
    </form>
  );
}
