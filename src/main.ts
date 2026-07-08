import './style.css'
import type { Snapshot } from './data/types'
import { createGlobe } from './scene/globe'
import { initLegend } from './ui/legend'
import { initPanel } from './ui/panel'
import { initTriage } from './ui/triage'

async function main() {
  const canvas = document.getElementById('sky') as HTMLCanvasElement
  const uiRoot = document.getElementById('ui') as HTMLElement

  let snapshot: Snapshot
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/alerts.json`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    snapshot = await res.json()
  } catch (err) {
    uiRoot.innerHTML = `<p style="padding:24px;font-family:sans-serif;color:#edf0f7">
      Could not load the alert snapshot (${(err as Error).message}). Reload to try again.
    </p>`
    return
  }

  const { alerts } = snapshot

  // Instrument-strip readout
  document.getElementById('readout-count')!.textContent = String(snapshot.count)
  document.getElementById('readout-date')!.textContent = snapshot.generatedAt.slice(0, 10)

  // About footnote — every value here is the real, verified snapshot metadata.
  const aboutToggle = document.getElementById('about-toggle') as HTMLButtonElement
  const aboutBody = document.getElementById('about-body') as HTMLElement
  aboutBody.innerHTML = `
    <p><strong>${snapshot.count} real alerts</strong>, refreshed ${snapshot.generatedAt}.</p>
    <p>Source: ${snapshot.source}</p>
    <p>Query: ${snapshot.query}</p>
    <p>${snapshot.note}</p>
  `
  aboutToggle.addEventListener('click', () => {
    const isOpen = !aboutBody.hidden
    aboutBody.hidden = isOpen
    aboutToggle.setAttribute('aria-expanded', String(!isOpen))
  })

  // Detail panel
  const panel = initPanel(
    document.getElementById('panel') as HTMLElement,
    document.getElementById('panel-body') as HTMLElement,
    document.getElementById('panel-close') as HTMLElement,
  )

  // Globe
  const globe = createGlobe({
    canvas,
    alerts,
    onHover: () => {},
    onSelect: (alert) => panel.open(alert),
  })

  // Legend doubles as a category filter
  initLegend(document.getElementById('legend') as HTMLElement, alerts, (active) => {
    globe.setVisibleCategories(active)
  })

  // Triage mini-game
  const triageRoot = document.getElementById('triage') as HTMLElement
  const triage = initTriage({
    root: triageRoot,
    alerts,
    onFocus: (alert) => {
      panel.close()
      globe.focusAlert(alert)
      globe.selectAlert(alert)
    },
  })
  document.getElementById('triage-launch')!.addEventListener('click', () => {
    panel.close()
    triage.open()
  })

  // Fade the orbit hint after the first interaction
  const hint = document.getElementById('hint') as HTMLElement
  canvas.addEventListener('pointerdown', () => hint.classList.add('is-hidden'), { once: true })
}

main()
