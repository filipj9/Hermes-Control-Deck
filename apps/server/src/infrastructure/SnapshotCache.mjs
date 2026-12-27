// Per-method single flight for read-only adapter snapshots. Never used for actions.
export function createSnapshotCache(now = Date.now) {
  const values = new Map();
  const running = new Map();

  async function read(key, { ttl, force }, load) {
    const saved = values.get(key);
    if (!force && saved && now() - saved.at < ttl) {
      return { ...saved.value, cached: true, phase: "warm", cacheAgeMs: now() - saved.at };
    }
    const existing = running.get(key);
    if (existing) return existing;
    const job = Promise.resolve().then(load);
    running.set(key, job);
    try {
      const value = await job;
      // An intervening action invalidates older reads, even if they finish later.
      if (running.get(key) === job) {
        if (value.errors?.length) values.delete(key);
        else values.set(key, { value, at: now() });
      }
      return value;
    } finally {
      if (running.get(key) === job) running.delete(key);
    }
  }

  return { read, clear() { values.clear(); running.clear(); } };
}
