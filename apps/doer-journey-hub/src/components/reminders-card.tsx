import { Bell } from "lucide-react";
import type { Reminder } from "@/lib/community";
import { SectionTitle } from "@/components/learner-ui";
import { cn } from "@/lib/utils";

const TONE: Record<Reminder["tone"], string> = {
  warn: "border-destructive/40 bg-destructive/5",
  info: "border-border",
  good: "border-primary/40 bg-primary-soft",
};

export function RemindersCard({ reminders }: { reminders: Reminder[] }) {
  if (reminders.length === 0) return null;
  return (
    <section className="card-soft p-5">
      <SectionTitle
        action={
          <span className="xp-pill">
            <Bell className="mr-1 inline size-3" />
            {reminders.length}
          </span>
        }
      >
        What needs you
      </SectionTitle>
      <ul className="space-y-2">
        {reminders.map((r) => (
          <li key={r.id} className={cn("rounded-2xl border p-3", TONE[r.tone])}>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">{r.title}</p>
              <span className="stat-label shrink-0">{r.status}</span>
            </div>
            <p className="text-xs text-muted-foreground">{r.detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
