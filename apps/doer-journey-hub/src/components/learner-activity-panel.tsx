import { useMemo } from "react";
import {
  ACTIVE_META,
  activeState,
  lastSeenLabel,
  screenLabel,
  useTraineeActivity,
} from "@/lib/activity";

export function ActiveBadge({ lastSeen }: { lastSeen?: string | null | undefined }) {
  const meta = ACTIVE_META[activeState(lastSeen)];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
      <span className={`size-2 rounded-full ${meta.dot}`} aria-hidden />
      <span className={meta.text}>{meta.label}</span>
    </span>
  );
}

/** Where a learner spends their time in Doer GO over the last two weeks. */
export function LearnerActivityPanel({
  traineeId,
  lastSeen,
}: {
  traineeId: string;
  lastSeen?: string | null | undefined;
}) {
  const { data: events = [], isPending } = useTraineeActivity(traineeId);

  const summary = useMemo(() => {
    const byScreen = new Map<string, number>();
    const days = new Set<string>();
    for (const event of events) {
      if (event.kind !== "screen_view") continue;
      byScreen.set(event.screen, (byScreen.get(event.screen) ?? 0) + 1);
      days.add(event.occurred_at.slice(0, 10));
    }
    const screens = [...byScreen.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    return { screens, activeDays: days.size, total: events.length };
  }, [events]);

  return (
    <div className="panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">App activity</h2>
        <ActiveBadge lastSeen={lastSeen} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Last opened {lastSeenLabel(lastSeen).toLowerCase()} · {summary.activeDays} active day
        {summary.activeDays === 1 ? "" : "s"} in the last 14 days
      </p>

      {isPending ? (
        <p className="mt-4 text-xs text-muted-foreground">Loading activity…</p>
      ) : summary.screens.length === 0 ? (
        <p className="mt-4 text-xs text-muted-foreground">
          No screen activity recorded yet for this learner.
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {summary.screens.map(([screen, count]) => {
            const max = summary.screens[0]?.[1] ?? 1;
            return (
              <li key={screen} className="text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{screenLabel(screen)}</span>
                  <span className="text-muted-foreground">{count} visits</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-muted">
                  <div
                    className="h-1.5 rounded-full bg-primary"
                    style={{ width: `${Math.round((count / max) * 100)}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
