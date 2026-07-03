declare module "gif.js" {
  interface GIFOptions {
    workers?: number;
    quality?: number;
    width?: number;
    height?: number;
    workerScript?: string;
    transparent?: number | null;
    background?: number;
    repeat?: number;
  }

  interface GIF {
    addFrame(
      image: HTMLCanvasElement,
      options?: { delay?: number; copy?: boolean; transparent?: number | null },
    ): void;
    render(): void;
    on(event: "finished", callback: (blob: Blob) => void): void;
    on(event: "progress", callback: (progress: number) => void): void;
    on(event: "error", callback: (error: Error) => void): void;
  }

  export default class GIF {
    constructor(options?: GIFOptions);
    addFrame(
      image: HTMLCanvasElement,
      options?: { delay?: number; copy?: boolean; transparent?: number | null },
    ): void;
    render(): void;
    on(event: "finished", callback: (blob: Blob) => void): void;
    on(event: "progress", callback: (progress: number) => void): void;
    on(event: "error", callback: (error: Error) => void): void;
  }
}
