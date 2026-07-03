# ProofShot

Browser extension for capturing, comparing, and exporting "before" and "after" screenshots with automatic alignment and pixel-perfect diffs.

## Features

- **One-click capture** — smart DOM fingerprinting for reliable pairing
- **Auto-pairing** — perceptual hashing + URL matching proposes pairs, you confirm
- **Tiered alignment** — fast anchor-based alignment with OpenCV feature-matching fallback
- **Comparison views** — side-by-side, slider overlay, and pixel diff
- **GIF export** — animated before/after sequences
- **Fully client-side** — no server required, all processing runs locally

## Tech Stack

- Manifest V3 (Chrome/Edge)
- React + TypeScript + Vite + Tailwind
- pixelmatch, gif.js, opencv.js (all in Web Workers)
- Zustand for state management
- IndexedDB for images, chrome.storage.local for metadata

## Development

```bash
npm install
npm run dev
```

Load the `dist/` folder as an unpacked extension in Chrome (`chrome://extensions` > Developer mode > Load unpacked).

## Build

```bash
npm run build
```

## Testing

```bash
npm test
npm run test:watch
```

## License

MIT
