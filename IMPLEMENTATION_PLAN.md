# IMPLEMENTATION_PLAN.md — Before/After MVP

Goal: ship the smallest version that beats "drag two PNGs into Figma" —
capture → manual pair → align → diff/slider → export. Auto-pairing and AI
summary are explicitly deferred (see AGENTS.md).

---

## Phase 0 — Scaffolding
- [ ] Vite + CRXJS + React + TS + Tailwind extension scaffold
- [ ] Manifest V3 skeleton: background service worker, side panel (global scope);
      no declarative `content_scripts` entry — injection is on-demand only
- [ ] Storage layer: IndexedDB module for blobs, `chrome.storage.local` module
      for metadata — build both as the real architecture, not a stub
- [ ] Request permissions: `activeTab`, `tabs`, `sidePanel`, `storage`,
      `scripting`, `unlimitedStorage` — confirm install prompt only asks for
      what's actually needed
- [ ] Load unpacked extension, confirm `chrome.scripting.executeScript`
      injection + message round-trip to background worker works on demand

**Exit criteria**: extension installs, side panel opens and persists across a
tab switch, background worker logs a message round-trip from an on-demand
injected content script.

---

## Phase 1 — Capture
- [ ] `chrome.tabs.captureVisibleTab` wired to a toolbar action / hotkey,
      captures original-quality PNG (needed for accurate diffing later)
- [ ] Generate a compressed WebP thumbnail alongside the original for history
      list rendering — never render the full PNG in a thumbnail-sized element
- [ ] On-demand content script extracts: URL, viewport size, scroll offset,
      `devicePixelRatio`, DOM fingerprint (top 6–8 elements by area, selector
      quality tiers per AGENTS.md, `fragile` flag on nth-child selectors)
- [ ] Capture record split across storage layers: image blobs → IndexedDB,
      `{ id, url, viewport, scroll, dpr, fingerprint, timestamp }` → storage.local
- [ ] Side panel: capture history list (thumbnails, timestamp, URL) with
      **delete** (single + bulk) — storage will fill up, prune needs to exist
      from day one, not bolted on later. Cascade on delete: removing a capture
      also removes any pair record referencing it (confirm in delete dialog:
      "this will also remove its comparison pair")
- [ ] DOM-based smart crop: query content containers per AGENTS.md heuristic,
      crop to bounding box, full-viewport fallback
- [ ] Quick spike: validate crop heuristic against an SPA, a marketing site,
      and a dashboard before moving to Phase 2 — do not skip this

**Exit criteria**: capture a page, see it appear in history with a usable
thumbnail, delete a capture, crop heuristic validated against 3 page types.

---

## Phase 2 — Manual pairing + tiered alignment
- [ ] UI: select two captures from history, mark as "before" / "after",
      with **swap** and **unpair** actions (trivial now, annoying to retrofit)
- [ ] Alignment tier 1: match by shared DOM fingerprint anchor, crop/offset
      both images to align on that anchor's position
- [ ] Alignment tier 2 (fallback): custom-trimmed opencv.js build
      (imgproc + features2d + calib3d only, target 2–3MB) lazy-loaded in a
      Web Worker, ORB keypoint matching + homography when no shared anchor exists
- [ ] Implement the reject/attempt matrix explicitly (see AGENTS.md): same
      URL+viewport, same URL+different viewport/DPR (normalize scale first,
      warn imperfect results), different URL (no auto-align, side-by-side only)
- [ ] Manual override: let user nudge alignment by dragging if auto-align is off

**Exit criteria**: two captures of the same page at different scroll depths or
after a minor layout shift align correctly without manual nudging in the
common case; mismatched-viewport and different-URL pairs degrade gracefully
per the documented matrix rather than producing garbage output.

---

## Phase 3 — Diff / Slider / GIF generation
- [ ] pixelmatch diff in a Web Worker → highlighted diff overlay + bounding
      box of changed region
- [ ] Slider view: Canvas/CSS clip-path, drag handle, pure client-side.
      Handle position persisted per-pair (`sliderPosition: number`, default 50
      on first creation) so it's remembered across revisits and exports
- [ ] GIF export: gif.js in Web Worker, alternate before/after frames.
      Configuration lives in the export dialog (not a global preference) —
      frame delay (default 800ms) and loop count (default infinite) are
      per-export overrides since different pairs may warrant different timing.
      Dialog seeds with defaults; most exports need zero configuration
- [ ] Side-by-side static view (simplest option, ship alongside the others)

**Exit criteria**: given an aligned pair, generate all four output types
without blocking the UI thread (verify via Chrome performance panel).

---

## Phase 4 — Export & presentation basics
- [ ] Device frame overlay (browser chrome frame minimum; phone/tablet stretch)
- [ ] Badge labels ("Done", "Fixed", "New") baked into exported images (they
      need to travel with the image into PRs, reports, Slack — metadata-only
      overlay defeats the purpose). Positioning logic lives in the export
      pipeline, not just the viewer. First pass: fixed corner positions
      (top-left/top-right) with preset colors per badge type — free-form drag
      placement deferred
- [ ] Export: PNG (slider/diff/side-by-side flattened), GIF, and a copy-to-clipboard
      option (biggest QoL win for QA/bug-report workflows)
- [ ] Markdown export (image refs + before/after captions) — cheapest doc
      export to ship, high value for the QA-evidence use case

**Exit criteria**: full loop — capture, pair, align, export — usable for a real
bug report or PR comparison without leaving the browser.

---

## Deferred (post-MVP, revisit after real usage)
- Auto-pairing via pHash similarity suggestion
- AI diff summary (LLM call on the two crops — first real case for a backend/worker)
- Full-page scroll-and-stitch capture (native full-page capture isn't exposed
  to extensions; needs a scroll-driven stitching routine, non-trivial for
  sticky headers/lazy-loaded content)
- Flow recording (separate feature entirely, larger scope — see prior discussion)
- PDF / Confluence / GitHub README export
- Firefox port

## Resolved (was open, decided during planning)
- Storage: IndexedDB for blobs, `storage.local` for metadata — settled split,
  not a migration path. See AGENTS.md.
- Smart crop: DOM-based (content container query), not pixel-based, for v1.
  Validate via the Phase 1 spike before Phase 2 depends on it.
- opencv.js size: custom-trimmed build (imgproc + features2d + calib3d only),
  lazy-loaded, target 2–3MB rather than the full ~8MB default.
- Retention policy: manual-only cleanup (the delete action from Phase 1), no
  background cleanup job. Simpler for MVP, avoids surprise auto-deletion.
  Revisit if real usage shows storage bloat as a common complaint.
- Capture delete cascades to pair records — deleting a capture removes any
  pair referencing it. Confirm in delete dialog. No orphan placeholders,
  no block-on-delete.
- Slider handle position: remembered per-pair (`sliderPosition`, default 50),
  not reset on each open.
- GIF export config: per-export in the export dialog (frame delay, loop count),
  not a global preference. Defaults seed the dialog (800ms / infinite).
- Badge labels: baked into exported images, not metadata-only overlays.
  Positioning logic in the export pipeline. First pass: fixed corner positions
  with preset colors per badge type.

## Still open
- Full-page scroll-and-stitch capture (deferred) will need its own
  DPR/crop handling pass once scoped — the viewport-only assumptions in
  Phases 1–2 don't automatically extend to it.
