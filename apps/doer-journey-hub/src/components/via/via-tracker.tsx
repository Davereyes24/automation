import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ViaSop } from "@/components/via-sop";
import { useMyProfile, useProfiles } from "@/lib/data";
import {
  VIA_CATEGORIES,
  VIA_DISPOSITION_LABELS,
  VIA_PATHWAYS,
  VIA_TRIAGE_LABELS,
  type ViaDisposition,
  type ViaPathway,
  type ViaStatus,
  type ViaTriage,
} from "@/lib/via";
import { useViaQueue } from "@/lib/via-data";
import {
  SUBMITTER_PLACEHOLDER_TEXT,
  VIA_STATUS_LABELS,
  isAwaitingAck,
  isOpen,
  isOverdue,
  isRetentionOpen,
  slaCounts,
  sortQueue,
  submitterFor,
  toCsv,
  type ViaQueueRow,
} from "@/lib/via-tracker";
import { ViaDetailPanel } from "./via-detail-panel";

type SlaFilter = "retention" | "overdue" | "ack" | "open" | "all";

const triageBadge: Record<string, string> = {
  specialist: "bg-purple-100 text-purple-800",
  retention_risk: "bg-red-100 text-red-800",
  priority: "bg-amber-100 text-amber-800",
  routine: "bg-muted text-muted-foreground",
};

const selectCls = "rounded-md border border-input bg-card px-2 py-1.5 text-sm";

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function categoryLabel(pathway: string, key: string) {
  return VIA_CATEGORIES[pathway as ViaPathway]?.find((c) => c.key === key)?.label ?? key;
}

/** Roles that can review VIA items (matches public.is_via_reviewer). */
const VIA_REVIEWER_ROLES = ["training_facilitator", "lda", "manager", "administrator"];

