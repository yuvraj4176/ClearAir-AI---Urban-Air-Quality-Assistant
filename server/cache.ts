// ============================================================
// server/cache.ts
// In-Memory Full SHA-256 LRU Response Cache with TTL & Size Bounds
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
 * In-memory LRU map keyed by 64-char SHA-256 payload digest.
 */
export const insightCache = new Map<string, CacheEntry>();

const MAX_CACHE_ENTRIES = 100;
export const CACHE_TTL_MS = 30 * 60 * 1000;
export const MAX_CACHE_ENTRY_BYTES = 32 * 1024;

function canonicalizeObject(obj: Record<string, unknown>): string {
  const entries = Object.keys(obj)
    .sort()
    .filter((key) => obj[key] !== undefined)
    .map((key) => `${JSON.stringify(key)}:${canonicalStringify(obj[key])}`);
  return `{${entries.join(',')}}`;
}

/**
 * Produces a canonical JSON string with deterministically sorted object keys.
 */
export function canonicalStringify(value: unknown): string {
  if (value === undefined) return 'null';
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(',')}]`;
  }
  return canonicalizeObject(value as Record<string, unknown>);
}

/**
 * Creates a deterministic full 64-character SHA-256 hex digest for an input payload.
 */
export function hashPayload(obj: unknown): string {
  return createHash('sha256').update(canonicalStringify(obj)).digest('hex');
}

/**
 * Evicts oldest entries when cache size reaches maximum capacity.
 */
export function pruneCache(maxEntries = MAX_CACHE_ENTRIES): void {
  const limit = Math.max(0, maxEntries);
  while (insightCache.size >= limit) {
    const firstKey = insightCache.keys().next().value;
    if (firstKey === undefined) break;
    insightCache.delete(firstKey);
  }
}

/**
 * Retrieves a non-expired entry and promotes it to most-recently-used position.
 */
export function getCachedEntry(key: string, ttlMs = CACHE_TTL_MS): CacheEntry | undefined {
  const entry = insightCache.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.cachedAt >= ttlMs) {
    insightCache.delete(key);
    return undefined;
  }
  insightCache.delete(key);
  insightCache.set(key, entry);
  return entry;
}

function isWithinByteLimit(data: unknown): boolean {
  const serialized = JSON.stringify(data);
  if (serialized === undefined) return false;
  return Buffer.byteLength(serialized, 'utf8') <= MAX_CACHE_ENTRY_BYTES;
}

/**
 * Inserts or updates an entry while enforcing LRU capacity and byte-size limits.
 */
export function setCachedEntry(key: string, data: unknown, maxEntries = MAX_CACHE_ENTRIES): void {
  if (maxEntries <= 0 || !isWithinByteLimit(data)) return;
  if (insightCache.has(key)) {
    insightCache.delete(key);
  }
  pruneCache(maxEntries);
  insightCache.set(key, { data, cachedAt: Date.now() });
}
