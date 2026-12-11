import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { fetchWeather, roundCoord, type Weather } from '../lib/weather'

export type WeatherStatus = 'off' | 'locating' | 'loading' | 'ready' | 'denied' | 'error'

interface WeatherState {
  enabled: boolean
  /** Rounded to about a kilometre */
  coords: { lat: number; lon: number } | null
  weather: Weather | null
  status: WeatherStatus
  /** Turn weather on: asks for location once, then fetches today's forecast */
  enable: () => Promise<void>
  disable: () => void
  /** Fetch again if the forecast is stale (or always, with `relocate`, after finding the location again) */
  refresh: (relocate?: boolean) => Promise<void>
}

const STALE_MS = 30 * 60 * 1000

const locate = () =>
  new Promise<{ lat: number; lon: number }>((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('unsupported'))
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: roundCoord(p.coords.latitude), lon: roundCoord(p.coords.longitude) }),
      reject,
      { enableHighAccuracy: false, maximumAge: 60 * 60 * 1000, timeout: 15000 },
    )
  })

const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString()

export const useWeather = create<WeatherState>()(
  persist(
    (set, get) => ({
      enabled: false,
      coords: null,
      weather: null,
      status: 'off',
      enable: async () => {
        set({ enabled: true })
        await get().refresh(true)
      },
      disable: () => set({ enabled: false, status: 'off' }),
      refresh: async (relocate = false) => {
        const s = get()
        if (!s.enabled) return
        const w = s.weather
        if (!relocate && w && s.coords && Date.now() - w.at < STALE_MS && sameDay(w.at, Date.now())) {
          set({ status: 'ready' })
          return
        }
        let coords = s.coords
        if (relocate || !coords) {
          set({ status: 'locating' })
          try {
            coords = await locate()
            set({ coords })
          } catch (err) {
            const denied = (err as GeolocationPositionError)?.code === 1
            if (!coords || denied) {
              set({ status: denied ? 'denied' : 'error' })
              return
            }
          }
        }
        set({ status: 'loading' })
        try {
          set({ weather: await fetchWeather(coords!.lat, coords!.lon), status: 'ready' })
        } catch {
          // Offline: keep showing today's last forecast if there is one
          set({ status: w && sameDay(w.at, Date.now()) ? 'ready' : 'error' })
        }
      },
    }),
    {
      name: 'wardrobe-weather',
      partialize: (s) => ({ enabled: s.enabled, coords: s.coords, weather: s.weather }),
    },
  ),
)
