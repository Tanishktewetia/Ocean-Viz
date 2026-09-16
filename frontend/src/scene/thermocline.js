// ===========================================================================
// THERMOCLINE DEPTH — OPERATIONAL_LAYER_SPEC.md §4.
//
// The depth of maximum |dT/dz| in each column: where the water column changes
// temperature fastest, the boundary fish aggregate along and the clearest single
// measure of how stratified the column is.
//
// NO NEW DATA. Same bytes as everything else: `dataset.rg8`, gated on the true
// validity channel, read down to the first invalid level.
//
// THE WINDOW, CHOSEN BY MEASUREMENT. Near the surface GLORYS levels are ~1 m
// apart and one 8-bit code on the thetao clamp is 0.098 °C, so a single code
// step between adjacent levels reads as 0.098 °C/m — as steep as a real Bay of
// Bengal thermocline. The gradient is therefore taken from each level to the
// first level at least WINDOW_M below it. backend/verify_thermocline.py ran the
// identical algorithm on float64 and on the 8-bit values, for several windows:
//
//     window   within 5 m of float64    mean |dz|   (bengal, 2026-06-11)
//      0 m          94.7%                 4.3 m
//     10 m          97.3%                 2.2 m
//     20 m          98.5%                 1.1 m    (but the peak shifts ~5 m deeper)
//
// 10 m keeps the answer close to float64 without the wider window smearing the
// peak. The feared noise problem turned out milder than expected: shallow picks
// (<15 m) occur as often in the float data as in the 8-bit data — they are real
// shelf maxima, not quantisation.
//
// The peak depth is refined with a parabola through the maximum and its two
// neighbours, so the surface moves smoothly between levels instead of stepping
// between window midpoints. Columns whose strongest gradient is under WEAK are
// left empty: a well-mixed column has no thermocline, and a sheet drawn through
// it would invent one.
// ===========================================================================

export const WINDOW_M = 10
export const WEAK = 0.02          // °C/m
export const GRAD_MAX = 0.3       // °C/m at the top of the colour ramp (measured max 0.25-0.36)

export function thermoclineAvailable(dataset) {
  return dataset?.meta?.volume?.variable === 'thetao'
}

/**
 * @returns {{ W, D, depth: Float32Array, grad: Float32Array,
 *             floorLimited: Uint8Array, stats, ms }}
 *   depth NaN where there is no clear thermocline (or no water);
 *   grad  NaN over land, the column's strongest |dT/dz| elsewhere
 */
export function computeThermocline(dataset) {
  const t0 = performance.now()
  const v = dataset.meta.volume
  const { W, H, D, levelsReal: HR, depthLevels, valueMin, valueMax } = v
  const rg8 = dataset.rg8
  const span = valueMax - valueMin

  const depth = new Float32Array(W * D).fill(NaN)
  const grad = new Float32Array(W * D).fill(NaN)
  const floorLimited = new Uint8Array(W * D)
  const t = new Float64Array(HR)
  const z = new Float64Array(HR)
  const gs = new Float64Array(HR)
  const ds = new Float64Array(HR)

  let columns = 0, weak = 0, floor = 0

  for (let k = 0; k < D; k++) {
    for (let i = 0; i < W; i++) {
      let n = 0
      for (let j = 0; j < HR; j++) {
        const o = ((k * H + j) * W + i) * 2
        if (rg8[o + 1] < 128) break
        t[n] = valueMin + (rg8[o] / 255) * span
        z[n] = depthLevels[j]
        n++
      }
      if (n < 3) continue
      const idx = k * W + i

      // gradient from each level to the first level >= WINDOW_M below it
      let m = 0
      for (let j = 0; j < n - 1; j++) {
        let kk = j + 1
        while (kk < n - 1 && z[kk] - z[j] < WINDOW_M) kk++
        if (z[kk] - z[j] < WINDOW_M) break
        gs[m] = Math.abs(t[j] - t[kk]) / (z[kk] - z[j])
        ds[m] = 0.5 * (z[j] + z[kk])
        m++
      }
      if (m === 0) continue

      let best = 0
      for (let q = 1; q < m; q++) if (gs[q] > gs[best]) best = q
      const g = gs[best]
      grad[idx] = g
      if (g < WEAK) { weak++; continue }

      let d = ds[best]
      if (best > 0 && best < m - 1) {
        const x0 = ds[best - 1], x1 = ds[best], x2 = ds[best + 1]
        const y0 = gs[best - 1], y1 = gs[best], y2 = gs[best + 1]
        const den = (x0 - x1) * (x0 - x2) * (x1 - x2)
        if (Math.abs(den) > 1e-12) {
          const a = (x2 * (y1 - y0) + x1 * (y0 - y2) + x0 * (y2 - y1)) / den
          const b = (x2 * x2 * (y0 - y1) + x1 * x1 * (y2 - y0) + x0 * x0 * (y1 - y2)) / den
          if (a < 0) d = Math.min(x2, Math.max(x0, -b / (2 * a)))
        }
      }
      depth[idx] = d
      columns++
      // The strongest gradient sits in the deepest window the column has: on
      // the shelf that can be the seafloor cutting the real thermocline off.
      if (best === m - 1) { floorLimited[idx] = 1; floor++ }
    }
  }

  let dMin = Infinity, dMax = -Infinity, gMin = Infinity, gMax = -Infinity
  for (let q = 0; q < W * D; q++) {
    if (Number.isFinite(depth[q])) {
      dMin = Math.min(dMin, depth[q]); dMax = Math.max(dMax, depth[q])
      gMin = Math.min(gMin, grad[q])
    }
    if (Number.isFinite(grad[q])) gMax = Math.max(gMax, grad[q])
  }

  return {
    W, D, depth, grad, floorLimited,
    stats: {
      columns, weak, floorLimited: floor,
      depthMin: Number.isFinite(dMin) ? dMin : null, depthMax: Number.isFinite(dMax) ? dMax : null,
      gradMin: Number.isFinite(gMin) ? gMin : null, gradMax: Number.isFinite(gMax) ? gMax : null,
    },
    ms: performance.now() - t0,
  }
}

/** Bilinear read at lon/lat; null when any corner has no thermocline. */
export function sampleThermocline(tc, map, lon, lat) {
  if (!tc) return null
  const { W, D, depth, grad, floorLimited } = tc
  const u = (map.lonToX(lon) / map.spanX + 0.5) * (W - 1)
  const w = (map.latToZ(lat) / map.spanZ + 0.5) * (D - 1)
  if (!(u >= 0 && u <= W - 1 && w >= 0 && w <= D - 1)) return null
  const i0 = Math.min(W - 2, Math.floor(u)), tx = u - i0
  const k0 = Math.min(D - 2, Math.floor(w)), tz = w - k0
  const n = [k0 * W + i0, k0 * W + i0 + 1, (k0 + 1) * W + i0, (k0 + 1) * W + i0 + 1]
  const wt = [(1 - tx) * (1 - tz), tx * (1 - tz), (1 - tx) * tz, tx * tz]
  let d = 0, g = 0, floor = false
  for (let c = 0; c < 4; c++) {
    if (!Number.isFinite(depth[n[c]])) return null
    d += depth[n[c]] * wt[c]
    g += grad[n[c]] * wt[c]
    if (floorLimited[n[c]]) floor = true
  }
  return { depth: d, grad: g, floorLimited: floor }
}
