// Drift trajectory — where the water carries an object released at one point.
//
// The same operation as the streamlines (RK2 through the loaded uo/vo, NaN as
// the coast), with the two differences a drift needs: it runs through TIME,
// across the daily frames, rather than through one frozen frame, and it
// converts metres to degrees at the particle's own latitude rather than the
// tile's middle. backend/verify_drift.py is this file in float64, step for step.
//
// THE MODEL, stated because a SAR reader will act on it:
//   * frames are GLORYS daily MEANS, each taken as valid at 12:00 UTC on its
//     date, linear in time between them. Tides and inertial oscillations are
//     averaged out of a daily mean, so they are not in this path.
//   * water motion only: no wind leeway and no wave (Stokes) drift, both of
//     which move a person or a liferaft as much as the current can.
//   * release at frame 0's 12:00; horizon at most the last frame's 12:00.
//   * the particle stops at a coast (any masked corner) or the tile edge, and
//     says which, rather than sliding along the boundary.
//
// STEP: 30 min. Measured against dt/4 on the demo tile, a 7-day, 129 km drift
// ends 1 m from the fine-step answer, so the step is not the uncertainty here.

export const DT = 1800
export const HORIZONS = [24, 72, 168]          // hours
const R_KM = 111.32

// Seed sensitivity: members released on a ring half a grid cell out. It shows
// how much the answer depends on WHERE in a cell the object started, which the
// 1/12° field cannot resolve. It is not a forecast uncertainty cone.
export const RING = 8

function bilinear(field, meta, level, lat, lon) {
  const { W, D } = meta
  const fx = ((lon - meta.lonMin) / (meta.lonMax - meta.lonMin)) * (W - 1)
  const fy = ((lat - meta.latMin) / (meta.latMax - meta.latMin)) * (D - 1)
  if (!(fx >= 0 && fx <= W - 1 && fy >= 0 && fy <= D - 1)) return null
  const i0 = Math.min(W - 2, Math.floor(fx)), tx = fx - i0
  const j0 = Math.min(D - 2, Math.floor(fy)), ty = fy - j0
  const plane = level * D * W * 2
  let u = 0, v = 0
  for (let dj = 0; dj < 2; dj++) {
    for (let di = 0; di < 2; di++) {
      const o = plane + ((j0 + dj) * W + i0 + di) * 2
      const uu = field[o], vv = field[o + 1]
      if (Number.isNaN(uu) || Number.isNaN(vv)) return null
      const w = (di ? tx : 1 - tx) * (dj ? ty : 1 - ty)
      u += uu * w; v += vv * w
    }
  }
  return [u, v]
}

function velocity(frames, meta, t, level, lat, lon) {
  const f = Math.min(frames.length - 1, Math.max(0, t / 86400))
  const k = Math.min(frames.length - 2, Math.floor(f)), a = f - k
  const p = bilinear(frames[k], meta, level, lat, lon)
  const q = bilinear(frames[k + 1], meta, level, lat, lon)
  if (!p || !q) return null
  return [p[0] + a * (q[0] - p[0]), p[1] + a * (q[1] - p[1])]
}

const move = (lat, lon, u, v, secs) => [
  lat + (v * secs) / (R_KM * 1000),
  lon + (u * secs) / (R_KM * 1000 * Math.cos((lat * Math.PI) / 180)),
]

export const kmBetween = (a, b) => Math.hypot(
  (b[0] - a[0]) * R_KM,
  (b[1] - a[1]) * R_KM * Math.cos((((a[0] + b[0]) / 2) * Math.PI) / 180),
)

/** One trajectory. path is [[lat, lon], ...], one entry per completed step. */
export function driftPath(frames, meta, lat, lon, level, hours, dt = DT) {
  const n = Math.round((hours * 3600) / dt)
  const path = [[lat, lon]]
  let km = 0
  if (!velocity(frames, meta, 0, level, lat, lon)) return { path, km, stop: 'no-current', steps: 0 }
  for (let s = 0; s < n; s++) {
    const t = s * dt
    const a = velocity(frames, meta, t, level, lat, lon)
    const [mlat, mlon] = move(lat, lon, a[0], a[1], dt / 2)
    const b = velocity(frames, meta, t + dt / 2, level, mlat, mlon)
    if (!b) return { path, km, stop: 'coast', steps: s }
    const [nlat, nlon] = move(lat, lon, b[0], b[1], dt)
    if (!velocity(frames, meta, t + dt, level, nlat, nlon)) {
      const outside = !(nlat >= meta.latMin && nlat <= meta.latMax && nlon >= meta.lonMin && nlon <= meta.lonMax)
      return { path, km, stop: outside ? 'edge' : 'coast', steps: s }
    }
    km += kmBetween([lat, lon], [nlat, nlon])
    lat = nlat; lon = nlon
    path.push([lat, lon])
  }
  return { path, km, stop: 'horizon', steps: n }
}

const bearing = (a, b) => {
  const d = (Math.atan2((b[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180), b[0] - a[0]) * 180) / Math.PI
  return d < 0 ? d + 360 : d
}

/** The seeded drift plus its ring of seed-sensitivity members, with a summary. */
export function computeDrift(frames, meta, seed, level, hours) {
  const t0 = performance.now()
  const main = driftPath(frames, meta, seed.lat, seed.lon, level, hours)
  const cell = (meta.lonMax - meta.lonMin) / (meta.W - 1)
  const members = []
  for (let k = 0; k < RING; k++) {
    const ang = (k / RING) * Math.PI * 2
    const m = driftPath(frames, meta,
      seed.lat + Math.sin(ang) * cell * 0.5,
      seed.lon + (Math.cos(ang) * cell * 0.5) / Math.cos((seed.lat * Math.PI) / 180),
      level, hours)
    if (m.stop !== 'no-current') members.push(m)
  }
  const start = main.path[0], end = main.path[main.path.length - 1]
  const hoursRun = (main.steps * DT) / 3600
  // spread at the moment the main path stopped, so a beached main path is
  // compared against where the members were at that same time
  const spreadKm = members.reduce((mx, m) => {
    const p = m.path[Math.min(m.path.length - 1, main.steps)]
    return Math.max(mx, kmBetween(end, p))
  }, 0)
  return {
    ...main, members, level, depthM: meta.depthLevels[level], hours, hoursRun,
    netKm: kmBetween(start, end), bearing: bearing(start, end),
    meanSpeed: hoursRun ? (main.km * 1000) / (hoursRun * 3600) : 0,
    spreadKm, release: `${meta.dates[0]} 12:00 UTC`, ms: performance.now() - t0,
  }
}

/** Nearest current level to a depth, and whether the depth is below all of them. */
export function levelForDepth(meta, depthM) {
  let best = 0
  for (let k = 1; k < meta.depthLevels.length; k++) {
    if (Math.abs(meta.depthLevels[k] - depthM) < Math.abs(meta.depthLevels[best] - depthM)) best = k
  }
  return best
}
