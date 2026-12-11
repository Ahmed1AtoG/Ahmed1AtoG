/// <reference lib="webworker" />
/**
 * Runs the segmentation models off the main thread with ONNX Runtime Web
 * (MIT). On the GPU (WebGPU) when the device has it, which is many times
 * faster; otherwise, or if the GPU run fails, on the CPU (WebAssembly).
 * See protocol.ts for the models.
 */
import type * as Ort from 'onnxruntime-web'
import gpuMjs from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url'
import gpuWasm from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url'
import wasmMjs from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url'
import wasmBin from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import isnetUrl from '../../assets/models/isnet-general-w8.onnx?url'
import u2netpUrl from '../../assets/models/u2netp.onnx?url'
import { cacheStore, fetchModel, MODEL_CACHE } from './fetchModel'
import { MODELS, type ModelName, type WorkerRequest, type WorkerResponse } from './protocol'

type Session = { session: Ort.InferenceSession; gpu: boolean }

/** The WebGPU build only when there is a usable GPU: it carries a larger runtime. */
const runtime: Promise<{ ort: typeof Ort; gpu: boolean }> = (async () => {
  let gpu = false
  try {
    gpu = !!(await (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu?.requestAdapter())
  } catch {
    // no WebGPU
  }
  const ort = gpu ? await import('onnxruntime-web/webgpu') : await import('onnxruntime-web/wasm')
  ort.env.wasm.wasmPaths = gpu ? { mjs: gpuMjs, wasm: gpuWasm } : { mjs: wasmMjs, wasm: wasmBin }
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1
  return { ort, gpu }
})()

const URLS: Record<ModelName, string> = { isnet: isnetUrl, u2netp: u2netpUrl }
const bytes: Partial<Record<ModelName, Promise<Uint8Array>>> = {}
const sessions: Partial<Record<ModelName, Promise<Session>>> = {}

/**
 * The model's bytes: from the cache once saved, else downloaded in resumable
 * pieces and then saved whole where the service worker serves it offline.
 */
async function download(model: ModelName, onProgress: (p: number) => void): Promise<Uint8Array> {
  const url = new URL(URLS[model], self.location.href).href
  if (typeof caches === 'undefined') return fetchModel(url, { onProgress })
  const cache = await caches.open(MODEL_CACHE)
  const hit = await cache.match(url)
  if (hit) {
    onProgress(1)
    return new Uint8Array(await hit.arrayBuffer())
  }
  const store = cacheStore(url)
  const data = await fetchModel(url, { onProgress, store })
  try {
    // Older versions of this model (other hashed names) are dead weight now
    const stem = url.slice(url.lastIndexOf('/') + 1).split('-')[0]
    for (const req of await cache.keys()) if (req.url !== url && req.url.includes(`/${stem}-`)) await cache.delete(req)
    await cache.put(
      url,
      new Response(data as Uint8Array<ArrayBuffer>, {
        headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(data.length) },
      }),
    )
    await store.clear()
  } catch (err) {
    // Storage full: the pieces stay saved, so the next try is quick
    console.warn('Could not save the model', err)
  }
  return data
}

function getBytes(model: ModelName, id: number) {
  bytes[model] ??= download(model, (progress) =>
    self.postMessage({ id, type: 'progress', model, progress } satisfies WorkerResponse),
  ).catch((err) => {
    delete bytes[model]
    throw err
  })
  return bytes[model]!
}

/** Fetches the runtime's WebAssembly so the service worker caches it (it isn't precached). */
async function fetchRuntime() {
  const { gpu } = await runtime
  const res = await fetch(new URL(gpu ? gpuWasm : wasmBin, self.location.href).href)
  if (!res.ok) throw new Error(`Runtime download failed (${res.status})`)
  await res.arrayBuffer()
}

async function createSession(model: ModelName, id: number, useGpu: boolean): Promise<Session> {
  const data = await getBytes(model, id)
  const { ort, gpu } = await runtime
  if (gpu && useGpu) {
    try {
      const session = await ort.InferenceSession.create(data, {
        executionProviders: ['webgpu'],
        graphOptimizationLevel: 'all',
      })
      return { session, gpu: true }
    } catch (err) {
      console.warn('WebGPU session failed, using the CPU', err)
    }
  }
  const session = await ort.InferenceSession.create(data, {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
  })
  return { session, gpu: false }
}

function getSession(model: ModelName, id: number, useGpu = true) {
  sessions[model] ??= createSession(model, id, useGpu)
  return sessions[model]!
}

async function segment(model: ModelName, id: number, input: Float32Array): Promise<Float32Array> {
  const { ort } = await runtime
  const size = MODELS[model].size
  const run = async ({ session }: Session) => {
    const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, size, size]) })
    // First output is the fused, highest-quality map for both models
    const mask = new Float32Array(out[session.outputNames[0]].data as Float32Array)
    if (mask.some((v) => !Number.isFinite(v))) throw new Error('Invalid mask')
    return mask
  }
  const s = await getSession(model, id)
  try {
    return await run(s)
  } catch (err) {
    if (!s.gpu) throw err
    // A GPU that can't run this model: rebuild the session on the CPU and keep using it
    console.warn('WebGPU run failed, using the CPU', err)
    sessions[model] = createSession(model, id, false)
    return run(await sessions[model]!)
  }
}

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const msg = e.data
  try {
    if (msg.type === 'download') {
      await Promise.all([getBytes(msg.model, msg.id), fetchRuntime()])
      self.postMessage({ id: msg.id, ok: true } satisfies WorkerResponse)
      return
    }
    if (msg.type === 'warmup') {
      await getSession(msg.model, msg.id)
      self.postMessage({ id: msg.id, ok: true } satisfies WorkerResponse)
      return
    }
    const mask = await segment(msg.model, msg.id, msg.input)
    self.postMessage({ id: msg.id, ok: true, mask } satisfies WorkerResponse, { transfer: [mask.buffer] })
  } catch (err) {
    delete sessions[msg.model] // allow a retry after e.g. a network failure
    self.postMessage({ id: msg.id, ok: false, error: String(err) } satisfies WorkerResponse)
  }
}
