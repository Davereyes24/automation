import assert from "node:assert/strict";
import test from "node:test";
import {
  VIA_CATEGORIES,
  VIA_LEARNER_STATUS,
  addBusinessDays,
  isRetentionRisk,
  validateViaDraft,
  type ViaDraft,
} from "./via";

const draft = (over: Partial<ViaDraft> = {}): ViaDraft => ({
  pathway: "speak_up",
  category: "pay_benefits",
  about: "",
  details: "x".repeat(30),
  intent: "consider",
  visibility: "reviewers",
  contact_ok: "yes",
  recognition_consent: false,
  ...over,
});

test("categories match the SOP", () => {
  assert.deepEqual(
    VIA_CATEGORIES.speak_up.map((c) => c.key),
    [
      "founder_placement",
      "workload_hours",
      "pay_benefits",
      "growth_training",
      "dsl_support",
      "tools_systems",
      "community_culture",
    ],
  );
  assert.deepEqual(
    VIA_CATEGORIES.shoutout.map((c) => c.key),
    ["fellow_doer", "dsl", "trainer", "founder", "support_staff"],
  );
  assert.deepEqual(
    VIA_CATEGORIES.idea.map((c) => c.key),
    ["processes", "training", "doer_experience", "community", "tools"],
  );
});

test("a complete draft is valid", () => {
  assert.deepEqual(validateViaDraft(draft()), {});
});

test("anonymous only for speak up", () => {
  const shout = draft({
    pathway: "shoutout",
    category: "dsl",
    about: "Ana",
    visibility: "anonymous",
  });
  assert.ok(validateViaDraft(shout).visibility);
  assert.equal(
    validateViaDraft(draft({ visibility: "anonymous", contact_ok: null })).visibility,
    undefined,
  );
});

test("details length bounds", () => {
  assert.ok(validateViaDraft(draft({ details: "x".repeat(19) })).details);
  assert.equal(validateViaDraft(draft({ details: "x".repeat(20) })).details, undefined);
  assert.ok(validateViaDraft(draft({ details: "x".repeat(2001) })).details);
});

test("shoutout needs about", () => {
  const base = { pathway: "shoutout" as const, category: "dsl" };
  assert.ok(validateViaDraft(draft({ ...base, about: "" })).about);
  assert.equal(validateViaDraft(draft({ ...base, about: "Ana" })).about, undefined);
});

test("contact required unless anonymous", () => {
  assert.ok(validateViaDraft(draft({ contact_ok: null })).contact_ok);
  assert.equal(
    validateViaDraft(draft({ visibility: "anonymous", contact_ok: null })).contact_ok,
    undefined,
  );
});

test("retention risk rules", () => {
  assert.equal(isRetentionRisk("speak_up", "pay_benefits", "awareness"), true);
  assert.equal(isRetentionRisk("speak_up", "tools_systems", "consider"), false);
  assert.equal(isRetentionRisk("idea", "tools", "look_into"), true);
});

test("business days skip weekend in Manila", () => {
  assert.equal(
    addBusinessDays(new Date("2026-11-06T10:00:00Z"), 1).toISOString(),
    "2026-11-09T10:00:00.000Z",
  );
  assert.equal(
    addBusinessDays(new Date("2026-11-06T10:00:00Z"), 2).toISOString(),
    "2026-11-10T10:00:00.000Z",
  );
  assert.equal(
    addBusinessDays(new Date("2026-11-06T17:00:00Z"), 1).toISOString(),
    "2026-11-09T17:00:00.000Z",
  );
});

test("learner status labels", () => {
  assert.equal(VIA_LEARNER_STATUS.referred, "Passed to the right team");
});
