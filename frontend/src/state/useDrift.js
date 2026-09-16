import { useEffect, useMemo } from 'react'
import { useVisualizationState } from './useVisualizationState.js'
import { useCurrentsState } from '../currents/useCurrentsState.js'
import { computeDrift, levelForDepth } from '../currents/drift.js'

// The drift reads the currents store's frames, loading them itself when the
// currents layer is off — the drift needs the field, not the streamlines drawn
// over it. One result per (frames, seed, level, horizon), shared by the path in
// the scene, the panel and the footer.
let last = { key: null, frames: null, value: null }

export function useDrift(dataset) {
  const show = useVisualizationState((s) => s.showDrift)
  const selected = useVisualizationState((s) => s.selected)
  const hours = useVisualizationState((s) => s.driftHours)
  const atPin = useVisualizationState((s) => s.driftAtPinDepth)
  const data = useCurrentsState((s) => s.data)
  const dataKey = useCurrentsState((s) => s.dataKey)
  const load = useCurrentsState((s) => s.load)
  const region = dataset.meta.region
  const date = dataset.meta.date
  const tileKey = `${region}|${date}`

  useEffect(() => {
    if (show && dataKey !== tileKey) load(region, date)
  }, [show, dataKey, tileKey, region, date, load])

  return useMemo(() => {
    if (!show) return { status: 'off' }
    if (dataKey !== tileKey || data.status === 'loading' || data.status === 'idle') return { status: 'loading' }
    if (data.status === 'error') return { status: 'error', error: data.error }
    if (!selected) return { status: 'no-seed' }
    const { meta, frames } = data
    const want = atPin ? selected.depthM : 0
    const level = atPin ? levelForDepth(meta, want) : 0
    const tooDeep = atPin && want > meta.depthLevels[meta.depthLevels.length - 1] + 1
    const key = `${selected.lat}|${selected.lon}|${level}|${hours}`
    if (last.key !== key || last.frames !== frames) {
      last = { key, frames, value: computeDrift(frames, meta, selected, level, hours) }
      if (import.meta.env.DEV) window.__oceanDrift = last.value
    }
    return { status: 'ready', drift: last.value, seed: selected, tooDeep, meta }
  }, [show, data, dataKey, tileKey, selected, hours, atPin])
}
