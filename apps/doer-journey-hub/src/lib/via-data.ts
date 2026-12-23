import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { ViaDisposition, ViaDraft, ViaStatus, ViaTriage } from "./via";

export type RpcClient = {
  rpc: (
    name: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;
};

export type ViaReviewPatch = Partial<{
  triage_level: ViaTriage;
  status: ViaStatus;
  owner_id: string | null;
  summary: string;
  next_step: string;
  target_date: string | null;
  committee_decision: string;
  disposition: ViaDisposition | null;
  disposition_reason: string;
  reply: string;
  acknowledged: boolean;
}>;

export type ViaMySubmission = {
  id: string;
  via_code: string;
  created_at: string;
  pathway: string;
  category: string;
  about: string | null;
  details: string;
  status: ViaStatus;
  disposition: ViaDisposition | null;
  disposition_reason: string | null;
  reply: string | null;
  last_update_at: string | null;
  xp_awarded_at: string | null;
};

export async function submitVia(
  client: RpcClient,
  draft: ViaDraft,
): Promise<{ id: string; via_code: string }> {
  const { data, error } = await client.rpc("via_submit", {
    p_pathway: draft.pathway,
    p_category: draft.category,
    p_about: draft.about.trim() ? draft.about : null,
    p_details: draft.details,
    p_intent: draft.intent,
    p_visibility: draft.visibility,
    p_contact_ok: draft.visibility === "anonymous" ? null : draft.contact_ok,
    p_recognition_consent: draft.recognition_consent,
  });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error("VIA submission returned no result");
  return row as { id: string; via_code: string };
}

/** Returns the updated row (via_review RETURNS via_submissions), or null if none came back. */
export async function reviewVia(
  client: RpcClient,
  id: string,
  patch: ViaReviewPatch,
): Promise<{ last_update_at: string | null } | null> {
  const { data, error } = await client.rpc("via_review", { p_id: id, p_patch: patch });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== "object") return null;
  const lastUpdateAt = (row as { last_update_at?: unknown }).last_update_at;
  return { last_update_at: typeof lastUpdateAt === "string" ? lastUpdateAt : null };
}

// The generated client types rpc() per function; the helpers above take a minimal shape.
const rpcClient = supabase as unknown as RpcClient;

export function useViaSubmitMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (draft: ViaDraft) => submitVia(rpcClient, draft),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["via"] }),
  });
}

export function useMyViaSubmissions() {
  return useQuery({
    queryKey: ["via", "mine"],
    queryFn: async (): Promise<ViaMySubmission[]> => {
      const { data, error } = await rpcClient.rpc("via_my_submissions");
      if (error) throw new Error(error.message);
      return (data ?? []) as ViaMySubmission[];
    },
  });
}

/** True when the RPC is not deployed yet (PostgREST PGRST202 / Postgres 42883). */
export function isMissingFunctionError(error: { message?: string; code?: string } | null) {
  if (!error) return false;
  return (
    error.code === "PGRST202" ||
    error.code === "42883" ||
    (error.message ?? "").includes("Could not find the function")
  );
}

/**
 * Unseen VIA updates for the signed-in learner. Runs on every learner page, so a missing
 * function (app deployed before the migration) counts as 0 instead of failing.
 */
export async function fetchUnseenCount(client: RpcClient): Promise<number> {
  const { data, error } = await client.rpc("via_my_unseen_count");
  if (error) {
    if (isMissingFunctionError(error)) return 0;
    throw new Error(error.message);
  }
  return typeof data === "number" ? data : 0;
}

export function useViaUnseenCount() {
  return useQuery({
    queryKey: ["via", "unseen"],
    queryFn: () => fetchUnseenCount(rpcClient),
    retry: false,
  });
}

export function useMarkViaSeen() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await rpcClient.rpc("via_mark_seen");
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["via"] }),
  });
}

export type ViaQueueRow = Awaited<ReturnType<typeof fetchViaQueue>>[number];

async function fetchViaQueue() {
  const { data, error } = await supabase
    .from("via_submissions")
    .select("*, via_identities(trainee_id, trainees(full_name, email))")
    .order("due_at", { ascending: true });
  if (error) throw new Error(error.message);
  // RLS may hide the identity row, so the embed can be null, an empty array or an object.
  return (data ?? []).map((row) => {
    const embed = row.via_identities as unknown;
    const identity = (Array.isArray(embed) ? embed[0] : embed) as {
      trainee_id: string;
      trainees: { full_name: string; email: string | null } | null;
    } | null;
    return { ...row, via_identities: identity ?? null };
  });
}

export function useViaQueue() {
  return useQuery({ queryKey: ["via", "queue"], queryFn: fetchViaQueue });
}

export function useViaReviewMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; patch: ViaReviewPatch }) => reviewVia(rpcClient, v.id, v.patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["via"] }),
  });
}
