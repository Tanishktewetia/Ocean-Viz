import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useVisualizationState } from '../state/useVisualizationState.js'
import { useThermocline } from '../state/useThermocline.js'
import { westStops, westCutForIndex } from './sliceStops.js'
import { paletteRGB } from './colorScale.js'
import { shellInsideTest, depthSheetGeometry, paletteColor } from './depthSheet.js'
import { GRAD_MAX } from './thermocline.js'

// The thermocline as a warped sheet inside the block — the same mesh as the D26
// sheet (depthSheet.js), at the depth of the strongest vertical temperature
// gradient instead of the 26 °C isotherm.
//
// Height is the thermocline's depth; colour is how SHARP it is (|dT/dz|, on a
// fixed 0–0.3 °C/m domain through the shared palette), so a crisp, strongly
// stratified column and a smeared one read differently even at the same depth.
// Columns with no clear thermocline are holes, not a sheet at some default.
//
// Two passes for the reason every buried layer has two: a single depth-tested
// pass is invisible inside an opaque block until a slice opens it.

const BUILD_EXAG = 8

export default function ThermoclineSurface({ dataset }) {
  const show = useVisualizationState((s) => s.showThermocline)
  const vertExag = useVisualizationState((s) => s.vertExag)
  const depthClip = useVisualizationState((s) => s.depthClip)
  const westIndex = useVisualizationState((s) => s.westIndex)
  const paletteId = useVisualizationState((s) => s.palette)
  const tc = useThermocline(dataset)
  const prev = useRef(null)

  const westCut = westCutForIndex(dataset, westStops(dataset), westIndex)

  const geometry = useMemo(() => {
    if (!show || !tc) return null
    const { B, inside } = shellInsideTest(dataset, BUILD_EXAG, depthClip, westCut)
    return depthSheetGeometry({
      W: tc.W, D: tc.D, spanX: B.spanX, spanZ: B.spanZ, yOf: B.yOfDepthM,
      inside, xWest: B.xWest, flat: false,
      depth: tc.depth, value: tc.grad,
      color: paletteColor(paletteRGB, paletteId, GRAD_MAX),
    })
  }, [show, tc, dataset, depthClip, westCut, paletteId])

  useEffect(() => {
    if (prev.current && prev.current !== geometry) prev.current.dispose()
    prev.current = geometry
  }, [geometry])
  useEffect(() => () => prev.current?.dispose(), [])
  useEffect(() => {
    if (import.meta.env.DEV) window.__oceanThermoMesh = { geometry, show }
  })

  if (!show || !geometry) return null
  return (
    <group scale={[1, vertExag / BUILD_EXAG, 1]}>
      <mesh geometry={geometry} raycast={() => null}>
        <meshStandardMaterial
          vertexColors transparent opacity={0.42} side={THREE.DoubleSide}
          roughness={0.62} metalness={0.04}
          depthFunc={THREE.GreaterDepth} depthWrite={false}
        />
      </mesh>
      <mesh geometry={geometry} raycast={() => null} renderOrder={1}>
        <meshStandardMaterial
          vertexColors transparent opacity={0.82} side={THREE.DoubleSide}
          roughness={0.5} metalness={0.04} depthWrite={false}
        />
      </mesh>
    </group>
  )
}
