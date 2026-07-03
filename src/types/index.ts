/** Core domain types for the Before/After extension. */

export interface CaptureRecord {
  id: string;
  url: string;
  viewport: { width: number; height: number };
  scroll: { x: number; y: number };
  dpr: number;
  fingerprint: FingerprintEntry[];
  timestamp: number;
  /** IndexedDB blob key — the actual image lives in db.ts, not storage.local */
  blobKey: string;
}

export interface FingerprintEntry {
  selector: string;
  bbox: { x: number; y: number; width: number; height: number };
  fragile: boolean;
}

export interface PairRecord {
  id: string;
  beforeId: string;
  afterId: string;
  sliderPosition: number; // 0–100, default 50
  createdAt: number;
}
