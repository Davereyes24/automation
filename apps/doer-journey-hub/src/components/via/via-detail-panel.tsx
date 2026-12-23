import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  VIA_CATEGORIES,
  VIA_CONTACT_LABELS,
  VIA_DISPOSITION_LABELS,
  VIA_INTENT_LABELS,
  VIA_PATHWAYS,
  VIA_TRIAGE_LABELS,
  VIA_VISIBILITY_LABELS,
  type ViaContact,
  type ViaDisposition,
  type ViaIntent,
  type ViaPathway,
  type ViaStatus,
  type ViaTriage,
  type ViaVisibility,
} from "@/lib/via";
import { useViaReviewMutation, type ViaReviewPatch } from "@/lib/via-data";
import {
  SUBMITTER_PLACEHOLDER_TEXT,
  VIA_STATUS_LABELS,
  buildPatch,
  initialForm,
  type FormState,
  type ViaQueueRow,
} from "@/lib/via-tracker";

export type ViaOwnerOption = { id: string; name: string };

const fieldCls = "w-full rounded-md border border-input bg-card px-2 py-1.5 text-sm";

function formatDateTime(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function ReadRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap break-words text-sm">{children}</dd>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

export function ViaDetailPanel({
  row,
  owners,
  onClose,
}: {
  row: ViaQueueRow;
  owners: ViaOwnerOption[];
  onClose?: () => void;
}) {
  // Snapshot of the row when the panel opened. The patch is diffed against it (not the latest
  // refetched row) so a refetch after someone else's change never sends stale values back.
  const [base, setBase] = useState<FormState>(() => initialForm(row));
  const [seenUpdateAt, setSeenUpdateAt] = useState<string | null>(() => row.last_update_at);
  const [form, setForm] = useState<FormState>(() => base);
  const [error, setError] = useState<string | null>(null);
  const review = useViaReviewMutation();

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const categoryLabel =
    VIA_CATEGORIES[row.pathway as ViaPathway]?.find((c) => c.key === row.category)?.label ??
    row.category;
  const pathwayLabel = VIA_PATHWAYS.find((p) => p.key === row.pathway)?.label ?? row.pathway;

  const submitterText =
    typeof row.submitter === "string"
      ? SUBMITTER_PLACEHOLDER_TEXT[row.submitter]
      : row.submitter.email
        ? `${row.submitter.name} (${row.submitter.email})`
        : row.submitter.name;
  const isAnonymous = row.visibility === "anonymous";
  const changedSinceOpened = row.last_update_at !== seenUpdateAt;

  // The saved owner may no longer be a trainer option; keep it selectable.
  const ownerOptions =
    row.owner_id && !owners.some((o) => o.id === row.owner_id)
      ? [...owners, { id: row.owner_id, name: "Former reviewer" }]
      : owners;

  const patch = buildPatch(base, form);
  const dirty = Object.keys(patch).length > 0;

  function run(p: ViaReviewPatch, success: string, savedForm?: FormState) {
    setError(null);
    review.mutate(
      { id: row.id, patch: p },
      {
        onSuccess: (updated) => {
          if (savedForm) setBase(savedForm);
          if (updated) setSeenUpdateAt(updated.last_update_at);
          toast.success(success);
        },
        onError: (e) => setError(e instanceof Error ? e.message : "Could not save."),
      },
    );
  }

  function save() {
    if (form.disposition === "not_pursued" && !form.disposition_reason.trim()) {
      setError("Add a reason before marking this item Not pursued.");
      return;
    }
    if (form.status === "closed" && !form.disposition) {
      setError("Choose a disposition before closing this item.");
      return;
    }
    if (!dirty) return;
    run(patch, `${row.via_code} saved`, form);
  }

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-base font-semibold">
          {row.via_code} · {pathwayLabel}
        </h3>
        <p className="text-sm text-muted-foreground">
          {categoryLabel} · received {formatDateTime(row.created_at)}
        </p>
      </div>

      {changedSinceOpened && (
        <p
          role="status"
          className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
        >
          This item changed since you opened it. Saving only sends the fields you edited.
        </p>
      )}

      <dl className="space-y-3 rounded-md border bg-muted/30 p-3">
        <ReadRow label="Submitter">{submitterText}</ReadRow>
        {row.about && <ReadRow label="About">{row.about}</ReadRow>}
        <ReadRow label="Details">{row.details}</ReadRow>
        <ReadRow label="What they would like us to do">
          {VIA_INTENT_LABELS[row.intent as ViaIntent] ?? row.intent}
        </ReadRow>
        <ReadRow label="Who can see their name">
          {VIA_VISIBILITY_LABELS[row.visibility as ViaVisibility] ?? row.visibility}
        </ReadRow>
        <ReadRow label="Can someone reach out">
          {row.contact_ok
            ? (VIA_CONTACT_LABELS[row.contact_ok as ViaContact] ?? row.contact_ok)
            : "—"}
        </ReadRow>
        {row.pathway !== "speak_up" && (
          <ReadRow label="Recognition consent">
            {row.recognition_consent ? "Yes, may be shared publicly" : "No"}
          </ReadRow>
        )}
        <ReadRow label="Due">{formatDateTime(row.due_at)}</ReadRow>
        <ReadRow label="Acknowledge by">
          {row.ack_due_at ? formatDateTime(row.ack_due_at) : "Not applicable"}
          {row.acknowledged_at ? ` · acknowledged ${formatDateTime(row.acknowledged_at)}` : ""}
        </ReadRow>
      </dl>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Triage">
          <select
            className={fieldCls}
            value={form.triage_level}
            onChange={(e) => set("triage_level", e.target.value)}
          >
            {(Object.keys(VIA_TRIAGE_LABELS) as ViaTriage[]).map((k) => (
              <option key={k} value={k}>
                {VIA_TRIAGE_LABELS[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select
            className={fieldCls}
            value={form.status}
            onChange={(e) => set("status", e.target.value)}
          >
            {(Object.keys(VIA_STATUS_LABELS) as ViaStatus[]).map((k) => (
              <option key={k} value={k}>
                {VIA_STATUS_LABELS[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Owner">
          <select
            className={fieldCls}
            value={form.owner_id}
            onChange={(e) => set("owner_id", e.target.value)}
          >
            <option value="">Unassigned</option>
            {ownerOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Target date">
          <input
            type="date"
            className={fieldCls}
            value={form.target_date}
            onChange={(e) => set("target_date", e.target.value)}
          />
        </Field>
        <Field label="Disposition">
          <select
            className={fieldCls}
            value={form.disposition}
            onChange={(e) => set("disposition", e.target.value)}
          >
            <option value="">None yet</option>
            {(Object.keys(VIA_DISPOSITION_LABELS) as ViaDisposition[]).map((k) => (
              <option key={k} value={k}>
                {VIA_DISPOSITION_LABELS[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label={form.disposition === "not_pursued" ? "Reason (required)" : "Disposition reason"}
        >
          <input
            className={fieldCls}
            value={form.disposition_reason}
            onChange={(e) => set("disposition_reason", e.target.value)}
          />
        </Field>
      </div>

      <Field label="Summary (internal)">
        <textarea
          rows={2}
          className={fieldCls}
          value={form.summary}
          onChange={(e) => set("summary", e.target.value)}
        />
      </Field>
      <Field label="Next step (internal)">
        <textarea
          rows={2}
          className={fieldCls}
          value={form.next_step}
          onChange={(e) => set("next_step", e.target.value)}
        />
      </Field>
      <Field label="Committee decision (internal)">
        <textarea
          rows={2}
          className={fieldCls}
          value={form.committee_decision}
          onChange={(e) => set("committee_decision", e.target.value)}
        />
      </Field>
      {isAnonymous ? (
        <p className="text-sm text-muted-foreground">Anonymous — no personal reply possible.</p>
      ) : (
        <Field label="Reply (shown to the trainee)">
          <textarea
            rows={3}
            className={fieldCls}
            value={form.reply}
            onChange={(e) => set("reply", e.target.value)}
          />
        </Field>
      )}

      {row.visibility === "hr_only" && form.triage_level === "retention_risk" && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          No facilitator check-in is raised for HR-only items — HR must follow up.
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button onClick={save} disabled={!dirty || review.isPending}>
          {review.isPending ? "Saving…" : "Save changes"}
        </Button>
        {!isAnonymous && row.ack_due_at && !row.acknowledged_at && (
          <Button
            variant="outline"
            disabled={review.isPending}
            onClick={() => run({ acknowledged: true }, `${row.via_code} acknowledged`)}
          >
            Mark acknowledged
          </Button>
        )}
        {onClose && (
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        )}
      </div>
    </div>
  );
}
