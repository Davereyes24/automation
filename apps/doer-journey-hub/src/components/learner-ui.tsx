import type { ReactNode } from "react";
import { Skeleton } from "@/design-system/cozy-code-library-0dea18";
import { Flame, Sparkles, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { levelFromXp, PULSE, type PulseKey } from "@/lib/learner";

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="font-display text-base font-bold">{children}</h2>
      {action}
    </div>
  );
}

export function XpPill({ amount }: { amount: number }) {
  return (
    <span className="xp-pill">
      <Sparkles className="size-3" /> +{amount} XP
    </span>
  );
}

export function StreakPill({ days }: { days: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
      <Flame className="size-3.5" /> {days} day{days === 1 ? "" : "s"} in a row
    </span>
  );
}

export function ProgressRing({ xp }: { xp: number }) {
  const { level, into } = levelFromXp(xp);
  const dash = (into / 100) * 100;
  return (
    <div className="relative size-16 shrink-0">
      <svg viewBox="0 0 36 36" className="size-16 -rotate-90">
        <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--color-border)" strokeWidth="3" />
        <circle
          cx="18"
          cy="18"
          r="15.9"
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={`${dash} 100`}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-sm font-bold leading-none">{level}</span>
        <span className="text-[9px] uppercase tracking-wide text-muted-foreground">level</span>
      </span>
    </div>
  );
}

export function ProgressBar({
  value,
  tone = "primary",
}: {
  value: number;
  tone?: "primary" | "accent";
}) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
      <div
        className={cn("h-full rounded-full", tone === "primary" ? "bg-primary" : "bg-accent")}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export function AchievementCard({
  name,
  description,
  unlocked,
}: {
  name: string;
  description: string;
  unlocked: boolean;
}) {
  return (
    <div
      className={cn(
        "card-soft flex items-start gap-3 p-4",
        unlocked ? "border-accent/60 bg-accent-soft" : "opacity-70",
      )}
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full",
          unlocked ? "bg-accent text-accent-foreground" : "bg-secondary text-muted-foreground",
        )}
      >
        <Trophy className="size-4" />
      </span>
      <div>
        <div className="font-display text-sm font-bold">{name}</div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

export function LearnerEmpty({ message }: { message: string }) {
  return <div className="card-soft p-6 text-center text-sm text-muted-foreground">{message}</div>;
}

export function PulseBadge({ pulse }: { pulse: PulseKey }) {
  const meta = PULSE[pulse];
  const tone =
    pulse === "on_track"
      ? "bg-success-soft text-success"
      : pulse === "attention"
        ? "bg-warning-soft text-warning"
        : "bg-danger-soft text-danger";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
        tone,
      )}
    >
      <span aria-hidden>{meta.dot}</span> {meta.label}
    </span>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <Skeleton className={className} />;
}

export function ScreenSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <SkeletonBlock className="h-6 w-40" />
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonBlock key={i} className="h-28 w-full" />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card-soft space-y-3 p-6 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
      {onRetry && (
        <button className="btn-ghost" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function StatTile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="card-soft p-4 text-center">
      <div className="font-display text-xl font-extrabold">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

export function StreakCard({
  title,
  current,
  best,
  nextReward,
}: {
  title: string;
  current: number;
  best: number;
  nextReward: string;
}) {
  return (
    <div className="card-soft p-4">
      <div className="flex items-center justify-between">
        <span className="font-display text-sm font-bold">{title}</span>
        <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
          <Flame className="size-4" /> {current}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Best: {best} day{best === 1 ? "" : "s"} · Next: {nextReward}
      </p>
    </div>
  );
}

export function TimelineItem({ when, icon, text }: { when: string; icon: string; text: string }) {
  return (
    <li className="flex items-start gap-3 p-3">
      <span className="text-lg leading-none" aria-hidden>
        {icon}
      </span>
      <div className="min-w-0">
        <div className="text-sm font-medium">{text}</div>
        <div className="text-xs text-muted-foreground">{when}</div>
      </div>
    </li>
  );
}
