import { useRef, useEffect, useState, useCallback } from "react";
import { useCaptureStore } from "../lib/store";
import { alignImages, type AlignmentResult } from "../lib/align";
import { computeDiff, type DiffResult } from "../lib/diff";
import ExportDialog from "./ExportDialog";

type ViewMode = "slider" | "diff" | "side-by-side";

export default function CompareView() {
  const { activePair, activeImages, closeCompare, setSliderPosition } = useCaptureStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [sliderX, setSliderX] = useState(50);
  const [dragging, setDragging] = useState(false);
  const [alignment, setAlignment] = useState<AlignmentResult | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("slider");
  const [diffResult, setDiffResult] = useState<DiffResult | null>(null);
  const [showExport, setShowExport] = useState(false);

  // Run alignment on mount
  useEffect(() => {
    if (!activePair || !activeImages) return;
    setSliderX(activePair.sliderPosition);

    const run = async () => {
      const store = useCaptureStore.getState();
      const capA = store.captures.find((c) => c.id === activePair!.beforeId)!;
      const capB = store.captures.find((c) => c.id === activePair!.afterId)!;
      const result = await alignImages(capA, capB, activeImages!.imgA, activeImages!.imgB);
      setAlignment(result);
    };
    run();
  }, [activePair, activeImages]);

  // Compute diff on demand (when switching to diff mode)
  useEffect(() => {
    if (viewMode !== "diff" || !alignment || !activeImages) return;
    if (diffResult) return;

    const { imgA, imgB } = activeImages;
    const w = alignment.canvasWidth;
    const h = alignment.canvasHeight;

    const cA = new OffscreenCanvas(w, h);
    const ctxA = cA.getContext("2d", { willReadFrequently: true })!;
    ctxA.drawImage(imgA, 0, 0);
    const dataA = ctxA.getImageData(0, 0, w, h);

    const cB = new OffscreenCanvas(w, h);
    const ctxB = cB.getContext("2d", { willReadFrequently: true })!;
    ctxB.drawImage(imgB, alignment.offsetX, alignment.offsetY);
    const dataB = ctxB.getImageData(0, 0, w, h);

    setDiffResult(computeDiff(dataA, dataB));
  }, [viewMode, alignment, activeImages, diffResult]);

  // Reset diff when leaving diff mode
  useEffect(() => {
    if (viewMode !== "diff") setDiffResult(null);
  }, [viewMode]);

  // Render canvas
  const render = useCallback(() => {
    if (!canvasRef.current || !activeImages || !alignment) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d")!;
    const { imgA, imgB } = activeImages;

    if (viewMode === "side-by-side") {
      // Side-by-side: two images with a gap
      const gap = 8;
      const singleW = Math.floor((alignment.canvasWidth * 2 + gap) / 2);
      canvas.width = alignment.canvasWidth * 2 + gap;
      canvas.height = alignment.canvasHeight;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = "#e5e7eb";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.drawImage(imgA, 0, 0, singleW, canvas.height);
      ctx.drawImage(imgB, singleW + gap, 0, singleW, canvas.height);

      // Labels
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.font = "bold 12px sans-serif";
      ctx.fillText("Before", 8, 20);
      ctx.fillText("After", singleW + gap + 8, 20);
      return;
    }

    // Slider and diff modes use the same canvas size
    canvas.width = alignment.canvasWidth;
    canvas.height = alignment.canvasHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (viewMode === "diff" && diffResult) {
      ctx.putImageData(diffResult.diffImageData, 0, 0);

      // Draw bounding box around changed region
      if (diffResult.boundingBox) {
        const bb = diffResult.boundingBox;
        ctx.strokeStyle = "#22c55e";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(bb.x, bb.y, bb.width, bb.height);
        ctx.setLineDash([]);

        // Label
        const pct = ((diffResult.diffPixels / diffResult.totalPixels) * 100).toFixed(1);
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(bb.x, bb.y - 20, 140, 18);
        ctx.fillStyle = "#22c55e";
        ctx.font = "bold 11px sans-serif";
        ctx.fillText(`${pct}% changed (${diffResult.diffPixels}px)`, bb.x + 4, bb.y - 6);
      }
    } else {
      // Slider mode
      ctx.drawImage(imgA, 0, 0);

      const bx = alignment.offsetX;
      const by = alignment.offsetY;
      const splitX = Math.round(canvas.width * (sliderX / 100));

      ctx.save();
      ctx.beginPath();
      ctx.rect(splitX, 0, canvas.width - splitX, canvas.height);
      ctx.clip();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(imgA, 0, 0);
      ctx.drawImage(imgB, bx, by);
      ctx.restore();

      // Slider line
      ctx.strokeStyle = "#3b82f6";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(splitX, 0);
      ctx.lineTo(splitX, canvas.height);
      ctx.stroke();

      // Slider handle
      ctx.fillStyle = "#3b82f6";
      ctx.beginPath();
      ctx.arc(splitX, canvas.height / 2, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "white";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("↔", splitX, canvas.height / 2);
    }
  }, [activeImages, alignment, sliderX, viewMode, diffResult]);

  useEffect(() => { render(); }, [render]);

  // Persist slider on drag end
  useEffect(() => {
    if (!dragging && activePair) {
      setSliderPosition(activePair.id, sliderX);
    }
  }, [dragging]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (viewMode !== "slider") return;
    setDragging(true);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    setSliderX(Math.max(0, Math.min(100, x)));
  };

  const handlePointerUp = () => setDragging(false);

  if (!activePair || !activeImages || !alignment) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Controls */}
      <div className="flex items-center gap-1.5 px-3 py-2 border-b bg-white shrink-0 text-xs">
        <button onClick={closeCompare} className="text-blue-600 hover:text-blue-700 mr-1">
          &larr; Back
        </button>
        <span className="text-gray-300">|</span>

        {/* View mode tabs */}
        {(["slider", "diff", "side-by-side"] as const).map((mode) => (
          <button
            key={mode}
            onClick={() => setViewMode(mode)}
            className={`px-2 py-0.5 rounded ${
              viewMode === mode
                ? "bg-gray-200 text-gray-800 font-medium"
                : "text-gray-500 hover:bg-gray-100"
            }`}
          >
            {mode === "side-by-side" ? "Side by Side" : mode.charAt(0).toUpperCase() + mode.slice(1)}
          </button>
        ))}

        <span className="text-gray-300">|</span>

        {alignment.tier > 0 && (
          <span className="text-green-600">Tier {alignment.tier}</span>
        )}
        {alignment.tier === 0 && (
          <span className="text-orange-500">Unaligned</span>
        )}
        {alignment.warning && (
          <span className="text-orange-400 text-[10px]">{alignment.warning}</span>
        )}

        <button
          onClick={() => setShowExport(true)}
          className="ml-auto px-2 py-0.5 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Export
        </button>
      </div>

      {/* Canvas */}
      <div
        ref={containerRef}
        className="flex-1 overflow-auto bg-gray-100 relative"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{
          cursor: viewMode === "slider" && dragging ? "col-resize" : "default",
        }}
      >
        <canvas ref={canvasRef} className="block mx-auto" />
      </div>

      {/* Export dialog */}
      {showExport && canvasRef.current && (() => {
        const store = useCaptureStore.getState();
        const capBefore = store.captures.find((c) => c.id === activePair.beforeId);
        const capAfter = store.captures.find((c) => c.id === activePair.afterId);
        return (
          <ExportDialog
            canvas={canvasRef.current}
            imgA={activeImages.imgA}
            imgB={activeImages.imgB}
            alignment={alignment}
            beforeUrl={capBefore?.url ?? ""}
            afterUrl={capAfter?.url ?? ""}
            onClose={() => setShowExport(false)}
          />
        );
      })()}
    </div>
  );
}
