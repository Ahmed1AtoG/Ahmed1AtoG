/// <reference lib="webworker" />
/**
 * Runs the U²-Netp salient-object model (Apache-2.0, 4.6 MB) off the main
 * thread with ONNX Runtime Web (MIT, WebAssembly backend).
 */
import * as ort from 'onnxruntime-web/wasm'
import wasmMjs from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url'
import wasmBin from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import modelUrl from '../../assets/models/u2netp.onnx?url'
import { MODEL_SIZE, type WorkerRequest, type WorkerResponse } from './protocol'

ort.env.wasm.wasmPaths = { mjs: wasmMjs, wasm: wasmBin }
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1

let session: Promise<ort.InferenceSession> | null = null

function getSession() {
  session ??= ort.InferenceSession.create(new URL(modelUrl, self.location.href).href, {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
  })
  return session
}

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const msg = e.data
  try {
    const s = await getSession()
    if (msg.type === 'warmup') {
      self.postMessage({ id: msg.id, ok: true } satisfies WorkerResponse)
      return
    }
    const tensor = new ort.Tensor('float32', msg.input, [1, 3, MODEL_SIZE, MODEL_SIZE])
    const out = await s.run({ [s.inputNames[0]]: tensor })
    // First output (d0) is the fused, highest-quality saliency map
    const mask = out[s.outputNames[0]].data as Float32Array
    const copy = new Float32Array(mask)
    self.postMessage({ id: msg.id, ok: true, mask: copy } satisfies WorkerResponse, { transfer: [copy.buffer] })
  } catch (err) {
    session = null // allow a retry after e.g. a network failure
    self.postMessage({ id: msg.id, ok: false, error: String(err) } satisfies WorkerResponse)
  }
}
