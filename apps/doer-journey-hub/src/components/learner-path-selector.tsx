import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button, Label } from "@/design-system/cozy-code-library-0dea18";
import { selectMyLearningPath } from "@/lib/learner-path.functions";
import { type LearnerPathChoice, learnerPathSchema } from "@/lib/learner-path-choice";
import { resolveTrainingPath, type TrainingPathInput } from "@/lib/training-paths";
import { cn } from "@/lib/utils";

// No Select is supplied by the library; retain native sizing and interaction.
const selectClasses = "w-full bg-background text-foreground font-sans";
const inlineSelectClasses =
  "h-8 min-w-0 rounded-md border border-border bg-background px-2 text-xs font-sans text-foreground disabled:opacity-60";

type LearnerPathSelectorProps = {
  learner: TrainingPathInput;
  /** "stacked" = label above each control (page cards), "inline" = compact header row. */
  layout?: "stacked" | "inline";
  /** Only for the inline layout: let the dropdown stretch across the available width. */
  fullWidth?: boolean;
};

export function LearnerPathSelector({
  learner,
  layout = "stacked",
  fullWidth = false,
}: LearnerPathSelectorProps) {
  const current = resolveTrainingPath(learner);
  const [path, setPath] = useState<string>(current.key.startsWith("OB-PT") ? "OB-PT" : current.key.startsWith("RM") ? "RM" : current.key);
  const [track, setTrack] = useState<"VMA" | "EC">(current.key.endsWith("EC") ? "EC" : "VMA");
  const [rematchPath, setRematchPath] = useState<"A" | "B" | "C">(learner.rematch_path === "B" || learner.rematch_path === "C" ? learner.rematch_path : "A");
  const run = useServerFn(selectMyLearningPath);
  const qc = useQueryClient();
  const ids = {
    path: useId(),
    track: useId(),
    rematch: useId(),
  };
  const save = useMutation({
    mutationFn: (choice: LearnerPathChoice) => run({ data: choice }),
    onSuccess: async () => {
      await Promise.all(["my-learner", "trainees", "learning-lab"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
      toast.success("Learning path saved.");
    },
    onError: (error) => toast.error(error.message),
  });

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const choice = learnerPathSchema.safeParse({ path, track, rematchPath });
    if (choice.success) save.mutate(choice.data);
  }

  if (layout === "inline") {
    return (
      <form
        className={cn("flex min-w-0 flex-col gap-1", fullWidth && "w-full")}
        aria-label="Choose your learning path"
        onSubmit={submit}
      >
        <span className="text-xs font-semibold text-muted-foreground">Choose your learning path</span>
        <div className="flex min-w-0 items-center gap-2">
          <label className="sr-only" htmlFor={ids.path}>
            My learning path
          </label>
          <select
            id={ids.path}
            className={cn(inlineSelectClasses, fullWidth ? "w-full flex-1" : "w-48")}
            value={path}
            disabled={save.isPending}
            onChange={(event) => setPath(event.target.value)}
          >
            <option value="DU">Doers University</option>
            <option value="OB-FT-VMA">Onboarding VMA</option>
            <option value="OB-FT-EC">Onboarding EC</option>
            <option value="OB-PT">Onboarding Part-Time</option>
            <option value="RM">Rematch</option>
            <option value="RF">Refresher</option>
          </select>
          {path === "OB-PT" && (
            <>
              <label className="sr-only" htmlFor={ids.track}>
                Onboarding track
              </label>
              <select
                id={ids.track}
                className={cn(inlineSelectClasses, "w-24")}
                value={track}
                disabled={save.isPending}
                onChange={(event) => setTrack(event.target.value === "EC" ? "EC" : "VMA")}
              >
                <option value="VMA">VMA</option>
                <option value="EC">EC</option>
              </select>
            </>
          )}
          {path === "RM" && (
            <>
              <label className="sr-only" htmlFor={ids.rematch}>
                Rematch path
              </label>
              <select
                id={ids.rematch}
                className={cn(inlineSelectClasses, "w-24")}
                value={rematchPath}
                disabled={save.isPending}
                onChange={(event) => setRematchPath(event.target.value === "B" ? "B" : event.target.value === "C" ? "C" : "A")}
              >
                <option value="A">Path A</option>
                <option value="B">Path B</option>
                <option value="C">Path C</option>
              </select>
            </>
          )}
          <Button type="submit" size="sm" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save path"}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
      <div className="min-w-0 flex-1 space-y-2">
        <Label htmlFor={ids.path}>My learning path</Label>
        <select id={ids.path} className={selectClasses} value={path} disabled={save.isPending} onChange={(event) => setPath(event.target.value)}>
          <option value="DU">Doers University</option>
          <option value="OB-FT-VMA">Onboarding VMA</option>
          <option value="OB-FT-EC">Onboarding EC</option>
          <option value="OB-PT">Onboarding Part-Time</option>
          <option value="RM">Rematch</option>
          <option value="RF">Refresher</option>
        </select>
      </div>
      {path === "OB-PT" && <div className="space-y-2">
        <Label htmlFor={ids.track}>Onboarding track</Label>
        <select id={ids.track} className={selectClasses} value={track} disabled={save.isPending} onChange={(event) => setTrack(event.target.value === "EC" ? "EC" : "VMA")}><option value="VMA">VMA</option><option value="EC">EC</option></select>
      </div>}
      {path === "RM" && <div className="space-y-2">
        <Label htmlFor={ids.rematch}>Rematch path</Label>
        <select id={ids.rematch} className={selectClasses} value={rematchPath} disabled={save.isPending} onChange={(event) => setRematchPath(event.target.value === "B" ? "B" : event.target.value === "C" ? "C" : "A")}><option value="A">Path A</option><option value="B">Path B</option><option value="C">Path C</option></select>
      </div>}
      <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save path"}</Button>
    </form>
  );
}
