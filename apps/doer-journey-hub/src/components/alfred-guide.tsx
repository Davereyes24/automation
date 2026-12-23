import portrait from "@/assets/alfred/portrait.png";
import approve from "@/assets/alfred/approve.png";
import happy from "@/assets/alfred/happy.png";
import wrong from "@/assets/alfred/wrong.png";
import congrats from "@/assets/alfred/congrats.png";
import flying from "@/assets/alfred/flying.png";
import { cn } from "@/lib/utils";

export const ALFRED_FLYING = flying;

export type AlfredMood = "guide" | "approve" | "happy" | "wrong" | "congrats";

const MOODS: Record<AlfredMood, string> = { guide: portrait, approve, happy, wrong, congrats };

export function alfredMoodFor(isCorrect: boolean | null | undefined): AlfredMood {
  if (isCorrect === true) return "approve";
  if (isCorrect === false) return "wrong";
  return "guide";
}

export function AlfredGuide({
  children,
  compact = false,
  mood = "guide",
  className,
}: {
  children: React.ReactNode;
  compact?: boolean;
  mood?: AlfredMood;
  className?: string;
}) {
  return (
    <aside
      className={cn(
        "flex items-center gap-3 rounded-lg border border-primary/25 bg-primary-soft p-3 text-sm text-foreground",
        className,
      )}
      aria-label="Feedback from Alfred"
      role="status"
    >
      <div className={cn("shrink-0 overflow-hidden rounded-full bg-accent ring-2 ring-primary/20", compact ? "size-11" : "size-16")}>
        <img
          src={MOODS[mood]}
          alt="Alfred, your Doer GO guide"
          className="size-full object-cover"
          loading="lazy"
          width={320}
          height={320}
        />
      </div>
      <div className="min-w-0">
        <p className="stat-label text-primary">Alfred · Your guide</p>
        <div className="mt-0.5 leading-relaxed">{children}</div>
      </div>
    </aside>
  );
}
