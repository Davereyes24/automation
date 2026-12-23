import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPatch,
  initialForm,
  sortQueue,
  slaCounts,
  submitterFor,
  toCsv,
  CSV_HEADER,
  type ViaQueueRow,
} from "./via-tracker";

function row(over: Partial<ViaQueueRow> = {}): ViaQueueRow {
  return {
    id: "1",
    via_code: "VIA-0001",
    created_at: "2026-11-01T00:00:00Z",
    pathway: "speak_up",
    category: "tools_systems",
    about: null,
    details: "x".repeat(30),
    intent: "awareness",
    visibility: "reviewers",
    contact_ok: "yes",
    recognition_consent: false,
    triage_level: "routine",
    due_at: "2026-12-01T00:00:00Z",
    ack_due_at: "2026-12-01T00:00:00Z",
    acknowledged_at: null,
    status: "new",
    owner_id: null,
    summary: null,
    next_step: null,
    committee_decision: null,
    target_date: null,
    disposition: null,
    disposition_reason: null,
    reply: null,
    last_update_at: null,
    submitter: { name: "Ann", email: "ann@x.com" },
    ...over,
  };
}

test("sortQueue orders specialist then retention then due", () => {
  const rows = [
    row({ id: "a", triage_level: "routine", due_at: "2026-11-02T00:00:00Z" }),
    row({ id: "b", triage_level: "retention_risk", due_at: "2026-11-05T00:00:00Z" }),
    row({ id: "c", triage_level: "specialist", due_at: "2026-11-09T00:00:00Z" }),
    row({ id: "d", triage_level: "retention_risk", due_at: "2026-11-03T00:00:00Z" }),
    row({ id: "e", triage_level: "priority", due_at: "2026-11-01T00:00:00Z" }),
  ];
  assert.deepEqual(
    sortQueue(rows).map((r) => r.id),
    ["c", "d", "b", "e", "a"],
  );
});

test("slaCounts counts retention, overdue, awaiting ack and open", () => {
  const now = new Date("2026-11-10T00:00:00Z");
  const future = "2026-12-01T00:00:00Z";
  const rows = [
    row({ id: "closed", status: "closed", due_at: "2026-11-01T00:00:00Z" }),
    row({ id: "overdue", due_at: "2026-11-05T00:00:00Z", ack_due_at: future }),
    row({ id: "ack", due_at: future, ack_due_at: "2026-11-05T00:00:00Z" }),
    row({ id: "ret", triage_level: "retention_risk", due_at: future, ack_due_at: future }),
    row({ id: "plain", due_at: future, ack_due_at: future }),
  ];
  assert.deepEqual(slaCounts(rows, now), {
    retentionOpen: 1,
    overdue: 1,
    awaitingAck: 1,
    open: 4,
  });
});

test("submitterFor hides hr_only from managers", () => {
  assert.equal(submitterFor({ visibility: "hr_only" }, null, false), "hidden");
  assert.equal(submitterFor({ visibility: "anonymous" }, null, true), "anonymous");
  const id = { trainees: { full_name: "Ann", email: "a@x.com" } };
  assert.deepEqual(submitterFor({ visibility: "hr_only" }, id, true), {
    name: "Ann",
    email: "a@x.com",
  });
  assert.equal(submitterFor({ visibility: "hr_only" }, id, false), "hidden");
  assert.deepEqual(submitterFor({ visibility: "reviewers" }, id, false), {
    name: "Ann",
    email: "a@x.com",
  });
});

test("submitterFor: missing identity is Unavailable for reviewers rows, hidden for hr_only", () => {
  assert.equal(submitterFor({ visibility: "reviewers" }, null, false), "unavailable");
  assert.equal(submitterFor({ visibility: "reviewers" }, null, true), "unavailable");
  assert.equal(submitterFor({ visibility: "hr_only" }, null, true), "hidden");
  assert.equal(submitterFor({ visibility: "hr_only" }, null, false), "hidden");
  assert.equal(submitterFor({ visibility: "anonymous" }, null, false), "anonymous");
});

test("toCsv never prints a name for hidden rows and quotes commas", () => {
  const csv = toCsv([
    row({ via_code: "VIA-0002", submitter: "hidden", category: "a, b" }),
    row({ via_code: "VIA-0003", submitter: "anonymous", disposition: "not_pursued" }),
    row({ via_code: "VIA-0004", submitter: { name: 'Bo "B"', email: "b@x.com" } }),
    row({ via_code: "VIA-0005", submitter: "unavailable" }),
  ]);
  const lines = csv.split("\r\n");
  assert.equal(lines[0], CSV_HEADER);
  assert.ok(lines[1]!.endsWith(",Hidden — HR only"));
  assert.ok(lines[1]!.includes('"a, b"'));
  assert.ok(!lines[1]!.includes("Ann"));
  assert.ok(lines[2]!.endsWith(",Anonymous"));
  assert.ok(lines[3]!.includes('"Bo ""B"" <b@x.com>"'));
  assert.ok(lines[4]!.endsWith(",Unavailable"));
});

test("buildPatch diffs against the opened snapshot, not a refetched row", () => {
  const snapshot = row({ status: "new", summary: "Old note", reply: null });
  const base = initialForm(snapshot);
  // The user only edits next_step.
  const form = { ...base, next_step: "Call the founder" };
  // Meanwhile another reviewer changed status, summary and reply; the refetch brings them in.
  const latest = row({ status: "under_review", summary: "New note", reply: "Thanks!" });

  assert.deepEqual(buildPatch(base, form), { next_step: "Call the founder" });
  // Diffing against the latest row would send stale values back for untouched fields.
  assert.deepEqual(Object.keys(buildPatch(initialForm(latest), form)).sort(), [
    "next_step",
    "reply",
    "status",
    "summary",
  ]);
  assert.deepEqual(buildPatch(base, base), {});
});

test("buildPatch maps cleared owner, target date and disposition to null", () => {
  const base = initialForm(
    row({ owner_id: "p1", target_date: "2026-12-01", disposition: "implemented" }),
  );
  assert.deepEqual(buildPatch(base, { ...base, owner_id: "", target_date: "", disposition: "" }), {
    owner_id: null,
    target_date: null,
    disposition: null,
  });
});
