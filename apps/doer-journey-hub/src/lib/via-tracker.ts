import type { ViaReviewPatch } from "./via-data";
import {
  VIA_DISPOSITION_LABELS,
  VIA_TRIAGE_LABELS,
  type ViaDisposition,
  type ViaStatus,
  type ViaTriage,
} from "./via";

export type ViaSubmitter = { name: string; email: string } | "anonymous" | "hidden" | "unavailable";

export type ViaSubmissionFields = {
  id: string;
  via_code: string;
  created_at: string;
  pathway: string;
  category: string;
  about: string | null;
  details: string;
  intent: string;
  visibility: string;
  contact_ok: string | null;
  recognition_consent: boolean;
  triage_level: string;
  due_at: string;
  ack_due_at: string | null;
  acknowledged_at: string | null;
  status: string;
  owner_id: string | null;
  summary: string | null;
  next_step: string | null;
  committee_decision: string | null;
  target_date: string | null;
  disposition: string | null;
  disposition_reason: string | null;
  reply: string | null;
  last_update_at: string | null;
};

export type ViaQueueRow = ViaSubmissionFields & { submitter: ViaSubmitter };

export type ViaIdentityLike = {
  trainees: { full_name: string; email: string | null } | null;
} | null;

/** Specialist first, then retention risk, then everything else; ties by due_at ascending. */
export function sortQueue<T extends Pick<ViaSubmissionFields, "triage_level" | "due_at">>(
  rows: T[],
): T[] {
  const rank = (t: string) => (t === "specialist" ? 0 : t === "retention_risk" ? 1 : 2);
  return [...rows].sort(
    (a, b) =>
      rank(a.triage_level) - rank(b.triage_level) ||
      new Date(a.due_at).getTime() - new Date(b.due_at).getTime(),
  );
}

export type ViaSlaRow = Pick<
  ViaSubmissionFields,
  "status" | "triage_level" | "due_at" | "ack_due_at" | "acknowledged_at"
>;

export const isOpen = (r: Pick<ViaSlaRow, "status">) => r.status !== "closed";
export const isOverdue = (r: ViaSlaRow, now: Date) =>
  isOpen(r) && new Date(r.due_at).getTime() < now.getTime();
export const isAwaitingAck = (r: ViaSlaRow, now: Date) =>
  isOpen(r) &&
  !r.acknowledged_at &&
  !!r.ack_due_at &&
  new Date(r.ack_due_at).getTime() < now.getTime();
export const isRetentionOpen = (r: ViaSlaRow) => isOpen(r) && r.triage_level === "retention_risk";

export function slaCounts(rows: ViaSlaRow[], now: Date) {
  return {
    retentionOpen: rows.filter(isRetentionOpen).length,
    overdue: rows.filter((r) => isOverdue(r, now)).length,
    awaitingAck: rows.filter((r) => isAwaitingAck(r, now)).length,
    open: rows.filter(isOpen).length,
  };
}

/**
 * Anonymous rows never show a person. A non-admin never sees an identity on an HR-only row,
 * and a missing identity on an HR-only row means the database hid it from this viewer. A
 * missing identity on a reviewers-visible row is "unavailable" (e.g. the trainee was removed).
 */
export function submitterFor(
  row: Pick<ViaSubmissionFields, "visibility">,
  identity: ViaIdentityLike,
  viewerIsAdmin: boolean,
): ViaSubmitter {
  if (row.visibility === "anonymous") return "anonymous";
  if (row.visibility === "hr_only" && !viewerIsAdmin) return "hidden";
  if (!identity) return row.visibility === "hr_only" ? "hidden" : "unavailable";
  return {
    name: identity.trainees?.full_name ?? "Unknown",
    email: identity.trainees?.email ?? "",
  };
}

export const SUBMITTER_HIDDEN_TEXT = "Hidden — HR only";
export const SUBMITTER_ANONYMOUS_TEXT = "Anonymous";
export const SUBMITTER_UNAVAILABLE_TEXT = "Unavailable";

