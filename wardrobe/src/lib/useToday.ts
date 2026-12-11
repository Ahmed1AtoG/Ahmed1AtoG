import { useEffect, useState } from 'react'
import { dayKey } from './stats'

/** Today's date key, updated when the app comes back to the foreground on a new day. */
export function useToday(): string {
  const [today, setToday] = useState(() => dayKey(new Date()))
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === 'visible') setToday(dayKey(new Date()))
    }
    document.addEventListener('visibilitychange', check)
    const t = setInterval(check, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', check)
      clearInterval(t)
    }
  }, [])
  return today
}
