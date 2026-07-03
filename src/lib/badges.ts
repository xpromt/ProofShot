/**
 * Badge label drawing utilities.
 * Draws colored badge labels on a canvas.
 */

export type BadgeType = "done" | "fixed" | "new";

const BADGE_CONFIG: Record<BadgeType, { label: string; bg: string; text: string }> = {
  done:  { label: "Done",  bg: "#22c55e", text: "#ffffff" },
  fixed: { label: "Fixed", bg: "#3b82f6", text: "#ffffff" },
  new:   { label: "New",   bg: "#f59e0b", text: "#ffffff" },
};

/** Draw a badge label in the top-right corner of the canvas. */
export function drawBadge(
  ctx: CanvasRenderingContext2D,
  badge: BadgeType,
  canvasWidth: number,
) {
  const config = BADGE_CONFIG[badge];
  const padding = 8;
  const fontSize = 14;
  const radius = 4;

  ctx.font = `bold ${fontSize}px sans-serif`;
  const textWidth = ctx.measureText(config.label).width;
  const badgeWidth = textWidth + padding * 2;
  const badgeHeight = fontSize + padding;

  const x = canvasWidth - badgeWidth - 12;
  const y = 12;

  // Background
  ctx.fillStyle = config.bg;
  ctx.beginPath();
  ctx.roundRect(x, y, badgeWidth, badgeHeight, radius);
  ctx.fill();

  // Text
  ctx.fillStyle = config.text;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(config.label, x + badgeWidth / 2, y + badgeHeight / 2);
}
