import { describe, it, expect } from 'vitest'
import { raDecToVector3, mjdToDate, formatMjdDate, daysAgo } from '../src/scene/coords'

describe('raDecToVector3', () => {
  it('places RA=0, Dec=0 on the +X axis', () => {
    const v = raDecToVector3(0, 0, 10)
    expect(v.x).toBeCloseTo(10)
    expect(v.y).toBeCloseTo(0)
    expect(v.z).toBeCloseTo(0)
  })

  it('places RA=90, Dec=0 on the +Z axis', () => {
    const v = raDecToVector3(90, 0, 10)
    expect(v.x).toBeCloseTo(0)
    expect(v.y).toBeCloseTo(0)
    expect(v.z).toBeCloseTo(10)
  })

  it('sends Dec=+90 to the pole regardless of RA', () => {
    const a = raDecToVector3(0, 90, 5)
    const b = raDecToVector3(240, 90, 5)
    expect(a.y).toBeCloseTo(5)
    expect(b.y).toBeCloseTo(5)
    expect(a.x).toBeCloseTo(0, 5)
    expect(b.x).toBeCloseTo(0, 5)
  })

  it('sends Dec=-90 to the opposite pole', () => {
    const v = raDecToVector3(30, -90, 5)
    expect(v.y).toBeCloseTo(-5)
  })

  it('always returns a point at the given radius', () => {
    for (const [ra, dec] of [
      [12, 47],
      [300, -63],
      [359, 0.5],
      [0.1, -89],
    ]) {
      const v = raDecToVector3(ra, dec, 8)
      expect(v.length()).toBeCloseTo(8, 5)
    }
  })
})

describe('MJD date helpers', () => {
  it('converts MJD 0 to the MJD epoch, 1858-11-17', () => {
    expect(formatMjdDate(0)).toBe('1858-11-17')
  })

  it('matches a known reference MJD/date pair (60310.0 = 2024-01-01)', () => {
    // Cross-checked against the standard MJD epoch (1858-11-17) independent
    // of any network source -- pure calendar arithmetic.
    expect(formatMjdDate(60310)).toBe('2024-01-01')
  })

  it('round-trips through Date', () => {
    const d = mjdToDate(59000.5)
    expect(d.getUTCHours()).toBe(12)
  })

  it('computes days-ago relative to a fixed "now"', () => {
    const now = new Date('2026-07-08T00:00:00Z')
    const mjdForNow = (now.getTime() - Date.UTC(1858, 10, 17)) / 86_400_000
    expect(daysAgo(mjdForNow - 5, now)).toBe(5)
    expect(daysAgo(mjdForNow, now)).toBe(0)
  })
})
