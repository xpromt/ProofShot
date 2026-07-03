import { useState } from "react";
import {
  exportPNG, exportGIF, copyToClipboard, exportMarkdown, downloadBlob,
  type ExportOptions, type GifExportOptions,
} from "../lib/export";
import type { FrameType } from "../lib/frames";
import type { BadgeType } from "../lib/badges";

interface Props {
  canvas: HTMLCanvasElement;
  imgA: HTMLImageElement;
  imgB: HTMLImageElement;
  alignment: { offsetX: number; offsetY: number; canvasWidth: number; canvasHeight: number };
  beforeUrl: string;
  afterUrl: string;
  onClose: () => void;
}

const FRAMES: { value: FrameType; label: string }[] = [
  { value: "none", label: "None" },
  { value: "browser", label: "Browser" },
  { value: "phone", label: "Phone" },
  { value: "tablet", label: "Tablet" },
];

const BADGES: { value: BadgeType | null; label: string; color: string }[] = [
  { value: null, label: "None", color: "" },
  { value: "done", label: "Done", color: "bg-green-500" },
  { value: "fixed", label: "Fixed", color: "bg-blue-500" },
  { value: "new", label: "New", color: "bg-amber-500" },
];

export default function ExportDialog({
  canvas, imgA, imgB, alignment, beforeUrl, afterUrl, onClose,
}: Props) {
  const [format, setFormat] = useState<"png" | "gif" | "markdown">("png");
  const [frame, setFrame] = useState<FrameType>("none");
  const [badge, setBadge] = useState<BadgeType | null>(null);
  const [gifOptions, setGifOptions] = useState<GifExportOptions>({
    frameDelay: 800,
    loopCount: 0,
  });
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const exportOpts: ExportOptions = { frame, badge };

  const handleCopy = async () => {
    try {
      await copyToClipboard(canvas, exportOpts);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      setError(String(err));
    }
  };

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    try {
      if (format === "png") {
        const blob = await exportPNG(canvas, exportOpts);
        downloadBlob(blob, `before-after-${Date.now()}.png`);
      } else if (format === "gif") {
        const blob = await exportGIF(
          imgA, imgB, alignment, alignment.canvasWidth, alignment.canvasHeight,
          gifOptions, exportOpts,
        );
        downloadBlob(blob, `before-after-${Date.now()}.gif`);
      } else {
        await exportMarkdown(canvas, exportOpts, beforeUrl, afterUrl);
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-white rounded-lg shadow-lg p-4 w-80 text-xs max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-semibold text-sm mb-3">Export</h3>

        {/* Format selector */}
        <div className="flex gap-1.5 mb-3">
          {(["png", "gif", "markdown"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFormat(f)}
              className={`flex-1 py-1.5 rounded border text-[11px] ${
                format === f
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
              }`}
            >
              {f === "markdown" ? "Markdown" : f.toUpperCase()}
            </button>
          ))}
        </div>

        {/* Device frame */}
        <div className="mb-3">
          <p className="text-[10px] text-gray-400 uppercase mb-1">Frame</p>
          <div className="flex gap-1">
            {FRAMES.map((f) => (
              <button
                key={f.value}
                onClick={() => setFrame(f.value)}
                className={`flex-1 py-1 rounded text-[10px] border ${
                  frame === f.value
                    ? "bg-gray-800 text-white border-gray-800"
                    : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Badge */}
        <div className="mb-3">
          <p className="text-[10px] text-gray-400 uppercase mb-1">Badge</p>
          <div className="flex gap-1">
            {BADGES.map((b) => (
              <button
                key={b.label}
                onClick={() => setBadge(b.value)}
                className={`flex-1 py-1 rounded text-[10px] border flex items-center justify-center gap-1 ${
                  badge === b.value
                    ? "bg-gray-800 text-white border-gray-800"
                    : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                }`}
              >
                {b.color && (
                  <span className={`w-2 h-2 rounded-full ${b.color}`} />
                )}
                {b.label}
              </button>
            ))}
          </div>
        </div>

        {/* GIF options */}
        {format === "gif" && (
          <div className="space-y-2 mb-3 p-2 bg-gray-50 rounded">
            <label className="flex items-center justify-between">
              <span>Frame delay (ms)</span>
              <input
                type="number"
                value={gifOptions.frameDelay}
                onChange={(e) =>
                  setGifOptions((o) => ({ ...o, frameDelay: Number(e.target.value) || 800 }))
                }
                className="w-20 border rounded px-2 py-0.5 text-right"
                min={100}
                max={5000}
                step={100}
              />
            </label>
            <label className="flex items-center justify-between">
              <span>Loop</span>
              <select
                value={gifOptions.loopCount}
                onChange={(e) =>
                  setGifOptions((o) => ({ ...o, loopCount: Number(e.target.value) }))
                }
                className="border rounded px-2 py-0.5"
              >
                <option value={0}>Infinite</option>
                <option value={1}>Once</option>
                <option value={2}>Twice</option>
                <option value={3}>3 times</option>
              </select>
            </label>
          </div>
        )}

        {/* Error */}
        {error && (
          <p className="text-red-600 text-[10px] mb-2">{error}</p>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          {format !== "markdown" && (
            <button
              onClick={handleCopy}
              className="flex-1 py-1.5 border rounded hover:bg-gray-50"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
          )}
          <button
            onClick={handleExport}
            disabled={exporting}
            className="flex-1 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {exporting ? "Exporting..." : format === "markdown" ? "Save Markdown" : `Save ${format.toUpperCase()}`}
          </button>
        </div>
      </div>
    </div>
  );
}
