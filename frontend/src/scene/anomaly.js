// ===========================================================================
// ANOMALY — OPERATIONAL_LAYER_SPEC.md §4.
//
// Value minus the tile's own mean at the same depth. Operations act on what is
// unusual, not on what is warm: a 29 °C patch in a 29 °C sea says nothing, a
// 29 °C patch in a 27 °C sea says a great deal. It is also the fix for bland
// fields — salinity varies by a fraction of a PSU across a tile and renders as
// one colour on its absolute scale; its anomalies are high-contrast by nature.
//
// THE REFERENCE is the spatial mean of the loaded tile at each model level,
// over valid water only (G >= 128). It is the spec's prototype reference; a
// stored climatology would be the operational one, and the UI says which this is.
//
// ONE VERTICAL INTERPOLATION. The shader reads the field at a row coordinate
// from the depth LUT and filters linearly between row centres; the mean is
// interpolated between the SAME two rows with the SAME weight, here and in
// DioramaBlock. A reference that interpolated differently from the data would
// paint a false anomaly between levels.
//
// THE RANGE is symmetric, ±A, with A the 98th percentile of |anomaly| over the
// tile's valid voxels rounded UP to a readable step — so the pale middle is
// exactly zero anomaly, and 2% of voxels at most saturate the ends. Unlike the
// Red–Blue palette in normal mode, whose midpoint is only the middle of the
// displayed range, here the midpoint IS a physical reference: the tile mean.
// ===========================================================================

const LADDER = [1, 2, 2.5, 5, 10]

export function niceUp(x) {
  if (!(x > 0)) return 1
  const e = Math.floor(Math.log10(x))
  const base = Math.pow(10, e)
  for (const m of LADDER) if (m * base >= x - 1e-12) return m * base
  return 10 * base
}

export const MEAN_SLOTS = 64     // uniform array size in the shader

/**
 * @returns {{
 *   meanNorm: Float32Array(H)   per texture row, baked-normalised units (guard = last real)
 *   meanValue: Float64Array(HR) per real level, variable units
 *   count: Uint32Array(HR)      valid voxels per level
 *   p98, A                      variable units
 *   ms
 * }}
 */
export function computeAnomaly(dataset) {
  const t0 = performance.now()
  const v = dataset.meta.volume
  const { W, H, D, levelsReal: HR, valueMin, valueMax } = v
  const rg8 = dataset.rg8
  const span = valueMax - valueMin

  const sum = new Float64Array(HR)
  const count = new Uint32Array(HR)
  for (let k = 0; k < D; k++) {
    for (let j = 0; j < HR; j++) {
      const row = (k * H + j) * W
      for (let i = 0; i < W; i++) {
        const o = (row + i) * 2
        if (rg8[o + 1] < 128) continue
        sum[j] += rg8[o]
        count[j]++
      }
    }
  }

  const meanNorm = new Float32Array(H)
  const meanValue = new Float64Array(HR)
  let last = 0
  for (let j = 0; j < HR; j++) {
    // a level with no water at all (deep levels on a shallow tile) inherits the
    // one above: it is never sampled as valid, and a 0 there would bend the
    // interpolation for the level just above it
    const m = count[j] ? sum[j] / count[j] / 255 : last
    meanNorm[j] = m
    meanValue[j] = valueMin + m * span
    last = m
  }
  for (let j = HR; j < H; j++) meanNorm[j] = last      // the guard row

  // |anomaly| over every valid voxel, for the display range
  let n = 0
  for (let j = 0; j < HR; j++) n += count[j]
  const abs = new Float32Array(n)
  let q = 0
  for (let k = 0; k < D; k++) {
    for (let j = 0; j < HR; j++) {
      const row = (k * H + j) * W
      const m = meanNorm[j] * 255
      for (let i = 0; i < W; i++) {
        const o = (row + i) * 2
        if (rg8[o + 1] < 128) continue
        abs[q++] = Math.abs(rg8[o] - m) / 255 * span
      }
    }
  }
  abs.sort()
  // nearest-rank percentile, the definition the Python reference uses
  const p98 = n ? abs[Math.min(n - 1, Math.ceil(0.98 * n) - 1)] : 0

  return { meanNorm, meanValue, count, p98, A: niceUp(p98), ms: performance.now() - t0 }
}

/**
 * The reference mean at a depth, in variable units, interpolated exactly the
 * way makeSampler() and the shader interpolate the field: depth -> box fraction
 * -> LUT -> row coordinate -> linear between row centres.
 */
export function meanAtDepth(dataset, anom, depthM) {
  const v = dataset.meta.volume
  const lut = v.depthLUT
  const N = lut.length
  const { H, valueMin, valueMax } = v
  const ynorm = Math.min(1, Math.max(0, -dataset.map.depthToY(depthM) / dataset.map.boxDepth))
  const fi = ynorm * (N - 1)
  const l0 = Math.min(N - 1, Math.floor(fi))
  const l1 = Math.min(N - 1, l0 + 1)
  const rc = lut[l0] + (lut[l1] - lut[l0]) * (fi - l0)
  const fr = Math.min(H - 1, Math.max(0, rc * H - 0.5))
  const r0 = Math.min(H - 2, Math.floor(fr))
  const m = anom.meanNorm[r0] + (anom.meanNorm[r0 + 1] - anom.meanNorm[r0]) * (fr - r0)
  return valueMin + m * (valueMax - valueMin)
}
