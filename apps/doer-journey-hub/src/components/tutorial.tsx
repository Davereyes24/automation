import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useUpdateLearner } from "@/lib/community";
import { AlfredGuide, ALFRED_FLYING } from "@/components/alfred-guide";
import { Button } from "@/design-system/cozy-code-library-0dea18";
import { ArrowLeft, ArrowRight } from "lucide-react";

const APP_VERSION = "2026.10-detailed-tour";

const NEW_USER_STEPS = [
  {
    title: "Welcome to Doer GO",
    body: "Hi, I'm Alfred! Let's walk through your daily routine, learning path, progress and profile so you know where to begin.",
    details: ["Home is your starting point for daily activities.", "Doer GO supports your training; keep using Learning Lab and your team's other tools."],
  },
  {
    title: "Choose your learning path",
    body: "At the top of every page, find Choose your learning path. Choose the programme your training team has asked you to follow, then select Save path.",
    details: ["Choose Onboarding VMA, Onboarding EC, Onboarding Part-Time, Rematch or Refresher.", "Part-Time asks for your VMA or EC track; Rematch asks for Path A, B or C. Wait for Learning path saved before leaving."],
  },
  {
    title: "Record your attendance",
    body: "If your team has added a Refresher or Doer's University attendance form, you'll see Attendance check-in on Home.",
    details: ["Select Open form and submit the Google Form itself.", "If Google asks you to sign in, use the new-tab option. Your energy check-in is a separate activity, not this attendance form."],
  },
  {
    title: "Start with your energy check-in",
    body: "In Today's missions, choose how you feel right now. There is no right or wrong energy level.",
    details: ["Your check-in opens today's quick reflection.", "Look for the completed mission and saved confirmation before moving on."],
  },
  {
    title: "Write your quick reflection",
    body: "Answer: How will you use your learning today? One specific, practical example is more useful than repeating a lesson title.",
    details: ["For example: I'll use a checklist to review my Founder's social posts before scheduling them.", "Select Submit, then check that Quick reflection is marked complete."],
  },
  {
    title: "Three habits a day",
    body: "Today's boosters are separate from your missions. Open each booster and respond to its actual prompt.",
    details: ["Use a number or a short note where requested, describing what you really did.", "Check the saved status and completed counter. If a response needs revision, use the feedback to make it more specific."],
  },
  {
    title: "Answer quizzes and knowledge checks",
    body: "Read each question carefully, choose or write your answer, and submit it once you're ready.",
    details: ["I'll show feedback explaining what went well or what to review.", "Follow the next action shown by the quiz or knowledge check. A saved answer does not necessarily mean a correct answer; check the result and XP confirmation."],
  },
  {
    title: "Continue your Journey",
    body: "Open Journey to see your programme's stages, completed modules, current session and what's ahead.",
    details: ["Use the current module's Open button to continue learning. Some modules open in Learning Lab or another training tool.", "A knowledge check may appear when you switch modules. Locked stages are not yet available; opening a link alone is not proof of course completion."],
  },
  {
    title: "Try today's mini-challenges",
    body: "Home and Journey preview today's mini-challenges. Open a challenge to read the full prompt and respond in Community.",
    details: ["Follow any evidence or destination instructions in that challenge.", "Select Submit response, read my feedback, and check its completion status. You don't need to submit a completed challenge again."],
  },
  {
    title: "Connect in Community",
    body: "Community brings together mini-challenges, learner activity and rankings so you can learn from other Doers.",
    details: ["Share useful, work-appropriate responses and celebrate other learners' progress.", "Keep Founder, client and personal information out of public responses."],
  },
  {
    title: "Track Growth, XP and streaks",
    body: "Open Growth to review your XP, level, streak and progress. Use Details on the cards to see more.",
    details: ["Activities show their own XP amounts. Check saved results rather than assuming every submission earns points.", "Streaks count consecutive weekday energy check-ins. Saturday and Sunday never add to or break your streak."],
  },
  {
    title: "Make your Doer your own",
    body: "Open Profile and select Edit avatar to visit the Avatar Gallery.",
    details: ["First-time selection goes through Character, Hair and Outfit. Later, use those tabs to edit individual choices.", "Choose an unlocked outfit and select Save my Doer. Your saved identity is shared by Profile and Growth; higher-level outfits stay locked until earned."],
  },
  {
    title: "Find help when you need it",
    body: "Look for the small question-mark controls beside sections. Select one for my tips about that specific activity.",
    details: ["Quick Links at the bottom take you to your team's training and support tools.", "Profile has Take the tour and Share feedback. If something won't save, note the page and message when you report it."],
  },
  {
    title: "You're ready for today",
    body: "Start on Home: confirm your path, complete any attendance form, then work through your energy check-in, reflection and Journey.",
    details: ["Add your boosters and mini-challenges, then review your progress in Growth.", "You can replay this full tour anytime from Profile. I'll be nearby whenever you need a tip."],
  },
];

