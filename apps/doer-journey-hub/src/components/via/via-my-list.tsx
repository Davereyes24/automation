import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ErrorState, ScreenSkeleton, XpPill } from "@/components/learner-ui";
import {
  VIA_CATEGORIES,
  VIA_DISPOSITION_LABELS,
  VIA_LEARNER_STATUS,
  VIA_PATHWAYS,
  type ViaPathway,
} from "@/lib/via";
import { useMarkViaSeen, useMyViaSubmissions } from "@/lib/via-data";

function categoryLabel(pathway: string, key: string) {
  return VIA_CATEGORIES[pathway as ViaPathway]?.find((c) => c.key === key)?.label ?? key;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function ViaMyList({ onShare }: { onShare: () => void }) {
  const { data, isLoading, isError, refetch } = useMyViaSubmissions();
  const { mutate: markSeen } = useMarkViaSeen();

  useEffect(() => {
    markSeen();
  }, [markSeen]);

  if (isLoading) return <ScreenSkeleton rows={2} />;
  if (isError)
    return <ErrorState message="We couldn't load your VIA items." onRetry={() => refetch()} />;

  const items = [...(data ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <div className="space-y-3">
      {items.length === 0 ? (
        <div className="card-soft space-y-3 p-6 text-center">
          <h2 className="font-display text-base font-bold">Nothing shared yet</h2>
          <p className="text-sm text-muted-foreground">
            Your Shoutouts, Speak Up items and Ideas will show up here.
          </p>
          <Button type="button" onClick={onShare}>
            Share something
          </Button>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const pathway = VIA_PATHWAYS.find((p) => p.key === item.pathway)?.label ?? item.pathway;
            const firstLine = item.details.split("\n")[0];
            return (
              <li key={item.id} className="card-soft space-y-2 p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold">{item.via_code}</span>
                  <span className="text-muted-foreground">{formatDate(item.created_at)}</span>
                  <span className="rounded-full bg-primary-soft px-2.5 py-0.5 font-semibold text-primary">
                    {VIA_LEARNER_STATUS[item.status]}
                  </span>
                  {item.xp_awarded_at && <XpPill amount={30} />}
                </div>
                <div className="text-sm font-semibold">
                  {pathway} · {categoryLabel(item.pathway, item.category)}
                </div>
                <p className="line-clamp-2 break-words text-sm text-muted-foreground">
                  {firstLine}
                </p>
                {item.disposition && (
                  <p className="text-sm">
                    <span className="font-semibold">Outcome:</span>{" "}
                    {VIA_DISPOSITION_LABELS[item.disposition]}
                    {item.disposition_reason ? ` — ${item.disposition_reason}` : ""}
                  </p>
                )}
                {item.reply && (
                  <div className="rounded-lg bg-muted/40 p-3 text-sm">
                    <div className="mb-1 text-xs font-semibold text-muted-foreground">Reply</div>
                    <p className="whitespace-pre-wrap break-words">{item.reply}</p>
                  </div>
                )}
                {item.last_update_at && (
                  <p className="text-xs text-muted-foreground">
                    Updated {formatDate(item.last_update_at)}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">Anonymous Speak Up items aren't listed here.</p>
    </div>
  );
}
