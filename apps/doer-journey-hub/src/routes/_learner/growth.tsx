import { AlfredHelp } from "@/components/alfred-help";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Award,
  BookOpenCheck,
  Check,
  ChevronDown,
  Flame,
  LockKeyhole,
  MessageCircleMore,
  Sprout,
  Star,
  Trophy,
  Users,
} from "lucide-react";
import {
  bestStreak,
  streakFrom,
  useAchievements,
  useBoosterCompletions,
  useLessonReflections,
  useMyCheckins,
  useMyLearner,
  withinLastDays,
} from "@/lib/learner";
import { rankOf, useLeaderboard } from "@/lib/community";
import { levelInfo, useProgressionLevels } from "@/lib/progression";
import { useLearningLab } from "@/lib/learning-lab";
import { avatarArtFromUrl } from "@/lib/avatar-art";
import { avatarPortrait } from "@/lib/avatar-portraits";
import { Button, Card, CardHeader, CardContent, Badge } from "@/design-system/cozy-code-library-0dea18";
import { LearnerEmpty, ProgressBar, ScreenSkeleton } from "@/components/learner-ui";
import { cn } from "@/lib/utils";
import { effectiveCohortDay, useCohort, workbookDay } from "@/lib/data";
import { todayIso } from "@/lib/learner";
import { BoostersCard } from "@/components/boosters-card";
import { DailyChallengesPreview } from "@/components/daily-challenges-preview";

