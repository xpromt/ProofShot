import { create } from "zustand";
import type { CaptureRecord, PairRecord } from "../types";
import {
  getCaptures, saveCapture, deleteCapture, deleteCaptures,
  getPairs, savePair, deletePair,
} from "./storage";
import { putBlob, deleteBlob, deleteBlobs, generateBlobKey } from "./db";
import { dataUrlToBlob, generateThumbnail, applySmartCrop } from "./image";

interface CaptureStore {
  captures: CaptureRecord[];
  pairs: PairRecord[];
  loading: boolean;
  error: string | null;

  /** The pair currently being compared, or null */
  activePair: PairRecord | null;
  /** Images for the active pair, loaded from IndexedDB */
  activeImages: { imgA: HTMLImageElement; imgB: HTMLImageElement } | null;

  load: () => Promise<void>;
  capture: () => Promise<void>;
  remove: (id: string) => Promise<void>;
  removeBatch: (ids: string[]) => Promise<void>;

  /** Create a before/after pair from two capture IDs */
  pair: (beforeId: string, afterId: string) => Promise<void>;
  /** Swap before/after on a pair */
  swapPair: (pairId: string) => Promise<void>;
  /** Delete a pair record */
  unpair: (pairId: string) => Promise<void>;
  /** Open a pair in the compare view */
  openCompare: (pairId: string) => Promise<void>;
  /** Close the compare view */
  closeCompare: () => void;
  /** Update slider position for a pair */
  setSliderPosition: (pairId: string, pos: number) => Promise<void>;

  clearError: () => void;
}

export const useCaptureStore = create<CaptureStore>((set, get) => ({
  captures: [],
  pairs: [],
  loading: false,
  error: null,
  activePair: null,
  activeImages: null,

  load: async () => {
    const [captures, pairs] = await Promise.all([getCaptures(), getPairs()]);
    set({ captures, pairs });
  },

  capture: async () => {
    set({ loading: true, error: null });
    try {
      const response = await chrome.runtime.sendMessage({ type: "CAPTURE_ACTIVE_TAB" });
      if (response.error) throw new Error(response.error);

      const { dataUrl, pageInfo } = response;
      const { url, viewport, scroll, dpr, fingerprint, cropBox } = pageInfo;

      const originalBlob = dataUrlToBlob(dataUrl);
      const croppedBlob = cropBox
        ? await applySmartCrop(originalBlob, cropBox, dpr)
        : originalBlob;
      const thumbBlob = await generateThumbnail(croppedBlob);

      const id = generateBlobKey();
      const blobKey = `${id}_original`;
      const thumbKey = `${id}_thumb`;
      await Promise.all([putBlob(blobKey, croppedBlob), putBlob(thumbKey, thumbBlob)]);

      const record: CaptureRecord = {
        id, url, viewport, scroll, dpr, fingerprint, timestamp: Date.now(), blobKey,
      };
      await saveCapture(record);
      set((s) => ({ captures: [...s.captures, record], loading: false }));
    } catch (err) {
      set({ error: String(err), loading: false });
    }
  },

  remove: async (id) => {
    const record = get().captures.find((c) => c.id === id);
    if (!record) return;
    await deleteBlob(record.blobKey);
    await deleteBlob(`${record.id}_thumb`);
    await deleteCapture(id);
    set((s) => ({ captures: s.captures.filter((c) => c.id !== id) }));
  },

  removeBatch: async (ids) => {
    const idSet = new Set(ids);
    const records = get().captures.filter((c) => idSet.has(c.id));
    const blobKeys = records.flatMap((r) => [r.blobKey, `${r.id}_thumb`]);
    await deleteBlobs(blobKeys);
    await deleteCaptures(ids);
    set((s) => ({ captures: s.captures.filter((c) => !idSet.has(c.id)) }));
  },

  pair: async (beforeId, afterId) => {
    const pair: PairRecord = {
      id: generateBlobKey(),
      beforeId,
      afterId,
      sliderPosition: 50,
      createdAt: Date.now(),
    };
    await savePair(pair);
    set((s) => ({ pairs: [...s.pairs, pair] }));
  },

  swapPair: async (pairId) => {
    const pairs = get().pairs;
    const p = pairs.find((x) => x.id === pairId);
    if (!p) return;
    const updated = { ...p, beforeId: p.afterId, afterId: p.beforeId };
    // Save to storage.local
    const all = await getPairs();
    const idx = all.findIndex((x) => x.id === pairId);
    if (idx !== -1) { all[idx] = updated; }
    const { chrome } = globalThis as any;
    await chrome.storage.local.set({ pairs: all });
    set((s) => ({ pairs: s.pairs.map((x) => (x.id === pairId ? updated : x)) }));
  },

  unpair: async (pairId) => {
    await deletePair(pairId);
    set((s) => ({ pairs: s.pairs.filter((p) => p.id !== pairId) }));
  },

  openCompare: async (pairId) => {
    const pair = get().pairs.find((p) => p.id === pairId);
    if (!pair) return;
    const capA = get().captures.find((c) => c.id === pair.beforeId);
    const capB = get().captures.find((c) => c.id === pair.afterId);
    if (!capA || !capB) return;

    // Load blobs from IndexedDB
    const [blobA, blobB] = await Promise.all([
      import("./db").then((m) => m.getBlob(capA.blobKey)),
      import("./db").then((m) => m.getBlob(capB.blobKey)),
    ]);
    if (!blobA || !blobB) return;

    // Convert blobs to image elements
    const [imgA, imgB] = await Promise.all([blobToImage(blobA), blobToImage(blobB)]);
    set({ activePair: pair, activeImages: { imgA, imgB } });
  },

  closeCompare: () => set({ activePair: null, activeImages: null }),

  setSliderPosition: async (pairId, pos) => {
    const pairs = get().pairs;
    const p = pairs.find((x) => x.id === pairId);
    if (!p) return;
    const updated = { ...p, sliderPosition: pos };
    const all = await getPairs();
    const idx = all.findIndex((x) => x.id === pairId);
    if (idx !== -1) { all[idx] = updated; }
    const { chrome } = globalThis as any;
    await chrome.storage.local.set({ pairs: all });
    set((s) => ({
      pairs: s.pairs.map((x) => (x.id === pairId ? updated : x)),
      activePair: s.activePair?.id === pairId ? updated : s.activePair,
    }));
  },

  clearError: () => set({ error: null }),
}));

function blobToImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(img.src); resolve(img); };
    img.onerror = reject;
    img.src = URL.createObjectURL(blob);
  });
}
