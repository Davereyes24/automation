import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { submitLearnerAction } from "@/lib/learner-actions.functions";

export type WorkbookSubmission = {
  id: string;
  activity_type: "booster" | "challenge" | "question";
  workbook_id: string;
  response_text: string;
  validation_status: "accepted" | "followup" | "rejected";
  validation_reason: string | null;
  xp_awarded: number;
  completed_on: string;
};

export function useWorkbookSubmissions(traineeId?: string) {
  return useQuery({
    enabled: Boolean(traineeId),
    queryKey: ["workbook-submissions", traineeId ?? ""],
    queryFn: async () => {
      if (!traineeId) return [];
      const { data, error } = await supabase
        .from("workbook_activity_submissions")
        .select("id,activity_type,workbook_id,response_text,validation_status,validation_reason,xp_awarded,completed_on")
        .eq("trainee_id", traineeId)
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as WorkbookSubmission[];
    },
  });
}

export function useSubmitWorkbookActivity() {
  const submit = useServerFn(submitLearnerAction);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      activityType: "booster" | "challenge" | "question";
      workbookId: string;
      dayNumber: number;
      responseText: string;
    }) => submit({ data: { kind: "workbook_activity", ...input } }),
    onSuccess: () => {
      ["workbook-submissions", "my-learner", "xp-events", "leaderboard", "daily-xp", "community-feed"].forEach((key) =>
        qc.invalidateQueries({ queryKey: [key] }),
      );
    },
  });
}
