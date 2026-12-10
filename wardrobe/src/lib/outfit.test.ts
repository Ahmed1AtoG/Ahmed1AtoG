import { describe, expect, it } from 'vitest'
import type { Item } from '../data/types'
import { sameSet, shufflePicks, suggestOutfitName } from './outfit'

const it_ = (id: string, category: Item['category'], color: string, name = id) =>
  ({ id, category, colors: [color], name }) as Item

describe('outfit helpers', () => {
  it('compares saved combinations regardless of order', () => {
    expect(sameSet(['a', 'b'], ['b', 'a'])).toBe(true)
    expect(sameSet(['a', 'b'], ['a'])).toBe(false)
  })

  it('names an outfit after its clothes, not its shoes', () => {
    expect(
      suggestOutfitName([
        it_('1', 'shoes', '#000', 'Sneakers'),
        it_('2', 'top', '#000', 'Navy Tee'),
        it_('3', 'bottom', '#000', 'Jeans'),
      ]),
    ).toBe('Navy Tee & Jeans')
  })

  it('changes unlocked rows only and avoids two statement colors', () => {
    const options = {
      top: [it_('t1', 'top', '#d0312d'), it_('t2', 'top', '#f5f5f2'), it_('t3', 'top', '#3a8a4a')],
      bottom: [it_('b1', 'bottom', '#3a8a4a'), it_('b2', 'bottom', '#d0312d')],
      shoes: [it_('s1', 'shoes', '#f5f5f2'), it_('s2', 'shoes', '#1c1c1e')],
    }
    const current = { top: 't2', bottom: 'b1', shoes: 's1' }
    for (let seed = 0; seed < 20; seed++) {
      let x = seed + 1
      const rand = () => ((x = (x * 16807) % 2147483647) / 2147483647)
      const next = shufflePicks(['top', 'bottom', 'shoes'], options, current, ['shoes'], rand)
      expect(next.shoes).toBeUndefined()
      expect(next.top).not.toBe('t2')
      expect(next.bottom).toBe('b2') // b1 is current, so b2 is the only change
      // Both remaining tops are loud, so the row still changes
      expect(['t1', 't3']).toContain(next.top)
    }
  })

  it('prefers a single statement color when one is available', () => {
    const options = {
      top: [it_('t0', 'top', '#1c1c1e'), it_('t1', 'top', '#d0312d'), it_('t2', 'top', '#f5f5f2'), it_('t3', 'top', '#3a8a4a')],
      bottom: [it_('b0', 'bottom', '#d0312d'), it_('b1', 'bottom', '#d0312d')],
    }
    for (let seed = 1; seed < 30; seed++) {
      let x = seed
      const rand = () => ((x = (x * 16807) % 2147483647) / 2147483647)
      const next = shufflePicks(['top', 'bottom'], options, { top: 't0', bottom: 'b0' }, [], rand)
      expect(next.top).toBe('t2')
    }
  })
})
