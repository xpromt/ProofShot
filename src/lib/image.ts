/** Image processing utilities — data URL conversion, thumbnail generation, smart crop. */

const THUMBNAIL_MAX_DIM = 200;

/** Convert a data URL to a Blob. */
export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, body] = dataUrl.split(",");
  const mime = header.match(/:(.*?);/)?.[1] ?? "image/png";
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/** Generate a compressed WebP thumbnail from an image blob. */
export async function generateThumbnail(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const { width, height } = scaleDown(bitmap.width, bitmap.height, THUMBNAIL_MAX_DIM);

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return canvas.convertToBlob({ type: "image/webp", quality: 0.8 });
}

/** Apply smart crop to an image blob, returning the cropped result. */
export async function applySmartCrop(
  blob: Blob,
  cropBox: { x: number; y: number; width: number; height: number },
  dpr: number,
): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);

  // Scale crop box from CSS pixels to image pixels
  const sx = Math.max(0, Math.round(cropBox.x * dpr));
  const sy = Math.max(0, Math.round(cropBox.y * dpr));
  const sw = Math.min(bitmap.width - sx, Math.round(cropBox.width * dpr));
  const sh = Math.min(bitmap.height - sy, Math.round(cropBox.height * dpr));

  if (sw < 10 || sh < 10) {
    // Crop box too small, return original
    bitmap.close();
    return blob;
  }

  const canvas = new OffscreenCanvas(sw, sh);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, sw, sh);
  bitmap.close();

  return canvas.convertToBlob({ type: "image/png" });
}

function scaleDown(w: number, h: number, maxDim: number) {
  if (w <= maxDim && h <= maxDim) return { width: w, height: h };
  const ratio = Math.min(maxDim / w, maxDim / h);
  return { width: Math.round(w * ratio), height: Math.round(h * ratio) };
}
