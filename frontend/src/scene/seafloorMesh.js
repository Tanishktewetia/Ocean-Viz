import * as THREE from 'three'
import { detailNoise, detailAmplitude } from './seafloorDetail.js'

// ===========================================================================
// The seafloor as a SURFACE — the geometry half of the terrain layer.
//
// Until this existed the block had no seafloor surface at all: the floor was a
// line on each cut face, drawn by DioramaBlock's shader from the 512² height
// texture. This builds the surface that line is the edge of.
//
// IT HAS TO AGREE WITH THAT LINE. Where the terrain meets a cut face, a mesh
// that disagreed with the shader's floor by even a few pixels would show as a
// seam exactly where the eye goes. So the heights are not re-derived by some
// nicer method — they reproduce the backend's own recipe step for step
// (adapters/bathymetry.py → build):
//
//   1. seafloor depth in METRES, land dilate-filled the way dilate_fill_2d does
//      it — including np.roll's wrap at the tile edge, because that is what the
//      texture was actually built from
//   2. Catmull-Rom in metres, at the exact positions the height texture's
//      texels sample (linspace over 512, texel centres), NOT in world Y: the
//      depth curve is non-linear, and interpolating after it would put the
//      surface somewhere the texture is not
//   3. then the 0.42 curve, and land (Catmull-Rom of the mask > 0.5) clipped
//      to the surface
//
// What differs is precision, on purpose: the texture is 8-bit (6/255 world
// units a step before exaggeration), this is float. Normals from the float
// surface are smooth; normals from the texture would terrace.
//
// REAL vs SYNTHETIC. Steps 1-3 are the real GLORYS bathymetry at 1/12°. The
// optional roughness is seafloorDetail.js — zero-mean, below the grid spacing,
// tapered off near land — and is carried as a SEPARATE attribute rather than
// baked into position, so the shader can weld it to zero at every cut face and
// the cut-face floor line stays exact.
// ===========================================================================

// ~0.94 world units a quad on a 240-unit tile: ~3.5 vertices per real
// 1/12° sounding, which is more than a Catmull-Rom surface through 73 samples
// can use. 384 was tried first and cost ~55 ms more a frame on the software
// rasteriser for no visible gain — measured as rasterisation, not shading, since
// switching the texture off barely changed it. The shortest synthetic octave
// (7% of its amplitude) sits at the grid spacing; the fragment grain covers it.
export const SEGMENTS = 256

// BathymetryTerrain.jsx's measured value: the smallest amplitude that
// contributes without reading as spikes. World units before exaggeration.
const DETAIL_SCALE = 0.14

// One dilation step of adapters/bathymetry.py::dilate_fill_2d, np.roll included.
function dilateFill(vals, known, W, D, iters = 8) {
  const out = Float64Array.from(vals)
  let k = Uint8Array.from(known)
  for (let it = 0; it < iters; it++) {
    let all = true
    for (let n = 0; n < k.length; n++) if (!k[n]) { all = false; break }
    if (all) break
    const next = Uint8Array.from(k)
    const upd = new Float64Array(out)
    for (let j = 0; j < D; j++) {
      for (let i = 0; i < W; i++) {
        const n = j * W + i
        if (k[n]) continue
        let acc = 0, cnt = 0
        // np.roll wraps: the neighbour of column 0 is column W-1
        const nb = [
          j * W + ((i + 1) % W), j * W + ((i - 1 + W) % W),
          ((j + 1) % D) * W + i, ((j - 1 + D) % D) * W + i,
        ]
        for (const q of nb) if (k[q]) { acc += out[q]; cnt++ }
        if (cnt) { upd[n] = acc / cnt; next[n] = 1 }
      }
    }
    out.set(upd)
    k = next
  }
  let mx = -Infinity
  for (let n = 0; n < k.length; n++) if (k[n] && out[n] > mx) mx = out[n]
  for (let n = 0; n < k.length; n++) if (!k[n]) out[n] = Number.isFinite(mx) ? mx : 0
  return out
}

// Catmull-Rom exactly as catmull_rom_upsample writes it (clamped indices).
function crWeights(t) {
  const t2 = t * t, t3 = t2 * t
  return [
    0.5 * (-t3 + 2 * t2 - t),
    0.5 * (3 * t3 - 5 * t2 + 2),
    0.5 * (-3 * t3 + 4 * t2 + t),
    0.5 * (t3 - t2),
  ]
}
function bicubic(field, W, D, fi, fj) {
  const i1 = Math.min(W - 1, Math.max(0, Math.floor(fi)))
  const j1 = Math.min(D - 1, Math.max(0, Math.floor(fj)))
  const wx = crWeights(fi - i1), wy = crWeights(fj - j1)
  let out = 0
  for (let m = 0; m < 4; m++) {
    const jj = Math.min(D - 1, Math.max(0, j1 - 1 + m))
    let row = 0
    for (let q = 0; q < 4; q++) {
      row += wx[q] * field[jj * W + Math.min(W - 1, Math.max(0, i1 - 1 + q))]
    }
    out += wy[m] * row
  }
  return out
}

