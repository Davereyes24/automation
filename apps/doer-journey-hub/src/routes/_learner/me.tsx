import { AlfredHelp } from "@/components/alfred-help";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronDown, CircleCheck, Lock, LogOut } from "lucide-react";
import { avatarArtFromUrl } from "@/lib/avatar-art";

const BACKDROPS = [
  { label: "Lavender", swatch: "bg-secondary", hero: "bg-gradient-to-b from-secondary to-primary-soft", mark: "text-card/50" },
  { label: "Indigo", swatch: "bg-primary", hero: "bg-gradient-to-br from-primary to-primary-deep", mark: "text-primary-foreground/10" },
  { label: "Lime", swatch: "bg-lime", hero: "bg-gradient-to-b from-background to-lime", mark: "text-card/40" },
];

const LEVEL_BARS = [
  "from-foreground to-muted-foreground",
  "from-primary-deep to-chart-2",
  "from-success to-lime",
  "from-primary-deep to-primary",
  "from-warning to-warning/40",
];
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCohort } from "@/lib/data";
import {
  journeyLabel,
  levelFromXp,
  useBoosterCompletions,
  useLessonReflections,
  useMyLearner,
  usePauses,
  useSupportRequest,
} from "@/lib/learner";
import { resolveTrainingPath } from "@/lib/training-paths";
import { DEFAULT_SHIFT, scheduleInfo, suggestUsername } from "@/lib/community";
import { FeedbackDialog } from "@/components/feedback-dialog";
import { Tutorial } from "@/components/tutorial";
import { Button } from "@/components/ui/button";
import { levelInfo, useProgressionLevels } from "@/lib/progression";
import { ErrorState, ProgressBar, ScreenSkeleton, StatTile } from "@/components/learner-ui";
import { useViaUnseenCount } from "@/lib/via-data";

