// ============================================================
// server/cache.ts
// In-Memory SHA-256 LRU Response Cache (100 Entries)
// ============================================================

import { createHash } from 'crypto';

/**
 * Cached AI response entry with insertion timestamp.
 */
export interface CacheEntry {
  data: unknown;
  cachedAt: number;
}

/**
 * In-memory LRU map keyed by 16-char SHA-256 payload digest.
 */
export const insightCache = new Map<string, CacheEntry>();
const MAX_CACHE_ENTRIES = 100;

/**
 * Creates a deterministic 16-character SHA-256 hex digest for an input payload.
 */
export function hashPayload(obj: unknown): string {
  return createHash('sha256').update(JSON.stringify(obj)).digest('hex').slice(0, 16);
}

/**
 * Evicts oldest entry when cache capacity exceeds maximum limit.
 */
export function pruneCache(maxEntries = MAX_CACHE_ENTRIES): void {
  while (insightCache.size >= maxEntries) {
    const firstKey = insightCache.keys().next().value;
    if (firstKey === undefined) break;
    insightCache.delete(firstKey);
  }
}

/**
 * Retrieves an entry and promotes it to most-recently-used position.
 */
export function getCachedEntry(key: string): CacheEntry | undefined {
  const entry = insightCache.get(key);
  if (!entry) return undefined;
  insightCache.delete(key);
  insightCache.set(key, entry);
  return entry;
}

/**
 * Inserts or updates an entry while enforcing LRU capacity limits.
 */
export function setCachedEntry(key: string, data: unknown, maxEntries = MAX_CACHE_ENTRIES): void {
  if (insightCache.has(key)) {
    insightCache.delete(key);
  }
  pruneCache(maxEntries);
  insightCache.set(key, { data, cachedAt: Date.now() });
}
