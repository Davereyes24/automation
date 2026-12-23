import { useState } from "react";
import { ClipboardCheck, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { ATTENDANCE_FORM_KEYS, embedUrl, useAppSettings, useSaveAppSetting } from "@/lib/app-settings";

/** Shows the trainer-configured RF/DU attendance form for learners on those paths. */
export function AttendanceFormCard({ pathKind }: { pathKind?: string }) {
  const { data: settings } = useAppSettings();
  const [open, setOpen] = useState(false);
  const kind = pathKind === "RF" || pathKind === "DU" ? pathKind : null;
  const url = kind ? settings?.[ATTENDANCE_FORM_KEYS[kind]] : "";
  if (!kind || !url) return null;
  const label = kind === "RF" ? "Refresher" : "Doer's University";

  return (
    <section className="panel flex items-center gap-3 p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
        <ClipboardCheck className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-sm font-bold">Attendance check-in</h2>
        <p className="text-xs text-muted-foreground">Log today's {label} attendance.</p>
      </div>
      <Button size="sm" onClick={() => setOpen(true)}>Open form</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex h-[85vh] max-w-2xl flex-col gap-3">
          <DialogHeader>
            <DialogTitle className="font-display">{label} attendance</DialogTitle>
            <DialogDescription>
              If the form asks you to sign in,{" "}
              <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary underline">
                open it in a new tab <ExternalLink className="size-3" />
              </a>.
            </DialogDescription>
          </DialogHeader>
          <iframe title={`${label} attendance form`} src={embedUrl(url)} className="min-h-0 w-full flex-1 rounded-md border border-border bg-card" />
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** Trainer settings for the attendance form links. */
export function AttendanceFormSettings() {
  const { data: settings } = useAppSettings();
  const save = useSaveAppSetting();
  const [draft, setDraft] = useState<Record<string, string>>({});
  return (
    <section className="panel space-y-3 p-5">
      <div>
        <h2 className="text-sm font-semibold">Attendance forms</h2>
        <p className="text-xs text-muted-foreground">Paste the Google Form links. Refresher and Doer's University learners see theirs on Home. Leave blank to hide.</p>
      </div>
      {(["RF", "DU"] as const).map((kind) => {
        const key = ATTENDANCE_FORM_KEYS[kind];
        const value = draft[key] ?? settings?.[key] ?? "";
        return (
          <div key={kind} className="flex flex-col gap-2 sm:flex-row">
            <input
              className="input-base flex-1"
              placeholder={`${kind === "RF" ? "Refresher" : "Doer's University"} form link`}
              value={value}
              onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
            />
            <Button
              size="sm"
              disabled={save.isPending}
              onClick={() =>
                save.mutate(
                  { key, value },
                  { onSuccess: () => toast.success("Attendance form saved"), onError: () => toast.error("Couldn't save the link.") },
                )
              }
            >
              Save
            </Button>
          </div>
        );
      })}
    </section>
  );
}
