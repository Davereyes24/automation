/** Distinct portrait PNGs for each Doer and hairstyle. */
import female_classic from "@/assets/avatar-custom/female-classic.png";
import female_wavy from "@/assets/avatar-custom/female-wavy.png";
import female_ponytail from "@/assets/avatar-custom/female-ponytail.png";
import female_bun from "@/assets/avatar-custom/female-bun.png";
import female_glasses from "@/assets/avatar-custom/female-glasses.png";
import female_long_straight from "@/assets/avatar-custom/female-long-straight.png";
import female_long_wavy from "@/assets/avatar-custom/female-long-wavy.png";
import female_beach_wave from "@/assets/avatar-custom/female-beach-wave.png";
import male_classic from "@/assets/avatar-custom/male-classic.png";
import male_wavy from "@/assets/avatar-custom/male-wavy.png";
import male_ponytail from "@/assets/avatar-custom/male-ponytail.png";
import male_bun from "@/assets/avatar-custom/male-bun.png";
import male_glasses from "@/assets/avatar-custom/male-glasses.png";
import male_long_straight from "@/assets/avatar-custom/male-long-straight.png";
import male_long_wavy from "@/assets/avatar-custom/male-long-wavy.png";
import male_beach_wave from "@/assets/avatar-custom/male-beach-wave.png";

export const AVATAR_HAIR_PORTRAITS = {
  female: {
    "Classic": female_classic,
    "Wavy": female_wavy,
    "Ponytail": female_ponytail,
    "Bun": female_bun,
    "With glasses": female_glasses,
    "Long straight": female_long_straight,
    "Long wavy": female_long_wavy,
    "Beach wave": female_beach_wave,
  },
  male: {
    "Classic": male_classic,
    "Wavy": male_wavy,
    "Ponytail": male_ponytail,
    "Bun": male_bun,
    "With glasses": male_glasses,
    "Long straight": male_long_straight,
    "Long wavy": male_long_wavy,
    "Beach wave": male_beach_wave,
  },
} as const;

export function avatarPortrait(doer: string | null | undefined, hair: string | null | undefined) {
  const portraits = doer === "male" ? AVATAR_HAIR_PORTRAITS.male : AVATAR_HAIR_PORTRAITS.female;
  return portraits[hair as keyof typeof portraits] ?? portraits.Classic;
}
