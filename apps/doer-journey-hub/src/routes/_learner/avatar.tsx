import { AlfredHelp } from "@/components/alfred-help";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AvatarBuilder, HAIR_STYLES, type AvatarChoice } from "@/components/avatar-builder";
import { Button } from "@/design-system/cozy-code-library-0dea18";
import { ErrorState, ScreenSkeleton } from "@/components/learner-ui";
import { supabase } from "@/integrations/supabase/client";
import { avatarArtFromUrl, avatarLooksFor } from "@/lib/avatar-art";
import { useMyLearner } from "@/lib/learner";
import { levelInfo, useProgressionLevels } from "@/lib/progression";

export const Route = createFileRoute("/_learner/avatar")({
  head: () => ({ meta: [
    { title: "Avatar Gallery — Doer GO" },
    { name: "description", content: "Choose your Doer face, hairstyle, and unlocked clothing." },
    { property: "og:title", content: "Avatar Gallery — Doer GO" },
    { property: "og:description", content: "Choose your Doer face, hairstyle, and unlocked clothing." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AvatarGalleryPage,
});

function AvatarGalleryPage() {
  const { data: me, isLoading, isError, refetch } = useMyLearner();
  const { data: levels = [] } = useProgressionLevels();
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  if (isLoading) return <ScreenSkeleton rows={3} />;
  if (isError) return <ErrorState message="We couldn't load your Doer. Please try again." onRetry={refetch} />;
  if (!me) return <ErrorState message="Your learner profile isn't ready yet." />;

  const identity = me as typeof me & { avatar_doer?: string | null; avatar_hair?: string | null; avatar_hair_color?: string | null };
  const level = levelInfo(me.xp ?? 0, levels).level;
  const doer = identity.avatar_doer === "male" ? "male" : "female";
  const savedLook = avatarArtFromUrl(me.photo_url, level, doer);
  const initialChoice: AvatarChoice = {
    doer,
    hair: identity.avatar_hair ?? HAIR_STYLES[0],
    hairColor: identity.avatar_hair_color ?? "jet",
    lookUrl: savedLook.level <= level ? savedLook.url : avatarLooksFor(doer)[0]?.url ?? savedLook.url,
  };
  const traineeId = me.id;

  async function save(choice: AvatarChoice) {
    if (saving) return;
    const allowedLook = avatarLooksFor(choice.doer).find((look) => look.url === choice.lookUrl && look.level <= level);
    if (!allowedLook || !HAIR_STYLES.some((style) => style === choice.hair)) {
      toast.error("That avatar choice isn't available yet.");
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.from("trainees").update({
        photo_url: allowedLook.url,
        avatar_doer: choice.doer,
        avatar_hair: choice.hair,
        avatar_hair_color: choice.hairColor,
      } as never).eq("id", traineeId);
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["my-learner"] });
      toast.success("Your Doer has been saved.");
      await navigate({ to: "/me" });
    } catch {
      toast.error("We couldn't save your avatar. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="pb-8">
      <div className="mx-auto mb-5 flex w-full max-w-2xl items-center gap-3">
        <Button asChild variant="ghost" size="icon" aria-label="Back to Profile"><Link to="/me"><ArrowLeft className="size-5" /></Link></Button>
        <h1 className="font-display text-2xl font-extrabold">Select your avatar<AlfredHelp title="Avatar gallery">Choose your character, hairstyle, and an unlocked outfit, then save your Doer. Saved choices appear in Profile and Growth. Higher-level clothing unlocks as you earn XP.</AlfredHelp></h1>
      </div>
      <AvatarBuilder key={me.id} value={initialChoice} level={level} editing={Boolean(identity.avatar_doer)} saving={saving} onSave={save} onCancel={() => navigate({ to: "/me" })} />
    </div>
  );
}