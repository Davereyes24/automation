import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BookOpenCheck, ListChecks, Search } from "lucide-react";
import { cohortsMineFirst, useCohorts, useMyProfile, useTrainees } from "@/lib/data";
import { pulseFor, todayIso } from "@/lib/learner";
import {
  attentionReason,
  relativeDay,
  useRecentBoosterCompletions,
  useRecentCheckins,
  useRecentLessonReflections,
  useRecentPauses,
  useSupportRequests,
} from "@/lib/trainer";
import { PageHeader, StatCard, EmptyState } from "@/components/stat-card";
import { PulseBadge } from "@/components/learner-ui";
import { EwsTable } from "@/components/ews-table";
import { TrainerLearningLabTable } from "@/components/trainer-learning-lab-table";
import { ActiveBadge } from "@/components/learner-activity-panel";
import { activeState, lastSeenLabel } from "@/lib/activity";
import { useAutoSproutSync } from "@/lib/sprout-sync";

export const Route = createFileRoute("/_authenticated/learners/")({
  head: () => ({
    meta: [
      { title: "My Learners — Doer GO" },
      {
        name: "description",
        content:
          "Trainer dashboard: who needs attention today, recent learner activity and quick coaching actions.",
      },
      { property: "og:title", content: "My Learners — Doer GO" },
      {
        property: "og:description",
        content: "See your cohort's Success Pulse and start coaching where it matters most.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrainerDashboard,
});

type Activity = { at: string; icon: string; who: string; text: string };

function TrainerDashboard() {
  useAutoSproutSync();
  const { data: profile } = useMyProfile();
  const { data: allCohorts = [], isLoading: loadingCohorts } = useCohorts();
  const { data: trainees = [], isLoading: loadingTrainees, isError } = useTrainees();
  const { data: everyone = [] } = useTrainees(undefined, { includeExcluded: true });
  const { data: checkins = [] } = useRecentCheckins();
  const { data: pauses = [] } = useRecentPauses();
  const { data: reflections = [] } = useRecentLessonReflections();
  const { data: support = [] } = useSupportRequests();
  const { data: boosters = [] } = useRecentBoosterCompletions();
  const [search, setSearch] = useState("");

  const isTF = profile?.role === "training_facilitator";
  const cohorts = cohortsMineFirst(allCohorts, profile);
  const cohortIds = new Set(cohorts.map((c) => c.id));
  const cohortName = (id: string) => cohorts.find((c) => c.id === id)?.name ?? "Cohort";
  const myLearners = trainees.filter((t) => cohortIds.has(t.cohort_id));
  const names = useMemo(
    () => new Map(myLearners.map((t) => [t.id, t.full_name] as const)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trainees, cohorts],
  );

  const counts = {
    on_track: myLearners.filter((t) => pulseFor(t.risk_level) === "on_track").length,
    attention: myLearners.filter((t) => pulseFor(t.risk_level) === "attention").length,
    intervention: myLearners.filter((t) => pulseFor(t.risk_level) === "intervention").length,
  };

  const activeCounts = {
    online: myLearners.filter((t) => activeState(t.last_seen_at) === "online").length,
    today: myLearners.filter((t) => ["online", "today"].includes(activeState(t.last_seen_at))).length,
    dormant: myLearners.filter((t) => ["idle", "never"].includes(activeState(t.last_seen_at))).length,
  };

  const dormant = useMemo(
    () =>
      myLearners
        .filter((t) => ["idle", "never"].includes(activeState(t.last_seen_at)))
        .sort((a, b) => (a.last_seen_at ?? "") > (b.last_seen_at ?? "") ? 1 : -1)
        .slice(0, 8),
    [myLearners],
  );

  const priority = useMemo(() => {
    return myLearners
      .map((t) => {
        const lastCheckin = checkins.find((c) => c.trainee_id === t.id)?.checkin_date ?? null;
        const latestReflection = reflections.find((r) => r.trainee_id === t.id);
        const reason = attentionReason({
          lastCheckin,
          lowConfidence: latestReflection?.confidence === "not_confident",
          supportRequested: support.some((s) => s.trainee_id === t.id && s.status !== "closed"),
          riskLevel: t.risk_level,
        });
        return { trainee: t, reason, pulse: pulseFor(t.risk_level) };
      })
      .filter((r) => r.reason !== null && r.pulse !== "on_track")
      .sort((a, b) => (a.pulse === "intervention" ? -1 : b.pulse === "intervention" ? 1 : 0))
      .slice(0, 8);
  }, [myLearners, checkins, reflections, support]);

  const activity: Activity[] = useMemo(() => {
    const rows: Activity[] = [];
    const known = (id: string) => names.has(id);
    checkins
      .filter((c) => known(c.trainee_id))
      .slice(0, 20)
      .forEach((c) =>
        rows.push({
          at: c.checkin_date,
          icon: "☀️",
          who: names.get(c.trainee_id)!,
          text: `Checked in feeling ${c.energy_level}`,
        }),
      );
    pauses
      .filter((p) => known(p.trainee_id) && !p.skipped)
      .slice(0, 20)
      .forEach((p) =>
        rows.push({
          at: p.reflection_date,
          icon: "🧘",
          who: names.get(p.trainee_id)!,
          text: "Submitted a reflection",
        }),
      );
    reflections
      .filter((r) => known(r.trainee_id))
      .slice(0, 20)
      .forEach((r) =>
        rows.push({
          at: r.created_at,
          icon: "📘",
          who: names.get(r.trainee_id)!,
          text: `Completed lesson: ${r.lesson_name}`,
        }),
      );
    boosters
      .filter((b) => known(b.trainee_id))
      .slice(0, 20)
      .forEach((b) =>
        rows.push({
          at: b.completed_on,
          icon: "⚡",
          who: names.get(b.trainee_id)!,
          text: "Completed a Doer Booster",
        }),
      );
    support
      .filter((s) => known(s.trainee_id))
      .slice(0, 20)
      .forEach((s) =>
        rows.push({
          at: s.created_at,
          icon: "🙋",
          who: names.get(s.trainee_id)!,
          text: "Requested support",
        }),
      );
    return rows.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 12);
  }, [checkins, pauses, reflections, boosters, support, names]);

  // Excluded Doers are left out of every count above but stay searchable here.
  const excludedLearners = everyone.filter((t) => t.excluded_from_stats && cohortIds.has(t.cohort_id));
  const filtered = search
    ? [...myLearners, ...excludedLearners].filter((t) =>
        t.full_name.toLowerCase().includes(search.toLowerCase()),
      )
    : [];

  if (isError) return <EmptyState message="We couldn't load your dashboard. Please try again." />;
  if (loadingCohorts || loadingTrainees) return <EmptyState message="Loading your learners…" />;

  return (
    <>
      <PageHeader
        title="My Learners"
        subtitle="Who needs your attention today, and what's happened since you last checked."
      />

      <TrainerLearningLabTable learners={myLearners} cohorts={cohorts} />

      <EwsTable learners={myLearners} checkins={checkins} cohortName={cohortName} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Learners"
          value={myLearners.length}
          hint={`${cohorts.length} cohort${cohorts.length === 1 ? "" : "s"}`}
        />
        <StatCard
          label="🟢 On Track"
          value={counts.on_track}
          tone="success"
          hint="Progressing well"
        />
        <StatCard
          label="🟡 Needs Attention"
          value={counts.attention}
          tone="warning"
          hint="Extra support may help"
        />
        <StatCard
          label="🔴 Needs Intervention"
          value={counts.intervention}
          tone="danger"
          hint="Reach out today"
        />
        <StatCard
          label="Active in the app today"
          value={`${activeCounts.today}/${myLearners.length}`}
          hint={`${activeCounts.online} online in the last 10 minutes`}
        />
        <StatCard
          label="Not active 3+ days"
          value={activeCounts.dormant}
          tone={activeCounts.dormant > 0 ? "warning" : "default"}
          hint="Includes learners who never opened Doer GO"
        />
      </div>

      {dormant.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Quiet in the app</h2>
          <ul className="panel divide-y divide-border">
            {dormant.map((trainee) => (
              <li key={trainee.id}>
                <Link
                  to="/learners/$traineeId"
                  params={{ traineeId: trainee.id }}
                  className="flex items-center justify-between gap-3 p-4 transition-colors hover:bg-muted/50"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{trainee.full_name}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {cohortName(trainee.cohort_id)} · last opened {lastSeenLabel(trainee.last_seen_at).toLowerCase()}
                    </div>
                  </div>
                  <ActiveBadge lastSeen={trainee.last_seen_at} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <h2 className="text-sm font-semibold">Priority learners</h2>
          {priority.length === 0 ? (
            <EmptyState message="Great work! None of these learners currently require additional support. Continue encouraging and celebrating their progress." />
          ) : (
            <ul className="panel divide-y divide-border">
              {priority.map(({ trainee, reason, pulse }) => (
                <li key={trainee.id}>
                  <Link
                    to="/learners/$traineeId"
                    params={{ traineeId: trainee.id }}
                    className="flex items-center justify-between gap-3 p-4 transition-colors hover:bg-muted/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold">
                        {trainee.full_name.charAt(0)}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{trainee.full_name}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          {cohortName(trainee.cohort_id)} · {reason}
                        </div>
                      </div>
                    </div>
                    <PulseBadge pulse={pulse} />
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <h2 className="pt-2 text-sm font-semibold">Recent activity</h2>
          {activity.length === 0 ? (
            <EmptyState message="No learner activity recorded yet." />
          ) : (
            <ul className="panel divide-y divide-border">
              {activity.map((a, i) => (
                <li key={i} className="flex items-start gap-3 p-3">
                  <span aria-hidden className="text-base leading-none">
                    {a.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm">
                      <span className="font-medium">{a.who}</span> — {a.text}
                    </div>
                    <div className="text-xs text-muted-foreground">{relativeDay(a.at)}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold">Quick actions</h2>
          <div className="panel space-y-3 p-4">
            <label
              className="block text-xs font-medium text-muted-foreground"
              htmlFor="learner-search"
            >
              Search learners
            </label>
            <div className="flex items-center gap-2">
              <Search className="size-4 text-muted-foreground" />
              <input
                id="learner-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Type a name…"
                className="input-base w-full"
              />
            </div>
            {filtered.length > 0 && (
              <ul className="divide-y divide-border rounded-md border border-border">
                {filtered.slice(0, 6).map((t) => (
                  <li key={t.id}>
                    <Link
                      to="/learners/$traineeId"
                      params={{ traineeId: t.id }}
                      className="block px-3 py-2 text-sm hover:bg-muted/50"
                    >
                      {t.full_name}
                      <span className="ml-2 text-xs text-muted-foreground">
                        {cohortName(t.cohort_id)}
                        {t.excluded_from_stats ? " · excluded from stats" : ""}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {excludedLearners.length > 0 && (
              <details className="rounded-md border border-border text-sm">
                <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-muted-foreground">
                  Excluded from stats ({excludedLearners.length})
                </summary>
                <ul className="divide-y divide-border border-t border-border">
                  {excludedLearners.map((t) => (
                    <li key={t.id}>
                      <Link
                        to="/learners/$traineeId"
                        params={{ traineeId: t.id }}
                        className="block px-3 py-2 hover:bg-muted/50"
                      >
                        {t.full_name}
                        <span className="block text-xs text-muted-foreground">
                          {cohortName(t.cohort_id)}
                          {t.excluded_reason ? ` · ${t.excluded_reason}` : ""}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <Link
              to="/cohorts"
              className="flex items-center gap-2 text-sm font-medium text-primary"
            >
              <ListChecks className="size-4" /> View all learners
            </Link>
            <Link to="/queue" className="flex items-center gap-2 text-sm font-medium text-primary">
              <BookOpenCheck className="size-4" /> Review reflections &amp; follow-ups
            </Link>
          </div>

          <h2 className="pt-2 text-sm font-semibold">Today</h2>
          <div className="panel p-4 text-sm text-muted-foreground">
            {todayIso()} ·{" "}
            {
              checkins.filter((c) => c.checkin_date === todayIso() && names.has(c.trainee_id))
                .length
            }{" "}
            of {myLearners.length} learners have checked in.
          </div>
        </div>
      </section>
    </>
  );
}
