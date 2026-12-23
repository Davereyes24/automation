/**
 * Level ladder and RAG thresholds — both admin-configurable in the database.
 */
import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { RiskLevel } from "@/lib/domain";

export type ProgressionLevel = { level: number; name: string; xp_threshold: number };

export const FALLBACK_LEVELS: ProgressionLevel[] = [
  { level: 1, name: "Rookie Doer", xp_threshold: 0 },
  { level: 2, name: "Rising Doer", xp_threshold: 100 },
  { level: 3, name: "Steady Doer", xp_threshold: 300 },
  { level: 4, name: "Pro Doer", xp_threshold: 600 },
  { level: 5, name: "Founder-Ready Doer", xp_threshold: 1000 },
];

export function useProgressionLevels() {
  return useQuery({
    queryKey: ["progression-levels"],
    queryFn: async (): Promise<ProgressionLevel[]> => {
      const { data, error } = await supabase
        .from("progression_levels")
        .select("level, name, xp_threshold")
        .order("xp_threshold", { ascending: true });
      if (error) throw new Error(error.message);
      const rows = (data ?? []) as ProgressionLevel[];
      return rows.length ? rows : FALLBACK_LEVELS;
    },
    staleTime: 5 * 60 * 1000,
  });
}

/** Current level, its name, progress into it and XP left to the next one. */
export function levelInfo(xp: number, levels: ProgressionLevel[] = FALLBACK_LEVELS) {
  const source = levels.length ? levels : FALLBACK_LEVELS;
  const ladder = [...source].sort((a, b) => a.xp_threshold - b.xp_threshold);

  let index = 0;
  for (let i = 0; i < ladder.length; i++) {
    if (xp >= ladder[i]!.xp_threshold) index = i;
  }
  const current = ladder[index]!;
  const next = ladder[index + 1] ?? null;
  const span = next ? next.xp_threshold - current.xp_threshold : 0;
  const into = xp - current.xp_threshold;
  return {
    level: current.level,
    name: current.name,
    nextName: next?.name ?? null,
    toNext: next ? Math.max(0, next.xp_threshold - xp) : 0,
    percent: next && span > 0 ? Math.min(100, Math.round((into / span) * 100)) : 100,
    isMax: !next,
  };
}

const LEVEL_SEEN_KEY = "doer-level-seen";

/** Small, simple level-up recognition — no heavy animation. */
export function useLevelUpCelebration(xp: number | undefined, levels: ProgressionLevel[]) {
  const shown = useRef(false);
  useEffect(() => {
    if (xp === undefined || shown.current || typeof window === "undefined") return;
    const { level, name } = levelInfo(xp, levels);
    const stored = Number(window.localStorage.getItem(LEVEL_SEEN_KEY) ?? "0");
    if (stored && level > stored) {
      shown.current = true;
      toast.success(`Level up! You're now Level ${level} — ${name} 🎉`, { duration: 6000 });
    }
    window.localStorage.setItem(LEVEL_SEEN_KEY, String(level));
  }, [xp, levels]);
}

/** ---------- RAG thresholds ---------- */

export type RagThreshold = {
  id: string;
  journey: string;
  day_number: number | null;
  red_below: number;
  amber_max: number;
  active: boolean;
};

export const DEFAULT_RAG = { red_below: 30, amber_max: 50 };

export function useRagThresholds() {
  return useQuery({
    queryKey: ["rag-thresholds"],
    queryFn: async (): Promise<RagThreshold[]> => {
      const { data, error } = await supabase
        .from("rag_thresholds")
        .select("id, journey, day_number, red_below, amber_max, active")
        .order("journey", { ascending: true })
        .order("day_number", { ascending: true, nullsFirst: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as RagThreshold[];
    },
    staleTime: 5 * 60 * 1000,
  });
}

/** Most specific match wins: journey+day, then journey, then the global default. */
export function thresholdFor(rows: RagThreshold[], journey?: string | null, day?: number | null) {
  const active = rows.filter((r) => r.active);
  return (
    (journey && day != null
      ? active.find((r) => r.journey === journey && r.day_number === day)
      : undefined) ??
    (journey ? active.find((r) => r.journey === journey && r.day_number == null) : undefined) ??
    active.find((r) => r.journey === "*" && r.day_number == null) ??
    DEFAULT_RAG
  );
}

export function ragFromDailyXp(
  dailyXp: number,
  threshold: { red_below: number; amber_max: number } = DEFAULT_RAG,
): RiskLevel {
  if (dailyXp < threshold.red_below) return "red";
  if (dailyXp <= threshold.amber_max) return "yellow";
  return "green";
}
