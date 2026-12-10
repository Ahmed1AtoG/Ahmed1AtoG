/** Shared between the main thread and the segmentation worker (no runtime deps). */
export const MODEL_SIZE = 320

export type WorkerRequest = { id: number; type: 'warmup' } | { id: number; type: 'segment'; input: Float32Array }
export type WorkerResponse =
  | { id: number; ok: true; mask?: Float32Array }
  | { id: number; ok: false; error: string }
