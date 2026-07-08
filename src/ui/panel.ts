import type { Alert } from '../data/types'
import { CATEGORY_BLURB, CATEGORY_COLOR, CATEGORY_TEXT_ON_FILL } from '../data/taxonomy'
import { daysAgo, formatMjdDate } from '../scene/coords'
import { drawLightcurve } from './lightcurve'

export interface PanelHandle {
  open(alert: Alert): void
  close(): void
}

function formatRa(ra: number): string {
  return `${ra.toFixed(3)}°`
}

function formatDec(dec: number): string {
  return `${dec >= 0 ? '+' : ''}${dec.toFixed(3)}°`
}

export function initPanel(root: HTMLElement, body: HTMLElement, closeBtn: HTMLElement): PanelHandle {
  function close() {
    root.hidden = true
  }
  closeBtn.addEventListener('click', close)

  function open(alert: Alert) {
    const fill = CATEGORY_COLOR[alert.triage]
    const ink = CATEGORY_TEXT_ON_FILL[alert.triage]
    const span = Math.max(1, Math.round(alert.lastMjd - alert.firstMjd))

    body.innerHTML = `
      <span class="badge" style="background:${fill};color:${ink}">${alert.triage}</span>
      <p class="oid">${alert.oid}</p>
      <h2 class="panel-title">${alert.classLabel}</h2>
      <dl class="stat-grid">
        <div class="stat"><dt>Right ascension</dt><dd>${formatRa(alert.ra)}</dd></div>
        <div class="stat"><dt>Declination</dt><dd>${formatDec(alert.dec)}</dd></div>
        <div class="stat"><dt>Confidence</dt><dd>${(alert.probability * 100).toFixed(0)}%</dd></div>
        <div class="stat"><dt>Detections</dt><dd>${alert.ndet.toLocaleString()}</dd></div>
        <div class="stat"><dt>First seen</dt><dd>${formatMjdDate(alert.firstMjd)}</dd></div>
        <div class="stat"><dt>Last seen</dt><dd>${daysAgo(alert.lastMjd) <= 1 ? 'today' : daysAgo(alert.lastMjd) + 'd ago'}</dd></div>
      </dl>
      <div class="chart-label">
        <span>Lightcurve · ${span}d baseline</span>
        <span class="band-key"><span><i style="background:var(--band-g)"></i>g</span><span><i style="background:var(--band-r)"></i>r</span></span>
      </div>
      <div class="chart-wrap"><canvas></canvas></div>
      <p class="panel-note">${CATEGORY_BLURB[alert.triage]} Classified by ALeRCE's <code>lc_classifier</code> as <code>${alert.class}</code>.</p>
    `
    root.hidden = false
    const canvas = body.querySelector('canvas') as HTMLCanvasElement
    // Defer to next frame so layout (and clientWidth) is settled post-transition.
    requestAnimationFrame(() => drawLightcurve(canvas, alert.lightcurve))
  }

  return { open, close }
}
