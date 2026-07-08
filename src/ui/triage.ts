import type { Alert, TriageCategory } from '../data/types'
import { CATEGORY_BLURB, CATEGORY_COLOR, CATEGORY_ORDER } from '../data/taxonomy'
import { formatMjdDate } from '../scene/coords'
import { drawLightcurve } from './lightcurve'

export interface TriageHandle {
  open(): void
}

export interface TriageOptions {
  root: HTMLElement
  alerts: Alert[]
  onFocus: (alert: Alert) => void
}

function shuffled<T>(arr: T[]): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function initTriage(opts: TriageOptions): TriageHandle {
  const { root, alerts, onFocus } = opts
  let pool = shuffled(alerts)
  let cursor = 0
  let correct = 0
  let total = 0
  let current: Alert | null = null

  function nextAlert(): Alert {
    if (cursor >= pool.length) {
      pool = shuffled(alerts)
      cursor = 0
    }
    return pool[cursor++]
  }

  function scoreLine(): string {
    return total > 0
      ? `Score <b>${correct}</b> / ${total} &middot; ${Math.round((correct / total) * 100)}%`
      : 'Guess the broker\'s classification from the lightcurve alone.'
  }

  function answer(pick: TriageCategory, btn: HTMLButtonElement, optionsWrap: HTMLElement) {
    if (!current) return
    total += 1
    const isRight = pick === current.triage
    if (isRight) correct += 1

    for (const child of Array.from(optionsWrap.children) as HTMLButtonElement[]) {
      child.disabled = true
      if (child.dataset.category === current.triage) child.classList.add('is-correct')
    }
    if (!isRight) btn.classList.add('is-wrong')

    const resultEl = root.querySelector('#triage-result') as HTMLElement
    resultEl.innerHTML = `
      <div class="triage-reveal">
        ${isRight ? 'Correct.' : 'Not quite.'} ALeRCE's broker classified this as
        <strong>${current.classLabel}</strong> (<code>${current.class}</code>) at
        ${(current.probability * 100).toFixed(0)}% confidence. ${CATEGORY_BLURB[current.triage]}
      </div>
      <button class="btn triage-next" type="button">Next alert &rarr;</button>
    `
    resultEl.querySelector('.triage-next')?.addEventListener('click', open)
    ;(root.querySelector('.triage-score') as HTMLElement).innerHTML = scoreLine()
  }

  function render() {
    if (!current) return
    const span = Math.max(1, Math.round(current.lastMjd - current.firstMjd))
    root.innerHTML = `
      <div class="triage-card">
        <div class="triage-head">
          <h2>Triage this alert</h2>
          <button class="triage-close" type="button" aria-label="Close triage">&times;</button>
        </div>
        <p class="triage-score">${scoreLine()}</p>
        <div class="triage-meta">
          <span>RA ${current.ra.toFixed(2)}&deg;</span>
          <span>Dec ${current.dec >= 0 ? '+' : ''}${current.dec.toFixed(2)}&deg;</span>
          <span>${span}d baseline</span>
          <span>${current.ndet} det.</span>
        </div>
        <div class="chart-wrap"><canvas></canvas></div>
        <p class="panel-note">Real ALeRCE broker alert <code>${current.oid}</code>, first seen ${formatMjdDate(current.firstMjd)}. What is it?</p>
        <div class="triage-options" id="triage-options"></div>
        <div id="triage-result"></div>
      </div>
    `
    const canvas = root.querySelector('canvas') as HTMLCanvasElement
    requestAnimationFrame(() => drawLightcurve(canvas, current!.lightcurve))

    root.querySelector('.triage-close')?.addEventListener('click', () => {
      root.hidden = true
    })

    const optionsWrap = root.querySelector('#triage-options') as HTMLElement
    for (const category of CATEGORY_ORDER) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'triage-option'
      btn.dataset.category = category
      btn.innerHTML = `<span class="legend-dot" style="background:${CATEGORY_COLOR[category]}"></span>${category}`
      btn.addEventListener('click', () => answer(category, btn, optionsWrap))
      optionsWrap.appendChild(btn)
    }
  }

  function open() {
    current = nextAlert()
    root.hidden = false
    render()
    onFocus(current)
  }

  return { open }
}
