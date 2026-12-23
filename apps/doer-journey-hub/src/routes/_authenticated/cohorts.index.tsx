import { createFileRoute, Link } from "@tanstack/react-router";
import { cohortsMineFirst, effectiveCohortDay, useCohorts, useMyProfile, useProfiles, useTrainees } from "@/lib/data";
import { PageHeader, EmptyState } from "@/components/stat-card";
import { HealthBar, RiskBadge, RiskDot } from "@/components/risk";
import { phaseForDay } from "@/lib/domain";
import { useLiveScores } from "@/lib/scores";
import { CohortFacilitatorTable } from "@/components/cohort-facilitator-table";
import { NewCohortForm } from "@/components/new-cohort-form";

export const Route = createFileRoute("/_authenticated/cohorts/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Cohorts — Doer GO" },
      {
        name: "description",
        content: "All Example Co cohorts with 20-day progress, phase and roster health.",
      },
      { property: "og:title", content: "Cohorts — Doer GO" },
      {
        property: "og:description",
        content: "Track each cohort's day, phase and risk mix at a glance.",
      },
    ],
  }),
  component: CohortList,
});

function CohortList() {
  const { data: profile } = useMyProfile();
  const { data: allCohorts = [] } = useCohorts();
  const { data: trainees = [] } = useTrainees();
  const { data: profiles = [] } = useProfiles();
  const { byId } = useLiveScores();

  const isTF = profile?.role === "training_facilitator";
  const cohorts = cohortsMineFirst(allCohorts, profile);

  return (
    <>
      <PageHeader
        title="Cohort management"
        subtitle={
          isTF
            ? "Every cohort running the 20-day journey, with yours first."
            : "Every cohort running the 20-day journey."
        }
      />
      {cohorts.length === 0 ? (
        <EmptyState message="No cohorts to show." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {cohorts.map((c) => {
            const roster = trainees.filter((t) => t.cohort_id === c.id);
            const red = roster.filter((t) => t.risk_level === "red").length;
            const yellow = roster.filter((t) => t.risk_level === "yellow").length;
            const green = roster.length - red - yellow;
            const healthScores = roster.map((trainee) => byId.get(trainee.id)?.score).filter((score) => score !== undefined);
            const avg = healthScores.length
              ? Math.round(healthScores.reduce((sum, score) => sum + score, 0) / healthScores.length)
              : 0;
            const phase = phaseForDay(effectiveCohortDay(c));
            const facilitator = profiles.find((p) => p.id === c.facilitator_id);
            return (
              <Link
                key={c.id}
                to="/cohorts/$cohortId"
                params={{ cohortId: c.id }}
                className="panel block p-5 transition-colors hover:border-primary/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{c.name}</h2>
                    <p className="text-xs text-muted-foreground">
                      Facilitator: {facilitator?.full_name ?? "Unassigned"} · started {c.start_date}
                    </p>
                  </div>
                  <RiskBadge
                    level={avg >= 90 ? "green" : avg >= 85 ? "yellow" : "red"}
                    score={avg}
                  />
                </div>

                <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Day {effectiveCohortDay(c)} of 20</span>
                  <span>
                    Phase {phase.phase} — {phase.name}
                  </span>
                </div>
                <div className="mt-2">
                  <HealthBar value={(effectiveCohortDay(c) / 20) * 100} level="green" />
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-4 text-xs">
                  <span className="flex items-center gap-1.5">
                    <RiskDot level="green" /> {green} on track
                  </span>
                  <span className="flex items-center gap-1.5">
                    <RiskDot level="yellow" /> {yellow} watch
                  </span>
                  <span className="flex items-center gap-1.5">
                    <RiskDot level="red" /> {red} at risk
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <section className="mt-8 space-y-3">
        <div>
          <h2 className="text-sm font-semibold">New cohort</h2>
          <p className="text-sm text-muted-foreground">
            Set up a cohort before its Doers are imported. Use the same name as the cohort label in
            the cohort records so imported Doers land in it.
          </p>
        </div>
        <NewCohortForm />
      </section>

      <section className="mt-8 space-y-3">
        <div>
          <h2 className="text-sm font-semibold">Assign Training Facilitators</h2>
          <p className="text-sm text-muted-foreground">
            Every cohort is listed here. Pick a facilitator to map a cohort to them. It saves
            straight away, and the cohort then shows in their My Learners and Cohorts views.
          </p>
        </div>
        <CohortFacilitatorTable />
      </section>
    </>
  );
}
