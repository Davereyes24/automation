import assert from "node:assert/strict";
import test from "node:test";
import { awardDailyAppOpenXp } from "./app-open-xp";

test("first daily app open returns the database's 5 XP reward", async () => {
  const xp = await awardDailyAppOpenXp({ rpc: async (name) => {
    assert.equal(name, "award_my_daily_app_open_xp");
    return { data: 5, error: null };
  } });
  assert.equal(xp, 5);
});

test("an already rewarded daily open returns zero additional XP", async () => {
  assert.equal(await awardDailyAppOpenXp({ rpc: async () => ({ data: 0, error: null }) }), 0);
});

test("failed awards are not reported as successful progress", async () => {
  await assert.rejects(awardDailyAppOpenXp({ rpc: async () => ({ data: null, error: { message: "Award failed" } }) }), /Award failed/);
});