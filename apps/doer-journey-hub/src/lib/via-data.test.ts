import assert from "node:assert/strict";
import test from "node:test";
import { fetchUnseenCount, reviewVia, submitVia } from "./via-data";
import type { ViaDraft } from "./via";

const anonymousDraft: ViaDraft = {
  pathway: "speak_up",
  category: "pay_benefits",
  about: "",
  details: "My pay was short by two days last cutoff.",
  intent: "look_into",
  visibility: "anonymous",
  contact_ok: "yes",
  recognition_consent: false,
};

test("submitVia sends p_ args", async () => {
  let seen: { name: string; args: unknown } | null = null;
  await submitVia(
    {
      rpc: async (name, args) => {
        seen = { name, args };
        return { data: [{ id: "x", via_code: "VIA-0042" }], error: null };
      },
    },
    anonymousDraft,
  );
  assert.deepEqual(seen, {
    name: "via_submit",
    args: {
      p_pathway: "speak_up",
      p_category: "pay_benefits",
      p_about: null,
      p_details: "My pay was short by two days last cutoff.",
      p_intent: "look_into",
      p_visibility: "anonymous",
      p_contact_ok: null,
      p_recognition_consent: false,
    },
  });
});

test("submitVia keeps about and contact for identified drafts", async () => {
  let args: Record<string, unknown> = {};
  await submitVia(
    {
      rpc: async (_n, a) => {
        args = a ?? {};
        return { data: [{ id: "x", via_code: "VIA-1" }], error: null };
      },
    },
    {
      ...anonymousDraft,
      pathway: "shoutout",
      category: "dsl",
      about: "Ana",
      visibility: "reviewers",
      contact_ok: "no",
    },
  );
  assert.equal(args["p_about"], "Ana");
  assert.equal(args["p_contact_ok"], "no");
});

test("submitVia returns the first row", async () => {
  const row = await submitVia(
    { rpc: async () => ({ data: [{ id: "x", via_code: "VIA-0042" }], error: null }) },
    anonymousDraft,
  );
  assert.deepEqual(row, { id: "x", via_code: "VIA-0042" });
});

test("errors surface", async () => {
  await assert.rejects(
    submitVia(
      { rpc: async () => ({ data: null, error: { message: "Details too short" } }) },
      anonymousDraft,
    ),
    /Details too short/,
  );
  await assert.rejects(
    reviewVia({ rpc: async () => ({ data: null, error: { message: "Nope" } }) }, "id", {}),
    /Nope/,
  );
});

test("reviewVia passes patch as p_patch", async () => {
  let seen: { name: string; args: unknown } | null = null;
  await reviewVia(
    {
      rpc: async (name, args) => {
        seen = { name, args };
        return { data: {}, error: null };
      },
    },
    "abc",
    { status: "under_review", owner_id: null },
  );
  assert.deepEqual(seen, {
    name: "via_review",
    args: { p_id: "abc", p_patch: { status: "under_review", owner_id: null } },
  });
});

test("reviewVia returns the updated row's last_update_at", async () => {
  const updated = await reviewVia(
    {
      rpc: async () => ({
        data: { id: "abc", last_update_at: "2026-11-04T01:00:00Z" },
        error: null,
      }),
    },
    "abc",
    { status: "under_review" },
  );
  assert.deepEqual(updated, { last_update_at: "2026-11-04T01:00:00Z" });
});

test("fetchUnseenCount returns the count", async () => {
  let called = "";
  const n = await fetchUnseenCount({
    rpc: async (name) => {
      called = name;
      return { data: 3, error: null };
    },
  });
  assert.equal(called, "via_my_unseen_count");
  assert.equal(n, 3);
  assert.equal(await fetchUnseenCount({ rpc: async () => ({ data: null, error: null }) }), 0);
});

test("fetchUnseenCount treats a missing function as 0 (migration not applied yet)", async () => {
  const missing = [
    {
      code: "PGRST202",
      message:
        "Could not find the function public.via_my_unseen_count without parameters in the schema cache",
    },
    { code: "42883", message: "function public.via_my_unseen_count() does not exist" },
    { message: "Could not find the function public.via_my_unseen_count" },
  ];
  for (const error of missing) {
    assert.equal(await fetchUnseenCount({ rpc: async () => ({ data: null, error }) }), 0);
  }
});

test("fetchUnseenCount still throws other errors", async () => {
  await assert.rejects(
    fetchUnseenCount({
      rpc: async () => ({ data: null, error: { code: "42501", message: "permission denied" } }),
    }),
    /permission denied/,
  );
});
