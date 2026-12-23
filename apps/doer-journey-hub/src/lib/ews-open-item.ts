export type EwsQueueItem = {
  trainee_id: string;
  level: string;
  status: string;
  item_type: string;
};

/**
 * True when the trainee already has an open/escalated EWS queue item at this level.
 * VIA check-in items are staff feedback, not attendance alerts, so they never count.
 */
export function hasOpenEwsItem(items: EwsQueueItem[], traineeId: string, level: string): boolean {
  return items.some(
    (q) =>
      q.item_type !== "via_check_in" &&
      q.trainee_id === traineeId &&
      q.level === level &&
      (q.status === "open" || q.status === "escalated"),
  );
}
