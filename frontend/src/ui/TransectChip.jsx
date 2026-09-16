import { useVisualizationState } from '../state/useVisualizationState.js'
import { sectionLengthKm } from '../charts/sampling.js'

// On-canvas state of the draw-transect tool: which click comes next while
// drawing, the line's length once placed. Clicks otherwise pin a point, so a
// mode that changes what a click does has to say so where the click happens.
export default function TransectChip() {
  const drawing = useVisualizationState((s) => s.drawTransect)
  const a = useVisualizationState((s) => s.transectA)
  const transect = useVisualizationState((s) => s.transect)
  const clearTransect = useVisualizationState((s) => s.clearTransect)
  const setDrawTransect = useVisualizationState((s) => s.setDrawTransect)

  if (!drawing && !transect) return null
  return (
    <div className="transect-chip">
      {drawing ? (
        <>
          DRAW TRANSECT
          <em>{a ? 'click point B' : 'click point A'} · Esc cancels</em>
          <button type="button" onClick={() => setDrawTransect(false)}>CANCEL</button>
        </>
      ) : (
        <>
          TRANSECT A→B
          <em>{sectionLengthKm(transect.a, transect.b).toFixed(0)} km · in the Transect panel</em>
          <button type="button" onClick={clearTransect}>CLEAR</button>
        </>
      )}
    </div>
  )
}
