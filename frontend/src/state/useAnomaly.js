import { useMemo } from 'react'
import { computeAnomaly } from '../scene/anomaly.js'

// One reference per tile, keyed on the dataset object — the pattern the heat
// and thermocline layers use. Unlike those, anomaly works on either variable:
// the reference is simply the mean of whatever field is loaded.
const CACHE = new WeakMap()

export function anomalyFor(dataset) {
  if (!dataset) return null
  let a = CACHE.get(dataset)
  if (!a) {
    a = computeAnomaly(dataset)
    CACHE.set(dataset, a)
    if (import.meta.env.DEV) window.__oceanAnomaly = a
  }
  return a
}

export function useAnomaly(dataset) {
  return useMemo(() => anomalyFor(dataset), [dataset])
}
