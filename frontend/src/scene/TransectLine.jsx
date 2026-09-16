import { Html, Line } from '@react-three/drei'
import { useVisualizationState } from '../state/useVisualizationState.js'
import { blockLayout } from './blockLayout.js'
import { westStops, westCutForIndex } from './sliceStops.js'

const INK = '#ffc46b'
const LIFT = 0.35          // world units above the top face, clear of z-fighting

// The drawn section A -> B, traced on the block's top face (the surface, or the
// horizontal section once sliced), so the line in the scene and the Transect
// panel's distance axis describe the same stations. While the second end is
// still to be placed, a dashed rubber band follows the cursor.
export default function TransectLine({ dataset }) {
  const transect = useVisualizationState((s) => s.transect)
  const a = useVisualizationState((s) => s.transectA)
  const drawing = useVisualizationState((s) => s.drawTransect)
  const hover = useVisualizationState((s) => (s.drawTransect && s.transectA ? s.hover : null))
  const vertExag = useVisualizationState((s) => s.vertExag)
  const depthClip = useVisualizationState((s) => s.depthClip)
  const westIndex = useVisualizationState((s) => s.westIndex)

  const ends = transect ? [transect.a, transect.b] : a && hover ? [a, hover] : a ? [a, a] : null
  if (!ends) return null

  const { map } = dataset
  const westCut = westCutForIndex(dataset, westStops(dataset), westIndex)
  const L = blockLayout(dataset, vertExag, depthClip, westCut)
  const y = L.wallTop + LIFT
  const P = ends.map((e) => [map.lonToX(e.lon), y, map.latToZ(e.lat)])

  // the part of the line west of a west cut would float over removed water
  let [p0, p1] = P
  const clipWest = (from, to) => {
    if (from[0] >= L.xWest) return from
    const t = (L.xWest - from[0]) / (to[0] - from[0])
    return [L.xWest, y, from[2] + t * (to[2] - from[2])]
  }
  const hidden = p0[0] < L.xWest && p1[0] < L.xWest
  if (!hidden) { const q0 = clipWest(p0, p1); p1 = clipWest(p1, p0); p0 = q0 }

  const done = !!transect
  const label = (pos, text) => pos[0] >= L.xWest && (
    <Html position={pos} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <span className="transect-end">{text}</span>
    </Html>
  )

  return (
    <group name="transect-line">
      {!hidden && (
        <Line
          points={[p0, p1]} color={INK} lineWidth={done ? 2.4 : 1.6}
          dashed={!done} dashSize={3} gapSize={2}
          transparent opacity={drawing && !done ? 0.8 : 0.95}
        />
      )}
      {label(P[0], 'A')}
      {(done || hover) && label(P[1], 'B')}
    </group>
  )
}
