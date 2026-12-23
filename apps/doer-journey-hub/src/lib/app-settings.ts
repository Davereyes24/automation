import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const ATTENDANCE_FORM_KEYS = {
  RF: "attendance_form_rf",
  DU: "attendance_form_du",
} as const;

export function useAppSettings() {
  return useQuery({
    queryKey: ["app-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("app_settings").select("key, value");
      if (error) throw error;
      return Object.fromEntries((data ?? []).map((r) => [r.key, r.value ?? ""])) as Record<string, string>;
    },
  });
}

export function useSaveAppSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, value }: { key: string; value: string }) => {
      const { error } = await supabase
        .from("app_settings")
        .upsert({ key, value: value.trim() || null, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["app-settings"] }),
  });
}

/** Turns a Google Forms link into its embeddable form. */
export function embedUrl(url: string) {
  if (/docs\.google\.com\/forms/.test(url) && !/embedded=true/.test(url)) {
    return url + (url.includes("?") ? "&" : "?") + "embedded=true";
  }
  return url;
}
