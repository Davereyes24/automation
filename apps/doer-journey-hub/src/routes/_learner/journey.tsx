import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { effectiveCohortDay, useCohort, useCohortDays } from "@/lib/data";
import { XP, useLearnerActions, useMyLearner } from "@/lib/learner";
import { CfuDialog } from "@/components/cfu-dialog";
import { ProgrammeSchedule } from "@/components/programme-schedule";
import { DailyChallengesPreview } from "@/components/daily-challenges-preview";
import { LearnerEmpty, ScreenSkeleton } from "@/components/learner-ui";
import { useLearningLab } from "@/lib/learning-lab";
import { resolveTrainingPath } from "@/lib/training-paths";

export const Route = createFileRoute("/_learner/journey")({
  head: () => ({
    meta: [
      { title: "My Journey — Doer GO" },
      { name: "description", content: "See your current module, completed learning and the stages ahead." },
      { property: "og:title", content: "My Journey — Doer GO" },
      { property: "og:description", content: "Your current module, completed learning and upcoming stages." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: JourneyPage,
});

type PendingModule = {
  title: string;
  position: number;
  url?: string;
};

function JourneyPage() {
  const { data: me, isLoading } = useMyLearner();
  const { data: cohort } = useCohort(me?.cohort_id ?? "");
  const { data: days = [] } = useCohortDays();
  const { data: learningLab, isLoading: learningLabLoading } = useLearningLab(me?.id, Boolean(me));
  const { continueJourney } = useLearnerActions(me?.id);
  const [cfuOpen, setCfuOpen] = useState(false);
  const [pendingModule, setPendingModule] = useState<PendingModule | null>(null);
  // Days the learner actually showed up (check-ins); the journey never advances past these.
  const { data: activeDays } = useQuery({
    enabled: Boolean(me?.id),
    queryKey: ["journey-active-days", me?.id ?? ""],
    queryFn: async () => {
      const { data } = await supabase.from("daily_checkins").select("checkin_date").eq("trainee_id", me!.id);
      return new Set((data ?? []).map((r) => r.checkin_date)).size;
    },
  });

  if (isLoading) return <ScreenSkeleton rows={4} />;
  if (!me) return <LearnerEmpty message="Your learning journey is ready whenever you are." />;

  const calendarDay = effectiveCohortDay(cohort, me);
  // Inactive learners stay on their last active day instead of drifting forward.
  const currentDay = activeDays === undefined ? calendarDay : Math.max(1, Math.min(calendarDay, activeDays + 1));
  const currentLesson = days.find((day) => day.day_number === currentDay);
  const liveCourses = learningLab?.learners[0]?.courses ?? [];
  const journeyStep = me.journey_step;

  function openModule(module: PendingModule) {
    const requiresCfu = Boolean(journeyStep && journeyStep !== module.title);
    if (requiresCfu) {
      setPendingModule(module);
      setCfuOpen(true);
      return;
    }
    if (module.url) window.open(module.url, "_blank", "noopener,noreferrer");
  }

  function continueAfterCfu() {
    if (!pendingModule) return;
    continueJourney.mutate(pendingModule.title, {
      onSuccess: () => {
        toast.success(`Knowledge check passed · +${XP.resumeJourney} XP`);
        if (pendingModule.url) window.open(pendingModule.url, "_blank", "noopener,noreferrer");
        setPendingModule(null);
      },
      onError: () => toast.error("We couldn't update your learning progress. Please try again."),
    });
  }

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-6 pb-5 lg:space-y-8 lg:pb-10">
      <ProgrammeSchedule
        journey={me.journey}
        onboardingTrack={me.onboarding_track ?? "VMA"}
        rematchPath={(me as { rematch_path?: string | null }).rematch_path}
        dayNumber={currentDay}
        learningPath={resolveTrainingPath(me).kind}
        liveCourses={liveCourses}
        liveLoading={learningLabLoading}
        onOpenCurrent={openModule}
        full
      />

      <div className="mt-6 lg:mt-8">
        <DailyChallengesPreview traineeId={me.id} dayNumber={currentDay} />
      </div>

      <CfuDialog
        open={cfuOpen}
        onOpenChange={setCfuOpen}
        step={pendingModule?.title ?? currentLesson?.learning_milestone ?? "Current module"}
        dayNumber={pendingModule?.position ?? currentDay}
        traineeId={me.id}
        onPassed={continueAfterCfu}
      />
    </div>
  );
}