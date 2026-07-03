/**
 * Device frame drawing utilities.
 * Draws browser, phone, and tablet frames around a content image on a canvas.
 */

export type FrameType = "none" | "browser" | "phone" | "tablet";

interface FrameMeta {
  totalWidth: number;
  totalHeight: number;
  contentX: number;
  contentY: number;
  contentWidth: number;
  contentHeight: number;
}

/** Get the dimensions a content image will be placed at within a frame. */
export function getFrameDimensions(
  frame: FrameType,
  contentWidth: number,
  contentHeight: number,
): FrameMeta {
  if (frame === "none") {
    return {
      totalWidth: contentWidth,
      totalHeight: contentHeight,
      contentX: 0,
      contentY: 0,
      contentWidth,
      contentHeight,
    };
  }

  if (frame === "browser") {
    const chrome = 60; // title bar height
    const border = 2;
    return {
      totalWidth: contentWidth + border * 2,
      totalHeight: contentHeight + chrome + border,
      contentX: border,
      contentY: chrome,
      contentWidth,
      contentHeight,
    };
  }

  if (frame === "phone") {
    const bezel = 24;
    const topBar = 28;
    const bottomBar = 20;
    return {
      totalWidth: contentWidth + bezel * 2,
      totalHeight: contentHeight + topBar + bottomBar + bezel * 2,
      contentX: bezel,
      contentY: topBar + bezel,
      contentWidth,
      contentHeight,
    };
  }

  // tablet
  const bezel = 18;
  const topBar = 20;
  const bottomBar = 16;
  return {
    totalWidth: contentWidth + bezel * 2,
    totalHeight: contentHeight + topBar + bottomBar + bezel * 2,
    contentX: bezel,
    contentY: topBar + bezel,
    contentWidth,
    contentHeight,
  };
}

/** Draw the frame around the content already on the canvas. */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  frame: FrameType,
  meta: FrameMeta,
) {
  const { totalWidth, totalHeight, contentX, contentY, contentWidth, contentHeight } = meta;

  if (frame === "none") return;

  if (frame === "browser") {
    // Background
    ctx.fillStyle = "#f3f4f6";
    ctx.fillRect(0, 0, totalWidth, totalHeight);

    // Title bar
    ctx.fillStyle = "#e5e7eb";
    ctx.fillRect(0, 0, totalWidth, 50);

    // Traffic lights
    const dots = ["#ef4444", "#eab308", "#22c55e"];
    dots.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(16 + i * 20, 24, 6, 0, Math.PI * 2);
      ctx.fill();
    });

    // URL bar
    ctx.fillStyle = "white";
    ctx.beginPath();
    ctx.roundRect(totalWidth * 0.25, 12, totalWidth * 0.5, 24, 4);
    ctx.fill();
    ctx.fillStyle = "#9ca3af";
    ctx.font = "11px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("https://example.com", totalWidth * 0.5, 24);

    // Border around content
    ctx.strokeStyle = "#d1d5db";
    ctx.lineWidth = 1;
    ctx.strokeRect(contentX, contentY, contentWidth, contentHeight);
    return;
  }

  if (frame === "phone") {
    const bezel = 24;
    // Outer body
    ctx.fillStyle = "#1f2937";
    ctx.beginPath();
    ctx.roundRect(0, 0, totalWidth, totalHeight, 28);
    ctx.fill();

    // Screen
    ctx.fillStyle = "#f3f4f6";
    ctx.fillRect(contentX, contentY, contentWidth, contentHeight);

    // Camera notch
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(totalWidth / 2, bezel / 2 + 4, 5, 0, Math.PI * 2);
    ctx.fill();

    // Home indicator
    ctx.fillStyle = "#6b7280";
    ctx.beginPath();
    ctx.roundRect(totalWidth / 2 - 30, totalHeight - bezel + 4, 60, 4, 2);
    ctx.fill();
    return;
  }

  // tablet
  const bezel = 18;
  ctx.fillStyle = "#374151";
  ctx.beginPath();
  ctx.roundRect(0, 0, totalWidth, totalHeight, 12);
  ctx.fill();

  ctx.fillStyle = "#f3f4f6";
  ctx.fillRect(contentX, contentY, contentWidth, contentHeight);

  // Camera dot
  ctx.fillStyle = "#1f2937";
  ctx.beginPath();
  ctx.arc(totalWidth / 2, bezel / 2 + 2, 3, 0, Math.PI * 2);
  ctx.fill();
}
