/**
 * Doer avatar artwork per progression level (from the DOER GO mock-ups).
 * Level art is unlocked by the learner's current level.
 */
import level1 from "@/assets/avatar-levels/level-1.png.asset.json";
import level2 from "@/assets/avatar-levels/level-2.png.asset.json";
import level3 from "@/assets/avatar-levels/level-3.png.asset.json";
import level4 from "@/assets/avatar-levels/level-4.png.asset.json";
import level5 from "@/assets/avatar-levels/level-5.png.asset.json";
import portrait from "@/assets/avatar-levels/portrait.png.asset.json";
import maleLevel1 from "@/assets/avatar-custom/male-outfit-base.png";
import maleLevel2 from "@/assets/avatar-custom/male-outfit-level-2.png";
import maleLevel3 from "@/assets/avatar-custom/male-outfit-level-3.png";
import maleLevel4 from "@/assets/avatar-custom/male-outfit-level-4.png";
import maleLevel5 from "@/assets/avatar-custom/male-outfit-level-5.png";

export type AvatarLevelArt = {
  level: number;
  /** Short look name shown under the avatar. */
  look: string;
  url: string;
  /** Tailwind classes for the backdrop that matches the look. */
  backdrop: string;
};

export const AVATAR_LEVEL_ART: AvatarLevelArt[] = [
  { level: 1, look: "Origin", url: level1.url, backdrop: "bg-secondary" },
  { level: 2, look: "Rising", url: level2.url, backdrop: "bg-primary-soft" },
  { level: 3, look: "Powered Up", url: level3.url, backdrop: "bg-success-soft" },
  { level: 4, look: "Mission Ready", url: level4.url, backdrop: "bg-primary-soft" },
  { level: 5, look: "Doer Hero", url: level5.url, backdrop: "bg-warning-soft" },
];

export const MALE_AVATAR_LEVEL_ART: AvatarLevelArt[] = AVATAR_LEVEL_ART.map((art, index) => ({
  ...art,
  url: [maleLevel1, maleLevel2, maleLevel3, maleLevel4, maleLevel5][index] ?? maleLevel1,
}));

export function avatarLooksFor(doer: string | null | undefined): AvatarLevelArt[] {
  return doer === "male" ? MALE_AVATAR_LEVEL_ART : AVATAR_LEVEL_ART;
}

export const AVATAR_PORTRAIT_URL = portrait.url;

export function avatarArtForLevel(level: number, doer?: string | null): AvatarLevelArt {
  const sorted = [...avatarLooksFor(doer)].sort((a, b) => a.level - b.level);
  let match = sorted[0]!;
  for (const art of sorted) {
    if (level >= art.level) match = art;
  }
  return match;
}

export function avatarArtFromUrl(url: string | null | undefined, fallbackLevel: number, doer?: string | null): AvatarLevelArt {
  const saved = [...AVATAR_LEVEL_ART, ...MALE_AVATAR_LEVEL_ART].find((art) => art.url === url);
  // Earlier male selections saved the female artwork URL; retain their outfit level while correcting the character.
  return avatarArtForLevel(saved?.level ?? fallbackLevel, doer);
}
