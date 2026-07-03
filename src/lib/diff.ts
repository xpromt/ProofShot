/**
 * Pixel-level image diff (inline for MVP).
 * Highlights changed pixels in red, unchanged in grayscale.
 */

export interface DiffResult {
  diffPixels: number;
  totalPixels: number;
  diffImageData: ImageData;
  /** Bounding box of changed region in canvas coordinates, or null if no diff */
  boundingBox: { x: number; y: number; width: number; height: number } | null;
}

/** Compute diff between two aligned ImageData objects. */
export function computeDiff(dataA: ImageData, dataB: ImageData): DiffResult {
  const { width, height } = dataA;
  const diff = new ImageData(width, height);
  const threshold = 0.1;

  let diffPixels = 0;
  let minX = width, minY = height, maxX = 0, maxY = 0;

  for (let i = 0; i < dataA.data.length; i += 4) {
    const px = (i / 4) % width;
    const py = Math.floor(i / 4 / width);
    const dr = Math.abs(dataA.data[i] - dataB.data[i]);
    const dg = Math.abs(dataA.data[i + 1] - dataB.data[i + 1]);
    const db = Math.abs(dataA.data[i + 2] - dataB.data[i + 2]);
    const avg = (dr + dg + db) / 3;

    if (avg > threshold * 255) {
      diff.data[i] = 255;
      diff.data[i + 1] = 0;
      diff.data[i + 2] = 0;
      diff.data[i + 3] = 180;
      diffPixels++;
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    } else {
      const gray = Math.round(
        dataA.data[i] * 0.3 + dataA.data[i + 1] * 0.3 + dataA.data[i + 2] * 0.3,
      );
      diff.data[i] = gray;
      diff.data[i + 1] = gray;
      diff.data[i + 2] = gray;
      diff.data[i + 3] = 255;
    }
  }

  const boundingBox = diffPixels > 0
    ? { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 }
    : null;

  return { diffPixels, totalPixels: width * height, diffImageData: diff, boundingBox };
}
