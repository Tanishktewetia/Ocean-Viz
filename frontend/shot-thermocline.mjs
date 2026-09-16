// Thermocline depth — JS over RG8 vs backend/verify_thermocline.py over the same
// RG8 values, for equality; then the sheet, the cursor, the card, the gating.
import { chromium } from 'playwright'

const REF = {   // verify_thermocline.py, "RG8 path, window 10 m", bengal 2026-06-11
  columns: 3951, weak: 15, floorLimited: 68,
  depthMin: 5.9495, depthMax: 202.5222, gradMin: 0.026956, gradMax: 0.253811,
}

const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1600, height: 950 } })
const errs = []
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 300)) })
await p.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await p.waitForFunction(() => window.__store?.getState().dataset, undefined, { timeout: 90000 })
await p.waitForTimeout(2000)

console.log('1. THE ROW')
await p.click('.rail-btn[aria-label="Operational"]'); await p.waitForTimeout(500)
for (const r of await p.$$eval('.rail-panel .layers > .layer', (n) => n.map((x) => `${x.disabled ? 'disabled' : 'live    '}  ${(x.querySelector('.badge')?.textContent ?? '').padEnd(7)} ${x.querySelector('.name')?.textContent}`))) console.log('  ', r)
await p.click('.rail-panel .layer:has-text("Thermocline depth")')
await p.waitForTimeout(1200)

console.log('')
console.log('2. JS (over RG8) vs PYTHON (over the same RG8 values)')
const js = await p.evaluate(() => ({ ...window.__oceanThermo.stats, ms: window.__oceanThermo.ms }))
let bad = 0
for (const k of Object.keys(REF)) {
  const r = REF[k], a = js[k]
  const ok = Number.isInteger(r) ? a === r : Math.abs(a - r) < 5e-4
  if (!ok) bad++
  console.log(`   ${ok ? 'OK  ' : 'FAIL'} ${k.padEnd(13)} js ${String(+a.toFixed(6)).padStart(10)}   py ${String(r).padStart(10)}`)
}
console.log(`   ${bad ? bad + ' MISMATCHES' : 'all agree'} · computed in ${js.ms.toFixed(1)} ms`)

console.log('')
console.log('3. THE SHEET')
console.log('   triangles    :', await p.evaluate(() => window.__oceanThermoMesh?.geometry?.userData.triangles ?? 0))
console.log('   legend       :', await p.$$eval('.heat-chip .hc-head', (n) => n.map((x) => x.textContent.trim()).join(' | ')))
console.log('   panel hint   :', (await p.$eval('.rail-panel', (n) => [...n.querySelectorAll('.hint')].map((h) => h.textContent).find((t) => /Thermocline/.test(t)) ?? '')).trim().slice(0, 170))
await p.click('.rail-btn[aria-label="Operational"]'); await p.waitForTimeout(400)
await p.screenshot({ path: 'screenshots/thermo-1-on.png' })
// slice past it so the sheet stands in open air
await p.click('.rail-btn[aria-label="Section"]'); await p.waitForTimeout(400)
await p.evaluate(() => { const i = document.querySelector('#sl-slice-from-top'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '23'); i.dispatchEvent(new Event('input', { bubbles: true })) })
await p.waitForTimeout(1100)
await p.click('.rail-btn[aria-label="Section"]'); await p.waitForTimeout(400)
await p.evaluate(() => { window.__store.setState({ homeOrbit: { az: 118, el: 22, dist: 400 } }); window.__store.getState().goHome() })
await p.waitForTimeout(900)
await p.screenshot({ path: 'screenshots/thermo-2-sliced.png' })

console.log('')
console.log('4. CURSOR AND CARD')
const c = await p.evaluate(() => { const r = document.querySelector('.scene-host canvas').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })
await p.mouse.click(c.x + c.w * 0.55, c.y + c.h * 0.45); await p.waitForTimeout(1000)
console.log('   hud          :', await p.$$eval('.hud-card.pinned .tchp', (n) => n.map((x) => x.textContent.trim()).join(' | ')).catch(() => 'none'))
const card = await p.$$eval('.stat', (n) => n.map((x) => ({ k: x.querySelector('.stat-label')?.textContent, v: x.querySelector('.stat-value')?.textContent, s: x.querySelector('.stat-sub')?.textContent })).find((x) => x.k === 'Thermocline'))
console.log('   card         :', `${card.v}  (${card.s})`)
// the card against a direct read of the grids at the pin
const direct = await p.evaluate(() => {
  const st = window.__store.getState(), tc = window.__oceanThermo, m = st.dataset.map, s = st.selected
  const u = (m.lonToX(s.lon) / m.spanX + 0.5) * (tc.W - 1), w = (m.latToZ(s.lat) / m.spanZ + 0.5) * (tc.D - 1)
  const i = Math.round(u), k = Math.round(w)
  return { nearestColumnDepth: +tc.depth[k * tc.W + i].toFixed(1), nearestColumnGrad: +tc.grad[k * tc.W + i].toFixed(3) }
})
console.log('   nearest grid column:', JSON.stringify(direct), '(the card is bilinear across four)')
await p.screenshot({ path: 'screenshots/thermo-3-pinned.png' })

console.log('')
console.log('5. FOOTER CLAUSE')
console.log('  ', await p.evaluate(() => [...document.querySelectorAll('.appfoot span')].map((s) => s.textContent.trim()).find((t) => /Thermocline/.test(t)) ?? 'MISSING'))

console.log('')
console.log('6. SALINITY — DISABLED WITH A REASON')
await p.evaluate(() => window.__store.getState().setVariable('so'))
await p.waitForFunction(() => window.__store.getState().dataset?.meta.volume.variable === 'so', undefined, { timeout: 180000 })
await p.waitForTimeout(1500)
await p.click('.rail-btn[aria-label="Operational"]'); await p.waitForTimeout(500)
console.log('  ', JSON.stringify(await p.$eval('.rail-panel .layer:has-text("Thermocline depth")', (n) => ({ disabled: n.disabled, title: n.title }))))
console.log('   sheet drawn  :', await p.evaluate(() => !!window.__oceanThermoMesh?.geometry))
console.log('   footer clause:', await p.evaluate(() => [...document.querySelectorAll('.appfoot span')].some((s) => /Thermocline/.test(s.textContent)) ? 'SHOWN (BUG)' : 'absent'))

console.log('')
console.log('errors:', errs.length ? errs : 'none')
await b.close()