const RETURNING_STEPS = [
  {
    title: "A more detailed Alfred tour",
    body: "I've expanded the welcome tour to cover your learning path, attendance, missions, quizzes, Journey, Community, Growth and avatar.",
    details: ["Open Profile and select Take the tour to replay the full walkthrough.", "Use Back during the tour to revisit an earlier step."],
  },
  {
    title: "Your daily starting point",
    body: "On Home, confirm My learning path and select Save path after a change. Complete your attendance form if your team has added one.",
    details: ["Energy check-ins and attendance forms are separate.", "Streaks count weekday check-ins only; Saturday and Sunday never add to or break them."],
  },
];

/** First visits and manual replays show the full tour; returning users get a short update. */
export function Tutorial({
  traineeId,
  seen,
  whatsNewSeen,
  launchKey = 0,
  autoOpen = true,
}: {
  traineeId?: string | undefined;
  seen: boolean;
  whatsNewSeen?: string | null;
  launchKey?: number;
  autoOpen?: boolean;
}) {
  const update = useUpdateLearner(traineeId);
  const isNew = !seen;
  const steps = isNew || launchKey > 0 ? NEW_USER_STEPS : RETURNING_STEPS;
  const shouldShow = isNew || whatsNewSeen !== APP_VERSION;
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (autoOpen && traineeId && shouldShow) setOpen(true);
  }, [autoOpen, traineeId, shouldShow]);

  useEffect(() => {
    if (launchKey > 0) {
      setIndex(0);
      setOpen(true);
    }
  }, [launchKey]);

  function finish() {
    setOpen(false);
    if (traineeId) update.mutate({ tutorial_seen: true, whats_new_seen: APP_VERSION });
  }

  const step = steps[index];
  if (!step) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? setOpen(true) : finish())}>
      <DialogContent className="max-h-screen overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{step.title}</DialogTitle>
          <DialogDescription className="sr-only">Quick Tutorial with Alfred</DialogDescription>
        </DialogHeader>
        {index === 0 && <img src={ALFRED_FLYING} alt="Alfred flying in to guide you" className="mx-auto h-40 w-auto object-contain" />}
        <AlfredGuide mood={index === 0 ? "happy" : index + 1 === steps.length ? "congrats" : "guide"}>
          <p>{step.body}</p>
        </AlfredGuide>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
          {step.details.map((detail) => <li key={detail}>{detail}</li>)}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground" aria-live="polite">
            Step {index + 1} of {steps.length}
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={finish}>
              Skip
            </Button>
            {index > 0 && <Button variant="outline" size="sm" onClick={() => setIndex((value) => Math.max(0, value - 1))}><ArrowLeft /> Back</Button>}
            <Button
              size="sm"
              onClick={() => (index + 1 < steps.length ? setIndex(index + 1) : finish())}
            >
              {index + 1 < steps.length ? <>Next <ArrowRight /></> : "Let's begin"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
