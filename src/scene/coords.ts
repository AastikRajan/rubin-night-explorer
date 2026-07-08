import { Vector3 } from 'three'

/**
 * Convert equatorial coordinates (RA, Dec in degrees) to a point on a sphere
 * of the given radius. Dec maps to elevation off the equatorial plane (the Y
 * axis here); RA sweeps around it. Pure and side-effect free so it's unit
 * testable without touching WebGL.
 */
export function raDecToVector3(raDeg: number, decDeg: number, radius: number): Vector3 {
  const ra = (raDeg * Math.PI) / 180
  const dec = (decDeg * Math.PI) / 180
  const x = radius * Math.cos(dec) * Math.cos(ra)
  const y = radius * Math.sin(dec)
  const z = radius * Math.cos(dec) * Math.sin(ra)
  return new Vector3(x, y, z)
}

const MJD_EPOCH_MS = Date.UTC(1858, 10, 17) // MJD 0 = 1858-11-17T00:00:00Z
const MS_PER_DAY = 86_400_000

export function mjdToDate(mjd: number): Date {
  return new Date(MJD_EPOCH_MS + mjd * MS_PER_DAY)
}

export function formatMjdDate(mjd: number): string {
  return mjdToDate(mjd).toISOString().slice(0, 10)
}

export function daysAgo(mjd: number, from: Date = new Date()): number {
  return Math.round((from.getTime() - mjdToDate(mjd).getTime()) / MS_PER_DAY)
}
