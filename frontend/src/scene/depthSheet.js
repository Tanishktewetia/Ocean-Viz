import * as THREE from 'three'
import { blockLayout } from './blockLayout.js'
import { ruggedChunk, chunkSeed } from './chunkGeometry.js'
import { makeInsideShell } from './marchingCubes.js'
import { marchingSquares } from './contourLines.js'

// ===========================================================================
// A warped sheet at a per-column depth — the one mesh behind every "surface
// inside the block" the operational layer draws: D26 (the 26 °C isotherm), the
// thermocline, and whatever depth field comes next.
//
// Extracted from HeatPotential.jsx when the thermocline became its second user,
// so the two cannot drift: same grid (the volume's own W x D — one vertex per
// data column, nothing interpolated sideways), same clipping (the west cut and
// the torn shell's silhouette), same rule that a quad with any unusable corner
// is dropped rather than stitched. The technique itself is BathymetryTerrain's:
// a plane grid with per-vertex Y from a per-(lon,lat) field, scaled about y=0 so
// vertical exaggeration is a group transform, not a rebuild.
// ===========================================================================

/**
 * Point-in-shell test for the block as it is currently cut, built at `exag`.
 * The block's own shell is rebuilt with DioramaBlock's exact arguments purely to
 * read its perimeter rings; its Y is mesh-local, so the rings are lifted.
 */
export function shellInsideTest(dataset, exag, depthClip, westCut) {
  const B = blockLayout(dataset, exag, depthClip, westCut)
  const tileKey = `${dataset.meta.region}|${dataset.meta.date}|${dataset.meta.volume.variable}`
  const shellGeom = ruggedChunk(
    B.spanX, B.spanZ, B.wallTop - B.centerY, B.geomBot - B.centerY,
    chunkSeed(tileKey), B.westCut,
  )
  const r = shellGeom.userData.rings
  const lift = (ring) => ring.map((q) => [q[0], q[1] + B.centerY, q[2]])
  const inside = makeInsideShell({ top: lift(r.top), bot: lift(r.bot) }, B.wallTop, B.geomBot)
  shellGeom.dispose()
  return { B, inside }
}

/**
 * @param depth   Float32Array W*D, metres; NaN = no sheet in that column
 * @param value   Float32Array W*D, the coloured quantity; NaN = unusable vertex
 * @param color   (value, THREE.Color) => void, writing an sRGB-managed colour
 * @param flat    true: every vertex at depth 0 (a surface field, not a sheet)
 */
export function depthSheetGeometry({ W, D, spanX, spanZ, yOf, inside, xWest, flat, depth, value, color }) {
  const pos = new Float32Array(W * D * 3)
  const col = new Float32Array(W * D * 3)
  const ok = new Uint8Array(W * D)
  const c = new THREE.Color()

  for (let k = 0; k < D; k++) {
    for (let i = 0; i < W; i++) {
      const n = k * W + i
      const x = (i / (W - 1) - 0.5) * spanX
      const z = (k / (D - 1) - 0.5) * spanZ
      const dv = depth[n]
      const tv = value[n]
      const y = flat || !Number.isFinite(dv) ? 0 : yOf(dv)
      pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z

      // Usable: carries a value, survives the west cut, inside the torn
      // silhouette — and, for a warped sheet, has a depth to sit at. A sheet
      // drawn at 0 m where there is no depth would claim one.
      ok[n] = Number.isFinite(tv) && (flat || Number.isFinite(dv))
        && x >= xWest - 1e-6 && inside(x, y, z) ? 1 : 0

      color(Number.isFinite(tv) ? tv : 0, c)
      col[n * 3] = c.r; col[n * 3 + 1] = c.g; col[n * 3 + 2] = c.b
    }
  }

  const idx = []
  for (let k = 0; k < D - 1; k++) {
    for (let i = 0; i < W - 1; i++) {
      const a = k * W + i, b = a + 1, cc = a + W + 1, d = a + W
      if (!(ok[a] && ok[b] && ok[cc] && ok[d])) continue
      idx.push(a, d, b, b, d, cc)          // wound +Y up
    }
  }
  if (!idx.length) return null

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  g.userData.triangles = idx.length / 3
  return g
}

/** A threshold contour of `field`, laid ON the sheet (or at depth 0 if flat). */
export function depthContourGeometry({ W, D, spanX, spanZ, yOf, inside, xWest, flat, depth, field, level }) {
  const segs = marchingSquares(field, W, D, level)
  if (!segs.length) return null

  // bilinear read of the sheet's own height, so the line lies on the surface
  const heightAt = (fi, fk) => {
    if (flat) return 0
    const i0 = Math.min(W - 2, Math.floor(fi)), tx = fi - i0
    const k0 = Math.min(D - 2, Math.floor(fk)), tz = fk - k0
    const n = [k0 * W + i0, k0 * W + i0 + 1, (k0 + 1) * W + i0, (k0 + 1) * W + i0 + 1]
    const wt = [(1 - tx) * (1 - tz), tx * (1 - tz), (1 - tx) * tz, tx * tz]
    let acc = 0
    for (let q = 0; q < 4; q++) {
      const dv = depth[n[q]]
      if (!Number.isFinite(dv)) return null   // the line stops where the sheet does
      acc += dv * wt[q]
    }
    return yOf(acc)
  }

  const pos = []
  for (let s = 0; s < segs.length; s += 4) {
    const x0 = (segs[s] / (W - 1) - 0.5) * spanX
    const z0 = (segs[s + 1] / (D - 1) - 0.5) * spanZ
    const x1 = (segs[s + 2] / (W - 1) - 0.5) * spanX
    const z1 = (segs[s + 3] / (D - 1) - 0.5) * spanZ
    if (x0 < xWest - 1e-6 || x1 < xWest - 1e-6) continue
    const y0 = heightAt(segs[s], segs[s + 1])
    const y1 = heightAt(segs[s + 2], segs[s + 3])
    if (y0 === null || y1 === null) continue
    if (!inside(x0, y0, z0) || !inside(x1, y1, z1)) continue
    pos.push(x0, y0, z0, x1, y1, z1)
  }
  if (!pos.length) return null

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeBoundingSphere()
  g.userData.segments = pos.length / 6
  return g
}

/** Colour writer for a quantity on a fixed domain, through the shared palette. */
export function paletteColor(paletteRGB, paletteId, max) {
  return (v, c) => {
    const [r, g, b] = paletteRGB(paletteId, v / max)
    // through sRGB, exactly as the isosurface's THREE.Color(css) does, or the
    // same byte would render as two different colours on two layers
    c.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace)
  }
}
