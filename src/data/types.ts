export type TriageCategory = 'Supernova' | 'Variable star' | 'Active galaxy' | 'Other'
export type TopClass = 'Transient' | 'Periodic' | 'Stochastic'
export type Band = 'g' | 'r' | 'i' | '?'

export interface LightcurvePoint {
  mjd: number
  mag: number
  err: number
  band: Band
}

export interface Alert {
  oid: string
  ra: number
  dec: number
  class: string
  classLabel: string
  top: TopClass
  triage: TriageCategory
  probability: number
  firstMjd: number
  lastMjd: number
  ndet: number
  lightcurve: LightcurvePoint[]
}

export interface Snapshot {
  generatedAt: string
  source: string
  query: string
  note: string
  count: number
  alerts: Alert[]
}
