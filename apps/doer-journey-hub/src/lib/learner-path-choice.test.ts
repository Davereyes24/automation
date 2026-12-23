import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { learnerPathFields, learnerPathSchema } from "./learner-path-choice";

describe("Doer-selected learning paths", () => {
  test("Onboarding VMA saves full-time VMA", () => {
    const fields = learnerPathFields({ path: "OB-FT-VMA" });
    assert.equal(fields.learning_path, "OB-FT");
    assert.equal(fields.onboarding_track, "VMA");
  });
  test("Onboarding EC saves full-time EC", () => {
    assert.equal(learnerPathFields({ path: "OB-FT-EC" }).onboarding_track, "EC");
  });
  test("Onboarding Part-Time preserves the chosen intake", () => {
    const fields = learnerPathFields({ path: "OB-PT", track: "EC" });
    assert.equal(fields.learning_path, "OB-PT");
    assert.equal(fields.onboarding_track, "EC");
  });
  test("Rematch keeps the selected real programme", () => {
    const fields = learnerPathFields({ path: "RM", rematchPath: "C" });
    assert.equal(fields.learning_path, "RM");
    assert.equal(fields.rematch_path, "C");
  });
  test("Refresher saves RF and clears an unrelated Rematch selection", () => {
    const fields = learnerPathFields({ path: "RF", rematchPath: "B" });
    assert.equal(fields.learning_path, "RF");
    assert.equal(fields.rematch_path, null);
  });
  test("a saved manual choice prevents automatic replacement", () => {
    assert.equal(learnerPathFields({ path: "RM" }).assignment_locked, true);
  });
  test("Doers University is an accepted manual choice", () => {
    const fields = learnerPathFields({ path: "DU" });
    assert.equal(fields.learning_path, "DU");
    assert.equal(fields.onboarding_track, "VMA");
    assert.equal(fields.assignment_locked, true);
  });
  test("only requested paths are accepted", () => {
    assert.equal(learnerPathSchema.safeParse({ path: "admin" }).success, false);
  });
});