import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Check, ClipboardCheck, Flame, LockKeyhole, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  type Achievement,
  type LearnerProfile,
  useAchievements,
  useBoosterCompletions,
  useMyLearner,
} from "@/lib/learner";
import { avatarLooksFor, avatarArtForLevel } from "@/lib/avatar-art";
import { levelInfo, useProgressionLevels } from "@/lib/progression";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type Accomplishment =
  | { kind: "streak"; days: number }
  | { kind: "badge"; badge: Achievement }
  | { kind: "level"; level: number; levelName: string };

type SeenAccomplishments = {
  level: number;
  streak: number;
  badges: string[];
};

const STREAK_MILESTONES = [7, 14, 30];
const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

function unlockedBadge(badge: Achievement, me: LearnerProfile, hasBooster: boolean) {
  if (badge.key === "first_booster") return hasBooster;
  if (badge.xp_threshold !== null) return me.xp >= badge.xp_threshold;
  if (badge.streak_threshold !== null) return me.streak_days >= badge.streak_threshold;
  return false;
}

function storageKey(traineeId: string) {
  return `doer-accomplishments-seen:${traineeId}`;
}

function readSeen(traineeId: string): SeenAccomplishments | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(storageKey(traineeId));
    return value ? (JSON.parse(value) as SeenAccomplishments) : null;
  } catch {
    return null;
  }
}

function writeSeen(traineeId: string, seen: SeenAccomplishments) {
  window.localStorage.setItem(storageKey(traineeId), JSON.stringify(seen));
}

function AccomplishmentHeader({ label }: { label: string }) {
  return (
    <div className="flex h-[22px] w-full items-start justify-between">
      <span className="flex h-[21px] items-center rounded-[3px] bg-accent px-3 text-[9.5px] font-semibold uppercase tracking-normal text-accent-foreground">
        {label}
      </span>
      <DialogClose asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-[22px] rounded-full bg-primary-foreground/20 p-0 text-primary-foreground hover:bg-primary-foreground/30 hover:text-primary-foreground"
          aria-label="Close accomplishment"
        >
          <X className="size-3" />
        </Button>
      </DialogClose>
    </div>
  );
}

