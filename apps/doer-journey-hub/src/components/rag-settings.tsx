import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Settings2, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useProgressionLevels, useRagThresholds } from "@/lib/progression";
import { Button } from "@/components/ui/button";

/** Staff-editable RAG ranges per journey/day plus the level ladder. */
export function RagSettings() {
  const { data: thresholds = [] } = useRagThresholds();
  const { data: levels = [] } = useProgressionLevels();
  const qc = useQueryClient();

  const [journey, setJourney] = useState("*");
  const [day, setDay] = useState("");
  const [redBelow, setRedBelow] = useState(30);
  const [amberMax, setAmberMax] = useState(50);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("rag_thresholds").upsert(
        {
          journey: journey.trim() || "*",
          day_number: day.trim() ? Number(day) : null,
          red_below: redBelow,
          amber_max: amberMax,
          active: true,
        } as never,
        { onConflict: "journey,day_number" },
      );
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["rag-thresholds"] });
      toast.success("Threshold saved");
    },
    onError: (err) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("rag_thresholds").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["rag-thresholds"] });
      toast.success("Threshold removed");
    },
    onError: (err) => toast.error(err.message),
  });

  const updateLevel = useMutation({
    mutationFn: async (input: { level: number; xp_threshold: number; name: string }) => {
      const { error } = await supabase
        .from("progression_levels")
        .update({ xp_threshold: input.xp_threshold, name: input.name } as never)
        .eq("level", input.level);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["progression-levels"] });
      toast.success("Level updated");
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <section className="card-soft space-y-5 p-5">
      <div className="flex items-center gap-2">
        <Settings2 className="size-4 text-primary" />
        <h2 className="font-display text-lg font-bold">Scoring configuration</h2>
      </div>

      <div>
        <p className="stat-label">Daily XP ranges (red / amber)</p>
        <ul className="mt-2 divide-y divide-border">
          {thresholds.map((t) => (
            <li key={t.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="w-24 font-semibold">
                {t.journey === "*" ? "All journeys" : t.journey}
              </span>
              <span className="w-20 text-muted-foreground">
                {t.day_number == null ? "All days" : `Day ${t.day_number}`}
              </span>
              <span className="flex-1">
                Red under {t.red_below} · Amber {t.red_below}–{t.amber_max} · Green{" "}
                {t.amber_max + 1}+
              </span>
              {!(t.journey === "*" && t.day_number == null) && (
                <button
                  onClick={() => remove.mutate(t.id)}
                  className="text-muted-foreground hover:text-danger"
                  aria-label="Remove threshold"
                >
                  <Trash2 className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>

        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-xs">
            <span className="stat-label">Journey</span>
            <select
              className="input-base mt-1 w-32"
              value={journey}
              onChange={(e) => setJourney(e.target.value)}
            >
              <option value="*">All</option>
              <option value="onboarding">onboarding</option>
              <option value="doers_university">doers_university</option>
              <option value="rematch">rematch</option>
              <option value="refresher">refresher</option>
            </select>
          </label>
          <label className="text-xs">
            <span className="stat-label">Day (blank = all)</span>
            <input
              className="input-base mt-1 w-24"
              value={day}
              onChange={(e) => setDay(e.target.value.replace(/\D/g, ""))}
              placeholder="—"
            />
          </label>
          <label className="text-xs">
            <span className="stat-label">Red below</span>
            <input
              type="number"
              className="input-base mt-1 w-24"
              value={redBelow}
              onChange={(e) => setRedBelow(Number(e.target.value))}
            />
          </label>
          <label className="text-xs">
            <span className="stat-label">Amber up to</span>
            <input
              type="number"
              className="input-base mt-1 w-24"
              value={amberMax}
              onChange={(e) => setAmberMax(Number(e.target.value))}
            />
          </label>
          <Button size="sm" onClick={() => save.mutate()} disabled={save.isPending}>
            Save range
          </Button>
        </div>
      </div>

      <div>
        <p className="stat-label">Level ladder</p>
        <ul className="mt-2 space-y-2">
          {levels.map((l) => (
            <LevelRow
              key={l.level}
              level={l.level}
              name={l.name}
              xp={l.xp_threshold}
              onSave={(name, xp) => updateLevel.mutate({ level: l.level, name, xp_threshold: xp })}
            />
          ))}
        </ul>
      </div>
    </section>
  );
}

function LevelRow({
  level,
  name,
  xp,
  onSave,
}: {
  level: number;
  name: string;
  xp: number;
  onSave: (name: string, xp: number) => void;
}) {
  const [n, setN] = useState(name);
  const [x, setX] = useState(xp);
  const dirty = n !== name || x !== xp;
  return (
    <li className="flex flex-wrap items-center gap-2 text-sm">
      <span className="w-16 font-semibold">Level {level}</span>
      <input className="input-base w-48" value={n} onChange={(e) => setN(e.target.value)} />
      <input
        type="number"
        className="input-base w-28"
        value={x}
        onChange={(e) => setX(Number(e.target.value))}
      />
      <span className="text-xs text-muted-foreground">XP needed</span>
      <Button size="sm" variant="outline" disabled={!dirty} onClick={() => onSave(n, x)}>
        Save
      </Button>
    </li>
  );
}
