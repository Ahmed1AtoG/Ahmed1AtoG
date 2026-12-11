import { useEffect, useRef, useState } from 'react'
import { remover } from '../lib/bg/remover'
import { useUI } from '../state/ui'
import { ListGroup, ListRow } from '../ui/Controls'

type State =
  | { kind: 'checking' }
  | { kind: 'missing' }
  /** Stopped part-way: the pieces so far are kept, so the next try carries on from here */
  | { kind: 'paused'; progress: number }
  | { kind: 'downloading'; progress: number }
  | { kind: 'ready' }

type WakeLock = { release(): Promise<void> }

/** Keeps the screen on while downloading, where supported: a locked phone drops the connection. */
async function keepAwake(): Promise<WakeLock | null> {
  try {
    return (
      (await (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<WakeLock> } }).wakeLock?.request(
        'screen',
      )) ?? null
    )
  } catch {
    return null
  }
}

/** Settings group to download the cutout model ahead of time, e.g. on Wi-Fi, so adding pieces works offline. */
export function ModelSettings() {
  const showToast = useUI((s) => s.showToast)
  const [state, setState] = useState<State>({ kind: 'checking' })

  useEffect(() => {
    let live = true
    remover
      .isDownloaded()
      .then((yes) => live && setState((s) => (s.kind === 'checking' ? { kind: yes ? 'ready' : 'missing' } : s)))
      .catch(() => live && setState({ kind: 'missing' }))
    return () => {
      live = false
    }
  }, [])

  const progress = useRef(0)
  const resumeOnReturn = useRef(false)

  const download = async () => {
    resumeOnReturn.current = false
    setState({ kind: 'downloading', progress: progress.current })
    const stop = remover.onProgress((p) => {
      progress.current = p
      setState({ kind: 'downloading', progress: p })
    })
    const lock = await keepAwake()
    try {
      await remover.download()
      setState({ kind: 'ready' })
      showToast({ text: 'Cutout model saved on this device' })
    } catch (err) {
      console.error(err)
      const p = progress.current
      setState(p > 0 ? { kind: 'paused', progress: p } : { kind: 'missing' })
      if (document.hidden) {
        // The app was put away mid-download: carry on when it's back
        resumeOnReturn.current = true
      } else {
        showToast({
          text:
            p > 0
              ? `Download paused at ${Math.round(p * 100)}%. Tap Resume Download to carry on from there.`
              : 'Download failed. Check your connection and try again.',
          error: true,
        })
      }
    } finally {
      stop()
      void lock?.release().catch(() => {})
    }
  }

  const downloadRef = useRef(download)
  useEffect(() => {
    downloadRef.current = download
  })
  useEffect(() => {
    const onVisible = () => {
      if (!document.hidden && resumeOnReturn.current) void downloadRef.current()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  const detail =
    state.kind === 'ready'
      ? 'On This Device'
      : state.kind === 'downloading'
        ? `${Math.round(state.progress * 100)}%`
        : state.kind === 'paused'
          ? `Paused at ${Math.round(state.progress * 100)}%`
          : state.kind === 'missing'
            ? 'Not Downloaded'
            : '…'

  return (
    <ListGroup
      header="Background Removal"
      footer={
        state.kind === 'ready'
          ? 'Clothes are cut out of your photos right on this device, even offline.'
          : 'Clothes are cut out of your photos right on this device. Download the model once, on Wi-Fi, so adding pieces is faster and works offline. If the connection drops, it carries on where it stopped.'
      }
    >
      <ListRow icon="wand" iconBg="#5856d6" label="Cutout Model" detail={detail} />
      {state.kind === 'downloading' && (
        <div className="px-4 py-3">
          <div
            className="h-1.5 overflow-hidden rounded-full bg-fill"
            role="progressbar"
            aria-label="Downloading the cutout model"
            aria-valuenow={Math.round(state.progress * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-ink transition-[width] duration-200"
              style={{ width: `${state.progress * 100}%` }}
            />
          </div>
        </div>
      )}
      {state.kind === 'missing' && (
        <ListRow icon="download" iconBg="#007aff" label="Download Model" detail="47 MB" onClick={download} />
      )}
      {state.kind === 'paused' && (
        <ListRow icon="download" iconBg="#007aff" label="Resume Download" onClick={download} />
      )}
    </ListGroup>
  )
}