export function ViaTracker() {
  const queue = useViaQueue();
  const profiles = useProfiles();
  const me = useMyProfile();
  const viewerIsAdmin = me.data?.role === "administrator";

  const [sla, setSla] = useState<SlaFilter>("open");
  const [pathway, setPathway] = useState("");
  const [status, setStatus] = useState("");
  const [triage, setTriage] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sopOpen, setSopOpen] = useState(false);

  const owners = useMemo(
    () =>
      (profiles.data ?? [])
        .filter((p) => VIA_REVIEWER_ROLES.includes(p.role ?? ""))
        .map((p) => ({ id: p.id, name: p.full_name })),
    [profiles.data],
  );
  const ownerName = (id: string | null) =>
    id ? (owners.find((o) => o.id === id)?.name ?? "Former reviewer") : "Unassigned";

  const rows: ViaQueueRow[] = useMemo(
    () =>
      sortQueue(
        (queue.data ?? []).map((r) => ({
          ...r,
          submitter: submitterFor(r, r.via_identities, viewerIsAdmin),
        })),
      ),
    [queue.data, viewerIsAdmin],
  );

  const now = new Date();
  const counts = slaCounts(rows, now);

  const filtered = rows.filter((r) => {
    if (sla === "open" && !isOpen(r)) return false;
    if (sla === "retention" && !isRetentionOpen(r)) return false;
    if (sla === "overdue" && !isOverdue(r, now)) return false;
    if (sla === "ack" && !isAwaitingAck(r, now)) return false;
    if (pathway && r.pathway !== pathway) return false;
    if (status && r.status !== status) return false;
    if (triage && r.triage_level !== triage) return false;
    return true;
  });

  const selected = rows.find((r) => r.id === selectedId) ?? null;

  function downloadCsv() {
    const blob = new Blob([toCsv(filtered, (id) => (id ? ownerName(id) : ""))], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `via-export-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const tiles: { key: SlaFilter; label: string; value: number; alert: boolean }[] = [
    { key: "retention", label: "Retention Risk open", value: counts.retentionOpen, alert: true },
    { key: "overdue", label: "Overdue", value: counts.overdue, alert: true },
    { key: "ack", label: "Awaiting acknowledgement", value: counts.awaitingAck, alert: true },
    { key: "open", label: "All open", value: counts.open, alert: false },
  ];

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">VIA tracker</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setSopOpen(true)}>
            View SOP
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={downloadCsv}
            disabled={filtered.length === 0}
          >
            Export CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {tiles.map((t) => {
          const active = sla === t.key;
          return (
            <button
              key={t.key}
              type="button"
              aria-pressed={active}
              onClick={() => setSla(active && t.key !== "open" ? "all" : t.key)}
              className={`rounded-md border p-3 text-left ${
                active ? "border-primary ring-1 ring-primary" : "border-input"
              } bg-card`}
            >
              <div
                className={`text-2xl font-semibold ${
                  t.alert && t.value > 0 ? "text-destructive" : ""
                }`}
              >
                {t.value}
              </div>
              <div className="text-xs text-muted-foreground">{t.label}</div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Pathway"
          className={selectCls}
          value={pathway}
          onChange={(e) => setPathway(e.target.value)}
        >
          <option value="">All pathways</option>
          {VIA_PATHWAYS.map((p) => (
            <option key={p.key} value={p.key}>
              {p.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Status"
          className={selectCls}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          {(Object.keys(VIA_STATUS_LABELS) as ViaStatus[]).map((k) => (
            <option key={k} value={k}>
              {VIA_STATUS_LABELS[k]}
            </option>
          ))}
        </select>
        <select
          aria-label="Triage"
          className={selectCls}
          value={triage}
          onChange={(e) => setTriage(e.target.value)}
        >
          <option value="">All triage levels</option>
          {(Object.keys(VIA_TRIAGE_LABELS) as ViaTriage[]).map((k) => (
            <option key={k} value={k}>
              {VIA_TRIAGE_LABELS[k]}
            </option>
          ))}
        </select>
        {sla !== "open" && (
          <Button variant="ghost" size="sm" onClick={() => setSla("open")}>
            Show open only
          </Button>
        )}
        <span className="text-xs text-muted-foreground">
          {filtered.length} of {rows.length} shown
        </span>
      </div>

      {queue.isLoading && <p className="text-sm text-muted-foreground">Loading VIA items…</p>}
      {queue.isError && (
        <p role="alert" className="text-sm text-destructive">
          {queue.error instanceof Error ? queue.error.message : "Could not load VIA items."}
        </p>
      )}

      {!queue.isLoading && !queue.isError && (
        <div className="panel max-w-full overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="px-3 py-2 font-medium">VIA ID</th>
                <th className="px-3 py-2 font-medium">Received</th>
                <th className="px-3 py-2 font-medium">Pathway</th>
                <th className="px-3 py-2 font-medium">Category</th>
                <th className="px-3 py-2 font-medium">Triage</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Owner</th>
                <th className="px-3 py-2 font-medium">Due</th>
                <th className="px-3 py-2 font-medium">Submitter</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-3 py-6 text-center text-muted-foreground">
                    Nothing here.
                  </td>
                </tr>
              )}
              {filtered.map((r) => {
                const overdue = isOverdue(r, now);
                return (
                  <tr
                    key={r.id}
                    className="cursor-pointer border-b last:border-0 hover:bg-muted/40"
                    onClick={() => setSelectedId(r.id)}
                  >
                    <td className="px-3 py-2 font-medium">
                      <button
                        type="button"
                        className="underline-offset-2 hover:underline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedId(r.id);
                        }}
                      >
                        {r.via_code}
                      </button>
                    </td>
                    <td className="px-3 py-2">{fmtDate(r.created_at)}</td>
                    <td className="px-3 py-2">
                      {VIA_PATHWAYS.find((p) => p.key === r.pathway)?.label ?? r.pathway}
                    </td>
                    <td className="px-3 py-2">{categoryLabel(r.pathway, r.category)}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          triageBadge[r.triage_level] ?? triageBadge["routine"]
                        }`}
                      >
                        {VIA_TRIAGE_LABELS[r.triage_level as ViaTriage] ?? r.triage_level}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      {VIA_STATUS_LABELS[r.status as ViaStatus] ?? r.status}
                      {r.disposition && (
                        <span className="block text-xs text-muted-foreground">
                          {VIA_DISPOSITION_LABELS[r.disposition as ViaDisposition] ?? r.disposition}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">{ownerName(r.owner_id)}</td>
                    <td className={`px-3 py-2 ${overdue ? "font-medium text-destructive" : ""}`}>
                      {fmtDate(r.due_at)}
                      {overdue && <span className="block text-xs">Overdue</span>}
                    </td>
                    <td className="px-3 py-2">
                      {typeof r.submitter === "string"
                        ? SUBMITTER_PLACEHOLDER_TEXT[r.submitter]
                        : r.submitter.name}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelectedId(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="sr-only">VIA item</DialogTitle>
          </DialogHeader>
          {selected && (
            <ViaDetailPanel
              key={selected.id}
              row={selected}
              owners={owners}
              onClose={() => setSelectedId(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={sopOpen} onOpenChange={setSopOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="sr-only">VIA SOP</DialogTitle>
          </DialogHeader>
          <ViaSop />
        </DialogContent>
      </Dialog>
    </div>
  );
}
