import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/stat-card";
import { ViaTracker } from "@/components/via/via-tracker";

export const Route = createFileRoute("/_authenticated/via-review")({
  head: () => ({
    meta: [
      { title: "VIA — Doer GO" },
      {
        name: "description",
        content: "Review Doers' Shoutouts, Speak Ups and Ideas and track what happens next.",
      },
    ],
  }),
  component: ViaReviewPage,
});

function ViaReviewPage() {
  return (
    <>
      <PageHeader
        title="VIA"
        subtitle="Values in Action: review Doers' Shoutouts, Speak Ups and Ideas and track what happens next."
      />
      <ViaTracker />
    </>
  );
}
