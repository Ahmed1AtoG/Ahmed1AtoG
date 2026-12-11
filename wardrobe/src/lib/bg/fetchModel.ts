/**
 * Downloads a model file in small pieces (HTTP Range requests) and keeps each
 * piece as soon as it arrives. A dropped connection, a locked screen or a
 * closed app then only costs the piece in flight: the next try, even after a
 * reload, carries on from there instead of starting the 47 MB over. Each
 * piece is retried a few times on its own before giving up.
 */

export const PART_SIZE = 4 * 1024 * 1024
/** Where finished models live; the service worker serves them from here too (see vite.config.ts). */
export const MODEL_CACHE = 'ml-models'
export const PARTS_CACHE = 'model-parts'

/** Saved pieces of one file. */
export interface PartStore {
  total(): Promise<number | undefined>
  setTotal(total: number): Promise<void>
  get(index: number): Promise<Uint8Array | undefined>
  put(index: number, bytes: Uint8Array): Promise<void>
  clear(): Promise<void>
}

export interface FetchOptions {
  onProgress?: (progress: number) => void
  fetch?: typeof fetch
  store?: PartStore
  partSize?: number
  /** Waits before each retry of a piece, in ms */
  retryDelays?: number[]
  /** Give up on a piece that sends nothing for this long, in ms */
  stallTimeout?: number
  sleep?: (ms: number) => Promise<void>
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** Keeps pieces in memory: they survive retries within the session, not a reload. */
export function memoryStore(): PartStore {
  let size: number | undefined
  const parts = new Map<number, Uint8Array>()
  return {
    total: async () => size,
    setTotal: async (n) => void (size = n),
    get: async (i) => parts.get(i),
    put: async (i, b) => void parts.set(i, b),
    clear: async () => {
      size = undefined
      parts.clear()
    },
  }
}

/** Keeps pieces in Cache Storage, so a download survives a reload or the app being closed. */
export function cacheStore(url: string): PartStore {
  const key = (name: string) => `${url}?${name}`
  const open = (async () => {
    const cache = await caches.open(PARTS_CACHE)
    // Pieces of an older version of the file (its URL changes with its content) are no use
    for (const req of await cache.keys()) if (!req.url.startsWith(`${url}?`)) await cache.delete(req)
    return cache
  })()
  return {
    async total() {
      const res = await (await open).match(key('total'))
      return res ? Number(await res.text()) || undefined : undefined
    },
    async setTotal(n) {
      await (await open).put(key('total'), new Response(String(n)))
    },
    async get(i) {
      const res = await (await open).match(key(`part=${i}`))
      return res ? new Uint8Array(await res.arrayBuffer()) : undefined
    },
    async put(i, bytes) {
      await (await open).put(key(`part=${i}`), new Response(bytes as Uint8Array<ArrayBuffer>))
    },
    async clear() {
      await open
      await caches.delete(PARTS_CACHE)
    },
  }
}

class HttpError extends Error {}

/** Reads a whole body, aborting if it stalls, and reporting bytes as they come. */
async function readBody(res: Response, abort: AbortController, stallTimeout: number, onBytes: (n: number) => void) {
  if (!res.body) return new Uint8Array(await res.arrayBuffer())
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let loaded = 0
  let timer = setTimeout(() => abort.abort(), stallTimeout)
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      clearTimeout(timer)
      timer = setTimeout(() => abort.abort(), stallTimeout)
      chunks.push(value)
      loaded += value.length
      onBytes(loaded)
    }
  } finally {
    clearTimeout(timer)
  }
  if (chunks.length === 1) return chunks[0]
  const out = new Uint8Array(loaded)
  let at = 0
  for (const c of chunks) {
    out.set(c, at)
    at += c.length
  }
  return out
}

