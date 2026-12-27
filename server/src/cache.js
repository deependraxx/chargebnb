// Lightweight bounded TTL cache with prefix invalidation.
// Note: Swap for Redis when scaling horizontally to multiple API instances.
export function createTTLCache({ ttlMs = 15_000, maxEntries = 200 } = {}) {
  const store = new Map();

  function get(key) {
    const entry = store.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      store.delete(key);
      return null;
    }
    // Refresh recency for simple LRU eviction
    store.delete(key);
    store.set(key, entry);
    return entry.value;
  }

  function set(key, value, customTtlMs = ttlMs) {
    if (store.size >= maxEntries) {
      const oldestKey = store.keys().next().value;
      if (oldestKey !== undefined) store.delete(oldestKey);
    }
    store.set(key, { value, expiresAt: Date.now() + customTtlMs });
    return value;
  }

  function invalidatePrefix(prefix) {
    for (const key of store.keys()) {
      if (key.startsWith(prefix)) store.delete(key);
    }
  }

  function clear() {
    store.clear();
  }

  function stats() {
    return { size: store.size, maxEntries, ttlMs };
  }

  return { get, set, invalidatePrefix, clear, stats };
}

export const queryCache = createTTLCache({ ttlMs: 15_000, maxEntries: 250 });
