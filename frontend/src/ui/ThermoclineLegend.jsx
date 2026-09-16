import { useVisualizationState } from '../state/useVisualizationState.js'
import { useThermocline } from '../state/useThermocline.js'
import { GRAD_MAX } from '../scene/thermocline.js'
import { paletteCSS } from '../scene/colorScale.js'

// Scale and provenance for the thermocline sheet, in the same chip stack and
// idiom as the cyclone layer's. Height is depth, so the only thing a legend has
// to explain is the colour: how sharp the gradient is, on a fixed domain.
export default function ThermoclineLegend({ dataset }) {
  const show = useVisualizationState((s) => s.showThermocline)
  const paletteId = useVisualizationState((s) => s.palette)
  const tc = useThermocline(dataset)
  if (!show || !tc) return null
  return (
    <div className="heat-chip">
      <div className="hc-head">
        DERIVED
        <em>thermocline · sheet depth = max |dT/dz|</em>
      </div>
      <div className="hc-bar" style={{ background: paletteCSS(paletteId, 'to right') }} />
      <div className="hc-scale">
        <span>0</span>
        <span>sharpness</span>
        <span>{GRAD_MAX} °C/m</span>
      </div>
    </div>
  )
}