/**
 * The per-tile part: positions, normals and the synthetic-detail attribute for
 * the full grid. Expensive (~150k Catmull-Rom + noise samples), so it runs once
 * per tile and once per detail toggle — never per cut.
 *
 * Positions are in world units BEFORE vertical exaggeration; the shader scales.
 */
export function buildSeafloorBase(dataset, { detail = true } = {}) {
  const t0 = performance.now()
  const b = dataset.meta.bathymetry
  const W = b.bathyW, D = b.bathyD
  const N = b.heightN                     // 512 — the texture the shader reads
  const { spanX, spanZ, depthToY, yToDepth, boxDepth } = dataset.map

  // 1. metres, land tracked separately and dilate-filled
  const metres = new Float64Array(W * D)
  const known = new Uint8Array(W * D)
  const land = new Float64Array(W * D)
  for (let n = 0; n < W * D; n++) {
    const y = dataset.bathy[n]
    if (Number.isNaN(y)) { land[n] = 1 } else { metres[n] = yToDepth(y); known[n] = 1 }
  }
  const filled = dilateFill(metres, known, W, D)

  const S = SEGMENTS
  const V = (S + 1) * (S + 1)
  const pos = new Float32Array(V * 3)
  const detailAttr = new Float32Array(V)
  // the heights without detail, for the cut-face agreement check
  const baseY = new Float32Array(V)

  // world u in [0,1] -> the fractional source index the texel at u was built
  // from: huv is clamped to [0.002, 0.998] in the shader, sampled at texel
  // centres, and texel k holds linspace(0, n-1, N)[k]
  const srcIndex = (u, n) => {
    const uc = Math.min(0.998, Math.max(0.002, u))
    const k = Math.min(N - 1, Math.max(0, uc * N - 0.5))
    return (k / (N - 1)) * (n - 1)
  }

  for (let r = 0; r <= S; r++) {
    const w = r / S
    const z = (w - 0.5) * spanZ
    const fj = srcIndex(w, D)
    for (let c = 0; c <= S; c++) {
      const u = c / S
      const x = (u - 0.5) * spanX
      const fi = srcIndex(u, W)
      const n = r * (S + 1) + c

      const landness = bicubic(land, W, D, fi, fj)
      const y = landness > 0.5 ? 0 : depthToY(bicubic(filled, W, D, fi, fj))
      baseY[n] = y
      pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z

      if (detail) {
        const amp = DETAIL_SCALE * detailAmplitude(y, Math.min(1, Math.max(0, landness)))
        detailAttr[n] = amp * detailNoise(x, z)
      }
    }
  }

  // Normals from the surface WITH its detail (so the roughness lights), in
  // pre-exaggeration space. The shader re-slopes them for the live exaggeration.
  const nor = new Float32Array(V * 3)
  const dx = spanX / S, dz = spanZ / S
  const hAt = (r, c) => {
    const rr = Math.min(S, Math.max(0, r)), cc = Math.min(S, Math.max(0, c))
    const n = rr * (S + 1) + cc
    return pos[n * 3 + 1] + detailAttr[n]
  }
  for (let r = 0; r <= S; r++) {
    for (let c = 0; c <= S; c++) {
      const gx = (hAt(r, c + 1) - hAt(r, c - 1)) / (dx * (c > 0 && c < S ? 2 : 1))
      const gz = (hAt(r + 1, c) - hAt(r - 1, c)) / (dz * (r > 0 && r < S ? 2 : 1))
      const len = Math.hypot(gx, 1, gz)
      const n = r * (S + 1) + c
      nor[n * 3] = -gx / len; nor[n * 3 + 1] = 1 / len; nor[n * 3 + 2] = -gz / len
    }
  }

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  g.setAttribute('aDetail', new THREE.BufferAttribute(detailAttr, 1))

  return {
    geometry: g,
    // pristine copies, so the west-cut column snap can always be undone
    orig: { pos: Float32Array.from(pos), nor: Float32Array.from(nor), detail: Float32Array.from(detailAttr) },
    baseY,
    S, spanX, spanZ, boxDepth,
    ms: performance.now() - t0,
  }
}

