import { useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { checkSubmissionQuality, MIN_SUBMISSION_WORDS } from "@/lib/submission-quality";
import { useSubmitWorkbookActivity, useWorkbookSubmissions } from "@/lib/workbook-activities";
import type { WorkbookBooster } from "@/lib/workbook";
import { cn } from "@/lib/utils";
import { todayIso } from "@/lib/learner";

export type MeasurableBooster = WorkbookBooster;

/** Daily habits that ask for a measurement before they count. */
export function BoosterList({
  boosters,
  doneIds,
  traineeId,
  dayNumber,
}: {
  boosters: MeasurableBooster[];
  doneIds: Set<string>;
  traineeId?: string | undefined;
  dayNumber: number;
}) {
  const complete = useSubmitWorkbookActivity();
  const { data: submissions = [] } = useWorkbookSubmissions(traineeId);
  const [openId, setOpenId] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const today = todayIso();

  return (
    <ul className="space-y-2 [_.mission-active_&]:space-y-0">
      {boosters.map((b) => {
        const accepted = submissions.find((item) => item.workbook_id === b.id && item.completed_on === today && item.validation_status === "accepted");
        const followup = submissions.find((item) => item.workbook_id === b.id && item.completed_on === today && item.validation_status !== "accepted");
        const done = doneIds.has(b.id) || Boolean(accepted);
        const open = openId === b.id;
        return (
          <li
            key={b.id}
            className={cn(
              "rounded-[10px] border p-3 lg:px-4 lg:py-3 [_.mission-active_&]:hidden [_.mission-active_&]:first:block [_.mission-active_&]:rounded-md [_.mission-active_&]:border-0 [_.mission-active_&]:bg-card [_.mission-active_&]:p-3",
              done ? "border-primary bg-primary-soft" : "border-border",
            )}
          >
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border",
                  done ? "border-primary bg-primary text-primary-foreground" : "border-border",
                )}
              >
                {done && <Check className="size-3.5" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{b.title}</p>
                <p className="text-xs text-muted-foreground">{b.action}</p>
              </div>
              <span className="xp-pill shrink-0">+5 XP</span>
            </div>

            {!done && (
              <div className="mt-3">
                {!open ? (
                  <button
                    className="btn-primary h-9 px-4 py-0 text-xs"
                    onClick={() => {
                      setOpenId(b.id);
                      setValue("");
                    }}
                  >
                    Mark done · +5 XP
                  </button>
                ) : (
                  <div className="space-y-2">
                    <label className="block">
                      <span className="text-xs font-semibold">{b.prompt}</span>
                      <textarea
                        className="input-base mt-1 min-h-24"
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        placeholder={`Write at least ${MIN_SUBMISSION_WORDS} words with specific evidence.`}
                      />
                    </label>
                    {followup?.validation_reason && <p className="text-xs text-warning">{followup.validation_reason}</p>}
                    <button
                      className="btn-primary"
                      disabled={!value.trim() || complete.isPending}
                      onClick={() => {
                        const quality = checkSubmissionQuality(value);
                        if (!quality.ok) {
                          toast.error(quality.reason);
                          return;
                        }
                        complete.mutate(
                          { activityType: "booster", workbookId: b.id, dayNumber, responseText: value },
                          {
                            onSuccess: (result) => {
                              if (result.isCorrect) {
                                toast.success("Habit accepted · +5 XP");
                                setOpenId(null);
                              } else {
                                toast.error(result.feedback ?? "Add the missing detail and try again.");
                              }
                            },
                            onError: (e) => toast.error(e.message),
                          },
                        );
                      }}
                    >
                      Submit evidence
                    </button>
                  </div>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
