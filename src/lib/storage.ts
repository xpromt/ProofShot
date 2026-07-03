/**
 * chrome.storage.local wrapper for metadata (CaptureRecord, PairRecord, settings).
 *
 * Image blobs live in IndexedDB (see db.ts) — this module never stores binary data.
 * Keeps JSON-only so we stay well under the 10MB storage.local quota.
 */

import type { CaptureRecord, PairRecord } from "../types";

const KEYS = {
  captures: "captures",
  pairs: "pairs",
} as const;

// --- Captures ---

export async function getCaptures(): Promise<CaptureRecord[]> {
  const result = await chrome.storage.local.get(KEYS.captures);
  return (result[KEYS.captures] as CaptureRecord[]) ?? [];
}

export async function saveCapture(record: CaptureRecord): Promise<void> {
  const captures = await getCaptures();
  captures.push(record);
  await chrome.storage.local.set({ [KEYS.captures]: captures });
}

export async function deleteCapture(id: string): Promise<string[]> {
  const captures = await getCaptures();
  const remaining = captures.filter((c) => c.id !== id);
  await chrome.storage.local.set({ [KEYS.captures]: remaining });

  // Cascade: remove any pair referencing this capture
  const pairs = await getPairs();
  const orphaned = pairs.filter((p) => p.beforeId === id || p.afterId === id);
  const surviving = pairs.filter((p) => p.beforeId !== id && p.afterId !== id);
  await chrome.storage.local.set({ [KEYS.pairs]: surviving });

  // Return deleted pair IDs so caller can clean up associated state
  return orphaned.map((p) => p.id);
}

export async function deleteCaptures(ids: string[]): Promise<string[]> {
  const idSet = new Set(ids);
  const captures = await getCaptures();
  const remaining = captures.filter((c) => !idSet.has(c.id));
  await chrome.storage.local.set({ [KEYS.captures]: remaining });

  const pairs = await getPairs();
  const orphaned = pairs.filter(
    (p) => idSet.has(p.beforeId) || idSet.has(p.afterId),
  );
  const surviving = pairs.filter(
    (p) => !idSet.has(p.beforeId) && !idSet.has(p.afterId),
  );
  await chrome.storage.local.set({ [KEYS.pairs]: surviving });

  return orphaned.map((p) => p.id);
}

// --- Pairs ---

export async function getPairs(): Promise<PairRecord[]> {
  const result = await chrome.storage.local.get(KEYS.pairs);
  return (result[KEYS.pairs] as PairRecord[]) ?? [];
}

export async function savePair(record: PairRecord): Promise<void> {
  const pairs = await getPairs();
  pairs.push(record);
  await chrome.storage.local.set({ [KEYS.pairs]: pairs });
}

export async function updatePair(
  id: string,
  updates: Partial<PairRecord>,
): Promise<void> {
  const pairs = await getPairs();
  const idx = pairs.findIndex((p) => p.id === id);
  if (idx === -1) return;
  pairs[idx] = { ...pairs[idx], ...updates };
  await chrome.storage.local.set({ [KEYS.pairs]: pairs });
}

export async function deletePair(id: string): Promise<void> {
  const pairs = await getPairs();
  const remaining = pairs.filter((p) => p.id !== id);
  await chrome.storage.local.set({ [KEYS.pairs]: remaining });
}
