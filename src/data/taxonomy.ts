import type { TriageCategory, Band } from './types'

/**
 * Category palette — validated with the dataviz skill's validate_palette.js
 * against a dark surface (#05070D–#141A2B): lightness band, chroma floor,
 * CVD separation, and contrast all PASS. Fixed order, never cycled.
 */
export const CATEGORY_ORDER: TriageCategory[] = [
  'Supernova',
  'Variable star',
  'Active galaxy',
  'Other',
]

export const CATEGORY_COLOR: Record<TriageCategory, string> = {
  Supernova: '#e0592a',
  'Variable star': '#18a0c0',
  'Active galaxy': '#8b4fdc',
  Other: '#4fa83a',
}

// Text-on-fill picked per fill luminance (white on the violet, ink elsewhere)
// per the dataviz skill's rule for text set inside a colored chip.
export const CATEGORY_TEXT_ON_FILL: Record<TriageCategory, string> = {
  Supernova: '#0a0d16',
  'Variable star': '#0a0d16',
  'Active galaxy': '#f5f7fb',
  Other: '#0a0d16',
}

export const CATEGORY_BLURB: Record<TriageCategory, string> = {
  Supernova: 'A star has exploded — thermonuclear or core-collapse.',
  'Variable star': 'A star that dims and brightens on a rhythm — pulsing, eclipsing, or pulsating.',
  'Active galaxy': "A galaxy's central black hole is feeding — quasar, Seyfert, or blazar.",
  Other: 'A young star still forming, or a white dwarf flaring in a binary system.',
}

// ZTF filter convention: g = green, r = red. i is rare in this snapshot and
// rendered as a neutral tone rather than fighting for a third hue slot.
export const BAND_COLOR: Record<Band, string> = {
  g: '#349461',
  r: '#d9483a',
  i: '#9aa3bd',
  '?': '#9aa3bd',
}

export const BAND_LABEL: Record<Band, string> = {
  g: 'g (green)',
  r: 'r (red)',
  i: 'i (near-IR)',
  '?': 'unknown',
}
