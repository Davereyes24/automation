import { useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { setCohortFacilitator } from "@/lib/manual-overrides.functions";
import { effectiveCohortDay, useCohorts, useProfiles, useTrainees } from "@/lib/data";
import { ROLE_LABELS } from "@/lib/domain";

/** Every cohort with an editable Training Facilitator. Any trainer can use it. */
export function CohortFacilitatorTable() {
  const { data: cohorts = [] } = useCohorts();
  const { data: trainees = [] } = useTrainees();
  const { data: profiles = [] } = useProfiles();
  const queryClient = useQueryClient();
  const runSetFacilitator = useServerFn(setCohortFacilitator);
  const [savingCohortId, setSavingCohortId] = useState<string | null>(null);
  const facilitators = profiles.filter((p) => p.role === "training_facilitator");
  const otherStaff = profiles.filter(
    (p) => p.role !== "training_facilitator" && p.role in ROLE_LABELS,
  );

  async function assignFacilitator(cohortId: string, facilitatorId: string | null) {
    setSavingCohortId(cohortId);
    try {
      await runSetFacilitator({ data: { cohortId, facilitatorId } });
      const name = profiles.find((p) => p.id === facilitatorId)?.full_name;
      toast.success(name ? `Cohort assigned to ${name}.` : "Cohort facilitator cleared.");
      await queryClient.invalidateQueries({ queryKey: ["cohorts"] });
      await queryClient.invalidateQueries({ queryKey: ["cohort", cohortId] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't update the facilitator.");
    } finally {
      setSavingCohortId(null);
    }
  }

  return (
    <div className="panel overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-secondary text-left">
          <tr className="stat-label">
            <th className="px-4 py-2">Cohort</th>
            <th className="px-4 py-2">Day</th>
            <th className="px-4 py-2">Trainees</th>
            <th className="px-4 py-2">Facilitator</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {cohorts.map((c) => (
            <tr key={c.id}>
              <td className="px-4 py-2">{c.name}</td>
              <td className="px-4 py-2 tabular-nums">{effectiveCohortDay(c)}/20</td>
              <td className="px-4 py-2 tabular-nums">
                {trainees.filter((t) => t.cohort_id === c.id).length}
              </td>
              <td className="px-4 py-2">
                <select
                  className="input-base w-full min-w-40"
                  aria-label={`Training Facilitator for ${c.name}`}
                  value={c.facilitator_id ?? ""}
                  disabled={savingCohortId === c.id}
                  onChange={(e) => assignFacilitator(c.id, e.target.value || null)}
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
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