/**
 * The per-cut part: which quads survive, and the one column that has to land
 * exactly on the west cut plane. Cheap — rebuilds the index and touches at most
 * one column of vertices.
 *
 * WHY SNAP A COLUMN. Dropping every quad west of the cut leaves the terrain
 * stopping up to one quad short of the west cut face — a visible gap right at
 * the face the user just exposed. Moving the boundary column onto the plane,
 * with its height interpolated along the row, makes the surface end exactly
 * where the cut face does.
 *
 * @param inside  makeInsideShell(...) built at BUILD_EXAG, same as the D26 sheet
 * @param exag    the exaggeration `inside` was built at
 */
export function applySeafloorCut(base, { xWest, noCut, inside, exag, hx, hz }) {
  const { geometry: g, orig, S, spanX } = base
  const pos = g.attributes.position.array
  const nor = g.attributes.normal.array
  const det = g.attributes.aDetail.array
  const cols = S + 1

  // undo the previous snap wholesale — one column, cheap to restore everything
  // that could have moved
  if (base.snapped != null) {
    for (let r = 0; r <= S; r++) {
      const n = r * cols + base.snapped
      pos[n * 3] = orig.pos[n * 3]; pos[n * 3 + 1] = orig.pos[n * 3 + 1]
      for (let a = 0; a < 3; a++) nor[n * 3 + a] = orig.nor[n * 3 + a]
      det[n] = orig.detail[n]
    }
    base.snapped = null
  }

  const dx = spanX / S
  let firstCol = 0
  if (!noCut) {
    const xs = xWest + spanX / 2              // distance from the tile's west edge
    const c = Math.min(S - 1, Math.max(0, Math.floor(xs / dx + 1e-6)))
    const f = Math.min(1, Math.max(0, (xs - c * dx) / dx))
    for (let r = 0; r <= S; r++) {
      const a = r * cols + c, b = a + 1
      pos[a * 3] = xWest
      pos[a * 3 + 1] = orig.pos[a * 3 + 1] + (orig.pos[b * 3 + 1] - orig.pos[a * 3 + 1]) * f
      for (let k = 0; k < 3; k++) {
        nor[a * 3 + k] = orig.nor[a * 3 + k] + (orig.nor[b * 3 + k] - orig.nor[a * 3 + k]) * f
      }
      det[a] = orig.detail[a] + (orig.detail[b] - orig.detail[a]) * f
    }
    base.snapped = c
    firstCol = c
  }

  // Inside-shell test, only where the tear can reach: the shell's inward bite is
  // at most ~18% of the short span, along the -X and -Z runs. Test points are
  // pulled a hair inside the box so a vertex lying exactly on a welded, zero-tear
  // stretch of ring is not flipped by floating-point.
  const reach = Math.min(spanX, base.spanZ) * 0.2
  const ok = new Uint8Array(cols * cols)
  const eps = 0.05
  for (let r = 0; r <= S; r++) {
    for (let c = firstCol; c <= S; c++) {
      const n = r * cols + c
      const x = pos[n * 3], z = pos[n * 3 + 2]
      if (x > -hx + reach && z > -hz + reach) { ok[n] = 1; continue }
      const tx = Math.min(hx - eps, Math.max(-hx + eps, x))
      const tz = Math.min(hz - eps, Math.max(-hz + eps, z))
      ok[n] = inside(tx, pos[n * 3 + 1] * exag, tz) ? 1 : 0
    }
  }

  const idx = new Uint32Array(S * S * 6)
  let m = 0
  for (let r = 0; r < S; r++) {
    for (let c = firstCol; c < S; c++) {
      const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1
      if (!(ok[a] && ok[b] && ok[d] && ok[e])) continue
      // Land plateau: clipped to y = 0, where it would lie coplanar with the
      // block's top face and fight it for depth. The block already draws a land
      // column as rock from the top down, so only quads with at least one corner
      // below the surface — the coastal cliff — are kept. Dropped here rather
      // than discarded in the shader, which would cost early depth rejection.
      if (orig.pos[a * 3 + 1] >= -1e-6 && orig.pos[b * 3 + 1] >= -1e-6
        && orig.pos[d * 3 + 1] >= -1e-6 && orig.pos[e * 3 + 1] >= -1e-6) continue
      idx[m++] = a; idx[m++] = d; idx[m++] = b
      idx[m++] = b; idx[m++] = d; idx[m++] = e
    }
  }
  g.setIndex(new THREE.BufferAttribute(idx.subarray(0, m), 1))
  g.attributes.position.needsUpdate = true
  g.attributes.normal.needsUpdate = true
  g.attributes.aDetail.needsUpdate = true
  g.computeBoundingSphere()
  return m / 3
}
