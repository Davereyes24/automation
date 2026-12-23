import assert from "node:assert/strict";
import test from "node:test";
import { hasOpenEwsItem } from "./ews-open-item";

const item = (
  over: Partial<{ trainee_id: string; level: string; status: string; item_type: string }> = {},
) => ({
  trainee_id: "t1",
  level: "yellow",
  status: "open",
  item_type: "attendance_concern",
  ...over,
});

test("an open attendance_concern at the level counts", () => {
  assert.equal(hasOpenEwsItem([item()], "t1", "yellow"), true);
});

test("an open via_check_in at yellow does not count", () => {
  assert.equal(hasOpenEwsItem([item({ item_type: "via_check_in" })], "t1", "yellow"), false);
});

test("an escalated item counts as open", () => {
  assert.equal(hasOpenEwsItem([item({ status: "escalated" })], "t1", "yellow"), true);
});

test("a done item does not count", () => {
  assert.equal(hasOpenEwsItem([item({ status: "done" })], "t1", "yellow"), false);
});

test("other trainees or levels do not count", () => {
  assert.equal(hasOpenEwsItem([item({ trainee_id: "t2" })], "t1", "yellow"), false);
  assert.equal(hasOpenEwsItem([item({ level: "red" })], "t1", "yellow"), false);
});
