import { describe, it, expect } from "vitest";
import { getRejectAttemptCase } from "./align";
import type { CaptureRecord } from "../types";

function makeCapture(overrides: Partial<CaptureRecord> = {}): CaptureRecord {
  return {
    id: "test",
    url: "https://example.com/page",
    viewport: { width: 1280, height: 720 },
    scroll: { x: 0, y: 0 },
    dpr: 1,
    fingerprint: [],
    timestamp: Date.now(),
    blobKey: "test_blob",
    ...overrides,
  };
}

describe("getRejectAttemptCase", () => {
  it("returns 'different-url' when URLs differ", () => {
    const a = makeCapture({ url: "https://a.com" });
    const b = makeCapture({ url: "https://b.com" });
    expect(getRejectAttemptCase(a, b)).toBe("different-url");
  });

  it("returns 'same-url-same-viewport' when URL and viewport match", () => {
    const a = makeCapture({ url: "https://x.com", viewport: { width: 1280, height: 720 } });
    const b = makeCapture({ url: "https://x.com", viewport: { width: 1280, height: 720 } });
    expect(getRejectAttemptCase(a, b)).toBe("same-url-same-viewport");
  });

  it("returns 'same-url-different-viewport' when URL matches but viewport differs", () => {
    const a = makeCapture({ url: "https://x.com", viewport: { width: 1280, height: 720 } });
    const b = makeCapture({ url: "https://x.com", viewport: { width: 800, height: 600 } });
    expect(getRejectAttemptCase(a, b)).toBe("same-url-different-viewport");
  });

  it("is symmetric for URL comparison", () => {
    const a = makeCapture({ url: "https://a.com" });
    const b = makeCapture({ url: "https://b.com" });
    expect(getRejectAttemptCase(a, b)).toBe(getRejectAttemptCase(b, a));
  });

  it("is symmetric for viewport comparison", () => {
    const a = makeCapture({ viewport: { width: 1280, height: 720 } });
    const b = makeCapture({ viewport: { width: 800, height: 600 } });
    expect(getRejectAttemptCase(a, b)).toBe(getRejectAttemptCase(b, a));
  });
});
