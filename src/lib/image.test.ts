import { describe, it, expect } from "vitest";
import { dataUrlToBlob } from "./image";

describe("dataUrlToBlob", () => {
  it("converts a PNG data URL to a blob with correct MIME type", () => {
    // Minimal 1x1 transparent PNG as data URL
    const dataUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const blob = dataUrlToBlob(dataUrl);
    expect(blob.type).toBe("image/png");
    expect(blob.size).toBeGreaterThan(0);
  });

  it("converts a JPEG data URL to a blob with correct MIME type", () => {
    // Minimal JPEG data URL (just the header bytes)
    const dataUrl = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AKwA//9k=";
    const blob = dataUrlToBlob(dataUrl);
    expect(blob.type).toBe("image/jpeg");
  });

  it("defaults to image/png when MIME type cannot be parsed", () => {
    const dataUrl = "data:,AAABBB";
    const blob = dataUrlToBlob(dataUrl);
    expect(blob.type).toBe("image/png");
  });

  it("handles binary data correctly", () => {
    // Encode "Hello" as a data URL
    const raw = "Hello";
    const encoded = btoa(raw);
    const dataUrl = `data:text/plain;base64,${encoded}`;
    const blob = dataUrlToBlob(dataUrl);
    expect(blob.type).toBe("text/plain");
    return blob.text().then((text) => expect(text).toBe(raw));
  });
});
