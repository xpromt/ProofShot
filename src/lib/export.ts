/**
 * Image export utilities — PNG with overlays, GIF, copy-to-clipboard, Markdown.
 */

import { type FrameType, getFrameDimensions, drawFrame } from "./frames";
import { type BadgeType, drawBadge } from "./badges";

export interface ExportOptions {
  frame: FrameType;
  badge: BadgeType | null;
}

/** Export the current canvas view with optional frame and badge overlays. */
export async function exportPNG(
  sourceCanvas: HTMLCanvasElement,
  options: ExportOptions,
): Promise<Blob> {
  const { frame, badge } = options;
  const meta = getFrameDimensions(frame, sourceCanvas.width, sourceCanvas.height);

  const offscreen = document.createElement("canvas");
  offscreen.width = meta.totalWidth;
  offscreen.height = meta.totalHeight;
  const ctx = offscreen.getContext("2d")!;

  // Draw frame first (fills background)
  drawFrame(ctx, frame, meta);

  // Draw content on top
  ctx.drawImage(sourceCanvas, meta.contentX, meta.contentY);

  // Draw badge
  if (badge) {
    drawBadge(ctx, badge, meta.totalWidth);
  }

  return new Promise((resolve, reject) => {
    offscreen.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Failed to create PNG blob"));
    }, "image/png");
  });
}

/** Copy canvas to clipboard with overlays applied. */
export async function copyToClipboard(
  canvas: HTMLCanvasElement,
  options: ExportOptions,
): Promise<void> {
  const blob = await exportPNG(canvas, options);
  await navigator.clipboard.write([
    new ClipboardItem({ "image/png": blob }),
  ]);
}

/** Download a blob as a file. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export interface GifExportOptions {
  frameDelay: number;
  loopCount: number;
}

/** Export an animated GIF from two images. */
export async function exportGIF(
  imgA: HTMLImageElement,
  imgB: HTMLImageElement,
  _alignment: { offsetX: number; offsetY: number },
  canvasWidth: number,
  canvasHeight: number,
  options: GifExportOptions,
  exportOptions?: ExportOptions,
): Promise<Blob> {
  const { default: GIF } = await import("gif.js");
  const { frame, badge } = exportOptions ?? { frame: "none" as FrameType, badge: null };

  const meta = getFrameDimensions(frame, canvasWidth, canvasHeight);

  return new Promise((resolve, reject) => {
    // Suppress gif.js willReadFrequently warning (library creates canvases internally)
    const origWarn = console.warn;
    console.warn = (...args: unknown[]) => {
      if (typeof args[0] === "string" && args[0].includes("willReadFrequently")) return;
      origWarn.apply(console, args);
    };

    const gif = new GIF({
      workers: 2,
      quality: 10,
      width: meta.totalWidth,
      height: meta.totalHeight,
      workerScript: chrome.runtime.getURL("gif.worker.js"),
    });

    for (const img of [imgA, imgB]) {
      const c = document.createElement("canvas");
      c.width = meta.totalWidth;
      c.height = meta.totalHeight;
      const ctx = c.getContext("2d")!;
      drawFrame(ctx, frame, meta);
      ctx.drawImage(img, meta.contentX, meta.contentY);
      if (badge) drawBadge(ctx, badge, meta.totalWidth);
      gif.addFrame(c, { delay: options.frameDelay, copy: true });
    }

    gif.on("finished", (blob: Blob) => {
      console.warn = origWarn;
      resolve(blob);
    });
    gif.on("error", (err: Error) => {
      console.warn = origWarn;
      reject(err);
    });
    gif.render();
  });
}

/** Export markdown with image references. */
export async function exportMarkdown(
  canvas: HTMLCanvasElement,
  options: ExportOptions,
  beforeUrl: string,
  afterUrl: string,
): Promise<void> {
  const pngBlob = await exportPNG(canvas, options);
  const timestamp = new Date().toISOString().slice(0, 10);
  const filename = `before-after-${timestamp}`;

  // Download the PNG
  downloadBlob(pngBlob, `${filename}.png`);

  // Generate markdown
  const md = [
    `# Before / After Comparison`,
    ``,
    `| Before | After |`,
    `|--------|-------|`,
    `| ![Before](${beforeUrl}) | ![After](${afterUrl}) |`,
    ``,
    `*Captured on ${new Date().toLocaleString()}*`,
  ].join("\n");

  const mdBlob = new Blob([md], { type: "text/markdown" });
  downloadBlob(mdBlob, `${filename}.md`);
}
