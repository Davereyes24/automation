/** The database owns the reward amount, Philippine date and daily deduplication. */
export async function awardDailyAppOpenXp(client: {
  rpc: (name: "award_my_daily_app_open_xp") => PromiseLike<{
    data: number | null;
    error: { message: string } | null;
  }>;
}) {
  const result = await client.rpc("award_my_daily_app_open_xp");
  if (result.error) throw new Error(result.error.message);
  return result.data ?? 0;
}