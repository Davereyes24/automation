import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/cohorts/$cohortId")({
  component: CohortLayout,
});

function CohortLayout() {
  return <Outlet />;
}
