import { describe, expect, it } from 'vitest'
import { closetAmbient } from './ambient'

describe('closetAmbient', () => {
  it('ignores neutrals', () => {
    expect(closetAmbient([{ colors: ['#1c1c1e'] }, { colors: ['#f5f5f2', '#8e8e93'] }])).toEqual([])
  })

  it('ranks by presence, main color over secondary', () => {
    const out = closetAmbient([
      { colors: ['#d0312d'] },
      { colors: ['#d0312d'] },
      { colors: ['#2f6fd6', '#3a8a4a'] },
      { colors: ['#1c1c1e', '#3a8a4a'] },
    ])
    expect(out[0]).toBe('#d0312d')
    expect(out).toHaveLength(3)
    expect(out).toContain('#2f6fd6')
  })

  it('caps the number of colors', () => {
    expect(closetAmbient([{ colors: ['#d0312d', '#2f6fd6', '#3a8a4a'] }], 2)).toHaveLength(2)
  })
})
