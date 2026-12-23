import { cn } from "@/lib/utils";
import { riskLabel, type RiskLevel } from "@/lib/domain";

const styles: Record<RiskLevel, string> = {
  green: "bg-success-soft text-success border-success/30",
  yellow: "bg-warning-soft text-warning-foreground border-warning/40",
  red: "bg-danger-soft text-danger border-danger/30",
};

const dotStyles: Record<RiskLevel, string> = {
  green: "bg-success",
  yellow: "bg-warning",
  red: "bg-danger",
};

export function RiskDot({ level, className }: { level: RiskLevel; className?: string }) {
  return <span className={cn("inline-block size-2.5 rounded-full", dotStyles[level], className)} />;
}

export function RiskBadge({
  level,
  score,
  className,
}: {
  level: RiskLevel;
  score?: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        styles[level],
        className,
      )}
    >
      <RiskDot level={level} />
      {riskLabel[level]}
      {score !== undefined && <span className="font-mono opacity-70">{score}</span>}
    </span>
  );
}

export function HealthBar({ value, level }: { value: number; level?: RiskLevel | undefined }) {
  const tone = level ?? (value >= 90 ? "green" : value >= 85 ? "yellow" : "red");
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div
        className={cn("h-full rounded-full transition-all", dotStyles[tone])}
        style={{ width: `${Math.max(2, Math.min(100, value))}%` }}
      />
    </div>
  );
}
