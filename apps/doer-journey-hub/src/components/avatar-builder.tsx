import { useState } from "react";
import { Check, Lock, X } from "lucide-react";
import { Button } from "@/design-system/cozy-code-library-0dea18";
import { avatarLooksFor, avatarArtFromUrl } from "@/lib/avatar-art";
import { avatarPortrait } from "@/lib/avatar-portraits";

export const DOER_OPTIONS = [{ id: "female", label: "Female" }, { id: "male", label: "Male" }] as const;
export const HAIR_STYLES = ["Classic", "Wavy", "Ponytail", "Bun", "With glasses", "Long straight", "Long wavy", "Beach wave"] as const;
const MALE_HAIR_LABELS: Record<string, string> = {
  Classic: "Classic", Wavy: "Wavy", Ponytail: "Side part", Bun: "Textured", "With glasses": "With glasses",
  "Long straight": "Buzz cut", "Long wavy": "Curly", "Beach wave": "Curly (on top)",
};
export function hairLabel(doer: string, style: string) { return doer === "male" ? MALE_HAIR_LABELS[style] ?? style : style; }
export type AvatarChoice = { doer: string; hair: string; hairColor: string; lookUrl: string };
const STEPS = ["Character", "Hair", "Outfit"] as const;
const TITLES = ["Choose your Doer", "Hairstyle", "Outfit"];

export function AvatarBuilder({ level, value, saving, editing = false, onSave, onCancel }: {
  level: number; value: AvatarChoice; saving?: boolean; editing?: boolean;
  onSave: (choice: AvatarChoice) => void; onCancel: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const [step, setStep] = useState(0);
  const looks = avatarLooksFor(draft.doer);
  const selectedLevel = avatarArtFromUrl(draft.lookUrl, 1, draft.doer).level;
  function chooseDoer(doer: string) {
    const nextLooks = avatarLooksFor(doer);
    const matching = nextLooks.find((look) => look.level === selectedLevel);
    setDraft((current) => ({ ...current, doer, lookUrl: matching?.url ?? nextLooks[0]?.url ?? current.lookUrl }));
  }
  return (
    <div className="mx-auto w-full max-w-2xl overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="bg-gradient-primary p-6 text-primary-foreground">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase">{editing ? "Update avatar" : `Step ${step + 1} of 3`}</p>
            <h2 className="mt-1 font-display text-xl font-bold">{TITLES[step]}</h2>
          </div>
          <Button variant="secondary" size="icon" aria-label="Cancel avatar selection" disabled={saving} onClick={onCancel}><X className="size-4" /></Button>
        </div>
        <div className="mt-4 flex justify-center">
          {step === 2 ? (
            <img src={draft.lookUrl} alt={`Selected Level ${selectedLevel} outfit`} className="h-48 w-36 object-contain object-bottom" />
          ) : (
            <img src={avatarPortrait(draft.doer, draft.hair)} alt={`Selected ${draft.doer} Doer with ${hairLabel(draft.doer, draft.hair)} hair`} className="size-24 rounded-full bg-card object-cover object-top ring-4 ring-primary-foreground" />
          )}
        </div>
      </div>
      <div className="p-4 sm:p-6">
        {editing && <div className="mb-4 grid grid-cols-3 gap-2" role="tablist" aria-label="Avatar options">
          {STEPS.map((label, index) => <Button key={label} role="tab" id={`avatar-tab-${index}`} aria-controls="avatar-options" aria-selected={step === index} variant={step === index ? "default" : "outline"} size="sm" disabled={saving} onClick={() => setStep(index)}>{label}</Button>)}
        </div>}
        <div id="avatar-options" role={editing ? "tabpanel" : "group"} aria-label={TITLES[step]} aria-labelledby={editing ? `avatar-tab-${step}` : undefined}>
          {step === 0 && <>
            <div className="grid grid-cols-2 gap-3">
              {DOER_OPTIONS.map((option) => <div key={option.id} className="min-w-0">
                <div className="relative bg-muted rounded-lg p-2">
                  <img src={avatarLooksFor(option.id)[0]?.url} alt={`${option.label} Doer`} className="h-48 w-full object-contain object-bottom" />
                  {draft.doer === option.id && <Check className="absolute right-2 top-2 size-5 text-primary" />}
                </div>
                <div className="mt-2"><Button variant={draft.doer === option.id ? "default" : "outline"} className="w-full" aria-pressed={draft.doer === option.id} disabled={saving} onClick={() => chooseDoer(option.id)}>{option.label}</Button></div>
              </div>)}
            </div>
            <p className="mt-4 text-center text-xs text-muted-foreground">Your Doer levels up with you — new outfits unlock as you earn XP.</p>
          </>}
          {step === 1 && <>
            <p className="mb-3 text-xs font-semibold uppercase text-muted-foreground">Hair style</p>
            <div className="grid grid-cols-4 gap-2 sm:gap-3">
              {HAIR_STYLES.map((hair) => <div key={hair} className="min-w-0">
                <img src={avatarPortrait(draft.doer, hair)} alt={hairLabel(draft.doer, hair)} className="aspect-square w-full rounded-md bg-muted object-cover object-top" />
                <label className="mt-2 flex cursor-pointer flex-col items-center gap-1 text-center text-xs font-semibold">
                  <input type="radio" name="avatar-hair" value={hair} checked={draft.hair === hair} disabled={saving} onChange={() => setDraft((current) => ({ ...current, hair }))} className="accent-primary" />
                  {hairLabel(draft.doer, hair)}
                </label>
              </div>)}
            </div>
          </>}
          {step === 2 && <>
            <p className="mb-3 text-xs font-semibold uppercase text-muted-foreground">Outfit</p>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
              {looks.map((look) => {
                const unlocked = look.level <= level;
                return <div key={look.level} className="min-w-0">
                  <div className="relative rounded-md bg-muted">
                    <img src={look.url} alt={look.look} className={`h-32 w-full object-contain object-bottom ${unlocked ? "" : "grayscale opacity-50"}`} />
                    {!unlocked && <Lock className="absolute right-1 top-1 size-4 text-muted-foreground" />}
                  </div>
                  <label className={`mt-2 flex flex-col items-center gap-1 text-center text-xs ${unlocked ? "cursor-pointer" : "text-muted-foreground"}`}>
                    <input type="radio" name="avatar-outfit" aria-label={`Level ${look.level}: ${look.look}${unlocked ? "" : ", locked"}`} checked={draft.lookUrl === look.url} disabled={!unlocked || saving} onChange={() => setDraft((current) => ({ ...current, lookUrl: look.url }))} className="accent-primary" />
                    <span>Level {look.level}<br />{look.look}</span>
                  </label>
                </div>;
              })}
            </div>
          </>}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-border p-4 sm:p-6">
        <Button variant="ghost" disabled={saving} onClick={() => step > 0 ? setStep(step - 1) : onCancel()}>{step > 0 ? "Back" : "Cancel"}</Button>
        {editing || step === 2 ? <Button disabled={saving} onClick={() => onSave(draft)}>{saving ? "Saving…" : "Save my Doer"}</Button> : <Button disabled={saving} onClick={() => setStep(step + 1)}>Continue</Button>}
      </div>
    </div>
  );
}
