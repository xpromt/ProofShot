import { useCaptureStore } from "../lib/store";
import CaptureHistory from "./CaptureHistory";
import CompareView from "./CompareView";

export default function App() {
  const { capture, loading, activePair } = useCaptureStore();

  return (
    <div className="flex flex-col h-screen">
      {/* Header — hide during compare */}
      {!activePair && (
        <div className="flex items-center justify-between px-3 py-2 border-b bg-white shrink-0">
          <h1 className="text-sm font-semibold">Before / After</h1>
          <button
            onClick={capture}
            disabled={loading}
            className="px-3 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "Capturing..." : "Capture"}
          </button>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 overflow-hidden">
        {activePair ? <CompareView /> : <CaptureHistory />}
      </div>
    </div>
  );
}
