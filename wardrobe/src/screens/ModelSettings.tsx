import { useEffect, useState } from 'react'
import { remover } from '../lib/bg/remover'
import { useUI } from '../state/ui'
import { ListGroup, ListRow } from '../ui/Controls'

type State = { kind: 'checking' } | { kind: 'missing' } | { kind: 'downloading'; progress: number } | { kind: 'ready' }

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

  const download = async () => {
    setState({ kind: 'downloading', progress: 0 })
    const stop = remover.onProgress((progress) => setState({ kind: 'downloading', progress }))
    try {
      await remover.download()
      setState({ kind: 'ready' })
      showToast({ text: 'Cutout model saved on this device' })
    } catch (err) {
      console.error(err)
      setState({ kind: 'missing' })
      showToast({ text: 'Download failed. Check your connection and try again.', error: true })
    } finally {
      stop()
    }
  }

  const detail =
    state.kind === 'ready'
      ? 'On This Device'
      : state.kind === 'downloading'
        ? `${Math.round(state.progress * 100)}%`
        : state.kind === 'missing'
          ? 'Not Downloaded'
          : '…'

  return (
    <ListGroup
      header="Background Removal"
      footer={
        state.kind === 'ready'
          ? 'Clothes are cut out of your photos right on this device, even offline.'
          : 'Clothes are cut out of your photos right on this device. Download the model once, on Wi-Fi, so adding pieces is faster and works offline.'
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
    </ListGroup>
  )
}
