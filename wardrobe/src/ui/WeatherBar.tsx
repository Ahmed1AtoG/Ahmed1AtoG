import { useEffect } from 'react'
import { advice, describeCode } from '../lib/weather'
import { useWeather } from '../state/weather'
import { Icon } from './Icon'

/**
 * One line above the Mix & Match rows: an invitation to use the weather, or
 * today's forecast with a button that dresses for it. Fixed height, so the
 * rows below don't jump as it loads.
 */
export function WeatherBar({ onDress }: { onDress: () => void }) {
  const { enabled, status, weather, enable, disable, refresh } = useWeather()

  // Fresh forecast when the screen shows and when the app comes back to the front
  useEffect(() => {
    void refresh()
    const onVisible = () => document.visibilityState === 'visible' && void refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  const shell = 'mb-2 flex h-11 items-center gap-2 rounded-full px-1.5'

  if (!enabled) {
    return (
      <div className={shell}>
        <button
          onClick={enable}
          className="press glass flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[15px] font-semibold"
        >
          <Icon name="sun" size={18} /> Dress for the Weather
        </button>
      </div>
    )
  }

  if (status === 'denied' || status === 'error') {
    return (
      <div className={`${shell} text-[13px] text-label-2`} role="status">
        <Icon name="location" size={18} className="shrink-0" />
        <span className="min-w-0 flex-1 leading-tight">
          {status === 'denied'
            ? 'Location is off for this app. Allow it in Settings to use the weather.'
            : 'Couldn’t get the weather.'}
        </span>
        {status === 'error' && (
          <button
            onClick={() => refresh(true)}
            className="press shrink-0 rounded-full bg-fill px-3 py-1.5 font-semibold text-label"
          >
            Retry
          </button>
        )}
        <button aria-label="Turn off weather" onClick={disable} className="press shrink-0 p-1.5">
          <Icon name="close" size={16} />
        </button>
      </div>
    )
  }

  if (!weather || status === 'locating' || (status === 'loading' && !weather)) {
    return (
      <div className={`${shell} text-[15px] text-label-2`} role="status">
        <Icon name="sun" size={18} /> {status === 'locating' ? 'Finding your location…' : 'Checking the weather…'}
      </div>
    )
  }

  const { label, icon } = describeCode(weather.code)
  return (
    <div className={shell}>
      <button
        onClick={() => refresh(true)}
        aria-label={`${Math.round(weather.temp)} degrees, ${label}. ${advice(weather)}. Tap to update.`}
        className="press flex min-w-0 flex-1 items-center gap-2 text-left"
      >
        <Icon name={icon} size={22} className="shrink-0" />
        <span className="shrink-0 text-[17px] font-semibold tabular-nums">{Math.round(weather.temp)}°</span>
        <span className="min-w-0 truncate text-[13px] leading-tight text-label-2">
          {advice(weather)}
          <span className="block">
            {label} ·{' '}
            {weather.rainChance >= 30 ? `${weather.rainChance}% chance of rain` : `feels ${Math.round(weather.feelsMax)}°`}
          </span>
        </span>
      </button>
      <button
        onClick={onDress}
        className="press flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[15px] font-semibold text-on-ink"
      >
        <Icon name="shuffle" size={17} /> Dress Me
      </button>
    </div>
  )
}