/** Display text for a submitter with no visible person. */
export const SUBMITTER_PLACEHOLDER_TEXT: Record<Exclude<ViaSubmitter, object>, string> = {
  anonymous: SUBMITTER_ANONYMOUS_TEXT,
  hidden: SUBMITTER_HIDDEN_TEXT,
  unavailable: SUBMITTER_UNAVAILABLE_TEXT,
};

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export const CSV_HEADER =
  "VIA ID,Received,Pathway,Category,Triage,Status,Owner,Due,Disposition,Submitter";

export function toCsv(
  rows: ViaQueueRow[],
  ownerName: (id: string | null) => string = () => "",
): string {
  const lines = rows.map((r) => {
    const submitter =
      typeof r.submitter === "string"
        ? SUBMITTER_PLACEHOLDER_TEXT[r.submitter]
        : r.submitter.email
          ? `${r.submitter.name} <${r.submitter.email}>`
          : r.submitter.name;
    return [
      r.via_code,
      r.created_at.slice(0, 10),
      r.pathway,
      r.category,
      VIA_TRIAGE_LABELS[r.triage_level as ViaTriage] ?? r.triage_level,
      r.status,
      ownerName(r.owner_id),
      r.due_at.slice(0, 10),
      r.disposition
        ? (VIA_DISPOSITION_LABELS[r.disposition as ViaDisposition] ?? r.disposition)
        : "",
      submitter,
    ]
      .map(csvCell)
      .join(",");
  });
  return [CSV_HEADER, ...lines].join("\r\n");
}

export const VIA_STATUS_LABELS: Record<ViaStatus, string> = {
  new: "New",
  under_review: "Under review",
  referred: "Referred",
  action_in_progress: "Action in progress",
  completed: "Completed",
  closed: "Closed",
};

export type FormState = {
  triage_level: string;
  status: string;
  owner_id: string;
  summary: string;
  next_step: string;
  target_date: string;
  committee_decision: string;
  disposition: string;
  disposition_reason: string;
  reply: string;
};

export function initialForm(r: ViaQueueRow): FormState {
  return {
    triage_level: r.triage_level,
    status: r.status,
    owner_id: r.owner_id ?? "",
    summary: r.summary ?? "",
    next_step: r.next_step ?? "",
    target_date: r.target_date ?? "",
    committee_decision: r.committee_decision ?? "",
    disposition: r.disposition ?? "",
    disposition_reason: r.disposition_reason ?? "",
    reply: r.reply ?? "",
  };
}

/**
 * Only keys the user edited, in the shape `via_review` expects. `base` is the form as it was
 * when the panel opened (initialForm of the row snapshot), never the latest refetched row:
 * diffing against a newer row would send the user's stale values for fields they never touched.
 */
export function buildPatch(base: FormState, form: FormState): ViaReviewPatch {
  const patch: ViaReviewPatch = {};
  if (form.triage_level !== base.triage_level) patch.triage_level = form.triage_level as ViaTriage;
  if (form.status !== base.status) patch.status = form.status as ViaStatus;
  if (form.owner_id !== base.owner_id) patch.owner_id = form.owner_id || null;
  if (form.summary !== base.summary) patch.summary = form.summary;
  if (form.next_step !== base.next_step) patch.next_step = form.next_step;
  if (form.target_date !== base.target_date) patch.target_date = form.target_date || null;
  if (form.committee_decision !== base.committee_decision)
    patch.committee_decision = form.committee_decision;
  if (form.disposition !== base.disposition)
    patch.disposition = (form.disposition || null) as ViaDisposition | null;
  if (form.disposition_reason !== base.disposition_reason)
    patch.disposition_reason = form.disposition_reason;
  if (form.reply !== base.reply) patch.reply = form.reply;
  return patch;
}
