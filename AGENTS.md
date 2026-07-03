# AGENTS.md — ProofShot

## What this is
A browser extension for capturing "before" and "after" screenshots of a page/UI
state, auto-pairing and auto-aligning them, and generating slider/diff/GIF
comparisons for export. MVP is extension-only, no backend.

## Tech stack
- **Extension**: Manifest V3 (Chrome/Edge; Firefox MV3 support as stretch)
- **UI**: React + TypeScript + Vite + Tailwind (CRXJS Vite plugin for MV3 dev)
- **Image processing**: pixelmatch (diff), gif.js (GIF export, runs in Web Worker),
  opencv.js (feature-matching alignment, Web Worker) — all client-side, no server
- **Storage**: split by design, not a migration path —
  - **IndexedDB**: all image blobs (original PNG capture + compressed WebP thumbnail)
  - **`chrome.storage.local`**: metadata only (capture records, pairings, settings,
    DOM fingerprints) — stays well under the 10MB default quota since it's JSON,
    never images
  - Request `unlimitedStorage` permission from Phase 0 so IndexedDB isn't
    artificially capped by disk-quota prompts later
- **State**: Zustand (matches Dead Run precedent, avoid Redux boilerplate)
- **No Next.js, no Python** — consistent with existing stack preferences

## Architecture (MV3 constraints matter here)
- **Background service worker**: capture orchestration (`chrome.tabs.captureVisibleTab`),
  message routing between content script and side panel. Service workers are
  non-persistent — no long-lived in-memory state here, persist to storage immediately.
- **Content script — injected on demand, not declaratively**: use
  `chrome.scripting.executeScript` at capture time with the `activeTab` permission,
  not a manifest `content_scripts` entry. Avoids running on every page load (perf)
  and avoids the broader host-permissions prompt users would otherwise see at
  install. Script reads DOM fingerprint/selector info and scroll position, does
  NOT do image processing — thin, just DOM introspection + message passing.
- **Side panel (chrome.sidePanel API), global not per-tab**: main UI — capture
  history, pairing, slider/diff view, export. Global scope means history persists
  across tab switches; capture action always targets the currently active tab.
  Popup rejected — it closes on focus loss, bad UX for a compare/export workflow.
  Pairing-in-progress state is persisted to storage immediately, not held in
  component state, so it survives tab navigation.
- **Web Workers**: all heavy image work (pixelmatch diff, opencv.js alignment,
  gif.js encoding) runs off the main UI thread. Non-negotiable — these will jank
  the side panel otherwise.

## Key design decisions
- **Alignment strategy is tiered, not one-size-fits-all**:
  1. Same DOM fingerprint/selector present in both captures → align by anchor
     element position (cheap, fast, covers most UI-tweak cases)
  2. No shared anchor / full-page scroll capture → opencv.js feature-matching
     (ORB + homography) as fallback
  3. Reject/attempt matrix (document, don't assume happy path):
     - Same URL, same viewport → attempt tier 1, fall back to tier 2
     - Same URL, different viewport/DPR → normalize scale first, attempt tier 2
       only, surface a "results may be imperfect" note in the UI
     - Different URL entirely → no auto-align attempt; still allow manual
       pairing for side-by-side/slider export, skip diff overlay
     - Mobile rotated views → treated as the different-viewport case above
- **Auto-pairing is a suggestion, never silent** — pHash similarity + URL match
  proposes a pair, user confirms/swaps in UI. Don't auto-commit pairs.
- **opencv.js is shipped as a custom-trimmed build**, not the full ~8MB default —
  include only `imgproc` + `features2d` + `calib3d` modules (target 2–3MB),
  lazy-loaded in a Web Worker only when tier-2 alignment triggers, cached after
  first load. If size is still prohibitive after trimming, fall back to a
  lighter pure-JS ORB implementation and accept reduced robustness.
- **DOM fingerprint**: top 6–8 elements by rendered area. Selector quality
  tiers, preferred in this order: `id` → `data-testid`/`data-*` → `aria-label`
  → semantic tag+role → `nth-child` path (last resort, flagged `fragile: true`
  so downstream alignment logic can deprioritize it).
- **Smart crop is DOM-based, not pixel-based, for v1** — query common content
  containers (`main`, `[role=main]`, or the largest-area direct child of
  `#app`/`#root`/`body`) and crop to that bounding box; fall back to full
  viewport if none qualify. Reuses the fingerprint work already being done.
  Prototype against an SPA, a marketing site, and a dashboard before Phase 2 —
  bad crop cascades into bad alignment into bad diff.
- **High-DPI handling**: store `devicePixelRatio` in capture metadata; all
  crop/alignment math scales against it rather than assuming 1x.
- **No AI/LLM calls in MVP.** Diff summary text (AI feature) is deferred to
  post-MVP and would be the one place a backend call makes sense — not needed
  for the core capture/align/diff/export loop.

## Conventions
- Feature-flag the alignment fallback path (opencv.js is a large dependency —
  lazy-load it only when the cheap anchor-based path fails)
- Every capture stores: image blob, source URL, viewport dims, scroll offset,
  timestamp, DOM fingerprint (array of stable selector+bbox pairs for visible
  key elements). This metadata is what makes pairing/alignment possible later
  without re-deriving it from pixels alone.
- Export functions are pure: `(imageA, imageB, alignment) => Blob`. Keep them
  testable independent of the extension UI.
