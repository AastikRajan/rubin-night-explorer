import { describe, it, expect } from 'vitest'
import {
  CATEGORY_ORDER,
  CATEGORY_COLOR,
  CATEGORY_TEXT_ON_FILL,
  CATEGORY_BLURB,
  BAND_COLOR,
} from '../src/data/taxonomy'

describe('taxonomy', () => {
  it('has exactly 4 fixed triage categories, each with a color/text/blurb', () => {
    expect(CATEGORY_ORDER).toHaveLength(4)
    for (const c of CATEGORY_ORDER) {
      expect(CATEGORY_COLOR[c]).toMatch(/^#[0-9a-f]{6}$/i)
      expect(CATEGORY_TEXT_ON_FILL[c]).toMatch(/^#[0-9a-f]{6}$/i)
      expect(CATEGORY_BLURB[c].length).toBeGreaterThan(10)
    }
  })

  it('assigns every category a distinct color', () => {
    const colors = new Set(CATEGORY_ORDER.map((c) => CATEGORY_COLOR[c]))
    expect(colors.size).toBe(CATEGORY_ORDER.length)
  })

  it('defines a color for every real ZTF photometric band in the snapshot', () => {
    expect(BAND_COLOR.g).toBeDefined()
    expect(BAND_COLOR.r).toBeDefined()
    expect(BAND_COLOR.i).toBeDefined()
  })
})