function StreakPopup({ days, doer, onContinue }: { days: number; doer?: string | null | undefined; onContinue: () => void }) {
  const art = avatarArtForLevel(2, doer);
  const next = days < 14 ? 14 : days < 30 ? 30 : 60;
  return (
    <>
      <div className="accomplishment-stage h-[235px] px-[18px] pt-[19px]">
        <AccomplishmentHeader label="Training complete" />
        <img
          src={art.url}
          alt="Your Doer celebrating a streak"
          className="mx-auto mt-4 h-[178px] w-[220px] object-cover object-top"
        />
      </div>
      <div className="flex min-h-[275px] flex-col items-center bg-card px-[21px] py-[23px] text-center">
        <DialogTitle className="font-display text-2xl font-bold">{days}-Day Streak</DialogTitle>
        <DialogDescription className="mt-1 max-w-[218px] text-xs leading-[18px]">
          {days === 7 ? "A full week" : `${days} days`} of showing up. Your next milestone is a {next}-day streak
        </DialogDescription>
        <div className="mt-4 flex w-full max-w-[286px] justify-between">
          {DAYS.map((day, index) => (
            <div key={`${day}-${index}`} className="flex w-[22px] flex-col items-center gap-1">
              <Flame className="size-[22px] fill-primary text-primary" aria-hidden />
              <span className="text-[8px] text-muted-foreground">{day}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex h-[33px] items-center rounded-full bg-primary-soft px-7 text-[10px] font-semibold text-primary">
          Streak milestone unlocked
        </div>
        <Button className="mt-[15px] h-[33px] w-full rounded-full text-[10px]" onClick={onContinue}>
          Keep It Going
        </Button>
      </div>
    </>
  );
}

function BadgePopup({ badge, onBadges, onContinue }: { badge: Achievement; onBadges: () => void; onContinue: () => void }) {
  return (
    <>
      <div className="accomplishment-stage h-[235px] px-[18px] pt-[19px]">
        <AccomplishmentHeader label="New badge" />
        <div className="mx-auto mt-6 flex size-[148px] items-center justify-center rounded-full bg-accent">
          {badge.key.includes("quiz") || badge.key.includes("knowledge") ? (
            <ClipboardCheck className="size-[72px] text-accent-foreground" strokeWidth={1.7} />
          ) : (
            <Check className="size-[72px] text-accent-foreground" strokeWidth={2.2} />
          )}
        </div>
      </div>
      <div className="flex min-h-[263px] flex-col items-center bg-card px-[21px] py-[23px] text-center">
        <DialogTitle className="font-display text-2xl font-bold">{badge.name}</DialogTitle>
        <DialogDescription className="mt-1 max-w-[286px] text-xs leading-[18px]">
          {badge.description.replace(/[.!?]+$/, "")}. Badges show on your profile for other Doers to see.
        </DialogDescription>
        <div className="mt-5 flex h-[33px] items-center rounded-full bg-primary-soft px-7 text-[10px] font-semibold text-primary">
          Badge unlocked
        </div>
        <Button className="mt-[10px] h-[33px] w-full rounded-full text-[10px]" onClick={onBadges}>
          See My Badges
        </Button>
        <Button variant="outline" className="mt-[10px] h-[33px] w-full rounded-full text-[10px] text-primary" onClick={onContinue}>
          Keep It Going
        </Button>
      </div>
    </>
  );
}

function LevelPopup({ level, levelName, doer, onWear, wearing }: { level: number; levelName: string; doer?: string | null | undefined; onWear: (outfitLevel: number) => void; wearing: boolean }) {
  const [selectedLevel, setSelectedLevel] = useState(level);
  const art = avatarArtForLevel(selectedLevel, doer);
  const looks = avatarLooksFor(doer);
  return (
    <>
      <div className="accomplishment-stage h-[317px] px-[18px] pt-[19px]">
        <AccomplishmentHeader label={`Level ${level} unlocked`} />
        <img src={art.url} alt={`${art.look} outfit`} className="mx-auto mt-2 h-[266px] w-[178px] object-contain object-bottom" />
      </div>
      <div className="flex min-h-[317px] flex-col items-center bg-card px-[21px] py-[23px] text-center">
        <DialogTitle className="max-w-[308px] font-display text-2xl font-bold leading-7">
          {avatarArtForLevel(level, doer).look} Outfit Unlocked
        </DialogTitle>
        <DialogDescription className="mt-1 max-w-[218px] text-xs leading-[18px]">
          {level} of {looks.length} outfits collected. Keep earning XP to unlock the rest.
        </DialogDescription>
        <div className="mt-5 flex w-full justify-between gap-[7px]">
          {looks.map((item) => {
            const locked = item.level > level;
            return (
              <Button
                key={item.level}
                type="button"
                variant="ghost"
                disabled={locked || wearing}
                aria-label={locked ? `Level ${item.level} outfit locked` : `Select level ${item.level} outfit`}
                aria-pressed={!locked && selectedLevel === item.level}
                onClick={() => setSelectedLevel(item.level)}
                className="h-auto min-w-0 flex-1 flex-col items-center gap-2 rounded-none p-0 hover:bg-transparent disabled:opacity-100"
              >
                <div className={cn("relative flex h-[74px] w-full items-end justify-center overflow-hidden rounded-[13px] border bg-primary-soft px-1", selectedLevel === item.level ? "border-primary ring-1 ring-primary" : "border-border")}>
                  <img src={item.url} alt="" className={cn("h-[69px] w-[46px] object-cover object-top", locked && "grayscale opacity-45")} />
                  {locked && <span className="absolute right-1 top-1 flex size-[18px] items-center justify-center rounded-full bg-foreground text-background"><LockKeyhole className="size-2.5" /></span>}
                </div>
                <span className="text-[11px] font-semibold text-muted-foreground">Lv {item.level}</span>
              </Button>
            );
          })}
        </div>
        <p className="mt-3 text-[10px] font-semibold text-primary">Level {level} · {levelName}</p>
        <Button className="mt-4 h-[33px] w-full rounded-full text-[10px]" disabled={wearing} onClick={() => onWear(selectedLevel)}>
          {wearing ? "Saving…" : "Wear It Now"}
        </Button>
      </div>
    </>
  );
}

export function AccomplishmentPopups() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: me } = useMyLearner();
  const { data: levels = [] } = useProgressionLevels();
  const { data: achievements = [] } = useAchievements();
  const { data: completions = [] } = useBoosterCompletions(me?.id);
  const [queue, setQueue] = useState<Accomplishment[]>([]);
  const initializedFor = useRef<string | null>(null);
  const current = queue[0];
  const level = me ? levelInfo(me.xp, levels) : null;
  const earnedBadges = useMemo(
    () => me ? achievements.filter((badge) => unlockedBadge(badge, me, completions.length > 0)) : [],
    [achievements, completions.length, me],
  );

  useEffect(() => {
    if (!me || !level || initializedFor.current === me.id) return;
    initializedFor.current = me.id;
    const seen = readSeen(me.id);
    const snapshot: SeenAccomplishments = {
      level: level.level,
      streak: me.streak_days,
      badges: earnedBadges.map((badge) => badge.key),
    };
    if (!seen) {
      writeSeen(me.id, snapshot);
      return;
    }

    const next: Accomplishment[] = [];
    if (level.level > seen.level) next.push({ kind: "level", level: level.level, levelName: level.name });
    const streakMilestone = [...STREAK_MILESTONES].reverse().find((days) => me.streak_days >= days && seen.streak < days);
    if (streakMilestone) next.push({ kind: "streak", days: streakMilestone });
    const newBadge = earnedBadges.find((badge) => !seen.badges.includes(badge.key));
    if (newBadge) next.push({ kind: "badge", badge: newBadge });
    writeSeen(me.id, snapshot);
    setQueue(next);
  }, [earnedBadges, level, me]);

  const dismiss = () => setQueue((items) => items.slice(1));
  const wear = useMutation({
    mutationFn: async (outfitLevel: number) => {
      if (!me || current?.kind !== "level") return;
      if (outfitLevel < 1 || outfitLevel > current.level) throw new Error("This outfit is still locked.");
      const avatarDoer = (me as typeof me & { avatar_doer?: string | null }).avatar_doer;
      const art = avatarLooksFor(avatarDoer).find((item) => item.level === outfitLevel);
      if (!art) throw new Error("Outfit not found.");
      const { error } = await supabase.from("trainees").update({ photo_url: art.url } as never).eq("id", me.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["my-learner"] });
      dismiss();
    },
    onError: () => { toast.error("We couldn't save your outfit. Please try again."); },
  });

  if (!current) return null;
  return (
    <Dialog open onOpenChange={(open) => { if (!open) dismiss(); }}>
      <DialogContent
        className="max-h-[calc(100dvh-24px)] w-[calc(100vw-24px)] max-w-[350px] gap-0 overflow-y-auto rounded-[20px] border-0 bg-card p-0 shadow-lift [&>button]:hidden"
        aria-describedby="accomplishment-description"
      >
        <span id="accomplishment-description" className="sr-only">A new Doer GO accomplishment has been unlocked.</span>
        {current.kind === "streak" && <StreakPopup days={current.days} doer={(me as typeof me & { avatar_doer?: string | null } | undefined)?.avatar_doer} onContinue={dismiss} />}
        {current.kind === "badge" && (
          <BadgePopup badge={current.badge} onContinue={dismiss} onBadges={() => { dismiss(); void navigate({ to: "/growth" }); }} />
        )}
        {current.kind === "level" && <LevelPopup key={current.level} level={current.level} levelName={current.levelName} doer={(me as typeof me & { avatar_doer?: string | null } | undefined)?.avatar_doer} onWear={(outfitLevel) => wear.mutate(outfitLevel)} wearing={wear.isPending} />}
      </DialogContent>
    </Dialog>
  );
}