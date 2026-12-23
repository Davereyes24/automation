import { Lock, Medal } from "lucide-react";
import { AVATAR_LEVEL_ART, avatarArtForLevel } from "@/lib/avatar-art";
import { cn } from "@/lib/utils";

export function DashboardAvatar({
  name,
  username,
  level = 1,
  levelName,
  xp = 0,
  compact = false,
}: {
  name: string;
  username?: string | null | undefined;
  level?: number;
  levelName?: string | null | undefined;
  xp?: number;
  compact?: boolean;
}) {
  const art = avatarArtForLevel(level);

  return (
    <section className="card-soft overflow-hidden" aria-labelledby="avatar-title">
      <div className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 pt-5", compact && "sr-only")}>
        <div className="min-w-0">
          <p className="stat-label">Your Doer</p>
          <h2 id="avatar-title" className="truncate font-display text-lg font-bold">
            {name}
          </h2>
          {username && <p className="truncate text-xs text-muted-foreground">@{username}</p>}
        </div>
        <Medal className="size-5 shrink-0 text-primary" aria-hidden />
      </div>

      <div className={cn("relative mt-4 h-72 overflow-hidden transition-colors", art.backdrop, compact && "mt-0 h-[220px]")}>
        <div className="absolute inset-x-8 bottom-4 h-7 rounded-full bg-foreground/10 blur-lg" />
        <img
          src={art.url}
          alt={`Your Doer at level ${art.level}`}
          width={825}
          height={660}
          loading="lazy"
          className={cn("absolute inset-0 h-full w-full object-contain object-bottom px-3 pt-3", compact && "px-6 pt-5")}
        />
        <div className={cn("absolute left-4 top-4 rounded-full bg-background/85 px-3 py-1 text-xs font-semibold shadow-sm", compact && "hidden")}>
          Level {level}
          {levelName ? ` · ${levelName}` : ""}
        </div>
      </div>

      <div className={cn("space-y-3 p-5", compact && "p-4")}>
        {compact && <p className="text-center text-sm font-bold">@{username || name}</p>}
        {!compact && <p className="text-sm font-semibold">{art.look}</p>}
        {compact && (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <span className="inline-flex w-fit rounded-sm bg-accent px-2 py-1 text-[10px] font-bold uppercase text-accent-foreground">Level {level} · {levelName || art.look}</span>
            <span className="text-xs font-bold uppercase">{xp} XP</span>
          </div>
        )}
        {compact && <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full w-[72%] rounded-full bg-primary" /></div>}
        <div>
          <p className={cn("mb-2 text-xs font-semibold text-muted-foreground", compact && "text-[10px] uppercase tracking-[0.08em]")}>{compact ? "Looks" : "Looks you unlock"}</p>
          <ul className={cn("grid grid-cols-5 gap-2", compact && "flex gap-2")} aria-label="Avatar looks by level">
            {AVATAR_LEVEL_ART.map((option) => {
              const unlocked = level >= option.level;
              return (
                <li key={option.level} className="min-w-0">
                  <div
                    className={cn(
                      "relative aspect-square overflow-hidden rounded-xl border",
                      compact && "size-8 rounded-full",
                      option.backdrop,
                      unlocked ? "border-primary/40" : "border-border",
                    )}
                    title={unlocked ? option.look : `Unlocks at level ${option.level}`}
                  >
                    <img
                      src={option.url}
                      alt={unlocked ? option.look : ""}
                      loading="lazy"
                      className={cn(
                        "h-full w-full object-cover object-top",
                        !unlocked && "opacity-25 grayscale",
                      )}
                    />
                    {!unlocked && (
                      <span className="absolute inset-0 grid place-items-center">
                        <Lock className="size-3.5 text-foreground/60" aria-hidden />
                        <span className="sr-only">Unlocks at level {option.level}</span>
                      </span>
                    )}
                  </div>
                  {!compact && <p className="mt-1 text-center text-[10px] text-muted-foreground">L{option.level}</p>}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
