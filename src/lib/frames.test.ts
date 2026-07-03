import { describe, it, expect } from "vitest";
import { getFrameDimensions } from "./frames";

describe("getFrameDimensions", () => {
  const w = 800;
  const h = 600;

  it("none frame returns same dimensions with no offset", () => {
    const meta = getFrameDimensions("none", w, h);
    expect(meta).toEqual({
      totalWidth: w,
      totalHeight: h,
      contentX: 0,
      contentY: 0,
      contentWidth: w,
      contentHeight: h,
    });
  });

  it("browser frame adds title bar and border", () => {
    const meta = getFrameDimensions("browser", w, h);
    expect(meta.contentX).toBe(2);
    expect(meta.contentY).toBe(60);
    expect(meta.contentWidth).toBe(w);
    expect(meta.contentHeight).toBe(h);
    expect(meta.totalWidth).toBe(w + 4);
    expect(meta.totalHeight).toBe(h + 60 + 2);
  });

  it("phone frame adds bezel and top/bottom bars", () => {
    const meta = getFrameDimensions("phone", w, h);
    expect(meta.contentX).toBe(24);
    expect(meta.contentY).toBe(28 + 24); // topBar + bezel
    expect(meta.totalWidth).toBe(w + 48);
    expect(meta.totalHeight).toBe(h + 28 + 20 + 48);
  });

  it("tablet frame adds smaller bezel than phone", () => {
    const phone = getFrameDimensions("phone", w, h);
    const tablet = getFrameDimensions("tablet", w, h);
    expect(tablet.totalWidth).toBeLessThan(phone.totalWidth);
    expect(tablet.totalHeight).toBeLessThan(phone.totalHeight);
  });

  it("content dimensions are always preserved across all frames", () => {
    for (const frame of ["none", "browser", "phone", "tablet"] as const) {
      const meta = getFrameDimensions(frame, w, h);
      expect(meta.contentWidth).toBe(w);
      expect(meta.contentHeight).toBe(h);
    }
  });

  it("total dimensions are always >= content dimensions", () => {
    for (const frame of ["none", "browser", "phone", "tablet"] as const) {
      const meta = getFrameDimensions(frame, w, h);
      expect(meta.totalWidth).toBeGreaterThanOrEqual(w);
      expect(meta.totalHeight).toBeGreaterThanOrEqual(h);
    }
  });
});
