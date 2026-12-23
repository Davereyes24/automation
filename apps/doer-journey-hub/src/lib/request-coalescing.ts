/** Share overlapping work, but never retain a failed request or a completed result. */
export function coalesceInFlight<K, V>(run: (key: K) => Promise<V>) {
  const pending = new Map<K, Promise<V>>();
  return (key: K): Promise<V> => {
    const existing = pending.get(key);
    if (existing) return existing;
    const request = Promise.resolve().then(() => run(key));
    pending.set(key, request);
    void request.finally(() => pending.delete(key)).catch(() => undefined);
    return request;
  };
}

/** Coalesce a burst of row-change events without postponing refresh indefinitely. */
export function batchNotifications(notify: () => void, delay = 1000) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    schedule() {
      if (timer !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined;
        notify();
      }, delay);
    },
    cancel() {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    },
  };
}