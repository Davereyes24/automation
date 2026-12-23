import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  VIA_CATEGORIES,
  VIA_CONTACT_LABELS,
  VIA_DETAILS_MAX,
  VIA_DETAILS_MIN,
  VIA_INTENT_LABELS,
  VIA_PATHWAYS,
  VIA_VISIBILITY_LABELS,
  validateViaDraft,
  type ViaContact,
  type ViaDraft,
  type ViaIntent,
  type ViaPathway,
  type ViaVisibility,
} from "@/lib/via";
import { useViaSubmitMutation } from "@/lib/via-data";

const EMPTY_DRAFT: ViaDraft = {
  pathway: null,
  category: "",
  about: "",
  details: "",
  intent: null,
  visibility: "reviewers",
  contact_ok: null,
  recognition_consent: false,
};

type Step = 1 | 2 | 3;

const STEP_FIELDS: Record<Step, (keyof ViaDraft)[]> = {
  1: ["pathway"],
  2: ["category", "about", "details"],
  3: ["intent", "visibility", "contact_ok"],
};

const STEP_LABELS = ["Pathway", "Details", "Three questions"];

function ChoiceGroup<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: { key: T; label: string }[];
  value: T | null;
  onChange: (key: T) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.key}
            className={cn(
              "cursor-pointer rounded-full border px-4 py-2 text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
              value === o.key
                ? "border-primary bg-primary-soft text-primary"
                : "border-border bg-card text-foreground hover:border-primary",
            )}
          >
            <input
              type="radio"
              className="sr-only"
              name={legend}
              checked={value === o.key}
              onChange={() => onChange(o.key)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ViaForm({ onSeeMine }: { onSeeMine: () => void }) {
  const [draft, setDraft] = useState<ViaDraft>(EMPTY_DRAFT);
  const [step, setStep] = useState<Step>(1);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{ code: string; anonymous: boolean } | null>(null);
  const submit = useViaSubmitMutation();

  const errors = validateViaDraft(draft);
  const hasErrors = Object.keys(errors).length > 0;
  const stepHasErrors = STEP_FIELDS[step].some((f) => errors[f]);
  const pathway = draft.pathway ? VIA_PATHWAYS.find((p) => p.key === draft.pathway) : undefined;
  const anonymous = draft.visibility === "anonymous";

  function patch(p: Partial<ViaDraft>) {
    setDraft((d) => ({ ...d, ...p }));
  }

  function choosePathway(key: ViaPathway) {
    if (key === draft.pathway) return;
    setDraft((d) => ({
      ...d,
      pathway: key,
      category: "",
      about: "",
      recognition_consent: false,
      visibility: d.visibility === "anonymous" && key !== "speak_up" ? "reviewers" : d.visibility,
    }));
  }

  function chooseVisibility(key: ViaVisibility) {
    patch(key === "anonymous" ? { visibility: key, contact_ok: null } : { visibility: key });
  }

  function reset() {
    setDraft(EMPTY_DRAFT);
    setStep(1);
    setSubmitError(null);
    setReceipt(null);
  }

  function onSubmit() {
    if (hasErrors || submit.isPending || step !== 3) return;
    setSubmitError(null);
    submit.mutate(draft, {
      onSuccess: (row) => setReceipt({ code: row.via_code, anonymous }),
      onError: (e) => {
        setSubmitError(e instanceof Error ? e.message : "Something went wrong.");
        toast.error("We couldn't send that. Your answers are still here, so please try again.");
      },
    });
  }

  if (receipt) {
    return (
      <div className="card-soft space-y-4 p-6 text-center" role="status">
        <CheckCircle2 className="mx-auto size-10 text-success" aria-hidden="true" />
        <p className="text-sm font-semibold">
          {receipt.anonymous
            ? `Thanks — ${receipt.code} received. Anonymous submissions can't receive a personal reply.`
            : `Thanks — ${receipt.code} received. You'll hear back within 2 business days.`}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" variant="outline" onClick={reset}>
            Share something else
          </Button>
          <Button type="button" onClick={onSeeMine}>
            See My VIA
          </Button>
        </div>
      </div>
    );
  }

  const categories = draft.pathway ? VIA_CATEGORIES[draft.pathway] : [];
  const visibilityOptions = (["reviewers", "hr_only", "anonymous"] as ViaVisibility[])
    .filter((k) => k !== "anonymous" || draft.pathway === "speak_up")
    .map((k) => ({ key: k, label: VIA_VISIBILITY_LABELS[k] }));
  const detailsLen = draft.details.trim().length;

  return (
    <form
      className="card-soft space-y-5 p-4 lg:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (step === 3) onSubmit();
      }}
    >
      <ol
        className="flex items-center gap-3 text-xs font-semibold text-muted-foreground"
        aria-label="Progress"
      >
        {STEP_LABELS.map((label, i) => (
          <li
            key={label}
            aria-current={step === i + 1 ? "step" : undefined}
            className={cn("flex items-center gap-1.5", step === i + 1 && "text-primary")}
          >
            <span
              className={cn(
                "grid size-5 place-items-center rounded-full border text-[11px]",
                step === i + 1
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border",
              )}
            >
              {i + 1}
            </span>
            <span className={cn(step !== i + 1 && "hidden sm:inline")}>{label}</span>
          </li>
        ))}
      </ol>

      {step === 1 && (
        <div className="space-y-3">
          <h2 className="font-display text-base font-bold">What would you like to share?</h2>
          <div className="grid gap-2 sm:grid-cols-3">
            {VIA_PATHWAYS.map((p) => (
              <label
                key={p.key}
                className={cn(
                  "cursor-pointer rounded-lg border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                  draft.pathway === p.key
                    ? "border-primary bg-primary-soft"
                    : "border-border bg-card hover:border-primary",
                )}
              >
                <input
                  type="radio"
                  className="sr-only"
                  name="pathway"
                  checked={draft.pathway === p.key}
                  onChange={() => choosePathway(p.key)}
                />
                <span className="block font-display text-sm font-bold">{p.label}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{p.purpose}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {step === 2 && draft.pathway && pathway && (
        <div className="space-y-4">
          <h2 className="font-display text-base font-bold">{pathway.label}</h2>
          <div className="space-y-1.5">
            <label htmlFor="via-category" className="text-sm font-semibold">
              Category
            </label>
            <select
              id="via-category"
              className="input-base"
              value={draft.category}
              onChange={(e) => patch({ category: e.target.value })}
            >
              <option value="">Choose one…</option>
              {categories.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          {draft.pathway === "shoutout" && (
            <div className="space-y-1.5">
              <label htmlFor="via-about" className="text-sm font-semibold">
                Who are you recognising?
              </label>
              <input
                id="via-about"
                className="input-base"
                value={draft.about}
                maxLength={200}
                onChange={(e) => patch({ about: e.target.value })}
              />
            </div>
          )}
          <div className="space-y-1.5">
            <label htmlFor="via-details" className="text-sm font-semibold">
              {pathway.prompt}
            </label>
            <textarea
              id="via-details"
              className="input-base min-h-32"
              value={draft.details}
              onChange={(e) => patch({ details: e.target.value })}
              aria-describedby="via-details-hint"
            />
            <p
              id="via-details-hint"
              className={cn(
                "text-xs",
                detailsLen > 0 && errors.details ? "text-danger" : "text-muted-foreground",
              )}
            >
              {detailsLen > 0 && errors.details
                ? errors.details
                : `${detailsLen}/${VIA_DETAILS_MAX} characters (at least ${VIA_DETAILS_MIN})`}
            </p>
          </div>
        </div>
      )}

      {step === 3 && draft.pathway && (
        <div className="space-y-5">
          <ChoiceGroup<ViaIntent>
            legend="What would you like us to do with this?"
            options={(Object.keys(VIA_INTENT_LABELS) as ViaIntent[]).map((k) => ({
              key: k,
              label: VIA_INTENT_LABELS[k],
            }))}
            value={draft.intent}
            onChange={(k) => patch({ intent: k })}
          />
          <ChoiceGroup<ViaVisibility>
            legend="Who can see my name?"
            options={visibilityOptions}
            value={draft.visibility}
            onChange={chooseVisibility}
          />
          {draft.visibility === "hr_only" &&
            (draft.pathway === "shoutout" || draft.pathway === "idea") && (
              <p className="text-xs text-muted-foreground">
                HR-only shoutouts and ideas don't earn XP.
              </p>
            )}
          {!anonymous && (
            <ChoiceGroup<ViaContact>
              legend="Can someone reach out to me?"
              options={(Object.keys(VIA_CONTACT_LABELS) as ViaContact[]).map((k) => ({
                key: k,
                label: VIA_CONTACT_LABELS[k],
              }))}
              value={draft.contact_ok}
              onChange={(k) => patch({ contact_ok: k })}
            />
          )}
          {draft.pathway !== "speak_up" && (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0"
                checked={draft.recognition_consent}
                onChange={(e) => patch({ recognition_consent: e.target.checked })}
              />
              <span>You can share my name and words publicly if this is featured.</span>
            </label>
          )}
          <p className="text-xs text-muted-foreground">
            Please keep it truthful, respectful and in good faith.
          </p>
          {submitError && (
            <p role="alert" className="rounded-lg bg-danger-soft p-3 text-sm text-danger">
              We couldn't send that: {submitError}
            </p>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={() => setStep((s) => (s > 1 ? ((s - 1) as Step) : s))}
          disabled={step === 1 || submit.isPending}
        >
          Back
        </Button>
        {step < 3 ? (
          <Button
            key="next"
            type="button"
            onClick={() => setStep((s) => (s + 1) as Step)}
            disabled={stepHasErrors}
          >
            Next
          </Button>
        ) : (
          <Button key="submit" type="submit" disabled={hasErrors || submit.isPending}>
            {submit.isPending ? "Sending…" : "Submit"}
          </Button>
        )}
      </div>
    </form>
  );
}
