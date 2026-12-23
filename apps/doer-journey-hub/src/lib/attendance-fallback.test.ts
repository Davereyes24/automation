import assert from "node:assert/strict";
import test from "node:test";
import { APP_OPEN_STATUS, buildAppOpenDays, manilaDay } from "./attendance-fallback";

// rule: when Sprout attendance is unavailable, a day counts as attended when
// the learner opened Doer GO that Manila-calendar day.
test("each app-open day becomes one attendance day per learner", () => {
  const days = buildAppOpenDays(
    [
      { trainee_id: "t1", occurred_at: "2026-10-21T02:00:00.000Z" },
      { trainee_id: "t1", occurred_at: "2026-10-21T09:30:00.000Z" },
      { trainee_id: "t2", occurred_at: "2026-10-20T16:05:00.000Z" },
    ],
    new Map([["t1", "a@example.com"], ["t2", "b@example.com"]]),
    "2026-10-21",
  );
  assert.equal(days.length, 2);
  for (const row of days) {
    assert.equal(row.loginStatus, APP_OPEN_STATUS);
    assert.equal(row.logoutStatus, null);
  }
  const byEmail = new Map(days.map((d) => [d.email, d.date]));
  assert.equal(byEmail.get("a@example.com"), "2026-10-21");
  assert.equal(byEmail.get("b@example.com"), "2026-10-21"); // 16:05Z is already Oct 21 in Manila
});

// rule: app opens must never invent attendance for future dates.
test("future opens are excluded", () => {
  const days = buildAppOpenDays(
    [{ trainee_id: "t1", occurred_at: "2026-10-22T00:30:00.000Z" }],
    new Map([["t1", "a@example.com"]]),
    "2026-10-21",
  );
  assert.equal(days.length, 0);
});

// rule: events without a matched learner are ignored.
test("unmatched trainees are ignored", () => {
  const days = buildAppOpenDays(
    [{ trainee_id: "ghost", occurred_at: "2026-10-21T02:00:00.000Z" }],
    new Map([["t1", "a@example.com"]]),
    "2026-10-21",
  );
  assert.equal(days.length, 0);
});

test("manilaDay buckets late-evening UTC instants onto the next Manila day", () => {
  assert.equal(manilaDay("2026-10-20T16:05:00.000Z"), "2026-10-21");
  assert.equal(manilaDay("2026-10-20T15:59:00.000Z"), "2026-10-20");
});
