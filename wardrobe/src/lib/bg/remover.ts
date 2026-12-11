import { PARTS_CACHE } from './fetchModel'
import { MODELS, type ModelName, type WorkerRequest, type WorkerResponse } from './protocol'

export interface Segmentation {
  /** size×size foreground probability map (raw model output; normalize before use) */
  mask: Float32Array
  size: number
  model: ModelName
}

/**
 * Swappable background-removal backend. The app only depends on this
 * interface, so the on-device model can later be replaced by a server API
 * or a better model without touching the UI.
 */
export interface BackgroundRemover {
  /** Start downloading/compiling the model ahead of time. */
  warmup(): Promise<void>
  segment(image: CanvasImageSource): Promise<Segmentation>
  /** Download the model ahead of time (for offline use) without loading it */
  download(): Promise<void>
  /** Whether the model is already saved on this device */
  isDownloaded(): Promise<boolean>
  /** Model download progress (0–1) while the large model is fetched the first time. Returns an unsubscribe. */
  onProgress(listener: (progress: number) => void): () => void
}

export function toInputTensor(rgba: Uint8ClampedArray, model: ModelName): Float32Array {
  const { size, mean, std } = MODELS[model]
  const n = size * size
  let max = 1e-6
  for (let i = 0; i < rgba.length; i++) if ((i & 3) !== 3 && rgba[i] > max) max = rgba[i]
  const out = new Float32Array(3 * n)
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) {
      out[c * n + i] = (rgba[i * 4 + c] / max - mean[c]) / std[c]
    }
  }
  return out
}

const DOWNLOADED_KEY = 'wardrobe-model-downloaded'

type Request = WorkerRequest extends infer R ? (R extends WorkerRequest ? Omit<R, 'id'> : never) : never
type Result = Extract<WorkerResponse, { ok: boolean }>

class WorkerRemover implements BackgroundRemover {
  private worker: Worker | null = null
  private seq = 0
  private pending = new Map<number, (r: Result) => void>()
  private listeners = new Set<(p: number) => void>()
  /** Set once the large model has failed to load or run, so later photos go straight to the fallback */
  private largeFailed = false

  private call(req: Request, transfer: Transferable[] = []): Promise<Result> {
    if (!this.worker) {
      this.worker = new Worker(new URL('./segment.worker.ts', import.meta.url), { type: 'module' })
      this.worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
        const r = e.data
        if ('type' in r) {
          if (r.model === 'isnet') this.listeners.forEach((l) => l(r.progress))
          return
        }
        this.pending.get(r.id)?.(r)
        this.pending.delete(r.id)
      }
    }
    const id = ++this.seq
    return new Promise((resolve) => {
      this.pending.set(id, resolve)
      this.worker!.postMessage({ ...req, id }, transfer)
    })
  }

  onProgress(listener: (p: number) => void) {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  async download() {
    const r = await this.call({ type: 'download', model: 'isnet' })
    if (!r.ok) throw new Error(r.error)
    localStorage.setItem(DOWNLOADED_KEY, String(Date.now()))
  }

  async isDownloaded() {
    // The service worker's cache is the truth: the browser may have cleared it
    if ('caches' in window && navigator.serviceWorker?.controller) {
      for (const name of await caches.keys()) {
        if (name === PARTS_CACHE) continue // pieces of an unfinished download
        const keys = await (await caches.open(name)).keys()
        if (keys.some((k) => k.url.includes('isnet-general'))) return true
      }
      return false
    }
    return localStorage.getItem(DOWNLOADED_KEY) !== null
  }

  async warmup() {
    const r = await this.call({ type: 'warmup', model: this.largeFailed ? 'u2netp' : 'isnet' })
    if (!r.ok) throw new Error(r.error)
  }

  private async run(image: CanvasImageSource, model: ModelName): Promise<Segmentation> {
    const { size } = MODELS[model]
    const c = document.createElement('canvas')
    c.width = c.height = size
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    ctx.imageSmoothingQuality = 'high'
    // Both models are trained on squashed (non-aspect-preserving) square inputs
    ctx.drawImage(image, 0, 0, size, size)
    const input = toInputTensor(ctx.getImageData(0, 0, size, size).data, model)
    const r = await this.call({ type: 'segment', model, input }, [input.buffer])
    if (!r.ok || !r.mask) throw new Error(r.ok ? 'No mask returned' : r.error)
    if (r.mask.some((v) => Number.isNaN(v))) throw new Error('Invalid mask')
    return { mask: r.mask, size, model }
  }

  async segment(image: CanvasImageSource) {
    if (!this.largeFailed) {
      try {
        return await this.run(image, 'isnet')
      } catch (err) {
        // Out of memory, or the download failed: the small model still gives a usable cutout
        console.warn('Large background model unavailable, using the small one', err)
        this.largeFailed = true
      }
    }
    return this.run(image, 'u2netp')
  }
}

export const remover: BackgroundRemover = new WorkerRemover()
