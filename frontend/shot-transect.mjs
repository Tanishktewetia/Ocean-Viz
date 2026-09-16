// Draw-transect line query.
//   1. two clicks on the top face place A and B at the lat/lon under the cursor
//      (ray -> top plane -> map), and neither click drops a pin
//   2. the Transect panel samples that line: length and stations agree with
//      sampleSection over the same endpoints; seafloor matches makeSeafloorAt
//   3. Esc cancels a half-drawn line; CLEAR returns the panel to W->E
import { chromium } from 'playwright'

const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1600, height: 950 } })
const errs = []
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 300)) })
await p.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await p.waitForFunction(() => window.__store?.getState().dataset && window.__oceanGL, undefined, { timeout: 90000 })
await p.waitForTimeout(2000)
await p.evaluate(() => { window.__store.setState({ homeOrbit: { az: 118, el: 62, dist: 400 } }); window.__store.getState().goHome() })
await p.waitForTimeout(900)

const canvas = await p.evaluate(() => { const r = document.querySelector('.scene-host canvas').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })
// where a screen point hits the top plane, independently of the picker
const expectAt = (fx, fy) => p.evaluate(async ([fx, fy]) => {
  const { blockLayout } = await import('/src/scene/blockLayout.js')
  const st = window.__store.getState(), ds = st.dataset, cam = window.__oceanCamera
  const L = blockLayout(ds, st.vertExag, st.depthClip)
  const V3 = cam.position.constructor
  const q = new V3(fx * 2 - 1, -(fy * 2 - 1), 0.5).unproject(cam)
  const dir = q.sub(cam.position).normalize()
  const t = (L.wallTop - cam.position.y) / dir.y
  const hit = cam.position.clone().add(dir.multiplyScalar(t))
  return { lat: ds.map.zToLat(hit.z), lon: ds.map.xToLon(hit.x) }
}, [fx, fy])

console.log('1. PLACING THE ENDPOINTS')
await p.click('.rail-btn[aria-label="Tools"]'); await p.waitForTimeout(300)
await p.locator('.rail-panel .layer', { hasText: 'Draw transect' }).click(); await p.waitForTimeout(300)
const pts = [[0.36, 0.42], [0.62, 0.60]]
const placed = []
for (const [fx, fy] of pts) {
  await p.mouse.move(canvas.x + canvas.w * fx, canvas.y + canvas.h * fy); await p.waitForTimeout(150)
  await p.mouse.click(canvas.x + canvas.w * fx, canvas.y + canvas.h * fy); await p.waitForTimeout(350)
  placed.push(await expectAt(fx, fy))
}
const st1 = await p.evaluate(() => { const s = window.__store.getState(); return { transect: s.transect, drawing: s.drawTransect, selected: s.selected } })
const err = (u, v) => Math.max(Math.abs(u.lat - v.lat), Math.abs(u.lon - v.lon))
const e = [err(st1.transect.a, placed[0]), err(st1.transect.b, placed[1])]
console.log('   A', JSON.stringify(st1.transect.a), '\n   B', JSON.stringify(st1.transect.b))
console.log(`   ${e[0] < 0.02 && e[1] < 0.02 ? 'OK  ' : 'FAIL'} endpoints vs independent ray/plane: max err ${Math.max(...e).toFixed(4)}° (one cell = 0.083°)`)
console.log(`   ${!st1.drawing ? 'OK  ' : 'FAIL'} tool exits after B · ${st1.selected == null ? 'OK  ' : 'FAIL'} no pin dropped`)
await p.click('.rail-btn[aria-label="Tools"]'); await p.waitForTimeout(300)
await p.mouse.move(canvas.x + 5, canvas.y + canvas.h - 5); await p.waitForTimeout(600)
await p.screenshot({ path: 'screenshots/transect-1-drawn.png' })

console.log('')
console.log('2. THE PANEL SAMPLES THAT LINE')
const chk = await p.evaluate(async () => {
  const { sampleSection, makeSeafloorAt } = await import('/src/charts/sampling.js')
  const s = window.__store.getState(), ds = s.dataset
  const sec = sampleSection(ds, s.transect.a, s.transect.b)
  const fl = makeSeafloorAt(ds)
  let floorBad = 0, water = 0, land = 0
  for (const r of sec.rows) {
    const f = fl(ds.map.lonToX(r.lon), ds.map.latToZ(r.lat))
    if (Number.isNaN(f)) { land++; if (!r.land) floorBad++ } else { water++; if (Math.abs(f - r.seafloor) > 1e-9) floorBad++ }
  }
  const sub = [...document.querySelectorAll('.chart-transect .panel-head .sub')].map((n) => n.textContent)[0]
  return { sub, lengthKm: sec.lengthKm, stations: sec.rows.length, water, land, floorBad,
    firstCol: sec.rows[0].column.slice(0, 3).map((v) => v && +v.toFixed(3)) }
})
console.log('   subtitle :', chk.sub)
console.log(`   ${chk.sub.includes(`${chk.lengthKm.toFixed(0)} km`) ? 'OK  ' : 'FAIL'} length ${chk.lengthKm.toFixed(1)} km · ${chk.stations} stations (${chk.water} water, ${chk.land} land) · seafloor mismatches ${chk.floorBad}`)
console.log('   axis     :', await p.$$eval('.chart-transect text', (n) => n.map((x) => x.textContent).find((t) => /distance/.test(t))))

console.log('')
console.log('3. ESC AND CLEAR')
await p.evaluate(() => window.__store.getState().setDrawTransect(true))
await p.mouse.click(canvas.x + canvas.w * 0.5, canvas.y + canvas.h * 0.5); await p.waitForTimeout(300)
const half = await p.evaluate(() => !!window.__store.getState().transectA)
await p.keyboard.press('Escape'); await p.waitForTimeout(200)
const afterEsc = await p.evaluate(() => { const s = window.__store.getState(); return { drawing: s.drawTransect, a: s.transectA, kept: !!s.transect } })
console.log(`   ${half && !afterEsc.drawing && !afterEsc.a && afterEsc.kept ? 'OK  ' : 'FAIL'} Esc drops the half-drawn A, keeps the previous line`)
await p.click('.transect-chip button'); await p.waitForTimeout(400)
const sub2 = await p.$eval('.chart-transect .panel-head .sub', (n) => n.textContent)
console.log(`   ${/W→E/.test(sub2) ? 'OK  ' : 'FAIL'} CLEAR → ${sub2}`)

console.log('')
console.log('errors:', errs.length ? errs : 'none')
await b.close()
