/** Shared between the main thread and the segmentation worker (no runtime deps). */

/**
 * isnet: IS-Net general-use (DIS, Apache-2.0), 1024×1024 input. Its weights
 * are stored as per-channel int8 and dequantized on load, so the file is
 * 47 MB instead of 176 MB with masks that match the full model (IoU > 0.999).
 * u2netp: the small U²-Netp (4.6 MB, 320×320), kept as a fallback for
 * devices that can't download or run the large one.
 */
export type ModelName = 'isnet' | 'u2netp'

export const MODELS: Record<ModelName, { size: number; mean: number[]; std: number[] }> = {
  isnet: { size: 1024, mean: [0.5, 0.5, 0.5], std: [1, 1, 1] },
  u2netp: { size: 320, mean: [0.485, 0.456, 0.406], std: [0.229, 0.224, 0.225] },
}

export type WorkerRequest =
  | { id: number; type: 'warmup'; model: ModelName }
  /** Fetch the model and runtime so they're cached for offline use, without loading them */
  | { id: number; type: 'download'; model: ModelName }
  | { id: number; type: 'segment'; model: ModelName; input: Float32Array }

export type WorkerResponse =
  | { id: number; ok: true; mask?: Float32Array }
  | { id: number; ok: false; error: string }
  /** Model download progress, 0–1, sent while a session is being created */
  | { id: number; type: 'progress'; model: ModelName; progress: number }
