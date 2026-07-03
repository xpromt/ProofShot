import { useEffect, useState } from "react";
import { useCaptureStore } from "../lib/store";
import Thumbnail from "./Thumbnail";

export default function CaptureHistory() {
  const {
    captures, pairs, loading, error, load, remove, removeBatch,
    pair, unpair, openCompare, clearError,
  } = useCaptureStore();
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => { load(); }, [load]);

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDeleteSelected = async () => {
    if (selected.size === 0) return;
    await removeBatch(Array.from(selected));
    setSelected(new Set());
  };

  const handleCompare = async () => {
    if (selected.size !== 2) return;
    const [a, b] = Array.from(selected);
    // Check if a pair already exists for these two captures
    const existing = pairs.find(
      (p) =>
        (p.beforeId === a && p.afterId === b) ||
        (p.beforeId === b && p.afterId === a),
    );
    const pairId = existing?.id ?? (await pair(a, b).then(() =>
      useCaptureStore.getState().pairs.at(-1)?.id,
    ));
    if (pairId) {
      setSelected(new Set());
      await openCompare(pairId);
    }
  };

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleString(undefined, {
      month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
    });

  const formatUrl = (url: string) => {
    try {
      const u = new URL(url);
      return u.hostname + u.pathname.slice(0, 30);
    } catch {
      return url.slice(0, 40);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b">
        <span className="text-xs text-gray-500">
          {captures.length} capture{captures.length !== 1 ? "s" : ""}
        </span>
        <div className="flex gap-2">
          {selected.size === 2 && (
            <button
              onClick={handleCompare}
              className="text-xs text-blue-600 hover:text-blue-700 font-medium"
            >
              Compare
            </button>
          )}
          {selected.size > 0 && (
            <button
              onClick={handleDeleteSelected}
              className="text-xs text-red-600 hover:text-red-700"
            >
              Delete {selected.size}
            </button>
          )}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="mx-3 mt-2 p-2 bg-red-50 text-red-700 text-xs rounded flex justify-between">
          <span>{error}</span>
          <button onClick={clearError} className="text-red-500 hover:text-red-700">x</button>
        </div>
      )}

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {captures.length === 0 && !loading && (
          <p className="text-center text-gray-400 text-xs mt-8">
            No captures yet. Click "Capture" to get started.
          </p>
        )}

        {[...captures].reverse().map((cap) => {
          const inPair = pairs.some(
            (p) => p.beforeId === cap.id || p.afterId === cap.id,
          );
          return (
            <div
              key={cap.id}
              className={`flex items-center gap-2 px-3 py-2 border-b cursor-pointer hover:bg-gray-50 ${
                selected.has(cap.id) ? "bg-blue-50" : ""
              }`}
              onClick={() => toggleSelect(cap.id)}
            >
              <input
                type="checkbox"
                checked={selected.has(cap.id)}
                onChange={() => toggleSelect(cap.id)}
                className="shrink-0"
                onClick={(e) => e.stopPropagation()}
              />
              <Thumbnail
                blobKey={cap.blobKey}
                alt={`Capture of ${cap.url}`}
                className="w-12 h-12 object-cover rounded border shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium truncate">{formatUrl(cap.url)}</p>
                <p className="text-[10px] text-gray-400">{formatDate(cap.timestamp)}</p>
                {inPair && (
                  <span className="text-[10px] text-green-600">paired</span>
                )}
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  remove(cap.id);
                }}
                className="text-gray-400 hover:text-red-600 text-xs shrink-0 px-1"
                title="Delete capture"
              >
                x
              </button>
            </div>
          );
        })}

        {loading && (
          <div className="flex items-center justify-center py-4">
            <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>

      {/* Existing pairs */}
      {pairs.length > 0 && (
        <div className="border-t">
          <div className="px-3 py-1.5 text-[10px] text-gray-400 uppercase">
            Pairs
          </div>
          {pairs.map((p) => {
            const before = captures.find((c) => c.id === p.beforeId);
            const after = captures.find((c) => c.id === p.afterId);
            if (!before || !after) return null;
            return (
              <div
                key={p.id}
                className="flex items-center gap-2 px-3 py-2 border-b hover:bg-gray-50 cursor-pointer"
                onClick={() => openCompare(p.id)}
              >
                <div className="flex items-center gap-1 min-w-0 flex-1">
                  <Thumbnail
                    blobKey={before.blobKey}
                    alt="Before"
                    className="w-8 h-8 object-cover rounded border shrink-0"
                  />
                  <span className="text-gray-400 text-xs">&rarr;</span>
                  <Thumbnail
                    blobKey={after.blobKey}
                    alt="After"
                    className="w-8 h-8 object-cover rounded border shrink-0"
                  />
                  <span className="text-[10px] text-gray-400 truncate ml-1">
                    {formatDate(p.createdAt)}
                  </span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    unpair(p.id);
                  }}
                  className="text-gray-400 hover:text-red-600 text-xs px-1"
                  title="Remove pair"
                >
                  x
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
