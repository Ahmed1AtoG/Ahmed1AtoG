import { describe, expect, it } from 'vitest'
import type { Category, Item, Season } from '../data/types'
import {
  advice,
  bandFor,
  dayFeel,
  describeCode,
  dressForWeather,
  fitsWeather,
  roundCoord,
  weatherRows,
} from './weather'

const item = (id: string, category: Category, seasons: Season[], colors = ['#1a1a1a']): Item => ({
  id,
  category,
  seasons,
  colors,
  createdAt: 0,
  updatedAt: 0,
  deletedAt: null,
  syncedAt: null,
  photo: null,
  cutout: null,
  name: id,
  subcategory: null,
  brand: null,
  tags: [],
  favorite: false,
})

describe('weather bands', () => {
  it('weights the day toward its high', () => {
    expect(dayFeel({ feelsMax: 33, feelsMin: 21 })).toBe(29)
    expect(bandFor(29)).toBe('hot')
    expect(bandFor(22)).toBe('warm')
    expect(bandFor(15)).toBe('mild')
    expect(bandFor(5)).toBe('cold')
  })

  it('matches pieces by season; no seasons means all year', () => {
    expect(fitsWeather(item('a', 'top', ['summer']), 'hot')).toBe(true)
    expect(fitsWeather(item('b', 'top', ['winter']), 'hot')).toBe(false)
    expect(fitsWeather(item('c', 'top', []), 'cold')).toBe(true)
  })

  it('adds a layer when it is cool or wet, drops it when warm and dry', () => {
    const has = () => true
    expect(weatherRows(['top', 'bottom', 'shoes'], 'cold', false, has)).toEqual(['outerwear', 'top', 'bottom', 'shoes'])
    expect(weatherRows(['outerwear', 'top', 'bottom'], 'hot', false, has)).toEqual(['top', 'bottom'])
    expect(weatherRows(['top', 'bottom'], 'warm', true, has)).toEqual(['outerwear', 'top', 'bottom'])
    expect(weatherRows(['top', 'bottom'], 'cold', false, () => false)).toEqual(['top', 'bottom'])
  })
})

describe('dressForWeather', () => {
  const options = {
    top: [item('linen', 'top', ['summer']), item('knit', 'top', ['winter']), item('tee', 'top', [])],
    bottom: [item('shorts', 'bottom', ['summer']), item('wool', 'bottom', ['winter'])],
  }
  it('only picks pieces that suit the weather, even swapping a lone fit in', () => {
    for (let k = 0; k < 20; k++) {
      const p = dressForWeather(['top', 'bottom'], options, { top: 'knit', bottom: 'wool' }, [], 'hot')
      expect(['linen', 'tee']).toContain(p.top)
      expect(p.bottom).toBe('shorts')
    }
  })
  it('leaves locked rows alone', () => {
    const p = dressForWeather(['top', 'bottom'], options, { top: 'knit', bottom: 'wool' }, ['bottom'], 'hot')
    expect(p.bottom).toBeUndefined()
  })
  it('keeps a row whose pieces all miss the weather usable', () => {
    const p = dressForWeather(
      ['bottom'],
      { bottom: [item('wool', 'bottom', ['winter']), item('cords', 'bottom', ['autumn'])] },
      { bottom: 'wool' },
      [],
      'hot',
    )
    expect(p.bottom).toBe('cords')
  })
})

describe('weather text', () => {
  it('describes codes and gives advice', () => {
    expect(describeCode(0)).toEqual({ label: 'Clear', icon: 'sun' })
    expect(describeCode(61).icon).toBe('rain')
    expect(describeCode(73).icon).toBe('snow')
    expect(advice({ temp: 30, feelsMax: 34, feelsMin: 24, code: 0, rainChance: 10, at: 0 })).toMatch(/^Hot/)
    expect(advice({ temp: 22, feelsMax: 24, feelsMin: 18, code: 61, rainChance: 80, at: 0 })).toMatch(/rain likely/)
  })
  it('rounds coordinates to about a kilometre', () => {
    expect(roundCoord(30.044419)).toBe(30.04)
    expect(roundCoord(31.235712)).toBe(31.24)
  })
})
