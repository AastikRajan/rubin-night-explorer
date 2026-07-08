import { describe, it, expect } from 'vitest'
import { magDomain, makeXScale, makeYScale, groupByBand } from '../src/ui/lightcurve-scale'
import type { LightcurvePoint } from '../src/data/types'

describe('magDomain', () => {
  it('pads a bit beyond min/max', () => {
    const [min, max] = magDomain([15, 16, 17])
    expect(min).toBeLessThan(15)
    expect(max).toBeGreaterThan(17)
  })
})

describe('makeYScale', () => {
  it('inverts magnitude: brighter (smaller mag) maps nearer the top', () => {
    const scale = makeYScale([15, 18], 100, 0)
    expect(scale.toPixel(15)).toBeLessThan(scale.toPixel(18))
  })

  it('stays within the plot height for interior values', () => {
    const scale = makeYScale([14, 20], 200, 10)
    const y = scale.toPixel(17)
    expect(y).toBeGreaterThanOrEqual(10)
    expect(y).toBeLessThanOrEqual(210)
  })
})

describe('makeXScale', () => {
  it('maps the min time to the left edge and max to the right edge', () => {
    const scale = makeXScale([100, 150, 200], 300, 20)
    expect(scale.toPixel(100)).toBeCloseTo(20)
    expect(scale.toPixel(200)).toBeCloseTo(320)
  })

  it('does not divide by zero for a single timestamp', () => {
    const scale = makeXScale([500], 100, 0)
    expect(Number.isFinite(scale.toPixel(500))).toBe(true)
  })
})

describe('groupByBand', () => {
  it('groups and time-sorts points per photometric band', () => {
    const points: LightcurvePoint[] = [
      { mjd: 3, mag: 16, err: 0.1, band: 'g' },
      { mjd: 1, mag: 15, err: 0.1, band: 'g' },
      { mjd: 2, mag: 17, err: 0.1, band: 'r' },
    ]
    const groups = groupByBand(points)
    expect(groups.g?.map((p) => p.mjd)).toEqual([1, 3])
    expect(groups.r?.map((p) => p.mjd)).toEqual([2])
  })
})
