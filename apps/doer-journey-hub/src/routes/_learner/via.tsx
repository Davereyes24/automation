import { AlfredHelp } from "@/components/alfred-help";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ViaForm } from "@/components/via/via-form";
import { ViaMyList } from "@/components/via/via-my-list";
import { cn } from "@/lib/utils";

type ViaTab = "share" | "mine";

export const Route = createFileRoute("/_learner/via")({
  validateSearch: (search: { tab?: unknown }): { tab: ViaTab } => ({
    tab: search.tab === "mine" ? "mine" : "share",
  }),
  head: () => ({
    meta: [
      { title: "VIA — Doer GO" },
      {
        name: "description",
        content: "Share a Shoutout, Speak Up or Idea, and follow what happens next.",
      },
      { property: "og:title", content: "VIA — Doer GO" },
      { property: "og:description", content: "Values in Action: recognise, raise and suggest." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ViaPage,
});

const TABS: { key: ViaTab; label: string }[] = [
  { key: "share", label: "Share" },
  { key: "mine", label: "My VIA" },
];

function ViaPage() {
  const { tab } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const setTab = (next: ViaTab) => navigate({ search: { tab: next } });

  return (
    <div className="mx-auto w-full max-w-[760px] space-y-3 lg:space-y-6">
      <header className="min-h-[46px]">
        <h1 className="font-display text-[25px] font-extrabold leading-none">
          VIA
          <AlfredHelp title="Values in Action">
            Recognise a colleague with a Shoutout, raise a concern with Speak Up, or suggest an
            improvement with an Idea. Reviewers read every submission, and you can follow its
            progress in My VIA.
          </AlfredHelp>
        </h1>
        <p className="mt-1 text-xs text-muted-foreground lg:text-sm">
          Recognise, raise and suggest. It takes about two minutes.
        </p>
      </header>

      <div role="tablist" aria-label="VIA" className="flex gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`via-tab-${t.key}`}
            aria-selected={tab === t.key}
            aria-controls={`via-panel-${t.key}`}
            onClick={() => setTab(t.key)}
            className={cn(
              "rounded-full px-5 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              tab === t.key
                ? "bg-primary-soft text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`via-panel-${tab}`} aria-labelledby={`via-tab-${tab}`}>
        {tab === "share" ? (
          <ViaForm onSeeMine={() => setTab("mine")} />
        ) : (
          <ViaMyList onShare={() => setTab("share")} />
        )}
      </div>
    </div>
  );
}
