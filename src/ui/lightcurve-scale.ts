import type { Band, LightcurvePoint } from '../data/types'

export interface Scale {
  min: number
  max: number
  toPixel(value: number): number
}

/**
 * Astronomical magnitude is inverted: smaller number = brighter. The
 * padded domain keeps points off the plot edges.
 */
export function magDomain(mags: number[]): [number, number] {
  const min = Math.min(...mags)
  const max = Math.max(...mags)
  const pad = Math.max((max - min) * 0.12, 0.15)
  return [min - pad, max + pad]
}

export function makeYScale(mags: number[], height: number, top = 0): Scale {
  const [dMin, dMax] = magDomain(mags)
  const span = dMax - dMin || 1
  return {
    min: dMin,
    max: dMax,
    toPixel(mag: number) {
      // brighter (smaller mag) renders nearer the top of the plot
      return top + ((mag - dMin) / span) * height
    },
  }
}

export function makeXScale(mjds: number[], width: number, left = 0): Scale {
  const min = Math.min(...mjds)
  const max = Math.max(...mjds)
  const span = Math.max(max - min, 1)
  return {
    min,
    max,
    toPixel(mjd: number) {
      return left + ((mjd - min) / span) * width
    },
  }
}

/** Group points by photometric band, each sorted by time, for per-band trend lines. */
export function groupByBand(points: LightcurvePoint[]): Partial<Record<Band, LightcurvePoint[]>> {
  const groups: Partial<Record<Band, LightcurvePoint[]>> = {}
  for (const p of points) {
    ;(groups[p.band] ??= []).push(p)
  }
  for (const band of Object.keys(groups) as Band[]) {
    groups[band]!.sort((a, b) => a.mjd - b.mjd)
  }
  return groups
}
