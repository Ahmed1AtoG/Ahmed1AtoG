import { MODEL_SIZE, type WorkerRequest, type WorkerResponse } from './protocol'

/**
 * Swappable background-removal backend. The app only depends on this
 * interface, so the on-device model can later be replaced by a server API
 * or a better model without touching the UI.
 */
export interface BackgroundRemover {
  /** Start downloading/compiling the model ahead of time. */
  warmup(): Promise<void>
  /**
   * Returns a MODEL_SIZE×MODEL_SIZE foreground probability map (0–1 after
   * normalization by the caller) for the given image.
   */
  segment(image: CanvasImageSource, width: number, height: number): Promise<Float32Array>
}

// ImageNet normalization used by U²-Net
const MEAN = [0.485, 0.456, 0.406]
const STD = [0.229, 0.224, 0.225]

export function toInputTensor(rgba: Uint8ClampedArray): Float32Array {
  const n = MODEL_SIZE * MODEL_SIZE
  let max = 1e-6
  for (let i = 0; i < rgba.length; i++) if ((i & 3) !== 3 && rgba[i] > max) max = rgba[i]
  const out = new Float32Array(3 * n)
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) {
      out[c * n + i] = (rgba[i * 4 + c] / max - MEAN[c]) / STD[c]
    }
  }
  return out
}

class U2NetWorkerRemover implements BackgroundRemover {
  private worker: Worker | null = null
  private seq = 0
  private pending = new Map<number, { resolve: (r: WorkerResponse) => void }>()

  private call(req: WorkerRequest extends infer R ? (R extends WorkerRequest ? Omit<R, 'id'> : never) : never, transfer: Transferable[] = []): Promise<WorkerResponse> {
    if (!this.worker) {
      this.worker = new Worker(new URL('./segment.worker.ts', import.meta.url), { type: 'module' })
      this.worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
        this.pending.get(e.data.id)?.resolve(e.data)
        this.pending.delete(e.data.id)
      }
    }
    const id = ++this.seq
    return new Promise((resolve) => {
      this.pending.set(id, { resolve })
      this.worker!.postMessage({ ...req, id }, transfer)
    })
  }

  async warmup() {
    const r = await this.call({ type: 'warmup' })
    if (!r.ok) throw new Error(r.error)
  }

  async segment(image: CanvasImageSource) {
    const c = document.createElement('canvas')
    c.width = c.height = MODEL_SIZE
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    ctx.imageSmoothingQuality = 'high'
    // U²-Net is trained on squashed (non-aspect-preserving) 320×320 inputs
    ctx.drawImage(image, 0, 0, MODEL_SIZE, MODEL_SIZE)
    const input = toInputTensor(ctx.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE).data)
    const r = await this.call({ type: 'segment', input }, [input.buffer])
    if (!r.ok || !r.mask) throw new Error(r.ok ? 'No mask returned' : r.error)
    return r.mask
  }
}

export const remover: BackgroundRemover = new U2NetWorkerRemover()