export const Route = createFileRoute("/_learner/me")({
  head: () => ({
    meta: [
      { title: "Your Profile — Doer GO" },
      { name: "description", content: "Your learner identity, progress, programme details and support." },
      { property: "og:title", content: "Your Profile — Doer GO" },
      { property: "og:description", content: "Your details, progress, preferences and help in one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { data: me, isLoading, isError, refetch } = useMyLearner();
  const { data: cohort } = useCohort(me?.cohort_id ?? "");
  const { data: completions = [] } = useBoosterCompletions(me?.id);
  const { data: pauses = [] } = usePauses(me?.id);
  const { data: reflections = [] } = useLessonReflections(me?.id);
  const { data: levels = [] } = useProgressionLevels();
  const support = useSupportRequest(me?.id);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [shiftStart, setShiftStart] = useState(DEFAULT_SHIFT.start);
  const [shiftEnd, setShiftEnd] = useState(DEFAULT_SHIFT.end);
  const [supportKind, setSupportKind] = useState<string | null>(null);
  const [supportText, setSupportText] = useState("");
  const [tutorialLaunch, setTutorialLaunch] = useState(0);
  const [backdrop, setBackdrop] = useState(0);

  useEffect(() => {
    if (!me) return;
    const record = me as typeof me & { shift_start?: string | null; shift_end?: string | null; avatar_backdrop?: number | null };
    setShiftStart((record.shift_start ?? DEFAULT_SHIFT.start).slice(0, 5));
    setShiftEnd((record.shift_end ?? DEFAULT_SHIFT.end).slice(0, 5));
    const saved = record.avatar_backdrop ?? 0;
    setBackdrop(saved >= 0 && saved < BACKDROPS.length ? saved : 0);
  }, [me]);

  if (isLoading) return <ScreenSkeleton rows={3} />;
  if (isError) return <ErrorState message="We couldn't load your profile. Please try again." onRetry={refetch} />;
  if (!me) return <ErrorState message="Complete your first learning activity to start your learner profile." />;

  const identity = me as typeof me & { username?: string | null; ob_cohort_number?: number | null; tutorial_seen?: boolean | null; whats_new_seen?: string | null; avatar_doer?: string | null; avatar_hair?: string | null; avatar_hair_color?: string | null };
  const { level } = levelFromXp(me.xp ?? 0);
  const progression = levelInfo(me.xp ?? 0, levels);
  const schedule = scheduleInfo(shiftStart, shiftEnd);
  const look = avatarArtFromUrl(me.photo_url, progression.level, identity.avatar_doer);

  async function chooseBackdrop(index: number) {
    const previous = backdrop;
    setBackdrop(index);
    const { error } = await supabase.from("trainees").update({ avatar_backdrop: index }).eq("id", me!.id);
    if (error) {
      setBackdrop(previous);
      toast.error("We couldn't save your backdrop. Please try again.");
      return;
    }
    qc.invalidateQueries({ queryKey: ["my-learner"] });
  }

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="mx-auto w-full max-w-5xl pb-8">
      <h1 className="pb-2 font-display text-2xl font-extrabold leading-none lg:pb-4 lg:text-3xl">Profile<AlfredHelp title="Your profile">Your avatar, XP, and programme details live here. Your training team manages your name and path; you can choose your avatar or contact the team from Support.</AlfredHelp></h1>

      <section className="overflow-hidden rounded-t-2xl bg-card lg:rounded-2xl lg:shadow-panel">
        <Link to="/avatar" aria-label="Open avatar gallery" className={`group relative block h-56 overflow-hidden transition-colors lg:h-72 ${BACKDROPS[backdrop]?.hero ?? BACKDROPS[0]!.hero}`}>
          <CircleCheck aria-hidden strokeWidth={2.5} className={`absolute left-1/2 top-1/2 size-full scale-150 translate-x-1/4 translate-y-1/4 ${BACKDROPS[backdrop]?.mark ?? BACKDROPS[0]!.mark}`} />
          <img src={look.url} alt={`Your Doer — Level ${look.level} ${look.look}`} className="absolute inset-x-0 bottom-0 mx-auto h-full w-auto max-w-full object-contain object-bottom pt-4" />
          <span className="absolute right-3 top-3 rounded-full bg-card/85 px-3 py-1 text-xs font-semibold opacity-90 group-hover:opacity-100">Edit avatar</span>
        </Link>

        <div className="space-y-4 px-5 py-4 lg:px-8 lg:py-6">
          <div className="flex items-center justify-between gap-3">
            <span className={`rounded-sm py-1 text-xs font-bold uppercase tracking-wide ${backdrop === 2 ? "" : "bg-lime px-2 text-lime-foreground"}`}>Level {progression.level} · {look.look}</span>
            <span className="text-xs font-bold">@{identity.username ?? suggestUsername(me.full_name)}</span>
          </div>
          <div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-secondary"><div className={`h-full rounded-full bg-gradient-to-r ${LEVEL_BARS[look.level - 1] ?? LEVEL_BARS[0]}`} style={{ width: `${Math.max(4, Math.min(100, progression.percent))}%` }} /></div>
            <div className="mt-1.5 flex justify-between text-xs text-muted-foreground"><span>{progression.isMax ? "Highest level reached" : `${progression.toNext} XP to ${progression.nextName}`}</span><span className="font-bold text-foreground">{me.xp ?? 0} XP</span></div>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider">Backdrop</p>
            <div className="flex gap-2">
              {BACKDROPS.map((option, index) => (
                <button key={option.label} type="button" aria-label={`${option.label} backdrop`} aria-pressed={backdrop === index} onClick={() => chooseBackdrop(index)} className={`size-7 rounded-full border border-border ${option.swatch} ${backdrop === index ? "ring-2 ring-ring ring-offset-2 ring-offset-card" : ""} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`} />
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="space-y-2 pt-2 lg:pt-6">
        <section className="card-soft rounded-2xl p-5 lg:p-7">
          <h2 className="font-display text-sm font-bold lg:text-base">Need a moment?<AlfredHelp title="Your 60-second pause">Take a short reset before your next task. Use the pause to reflect on your focus and the next action you want to take.</AlfredHelp></h2>
           <p className="mt-1 text-xs text-muted-foreground lg:text-sm">Reset before your next task</p>
           <Button asChild size="sm" variant="outline" className="mt-4 h-9 rounded-full px-5 text-xs"><Link to="/pause">Start a 60-second pause</Link></Button>
        </section>
        <div className="flex flex-wrap gap-3">
          <Button type="button" size="sm" variant="outline" className="h-9 rounded-full px-5 text-xs" onClick={() => setTutorialLaunch((value) => value + 1)}>Take the tour</Button>
          <FeedbackDialog traineeId={me.id} className="h-9 px-5 text-xs" />
        </div>
      </div>

      <details className="card-soft group mt-6 overflow-hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between p-5 font-display text-sm font-bold">
          Profile settings
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-6 border-t border-border p-5">
          <div className="grid grid-cols-3 gap-2">
            <StatTile label="Total XP" value={me.xp ?? 0} />
            <StatTile label="Level" value={level} />
            <StatTile label="Streak" value={me.streak_days ?? 0} />
            <StatTile label="Reflections" value={reflections.length} />
            <StatTile label="Boosters" value={completions.length} />
            <StatTile label="Pauses" value={pauses.filter((item) => !item.skipped).length} />
          </div>

          <div className="space-y-2 text-sm">
            <h2 className="font-display font-bold">Programme</h2>
            <Row label="Full name" value={me.full_name} />
            <Row label="Email" value={me.email ?? "—"} />
            <Row label="Cohort" value={cohort?.name ?? "Being assigned"} />
            <Row label="Journey" value={journeyLabel(me.journey)} />
            <Row label="Training path" value={resolveTrainingPath(me).label} />
          </div>

          <p className="text-xs text-muted-foreground">Your name, username and cohort are managed by your training team. Your shift is {shiftStart}–{shiftEnd}, with a break around {schedule.breakLabel}.</p>

          <div className="space-y-3">
            <h2 className="font-display text-sm font-bold">Support<AlfredHelp title="Support">Contact your trainer for learning or programme questions. Report an Issue for something that isn’t working, and include the page, what happened, and what you expected.</AlfredHelp></h2>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <Link to="/via" search={{ tab: "share" }}>Submit Feedback</Link>
              </Button>
              <MyViaButton />
              {[{ key: "contact_trainer", label: "Contact Trainer" }, { key: "issue", label: "Report an Issue" }].map((option) => (
                <Button key={option.key} type="button" size="sm" variant={supportKind === option.key ? "secondary" : "outline"} onClick={() => setSupportKind(supportKind === option.key ? null : option.key)}>{option.label}</Button>
              ))}
            </div>
            {supportKind && <div className="space-y-2">
              <textarea className="input-base min-h-24" value={supportText} onChange={(event) => setSupportText(event.target.value)} placeholder="Tell us what's going on — we'll get back to you." />
              <Button type="button" size="sm" disabled={!supportText.trim() || support.isPending} onClick={() => support.mutate({ kind: supportKind, message: supportText }, { onSuccess: () => { toast.success("Sent — your training team will be in touch."); setSupportText(""); setSupportKind(null); }, onError: () => toast.error("We couldn't send that. Please try again.") })}>Send</Button>
            </div>}
          </div>

          <Button type="button" variant="outline" className="w-full" onClick={signOut}><LogOut className="size-4" /> Log out</Button>
        </div>
      </details>

      <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
        <Lock className="size-3" /> Locked avatar looks unlock as you level up.
      </div>
      <Tutorial traineeId={me.id} seen={!!identity.tutorial_seen} whatsNewSeen={identity.whats_new_seen ?? null} launchKey={tutorialLaunch} autoOpen={false} />
    </div>
  );
}

function MyViaButton() {
  const { data: unseen = 0 } = useViaUnseenCount();
  return (
    <Button asChild size="sm" variant="outline">
      <Link to="/via" search={{ tab: "mine" }} className="inline-flex items-center gap-1.5">
        My VIA
        {unseen > 0 && (
          <span className="size-2 rounded-full bg-danger">
            <span className="sr-only">New VIA update</span>
          </span>
        )}
      </Link>
    </Button>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between gap-3"><span className="text-muted-foreground">{label}</span><span className="text-right font-medium">{value}</span></div>;
}