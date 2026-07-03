import { describe, it, expect } from "vitest";
import { computeDiff } from "./diff";

function makeImageData(width: number, height: number, fill: [number, number, number, number]): ImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = fill[0];
    data[i + 1] = fill[1];
    data[i + 2] = fill[2];
    data[i + 3] = fill[3];
  }
  return new ImageData(data, width, height);
}

describe("computeDiff", () => {
  it("returns zero diff for identical images", () => {
    const img = makeImageData(4, 4, [128, 128, 128, 255]);
    const result = computeDiff(img, img);
    expect(result.diffPixels).toBe(0);
    expect(result.totalPixels).toBe(16);
    expect(result.boundingBox).toBeNull();
  });

  it("detects changed pixels", () => {
    const a = makeImageData(2, 2, [0, 0, 0, 255]);
    const b = makeImageData(2, 2, [255, 255, 255, 255]);
    const result = computeDiff(a, b);
    expect(result.diffPixels).toBe(4);
    expect(result.totalPixels).toBe(4);
    expect(result.boundingBox).toEqual({ x: 0, y: 0, width: 2, height: 2 });
  });

  it("computes bounding box for partial changes", () => {
    const a = makeImageData(4, 4, [0, 0, 0, 255]);
    const bData = new Uint8ClampedArray(4 * 4 * 4).fill(0);
    // Fill the whole b with 0s
    for (let i = 0; i < bData.length; i += 4) {
      bData[i] = 0; bData[i + 1] = 0; bData[i + 2] = 0; bData[i + 3] = 255;
    }
    // Set a 2x2 block in the middle to white
    const setPixel = (x: number, y: number) => {
      const i = (y * 4 + x) * 4;
      bData[i] = 255; bData[i + 1] = 255; bData[i + 2] = 255; bData[i + 3] = 255;
    };
    setPixel(1, 1);
    setPixel(2, 1);
    setPixel(1, 2);
    setPixel(2, 2);

    const b = new ImageData(bData, 4, 4);
    const result = computeDiff(a, b);
    expect(result.diffPixels).toBe(4);
    expect(result.boundingBox).toEqual({ x: 1, y: 1, width: 2, height: 2 });
  });

  it("marks changed pixels as red with alpha 180", () => {
    const a = makeImageData(1, 1, [0, 0, 0, 255]);
    const b = makeImageData(1, 1, [255, 255, 255, 255]);
    const result = computeDiff(a, b);
    const d = result.diffImageData.data;
    expect(d[0]).toBe(255); // R
    expect(d[1]).toBe(0);   // G
    expect(d[2]).toBe(0);   // B
    expect(d[3]).toBe(180); // A
  });

  it("grayscales unchanged pixels", () => {
    const color: [number, number, number, number] = [100, 150, 200, 255];
    const a = makeImageData(1, 1, color);
    const b = makeImageData(1, 1, color);
    const result = computeDiff(a, b);
    const d = result.diffImageData.data;
    const expectedGray = Math.round(100 * 0.3 + 150 * 0.3 + 200 * 0.3);
    expect(d[0]).toBe(expectedGray);
    expect(d[1]).toBe(expectedGray);
    expect(d[2]).toBe(expectedGray);
    expect(d[3]).toBe(255);
  });

  it("ignores differences below threshold", () => {
    const a = makeImageData(1, 1, [100, 100, 100, 255]);
    const b = makeImageData(1, 1, [110, 110, 110, 255]); // avg diff = 10 < 25.5
    const result = computeDiff(a, b);
    expect(result.diffPixels).toBe(0);
    expect(result.boundingBox).toBeNull();
  });
});
