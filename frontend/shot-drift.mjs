// Drift trajectory.
//   1. driftPath in the browser equals backend/verify_drift.py (float64) on five
//      seeds covering every stop reason: horizon, coast, tile edge, no current
//   2. UI: no pin -> asks for one; pin -> path, panel summary, footer clause;
//      the currents layer stays off (the drift loads frames, not streamlines)
//   3. the reveal runs to the end; reduced motion lands on the last frame
import { chromium } from 'playwright'

const REF = [
  { seed: [15.0, 82.5], level: 0, hours: 168, end: [15.261063, 83.668169], steps: 336, stop: 'horizon', km: 153.431 },
  { seed: [14.0, 84.0], level: 10, hours: 72, end: [13.916106, 83.626369], steps: 144, stop: 'horizon', km: 42.053 },
  { seed: [12.05, 81.65], level: 0, hours: 168, end: [12.000638, 81.819025], steps: 230, stop: 'edge', km: 25.564 },
  { seed: [12.05, 79.95], level: 0, hours: 168, end: [12.080975, 79.971294], steps: 10, stop: 'coast', km: 4.155 },
  { seed: [16.5, 82.0], level: 0, hours: 24, end: [16.5, 82.0], steps: 0, stop: 'no-current', km: 0 },
]

const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1600, height: 950 } })
const errs = []
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 300)) })
await p.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await p.waitForFunction(() => window.__store?.getState().dataset && window.__oceanGL, undefined, { timeout: 90000 })
await p.waitForTimeout(1500)

console.log('1. JS vs PYTHON')
await p.evaluate(() => window.__store.getState().setShowDrift(true))
await p.waitForFunction(() => window.__currentsStore?.getState().data.status === 'ready', undefined, { timeout: 180000 })
const js = await p.evaluate(async (REF) => {
  const useCurrentsState = window.__currentsStore
  const { driftPath } = await import('/src/currents/drift.js')
  const { meta, frames } = useCurrentsState.getState().data
  return REF.map((r) => { const d = driftPath(frames, meta, r.seed[0], r.seed[1], r.level, r.hours); return { end: d.path.at(-1), steps: d.steps, stop: d.stop, km: d.km } })
}, REF)
let bad = 0
js.forEach((d, i) => {
  const r = REF[i]
  const e = Math.max(Math.abs(d.end[0] - r.end[0]), Math.abs(d.end[1] - r.end[1]))
  const ok = e < 2e-6 && d.steps === r.steps && d.stop === r.stop && Math.abs(d.km - r.km) < 2e-3
  if (!ok) bad++
  console.log(`   ${ok ? 'OK  ' : 'FAIL'} ${r.seed.join(',').padEnd(12)} L${r.level} ${String(r.hours).padStart(3)} h: ${d.stop.padEnd(10)} steps ${String(d.steps).padStart(3)}  end ${d.end.map((x) => x.toFixed(6)).join(',')}  ${d.km.toFixed(3)} km  (end err ${e.toExponential(1)}°)`)
})
console.log(`   ${bad ? bad + ' MISMATCHES' : 'all five agree'}`)

console.log('')
console.log('2. UI')
await p.click('.rail-btn[aria-label="Operational"]'); await p.waitForTimeout(400)
console.log('   no pin     :', await p.$$eval('.rail-panel .hint b', (n) => n.map((x) => x.textContent).find((t) => /pin a release/i.test(t)) ?? 'MISSING'))
// pin the reference seed directly (the picker is covered by shot-transect)
await p.evaluate(() => {
  const s = window.__store.getState(), ds = s.dataset
  s.setDriftHours(168)
  s.setSelected({ lat: 15.0, lon: 82.5, depthM: 0, world: [ds.map.lonToX(82.5), 0, ds.map.latToZ(15.0)], value: null, valid: true, kind: 'sea surface' }, 0)
})
await p.waitForTimeout(400)
const ui = await p.evaluate(async () => {
  const useCurrentsState = window.__currentsStore
  const d = window.__oceanDrift
  return {
    summary: [...document.querySelectorAll('.rail-panel .hint')].map((n) => n.textContent.replace(/\s+/g, ' ').trim()).filter((t) => /released|Faint lines/.test(t)),
    footer: [...document.querySelectorAll('.appfoot span')].map((s) => s.textContent.trim()).find((t) => /^Drift/.test(t)) ?? 'MISSING',
    currentsLayerOn: useCurrentsState.getState().showCurrents,
    streamlines: !!window.__oceanScene.getObjectByName('drift') && window.__oceanScene.children.some((o) => o.isLineSegments && o.visible),
    members: d.members.length, spreadKm: +d.spreadKm.toFixed(1), ms: +d.ms.toFixed(1),
    marks: `${document.querySelectorAll('.drift-mark').length} labels + ${document.querySelectorAll('.drift-tick').length} ticks`,
  }
})
ui.summary.forEach((t) => console.log('   panel      :', t))
console.log('   footer     :', ui.footer)
console.log(`   ${!ui.currentsLayerOn ? 'OK  ' : 'FAIL'} currents layer still off · members ${ui.members} · spread ${ui.spreadKm} km · computed in ${ui.ms} ms · markers ${ui.marks}`)

console.log('')
console.log('3. REVEAL')
await p.waitForTimeout(80)
const early = await p.evaluate(() => ({ ...window.__oceanDriftAnim }))
await p.waitForTimeout(1600)
const late = await p.evaluate(() => ({ ...window.__oceanDriftAnim }))
console.log(`   ${early.shown < early.of && late.shown === late.of ? 'OK  ' : 'CHECK'} ${early.shown}/${early.of} segments at ~80 ms, ${late.shown}/${late.of} at rest`)
await p.click('.rail-btn[aria-label="Operational"]'); await p.waitForTimeout(300)
await p.evaluate(() => { window.__store.setState({ homeOrbit: { az: 150, el: 62, dist: 120 } }); window.__store.getState().goHome() })
await p.waitForTimeout(900)
await p.screenshot({ path: 'screenshots/drift-1-path.png' })

const p2 = await b.newPage({ viewport: { width: 1200, height: 800 }, reducedMotion: 'reduce' })
await p2.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await p2.waitForFunction(() => window.__store?.getState().dataset, undefined, { timeout: 90000 })
await p2.evaluate(() => { const s = window.__store.getState(); s.setShowDrift(true); s.setSelected({ lat: 15, lon: 82.5, depthM: 0, world: [0, 0, 0], value: null, valid: true, kind: 'sea surface' }, 0) })
await p2.waitForFunction(() => window.__oceanDriftAnim, undefined, { timeout: 180000 })
await p2.waitForTimeout(60)
const rm = await p2.evaluate(() => ({ ...window.__oceanDriftAnim }))
console.log(`   ${rm.shown === rm.of ? 'OK  ' : 'FAIL'} reduced motion: ${rm.shown}/${rm.of} on the first frames`)

console.log('')
console.log('errors:', errs.length ? errs : 'none')
await b.close()
