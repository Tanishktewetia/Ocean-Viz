import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, Line } from '@react-three/drei'
import { useVisualizationState } from '../state/useVisualizationState.js'
import { useDrift } from '../state/useDrift.js'
import { blockLayout } from '../scene/blockLayout.js'
import { DT } from './drift.js'

// The drift path in the scene: the seeded trajectory, its seed-sensitivity
// members faint around it, day markers along it, and the stop point.
//
// Colour: near-white. Violet is the streamlines, cyan the cursor, amber the pin
// and the drawn transect, and the ramp owns blue-to-red — a drift drawn in any
// of those would read as one of them.
//
// Depth: a drift within NEAR_TOP_M of the top face lies ON it. The depth axis is
// a power curve, steepest at the surface, so 0.49 m is already 1.15 world units
// under the face at 8x — drawn at its true Y the surface drift was hidden by
// the very face it describes. A deeper drift is drawn at its true depth in two
// passes: solid where exposed, plus a faint untested pass so the buried part
// shows through the block. (The streamlines' GreaterDepth ghost draws nothing
// with the fat-line material, measured, so this is the one that renders.)
const INK = '#f3f6fb'
const REVEAL_MS = 1400
const LIFT = 0.35
const NEAR_TOP_M = 10
const LABEL_GAP = 14      // world units between day labels

export default function DriftPath({ dataset }) {
  const res = useDrift(dataset)
  const vertExag = useVisualizationState((s) => s.vertExag)
  const depthClip = useVisualizationState((s) => s.depthClip)
  const mainRef = useRef(), ghostRef = useRef()
  const memberRefs = useRef([])
  const anim = useRef({ t0: 0, n: 0 })
  const markers = useRef([])

  const drift = res.status === 'ready' ? res.drift : null
  const L = blockLayout(dataset, vertExag, depthClip)
  const { map } = dataset

  const geo = useMemo(() => {
    if (!drift) return null
    const trueY = L.yOfDepthM(drift.depthM)
    const onTop = drift.depthM <= L.clipDepthM + NEAR_TOP_M
    const y = onTop ? Math.max(trueY, L.wallTop) + LIFT : trueY
    const pts = (path) => path.map(([la, lo]) => [map.lonToX(lo), y, map.latToZ(la)])
    const main = pts(drift.path)
    const perDay = Math.round(86400 / DT)
    // Every day gets a tick; only ticks far enough from the last LABELLED
    // point (the release included) get text. A slow week drifts less than a
    // label's width per day at the home framing, and stacked labels hide the
    // very path they annotate.
    const days = []
    let lastLabel = main[0]
    for (let i = perDay; i < main.length; i += perDay) {
      const q = main[i]
      const label = Math.hypot(q[0] - lastLabel[0], q[2] - lastLabel[2]) > LABEL_GAP
      if (label) lastLabel = q
      days.push({ i, p: q, d: i / perDay, label })
    }
    return { y, onTop, main, members: drift.members.map((m) => pts(m.path)), days }
  }, [drift, L.wallTop, vertExag, map])   // eslint-disable-line react-hooks/exhaustive-deps

  // restart the reveal whenever the trajectory itself changes
  useEffect(() => {
    if (!geo) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    anim.current = { t0: performance.now() - (reduce ? REVEAL_MS : 0), n: geo.main.length }
  }, [drift]) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(() => {
    if (!geo) return
    const f = Math.min(1, (performance.now() - anim.current.t0) / REVEAL_MS)
    const e = 1 - (1 - f) ** 3
    const segs = (n) => Math.max(0, Math.round(e * (n - 1)))
    for (const r of [mainRef, ghostRef]) if (r.current) r.current.geometry.instanceCount = segs(geo.main.length)
    memberRefs.current.forEach((r, k) => { if (r) r.geometry.instanceCount = segs(geo.members[k].length) })
    const shown = segs(geo.main.length)
    markers.current.forEach((el) => { if (el) el.style.opacity = +el.dataset.i <= shown ? 1 : 0 })
    if (import.meta.env.DEV) window.__oceanDriftAnim = { f, shown, of: geo.main.length - 1 }
  })

  if (!geo) return null
  const end = geo.main[geo.main.length - 1]
  const single = geo.main.length < 2

  return (
    <group name="drift">
      {geo.members.map((m, k) => m.length > 1 && (
        <Line key={k} ref={(r) => { memberRefs.current[k] = r }} points={m} color={INK}
          lineWidth={1} transparent opacity={0.28} depthWrite={false} />
      ))}
      {!single && !geo.onTop && (
        <Line ref={ghostRef} points={geo.main} color={INK} lineWidth={2}
          transparent opacity={0.55} depthWrite={false} depthTest={false} renderOrder={4} />
      )}
      {!single && (
        <Line ref={mainRef} points={geo.main} color={INK} lineWidth={2.6}
          transparent opacity={0.95} depthWrite={false} renderOrder={3} />
      )}
      <Html position={geo.main[0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <span className="drift-mark seed">0 h</span>
      </Html>
      {geo.days.map(({ i, p, d, label }) => (
        <Html key={i} position={p} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <span className={label ? 'drift-mark' : 'drift-tick'} data-i={i}
            ref={(el) => { markers.current[d - 1] = el }}
            title={`+${d} d`}>
            {label ? `+${d} d` : ''}
          </span>
        </Html>
      ))}
      {drift.stop !== 'horizon' && drift.stop !== 'no-current' && (
        <Html position={end} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <span className="drift-mark stop" data-i={geo.main.length - 1}
            ref={(el) => { markers.current[geo.days.length] = el }}>
            {drift.stop === 'coast' ? 'coast' : 'tile edge'}
          </span>
        </Html>
      )}
    </group>
  )
}
