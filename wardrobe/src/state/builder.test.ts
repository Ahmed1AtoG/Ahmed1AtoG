import { describe, expect, it } from 'vitest'
import { defaultRows, rowsWith } from './builder'

describe('builder rows', () => {
  it('defaults to separates when the closet has them', () => {
    expect(defaultRows([{ category: 'shoes' }, { category: 'bottom' }, { category: 'top' }, { category: 'dress' }])).toEqual([
      'top',
      'bottom',
      'shoes',
    ])
  })

  it('falls back to a dress when there are no separates', () => {
    expect(defaultRows([{ category: 'dress' }, { category: 'bag' }])).toEqual(['dress'])
  })

  it('swaps a dress for top and bottom, keeping body order', () => {
    expect(rowsWith(['top', 'bottom', 'shoes'], 'dress')).toEqual(['dress', 'shoes'])
    expect(rowsWith(['dress', 'shoes'], 'top')).toEqual(['top', 'shoes'])
    expect(rowsWith(['top', 'bottom'], 'accessory')).toEqual(['accessory', 'top', 'bottom'])
  })
})
