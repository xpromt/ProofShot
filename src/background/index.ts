// Background service worker — non-persistent per MV3.
// Handles capture orchestration and message routing.

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  switch (message.type) {
    case "CAPTURE_ACTIVE_TAB":
      handleCaptureActiveTab()
        .then(sendResponse)
        .catch((err) => sendResponse({ error: String(err) }));
      return true;

    default:
      sendResponse({ error: `Unknown message type: ${message.type}` });
      return false;
  }
});

async function handleCaptureActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab.id) throw new Error("No active tab");

  // Inject content script to read DOM fingerprint
  const results = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: extractPageInfo,
  });
  const pageInfo = results[0]?.result;

  // Capture the visible tab as PNG data URL
  const dataUrl = await chrome.tabs.captureVisibleTab({ format: "png" });

  return { dataUrl, pageInfo };
}

function extractPageInfo() {
  const dpr = window.devicePixelRatio;
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const scroll = { x: window.scrollX, y: window.scrollY };
  const url = window.location.href;

  // DOM fingerprint: top 8 elements by rendered area
  const elements = document.querySelectorAll("*");
  const scored: Array<{ selector: string; area: number; bbox: DOMRect; fragile: boolean }> = [];

  for (const el of elements) {
    const rect = el.getBoundingClientRect();
    const area = rect.width * rect.height;
    if (area < 100) continue;

    const { selector, fragile } = buildSelector(el);
    scored.push({ selector, area, bbox: rect, fragile });
  }

  scored.sort((a, b) => b.area - a.area);
  const fingerprint = scored.slice(0, 8).map(({ selector, bbox, fragile }) => ({
    selector,
    bbox: { x: bbox.x, y: bbox.y, width: bbox.width, height: bbox.height },
    fragile,
  }));

  // Smart crop candidates: find main content container
  const cropCandidates = [
    document.querySelector("main"),
    document.querySelector("[role=main]"),
    ...Array.from(document.querySelectorAll("#app > *, #root > *, body > *")),
  ].filter(Boolean) as Element[];

  let cropBox: { x: number; y: number; width: number; height: number } | null = null;
  let bestArea = 0;

  for (const el of cropCandidates) {
    const rect = el.getBoundingClientRect();
    const area = rect.width * rect.height;
    if (area > bestArea && area > 1000) {
      bestArea = area;
      cropBox = { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }
  }

  return { url, viewport, scroll, dpr, fingerprint, cropBox };

  function buildSelector(el: Element): { selector: string; fragile: boolean } {
    if (el.id) return { selector: `#${el.id}`, fragile: false };
    const testid = el.getAttribute("data-testid") || el.getAttribute("data-test-id");
    if (testid) return { selector: `[data-testid="${testid}"]`, fragile: false };
    const ariaLabel = el.getAttribute("aria-label");
    if (ariaLabel) return { selector: `[aria-label="${ariaLabel}"]`, fragile: false };
    const role = el.getAttribute("role");
    const tag = el.tagName.toLowerCase();
    if (role) return { selector: `${tag}[role="${role}"]`, fragile: false };
    const parent = el.parentElement;
    if (!parent) return { selector: tag, fragile: true };
    const siblings = Array.from(parent.children).filter((c) => c.tagName === el.tagName);
    const idx = siblings.indexOf(el) + 1;
    return { selector: `${tag}:nth-of-type(${idx})`, fragile: true };
  }
}