/** Bytes `start`..`end` (inclusive), or, from a server that ignores ranges, the whole file (`full`). */
async function getRange(
  url: string,
  start: number,
  end: number,
  opts: Required<Pick<FetchOptions, 'fetch' | 'stallTimeout'>>,
  onBytes: (n: number) => void,
): Promise<{ bytes: Uint8Array; total: number; full: boolean }> {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), opts.stallTimeout)
  let res: Response
  try {
    res = await opts.fetch(url, {
      headers: { Range: `bytes=${start}-${end}` },
      signal: abort.signal,
      cache: 'no-store',
    })
  } finally {
    clearTimeout(timer)
  }
  if (res.status === 200) {
    const total = Number(res.headers.get('content-length')) || 0
    const bytes = await readBody(res, abort, opts.stallTimeout, onBytes)
    if (total && bytes.length !== total) throw new Error('Download cut short')
    return { bytes, total: bytes.length, full: true }
  }
  if (res.status !== 206) throw new HttpError(`Model download failed (${res.status})`)
  const m = /bytes (\d+)-(\d+)\/(\d+)/.exec(res.headers.get('content-range') ?? '')
  if (!m || Number(m[1]) !== start) throw new Error('Unexpected range')
  const total = Number(m[3])
  const bytes = await readBody(res, abort, opts.stallTimeout, onBytes)
  if (bytes.length !== Math.min(end, total - 1) - start + 1) throw new Error('Download cut short')
  return { bytes, total, full: false }
}

/** Waits until the device is back online (or a minute passes). */
function online(): Promise<void> {
  if (typeof navigator === 'undefined' || navigator.onLine !== false) return Promise.resolve()
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(t)
      self.removeEventListener('online', done)
      resolve()
    }
    const t = setTimeout(done, 60_000)
    self.addEventListener('online', done)
  })
}

async function withRetries<T>(run: () => Promise<T>, delays: number[], sleep: (ms: number) => Promise<void>) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run()
    } catch (err) {
      // A missing file won't appear by retrying
      if ((err instanceof HttpError && /\(4\d\d\)/.test(err.message)) || attempt >= delays.length) throw err
      await online()
      await sleep(delays[attempt])
    }
  }
}

export async function fetchModel(url: string, options: FetchOptions = {}): Promise<Uint8Array> {
  const {
    onProgress = () => {},
    store = memoryStore(),
    partSize = PART_SIZE,
    retryDelays = [1000, 2000, 4000, 8000, 15000],
    sleep = wait,
  } = options
  const net = { fetch: options.fetch ?? fetch.bind(globalThis), stallTimeout: options.stallTimeout ?? 20_000 }
  // A query keeps the service worker from answering these requests itself (it matches '.onnx' at the end)
  const remote = `${url}${url.includes('?') ? '&' : '?'}dl`

  let total = await store.total()
  if (!total) {
    const first = await withRetries(
      () => getRange(remote, 0, partSize - 1, net, (n) => onProgress(0.02 * Math.min(1, n / partSize))),
      retryDelays,
      sleep,
    )
    if (first.full) {
      onProgress(1)
      return first.bytes
    }
    total = first.total
    await store.setTotal(total)
    await store.put(0, first.bytes)
  }

  const size: number = total
  const out = new Uint8Array(size)
  const count = Math.ceil(size / partSize)
  let loaded = 0
  for (let i = 0; i < count; i++) {
    const start = i * partSize
    const end = Math.min(size, start + partSize) - 1
    let bytes = await store.get(i)
    if (!bytes || bytes.length !== end - start + 1) {
      const got = await withRetries(
        () => getRange(remote, start, end, net, (n) => onProgress((loaded + n) / size)),
        retryDelays,
        sleep,
      )
      if (got.full) {
        // The server stopped honouring ranges part-way: it sent the whole file instead
        onProgress(1)
        await store.clear()
        return got.bytes
      }
      if (got.total !== size) {
        // The file changed under us: start over with the new one
        await store.clear()
        return fetchModel(url, options)
      }
      bytes = got.bytes
      await store.put(i, bytes)
    }
    out.set(bytes, start)
    loaded += bytes.length
    onProgress(loaded / size)
  }
  return out
}
