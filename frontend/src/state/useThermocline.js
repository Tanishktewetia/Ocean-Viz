import { useMemo } from 'react'
import { computeThermocline, thermoclineAvailable } from '../scene/thermocline.js'

// One computation per tile, keyed on the dataset object — the same pattern as
// useHeatPotential, for the same reasons: the sheet, the cursor and the stat
// card read one result, and it dies with the bytes it describes.
const CACHE = new WeakMap()

export function thermoclineFor(dataset) {
  if (!dataset || !thermoclineAvailable(dataset)) return null
  let t = CACHE.get(dataset)
  if (!t) {
    t = computeThermocline(dataset)
    CACHE.set(dataset, t)
    if (import.meta.env.DEV) window.__oceanThermo = t
  }
  return t
}

export function useThermocline(dataset) {
  return useMemo(() => thermoclineFor(dataset), [dataset])
}
