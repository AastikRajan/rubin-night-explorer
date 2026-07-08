import type { LightcurvePoint } from '../data/types'
import { BAND_COLOR } from '../data/taxonomy'
import { formatMjdDate } from '../scene/coords'
import { groupByBand, makeXScale, makeYScale } from './lightcurve-scale'

const PAD_L = 36
const PAD_R = 10
const PAD_T = 10
const PAD_B = 22
const CHART_HEIGHT = 168

function shortDate(mjd: number): string {
  const iso = formatMjdDate(mjd) // YYYY-MM-DD
  const d = new Date(`${iso}T00:00:00Z`)
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

/**
 * Draws a real ZTF lightcurve (magnitude vs. time) into `canvas`. Marks are
 * ~5px dots per detection, colored by photometric band (g/r convention),
 * with a thin same-band trend line underneath. Y axis is inverted per
 * astronomical convention: brighter (lower magnitude) sits higher.
 */
export function drawLightcurve(canvas: HTMLCanvasElement, points: LightcurvePoint[]): void {
  const cssWidth = canvas.clientWidth || 340
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = cssWidth * dpr
  canvas.height = CHART_HEIGHT * dpr
  canvas.style.height = `${CHART_HEIGHT}px`

  const ctx = canvas.getContext('2d')
  if (!ctx || points.length === 0) return
  ctx.scale(dpr, dpr)
  ctx.clearRect(0, 0, cssWidth, CHART_HEIGHT)

  const plotW = cssWidth - PAD_L - PAD_R
  const plotH = CHART_HEIGHT - PAD_T - PAD_B

  const y = makeYScale(points.map((p) => p.mag), plotH, PAD_T)
  const x = makeXScale(points.map((p) => p.mjd), plotW, PAD_L)

  // Recessive gridlines + magnitude ticks
  ctx.font = '10px "JetBrains Mono", monospace'
  ctx.textBaseline = 'middle'
  const steps = 4
  for (let i = 0; i <= steps; i++) {
    const mag = y.min + ((y.max - y.min) * i) / steps
    const py = y.toPixel(mag)
    ctx.strokeStyle = 'rgba(154, 163, 189, 0.12)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(PAD_L, Math.round(py) + 0.5)
    ctx.lineTo(PAD_L + plotW, Math.round(py) + 0.5)
    ctx.stroke()
    ctx.fillStyle = '#5c6480'
    ctx.textAlign = 'right'
    ctx.fillText(mag.toFixed(1), PAD_L - 7, py)
  }

  // Time axis endpoints
  ctx.fillStyle = '#5c6480'
  ctx.textAlign = 'left'
  ctx.fillText(shortDate(x.min), PAD_L, CHART_HEIGHT - 8)
  ctx.textAlign = 'right'
  ctx.fillText(shortDate(x.max), PAD_L + plotW, CHART_HEIGHT - 8)

  // Per-band trend line (thin, low opacity) then detection dots on top
  const byBand = groupByBand(points)
  for (const [band, pts] of Object.entries(byBand)) {
    if (!pts || pts.length < 2) continue
    ctx.strokeStyle = BAND_COLOR[band as keyof typeof BAND_COLOR]
    ctx.globalAlpha = 0.28
    ctx.lineWidth = 1.5
    ctx.beginPath()
    pts.forEach((p, i) => {
      const px = x.toPixel(p.mjd)
      const py = y.toPixel(p.mag)
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    })
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  const surfaceRaised = '#141a2b'
  for (const p of points) {
    const px = x.toPixel(p.mjd)
    const py = y.toPixel(p.mag)
    ctx.beginPath()
    ctx.fillStyle = surfaceRaised
    ctx.arc(px, py, 3.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.fillStyle = BAND_COLOR[p.band]
    ctx.arc(px, py, 2.4, 0, Math.PI * 2)
    ctx.fill()
  }
}
