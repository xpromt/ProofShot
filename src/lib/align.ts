/**
 * Tiered image alignment.
 *
 * Tier 1 — DOM fingerprint anchor matching (cheap, fast)
 * Tier 2 — Canvas pixel-based brute-force offset search (no shared selectors)
 * Reject — Different URL, no shared anchors → no auto-align
 */

import type { CaptureRecord } from "../types";

export interface AlignmentResult {
  /** Horizontal offset to apply to image B to align with image A (in CSS px) */
  offsetX: number;
  offsetY: number;
  /** Tier used: 1 = anchor, 2 = brute-force, 0 = none */
  tier: 0 | 1 | 2;
  /** Warning message to surface in UI */
  warning: string | null;
  /** Cropped width/height of aligned canvas */
  canvasWidth: number;
  canvasHeight: number;
}

export function getRejectAttemptCase(a: CaptureRecord, b: CaptureRecord): string {
  if (a.url !== b.url) return "different-url";
  if (a.viewport.width === b.viewport.width && a.viewport.height === b.viewport.height) {
    return "same-url-same-viewport";
  }
  return "same-url-different-viewport";
}

/** Attempt alignment — tries tier 1 then tier 2. */
export async function alignImages(
  a: CaptureRecord,
  b: CaptureRecord,
  imageA: HTMLImageElement,
  imageB: HTMLImageElement,
): Promise<AlignmentResult> {
  const ca = getRejectAttemptCase(a, b);

  // Different URL → no auto-align, side-by-side only
  if (ca === "different-url") {
    const maxW = Math.max(imageA.naturalWidth, imageB.naturalWidth);
    const maxH = Math.max(imageA.naturalHeight, imageB.naturalHeight);
    return { offsetX: 0, offsetY: 0, tier: 0, warning: "Different URLs — no auto-alignment", canvasWidth: maxW, canvasHeight: maxH };
  }

  // Same URL, different viewport → scale normalize, skip tier 1
  if (ca === "same-url-different-viewport") {
    const t2 = await tier2Align(imageA, imageB);
    return { ...t2, warning: "Different viewport — alignment may be imperfect" };
  }

  // Same URL, same viewport → try tier 1, fall back to tier 2
  const t1 = tier1Align(a, b, imageA, imageB);
  if (t1) return t1;

  const t2 = await tier2Align(imageA, imageB);
  return t2;
}

/** Tier 1: align by shared DOM fingerprint anchor positions. */
function tier1Align(
  a: CaptureRecord,
  b: CaptureRecord,
  imageA: HTMLImageElement,
  imageB: HTMLImageElement,
): AlignmentResult | null {
  // Find shared non-fragile selectors
  const fragA = new Map(a.fingerprint.filter((f) => !f.fragile).map((f) => [f.selector, f]));
  const shared = b.fingerprint.filter((f) => !f.fragile && fragA.has(f.selector));

  if (shared.length === 0) return null;

  // Use the first shared stable anchor
  const anchor = shared[0];
  const bboxA = fragA.get(anchor.selector)!.bbox;
  const bboxB = anchor.bbox;

  // Scale factor: if viewport DPR differs between captures
  const scaleX = imageA.naturalWidth / (a.viewport.width * a.dpr);
  const offsetY = Math.round((bboxA.y - bboxB.y) * scaleX);
  const offsetX = Math.round((bboxA.x - bboxB.x) * scaleX);

  const canvasWidth = Math.max(imageA.naturalWidth, imageB.naturalWidth + Math.abs(offsetX));
  const canvasHeight = Math.max(imageA.naturalHeight, imageB.naturalHeight + Math.abs(offsetY));

  return {
    offsetX: Math.round(offsetX / scaleX),
    offsetY: Math.round(offsetY / scaleX),
    tier: 1,
    warning: null,
    canvasWidth,
    canvasHeight,
  };
}

/** Tier 2: brute-force pixel offset search on a low-res canvas. */
async function tier2Align(
  imageA: HTMLImageElement,
  imageB: HTMLImageElement,
): Promise<AlignmentResult> {
  const SCALE = 0.25; // work at 1/4 resolution for speed
  const SEARCH_RANGE = 100; // search ±100px at full res → ±25px at low res

  const wA = Math.round(imageA.naturalWidth * SCALE);
  const hA = Math.round(imageA.naturalHeight * SCALE);
  const wB = Math.round(imageB.naturalWidth * SCALE);
  const hB = Math.round(imageB.naturalHeight * SCALE);

  const ctxA = new OffscreenCanvas(wA, hA).getContext("2d", { willReadFrequently: true })!;
  ctxA.drawImage(imageA, 0, 0, wA, hA);
  const dataA = ctxA.getImageData(0, 0, wA, hA).data;

  const ctxB = new OffscreenCanvas(wB, hB).getContext("2d", { willReadFrequently: true })!;
  ctxB.drawImage(imageB, 0, 0, wB, hB);
  const dataB = ctxB.getImageData(0, 0, wB, hB).data;

  let bestSSD = Infinity;
  let bestDx = 0;
  let bestDy = 0;

  const sRange = Math.round(SEARCH_RANGE * SCALE);

  for (let dy = -sRange; dy <= sRange; dy += 2) {
    for (let dx = -sRange; dx <= sRange; dx += 2) {
      let ssd = 0;
      const overlapW = Math.min(wA, wB) - Math.abs(dx);
      const overlapH = Math.min(hA, hB) - Math.abs(dy);
      if (overlapW < 20 || overlapH < 20) continue;

      const step = 4; // sample every 4th pixel for speed
      for (let y = Math.max(0, -dy); y < Math.min(hA, hB + dy); y += step) {
        for (let x = Math.max(0, -dx); x < Math.min(wA, wB + dx); x += step) {
          const iA = (y * wA + x) * 4;
          const iB = ((y - dy) * wB + (x - dx)) * 4;
          const dr = dataA[iA] - dataB[iB];
          const dg = dataA[iA + 1] - dataB[iB + 1];
          const db = dataA[iA + 2] - dataB[iB + 2];
          ssd += dr * dr + dg * dg + db * db;
        }
      }

      if (ssd < bestSSD) {
        bestSSD = ssd;
        bestDx = dx;
        bestDy = dy;
      }
    }
  }

  // Convert back to full-res
  const fullDx = Math.round(bestDx / SCALE);
  const fullDy = Math.round(bestDy / SCALE);
  const canvasWidth = Math.max(imageA.naturalWidth, imageB.naturalWidth + Math.abs(fullDx));
  const canvasHeight = Math.max(imageA.naturalHeight, imageB.naturalHeight + Math.abs(fullDy));

  return {
    offsetX: fullDx,
    offsetY: fullDy,
    tier: 2,
    warning: null,
    canvasWidth,
    canvasHeight,
  };
}
