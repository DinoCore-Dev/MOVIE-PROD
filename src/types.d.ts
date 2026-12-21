export {};

declare global {
  interface Window {
    frameforge?: {
      pickVideos: () => Promise<Array<{ path: string; name: string; size: number; duration: number; width: number; height: number }>>;
      checkSystem: () => Promise<{ available: boolean; version: string }>;
      chooseFolder: () => Promise<string>;
      startJob: (job: { id: string; inputPath: string; outputPath: string; durationSeconds: number; scale: number; denoise: number; quality: string }) => Promise<{ ok: boolean; error?: string }>;
      cancelJob: (id: string) => Promise<boolean>;
      onProgress: (callback: (progress: { id: string; progress: number }) => void) => () => void;
    };
  }
}