export const Route = createFileRoute("/_learner/growth")({
  head: () => ({
    meta: [
      { title: "Growth — Doer GO" },
      { name: "description", content: "Your Doer GO progress, streaks, badges and rewards." },
      { property: "og:title", content: "Growth — Doer GO" },
      { property: "og:description", content: "Your progress, streaks, badges and rewards." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GrowthPage,
});

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];
const BADGE_ICONS = [Sprout, MessageCircleMore, Flame, Star, Users, BookOpenCheck];

function GrowthPage() {
  const [showRank, setShowRank] = useState(false);
  const [showWeek, setShowWeek] = useState(false);
  const { data: me, isLoading } = useMyLearner();
  const { data: checkins = [] } = useMyCheckins(me?.id);
  const { data: completions = [] } = useBoosterCompletions(me?.id);
  const { data: reflections = [] } = useLessonReflections(me?.id);
  const { data: achievements = [] } = useAchievements();
  const { data: board = [] } = useLeaderboard();
  const { data: levels = [] } = useProgressionLevels();
  const { data: learningLab } = useLearningLab(me?.id, Boolean(me));
  const { data: cohort } = useCohort(me?.cohort_id ?? "");

  if (isLoading) return <ScreenSkeleton rows={5} />;

  const xp = me?.xp ?? 0;
  const streak = me?.streak_days ?? 0;
  const { level, name: levelName, percent, toNext, nextName, isMax } = levelInfo(xp, levels);
   const avatarIdentity = me as typeof me & { avatar_doer?: string | null; avatar_hair?: string | null } | undefined;
   const avatar = avatarArtFromUrl(me?.photo_url, level, avatarIdentity?.avatar_doer);
  const myRank = rankOf(board, me?.id);
  const sortedBoard = [...board].sort((a, b) => b.xp - a.xp);
  const myIndex = sortedBoard.findIndex((row) => row.id === me?.id);
  const neighbours = myIndex < 0 ? [] : sortedBoard.slice(Math.max(0, myIndex - 1), myIndex + 2);
  const recentCheckins = checkins.filter((item) => withinLastDays(item.checkin_date, 7));
  const recentBoosters = completions.filter((item) => withinLastDays(item.completed_on, 7));
  const completedModules = learningLab?.learners[0]?.coursesCompleted ?? 0;
  const checkinStreak = Math.max(streak, streakFrom(checkins.map((item) => item.checkin_date)));
  const strongestStreak = Math.max(checkinStreak, bestStreak(checkins.map((item) => item.checkin_date)));

  const unlocked = (key: string, xpThreshold: number | null, streakThreshold: number | null) => {
    if (key === "first_booster") return completions.length > 0;
    if (xpThreshold !== null) return xp >= xpThreshold;
    if (streakThreshold !== null) return streak >= streakThreshold;
    return false;
  };
  const visibleBadges = achievements.filter((item) => item.kind !== "milestone").slice(0, 6);
  const fallbackBadges = [
    { id: "first", key: "first_checkin", name: "First check-in", description: "Complete your first check-in", xp_threshold: 1, streak_threshold: null },
    { id: "report", key: "reporting", name: "Reporting Pro", description: "Complete a reflection", xp_threshold: 50, streak_threshold: null },
    { id: "streak", key: "streak", name: "5-day streak", description: "Stay consistent for five days", xp_threshold: null, streak_threshold: 5 },
    { id: "quiz", key: "quiz", name: "Quiz Whiz", description: "Complete a knowledge check", xp_threshold: 100, streak_threshold: null },
    { id: "community", key: "community", name: "Community Starter", description: "Join a cohort activity", xp_threshold: 150, streak_threshold: null },
    { id: "module", key: "module", name: "Module Master", description: "Complete a learning module", xp_threshold: 250, streak_threshold: null },
  ];
  const badges = visibleBadges.length >= 6 ? visibleBadges : fallbackBadges;

  if (!me) return <LearnerEmpty message="We couldn't load your Growth profile right now." />;

  return (
    <div className="mx-auto w-full pb-5 lg:pb-10">
      <header className="mb-4 lg:mb-6">
        <h1 className="font-display text-2xl font-extrabold lg:text-3xl">Growth<AlfredHelp title="Growth">Your saved XP builds your level and unlocks rewards. Your first Doer GO open each Philippine day earns 5 XP; repeat opens earn no extra points. Learning activities earn their own rewards, and streaks still come from weekday check-ins.</AlfredHelp></h1>
        <p className="mt-1 text-sm text-muted-foreground">Your progress, streaks and rewards</p>
      </header>

      <div className="space-y-3 lg:space-y-4">
        <Card><CardHeader><div className="flex items-center gap-6 lg:gap-8">
          
             <div className="relative h-48 w-24 shrink-0 lg:h-56 lg:w-36">
               <img src={avatar.url} alt={`Level ${level} Doer outfit`} className="h-full w-full object-contain object-bottom" />
               <img src={avatarPortrait(avatarIdentity?.avatar_doer, avatarIdentity?.avatar_hair)} alt="Your selected hairstyle" className="absolute bottom-2 right-2 size-11 rounded-full border border-border bg-card object-cover object-top" />
            </div>
            <div className="min-w-0 flex-1">
              <Badge variant="success">
                {levelName}
              </Badge>
              <h2 className="mt-3 font-display text-xl font-extrabold lg:text-2xl">Level {level}</h2>
              <p className="mt-3 text-sm font-medium text-muted-foreground">
                {xp} XP {isMax ? "· Top level reached" : `· ${toNext} XP to ${nextName}`}
              </p>
              <div className="mt-3">
                <ProgressBar value={percent} />
              </div>
            </div>
          </div></CardHeader>
        </Card>

        <Card><CardHeader>
          <h2 className="font-display text-sm font-bold lg:text-base">{strongestStreak}-day streak<AlfredHelp title="Streaks">Keep checking in on consecutive weekdays to build your streak. Saturday and Sunday never add to or break it. This section shows your strongest recorded streak.</AlfredHelp></h2>
          </CardHeader><CardContent><div className="grid grid-cols-7 gap-3 lg:gap-7">
            {DAYS.map((day, index) => {
              const active = index < 5 && index < Math.min(5, checkinStreak);
              return (
                <div key={`${day}-${index}`} className="flex flex-col items-center gap-1.5">
                  <span className={cn("flex size-6 items-center justify-center rounded-full", active ? "bg-secondary text-primary" : "bg-secondary text-muted-foreground")}>
                    {active ? <Check className="size-3.5" strokeWidth={2} /> : null}
                  </span>
                  <span className="text-xs font-medium text-muted-foreground">{day}</span>
                </div>
              );
            })}
          </div></CardContent>
        </Card>

        <Card><CardHeader>
          <h2 className="font-display text-sm font-bold lg:text-base">Badges<AlfredHelp title="Badges">Each badge has a milestone to reach. Locked badges become available as your recorded XP, streak, or activity meets that milestone.</AlfredHelp></h2>
          </CardHeader><CardContent><div className="grid grid-cols-3 gap-x-2 gap-y-6">
            {badges.slice(0, 6).map((badge, index) => {
              const Icon = BADGE_ICONS[index] ?? Award;
              const earned = unlocked(badge.key, badge.xp_threshold, badge.streak_threshold);
              return (
                <div key={badge.id} className={cn("flex min-w-0 flex-col items-center text-center", !earned && "opacity-50")} title={badge.description}>
                  <span className={cn("flex size-11 items-center justify-center rounded-full", earned ? (index === 1 ? "bg-lime text-lime-foreground" : index === 2 ? "bg-primary text-primary-foreground" : "bg-secondary text-primary") : "bg-secondary text-muted-foreground")}>
                    {earned ? <Icon className="size-5" /> : <LockKeyhole className="size-4" />}
                  </span>
                  <span className="mt-2 w-full text-xs font-medium lg:text-sm">{badge.name}</span>
                </div>
              );
            })}
          </div></CardContent>
        </Card>

        <Card>
          <CardHeader><div className="flex items-center gap-2">
            <Trophy className="size-5 text-primary" />
            <h2 className="min-w-0 flex-1 truncate font-display text-sm font-bold">
              {myRank ? `Top ${myRank.rank}% of active Doers` : "Your nearest active Doers"}
            </h2>
            <Button variant="ghost" size="sm" onClick={() => setShowRank((value) => !value)} aria-expanded={showRank}>
              {showRank ? "Hide" : "Details"}<ChevronDown className={cn("size-3 transition-transform", showRank && "rotate-180")} />
            </Button>
          </div></CardHeader>
          {showRank && (
            <CardContent><div className="border-t border-border pt-3">
              {neighbours.length === 0 ? <p className="py-3 text-xs text-muted-foreground">Your nearby ranking will appear here.</p> : (
                <ol className="space-y-1">
                  {neighbours.map((row) => (
                    <li key={row.id} className={cn("flex items-center gap-2 rounded-md px-2 py-2 text-sm", row.id === me.id ? "bg-primary-soft text-primary" : "bg-secondary/60")}>
                      <span className="mr-2 size-5 rounded-full bg-primary-soft" />
                      <span className="min-w-0 flex-1 truncate font-semibold">@{row.username}{row.id === me.id ? " · you" : ""}</span>
                      <span className="font-semibold tabular-nums">{row.xp} XP</span>
                    </li>
                  ))}
                </ol>
              )}
              <Button asChild variant="link">
                <Link to="/community">View leaderboard →</Link>
              </Button>
            </div></CardContent>
          )}
        </Card>

        <Card>
          <CardHeader><div className="flex items-center">
            <h2 className="min-w-0 flex-1 font-display text-sm font-bold">This week</h2>
            <Button variant="ghost" size="sm" onClick={() => setShowWeek((value) => !value)} aria-expanded={showWeek}>
              {showWeek ? "Hide" : "Details"}<ChevronDown className={cn("size-3 transition-transform", showWeek && "rotate-180")} />
            </Button>
          </div></CardHeader>
          {showWeek && (
            <CardContent><dl className="space-y-3 border-t border-border pt-4 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Modules completed</dt><dd className="font-semibold tabular-nums">{completedModules}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">On-time check-ins</dt><dd className="font-semibold tabular-nums">{recentCheckins.length} of 5</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Boosters logged</dt><dd className="font-semibold tabular-nums">{recentBoosters.length} of 15</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Reflections completed</dt><dd className="font-semibold tabular-nums">{reflections.filter((item) => withinLastDays(item.created_at, 7)).length}</dd></div>
            </dl></CardContent>
          )}
        </Card>

        <BoostersCard traineeId={me.id} dayNumber={workbookDay(effectiveCohortDay(cohort, me))} doneIds={new Set(completions.filter((c) => c.completed_on === todayIso()).map((c) => c.booster_id))} />
        <DailyChallengesPreview traineeId={me.id} dayNumber={workbookDay(effectiveCohortDay(cohort, me))} />
      </div>
    </div>
  );
}