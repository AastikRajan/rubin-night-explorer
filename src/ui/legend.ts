import type { Alert, TriageCategory } from '../data/types'
import { CATEGORY_COLOR, CATEGORY_ORDER } from '../data/taxonomy'

export interface LegendHandle {
  activeCategories(): Set<TriageCategory>
}

export function initLegend(
  root: HTMLElement,
  alerts: Alert[],
  onChange: (active: Set<TriageCategory>) => void,
): LegendHandle {
  const counts = new Map<TriageCategory, number>()
  for (const c of CATEGORY_ORDER) counts.set(c, 0)
  for (const a of alerts) counts.set(a.triage, (counts.get(a.triage) ?? 0) + 1)

  const active = new Set<TriageCategory>(CATEGORY_ORDER)

  root.innerHTML = ''
  const buttons = new Map<TriageCategory, HTMLButtonElement>()

  for (const category of CATEGORY_ORDER) {
    const li = document.createElement('li')
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'legend-item'
    btn.setAttribute('aria-pressed', 'true')
    btn.innerHTML = `
      <span class="legend-dot" style="background:${CATEGORY_COLOR[category]};color:${CATEGORY_COLOR[category]}"></span>
      <span>${category}</span>
      <span class="legend-count">${counts.get(category) ?? 0}</span>
    `
    btn.addEventListener('click', () => {
      if (active.has(category)) {
        if (active.size === 1) return // keep at least one category visible
        active.delete(category)
      } else {
        active.add(category)
      }
      btn.classList.toggle('is-dimmed', !active.has(category))
      btn.setAttribute('aria-pressed', String(active.has(category)))
      onChange(new Set(active))
    })
    buttons.set(category, btn)
    li.appendChild(btn)
    root.appendChild(li)
  }

  return {
    activeCategories: () => new Set(active),
  }
}
