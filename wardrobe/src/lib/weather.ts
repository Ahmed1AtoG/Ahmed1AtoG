import type { Category, Item, Season } from '../data/types'
import { shufflePicks } from './outfit'

/**
 * Today's weather from Open-Meteo (free, no account or key). Only the
 * coordinates, rounded to about a kilometre, leave the device.
 */
export interface Weather {
  /** Now, °C */
  temp: number
  /** Today's "feels like" high and low, °C */
  feelsMax: number
  feelsMin: number
  /** WMO weather code for now */
  code: number
  /** Today's highest chance of rain, 0–100 */
  rainChance: number
  /** When it was fetched (ms) */
  at: number
}

export type Band = 'hot' | 'warm' | 'mild' | 'cold'

/** What the day feels like overall: weighted toward the daytime high, when you're out */
export const dayFeel = (w: Pick<Weather, 'feelsMax' | 'feelsMin'>) => (2 * w.feelsMax + w.feelsMin) / 3

export function bandFor(feel: number): Band {
  if (feel >= 28) return 'hot'
  if (feel >= 20) return 'warm'
  if (feel >= 12) return 'mild'
  return 'cold'
}

/** Seasons whose clothes suit a band */
export const BAND_SEASONS: Record<Band, Season[]> = {
  hot: ['summer'],
  warm: ['summer', 'spring'],
  mild: ['spring', 'autumn'],
  cold: ['autumn', 'winter'],
}

export const rainLikely = (w: Pick<Weather, 'rainChance'>) => w.rainChance >= 50

/** Pieces with no seasons set are treated as all-year. */
export function fitsWeather(item: Pick<Item, 'seasons'>, band: Band): boolean {
  return !item.seasons.length || item.seasons.some((s) => BAND_SEASONS[band].includes(s))
}

/** A layer on top when it's cool or wet, none when it's warm and dry. */
export function weatherRows(rows: Category[], band: Band, rain: boolean, has: (c: Category) => boolean): Category[] {
  const wantLayer = band === 'cold' || band === 'mild' || rain
  const without = rows.filter((c) => c !== 'outerwear')
  if (!wantLayer || !has('outerwear')) return without
  return ['outerwear', ...without]
}

/** Each row's pieces that suit the band; a row where nothing does keeps all its pieces. */
export function weatherOptions(
  options: Partial<Record<Category, Item[]>>,
  band: Band,
): Partial<Record<Category, Item[]>> {
  const out: Partial<Record<Category, Item[]>> = {}
  for (const [c, list] of Object.entries(options) as [Category, Item[]][]) {
    const fit = list.filter((i) => fitsWeather(i, band))
    out[c] = fit.length ? fit : list
  }
  return out
}

/**
 * A shuffle that only picks pieces suited to the weather. A row whose current
 * piece doesn't suit it changes even if it's the only suitable one; locked rows stay.
 */
export function dressForWeather(
  rows: Category[],
  options: Partial<Record<Category, Item[]>>,
  current: Partial<Record<Category, string>>,
  locked: Category[],
  band: Band,
  rand: () => number = Math.random,
): Partial<Record<Category, string>> {
  const fit = weatherOptions(options, band)
  const picks = shufflePicks(rows, fit, current, locked, rand)
  for (const c of rows) {
    if (locked.includes(c) || picks[c] || !fit[c]?.length) continue
    if (!fit[c]!.some((i) => i.id === current[c])) picks[c] = fit[c]![Math.floor(rand() * fit[c]!.length)].id
  }
  return picks
}

export type WeatherIcon = 'sun' | 'cloud' | 'rain' | 'snow'

/** A short label and icon for a WMO weather code */
export function describeCode(code: number): { label: string; icon: WeatherIcon } {
  if (code === 0) return { label: 'Clear', icon: 'sun' }
  if (code <= 2) return { label: 'Partly cloudy', icon: 'sun' }
  if (code === 3) return { label: 'Cloudy', icon: 'cloud' }
  if (code === 45 || code === 48) return { label: 'Fog', icon: 'cloud' }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: 'Snow', icon: 'snow' }
  if (code >= 95) return { label: 'Thunderstorms', icon: 'rain' }
  if (code >= 51) return { label: code >= 80 ? 'Showers' : 'Rain', icon: 'rain' }
  return { label: 'Clear', icon: 'sun' }
}

export function advice(w: Weather): string {
  const band = bandFor(dayFeel(w))
  const base = {
    hot: 'Hot: dress light',
    warm: 'Warm: no jacket needed',
    mild: 'Mild: bring a light layer',
    cold: 'Cold: layer up',
  }[band]
  return rainLikely(w) && band !== 'cold' && band !== 'mild' ? `${base}, rain likely` : base
}

/** About 1 km: enough for the forecast, without sending an exact location */
export const roundCoord = (v: number) => Math.round(v * 100) / 100

export async function fetchWeather(lat: number, lon: number, signal?: AbortSignal): Promise<Weather> {
  const q = new URLSearchParams({
    latitude: String(roundCoord(lat)),
    longitude: String(roundCoord(lon)),
    current: 'temperature_2m,weather_code',
    daily: 'apparent_temperature_max,apparent_temperature_min,precipitation_probability_max',
    timezone: 'auto',
    forecast_days: '1',
  })
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { signal })
  if (!res.ok) throw new Error(`Weather request failed (${res.status})`)
  const j = await res.json()
  return {
    temp: j.current.temperature_2m,
    code: j.current.weather_code,
    feelsMax: j.daily.apparent_temperature_max[0],
    feelsMin: j.daily.apparent_temperature_min[0],
    rainChance: j.daily.precipitation_probability_max[0] ?? 0,
    at: Date.now(),
  }
}
