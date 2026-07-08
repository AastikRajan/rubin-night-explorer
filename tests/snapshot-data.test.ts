import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Snapshot } from '../src/data/types'
import { CATEGORY_ORDER } from '../src/data/taxonomy'

// Regression test for the committed data snapshot itself: guards against a
// broken fetch-snapshot.py run ever shipping empty, malformed, or
// out-of-range "real" data.
const raw = readFileSync(resolve(__dirname, '../public/data/alerts.json'), 'utf-8')
const snapshot: Snapshot = JSON.parse(raw)

describe('committed alert snapshot (public/data/alerts.json)', () => {
  it('is non-trivially sized and internally consistent', () => {
    expect(snapshot.alerts.length).toBe(snapshot.count)
    expect(snapshot.count).toBeGreaterThan(50)
  })

  it('came from the documented ALeRCE source', () => {
    expect(snapshot.source).toMatch(/alerce/i)
    expect(snapshot.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it('gives every alert valid sky coordinates', () => {
    for (const a of snapshot.alerts) {
      expect(a.ra).toBeGreaterThanOrEqual(0)
      expect(a.ra).toBeLessThan(360)
      expect(a.dec).toBeGreaterThanOrEqual(-90)
      expect(a.dec).toBeLessThanOrEqual(90)
    }
  })

  it('gives every alert a real, plausible ZTF object id', () => {
    for (const a of snapshot.alerts) {
      expect(a.oid).toMatch(/^ZTF\d{2}[a-z]+$/)
    }
  })

  it('assigns every alert one of the 4 known triage categories', () => {
    for (const a of snapshot.alerts) {
      expect(CATEGORY_ORDER).toContain(a.triage)
    }
  })

  it('gives every alert a renderable lightcurve with sane values', () => {
    for (const a of snapshot.alerts) {
      expect(a.lightcurve.length).toBeGreaterThanOrEqual(2)
      expect(a.firstMjd).toBeLessThanOrEqual(a.lastMjd)
      expect(a.probability).toBeGreaterThanOrEqual(0)
      expect(a.probability).toBeLessThanOrEqual(1)
      for (const p of a.lightcurve) {
        expect(p.mag).toBeGreaterThan(0)
        expect(p.mag).toBeLessThan(30)
      }
    }
  })

  it('covers more than one triage category (real diversity, not a single class)', () => {
    const seen = new Set(snapshot.alerts.map((a) => a.triage))
    expect(seen.size).toBeGreaterThan(1)
  })
})
