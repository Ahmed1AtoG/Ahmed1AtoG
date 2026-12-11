import { describe, expect, it } from 'vitest'
import { fetchModel, memoryStore } from './fetchModel'

const FILE = Uint8Array.from({ length: 1000 }, (_, i) => (i * 7) % 256)

/** A server that honours Range requests; `fail(n)` decides whether its n-th request drops part-way. */
function server(opts: { ranges?: boolean; fail?: (n: number) => boolean; status?: number } = {}) {
  const { ranges = true, fail = () => false } = opts
  let n = 0
  const requested: string[] = []
  const fetch = (async (_url: string, init?: RequestInit) => {
    const count = n++
    const range = new Headers(init?.headers).get('Range') ?? ''
    requested.push(range)
    if (opts.status) return new Response('missing', { status: opts.status })
    const m = /bytes=(\d+)-(\d+)/.exec(range)
    const [start, end] = ranges && m ? [Number(m[1]), Math.min(Number(m[2]), FILE.length - 1)] : [0, FILE.length - 1]
    const body = FILE.slice(start, end + 1)
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(body.slice(0, Math.ceil(body.length / 2)))
        if (fail(count)) c.error(new TypeError('network connection was lost'))
        else {
          c.enqueue(body.slice(Math.ceil(body.length / 2)))
          c.close()
        }
      },
    })
    return ranges && m
      ? new Response(stream, {
          status: 206,
          headers: { 'Content-Range': `bytes ${start}-${end}/${FILE.length}`, 'Content-Length': String(body.length) },
        })
      : new Response(stream, { status: 200, headers: { 'Content-Length': String(FILE.length) } })
  }) as typeof globalThis.fetch
  return { fetch, requested }
}

const fast = { partSize: 300, sleep: async () => {}, retryDelays: [0, 0, 0] }

describe('fetchModel', () => {
  it('downloads in pieces and reports progress up to 1', async () => {
    const s = server()
    const progress: number[] = []
    const data = await fetchModel('/m.onnx', { ...fast, fetch: s.fetch, onProgress: (p) => progress.push(p) })
    expect(data).toEqual(FILE)
    expect(s.requested).toEqual(['bytes=0-299', 'bytes=300-599', 'bytes=600-899', 'bytes=900-999'])
    expect(progress.at(-1)).toBe(1)
    expect(progress.every((p, i) => i === 0 || p >= progress[i - 1] - 0.03)).toBe(true)
  })

  it('retries a piece that drops and keeps the rest', async () => {
    const s = server({ fail: (n) => n === 2 || n === 3 })
    const data = await fetchModel('/m.onnx', { ...fast, fetch: s.fetch })
    expect(data).toEqual(FILE)
    // Only the dropped piece is asked for again
    expect(s.requested.filter((r) => r === 'bytes=600-899')).toHaveLength(3)
    expect(s.requested.filter((r) => r === 'bytes=0-299')).toHaveLength(1)
  })

  it('carries on from the saved pieces after giving up', async () => {
    const store = memoryStore()
    const broken = server({ fail: (n) => n >= 2 })
    await expect(fetchModel('/m.onnx', { ...fast, fetch: broken.fetch, store })).rejects.toThrow()
    const s = server()
    const data = await fetchModel('/m.onnx', { ...fast, fetch: s.fetch, store })
    expect(data).toEqual(FILE)
    expect(s.requested).toEqual(['bytes=600-899', 'bytes=900-999'])
  })

  it('takes the whole file from a server without range support', async () => {
    const s = server({ ranges: false })
    expect(await fetchModel('/m.onnx', { ...fast, fetch: s.fetch })).toEqual(FILE)
    expect(s.requested).toHaveLength(1)
  })

  it('does not retry a missing file', async () => {
    const s = server({ status: 404 })
    await expect(fetchModel('/m.onnx', { ...fast, fetch: s.fetch })).rejects.toThrow('404')
    expect(s.requested).toHaveLength(1)
  })

  it('keeps the service worker out of the way', async () => {
    const urls: string[] = []
    const s = server()
    const spy = ((url: string, init?: RequestInit) => {
      urls.push(url)
      return s.fetch(url, init)
    }) as typeof fetch
    await fetchModel('/assets/m.onnx', { ...fast, fetch: spy })
    expect(urls.every((u) => !u.endsWith('.onnx'))).toBe(true)
  })
})
