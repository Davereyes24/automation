import { Bot, CalendarDays, ClipboardList, ExternalLink, GraduationCap, Mail, MessageSquareText, Sprout, Users, type LucideIcon } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { QUICK_LINKS } from "@/lib/community";
import { SectionTitle } from "@/components/learner-ui";

const LINK_ICONS: Record<string, LucideIcon> = {
  "Example Co Learning Lab": GraduationCap,
  Sprout,
  ChatGPT: Bot,
  Gmail: Mail,
  Calendar: CalendarDays,
  TNF: ClipboardList,
  "VIA Feedback Form": MessageSquareText,
  "Example Co Group": Users,
};

export function QuickLinks() {
  return (
    <section className="card-soft p-5 lg:p-6">
      <SectionTitle action={<ExternalLink className="size-4 text-muted-foreground" />}>
        Quick links
      </SectionTitle>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {QUICK_LINKS.map((l) => {
          const Icon = LINK_ICONS[l.label] ?? ExternalLink;
          const className =
            "flex min-h-24 flex-col items-center justify-center gap-2 rounded-lg border border-border bg-muted/30 p-3 text-center transition-colors hover:border-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
          const content = (
            <>
              <Icon className="size-7 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
              <span className="text-sm font-semibold leading-snug">{l.label}</span>
            </>
          );
          return l.internal ? (
            <Link key={l.label} to={l.url} className={className}>
              {content}
            </Link>
          ) : (
            <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className={className}>
              {content}
            </a>
          );
        })}
      </div>
    </section>
  );
}
