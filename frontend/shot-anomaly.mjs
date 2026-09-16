// Anomaly view.
//   1. reference equals backend/verify_anomaly.py over the same RG8 bytes
//   2. the sign on screen matches the data: sample pixels on a horizontal
//      section, unproject each to the world, and check red where the CPU says
//      the value is above the tile mean at that depth, blue where below
//   3. card = probe value - reference mean at the probe depth
//   4. salinity: anomaly turns a near-flat field into contrast (screenshots)
// Normal-mode pixel identity against the previous commit is a separate run:
//   node shot-anomaly.mjs --frame out.bin   (see shot-anomaly-identity.mjs)
import { chromium } from 'playwright'

const REF = {
  thetao: { levels: { 0: [4049, 30.404661], 10: [3932, 30.275273], 20: [3736, 27.017535], 30: [3598, 10.126099] }, voxels: 118986, p98: 2.407041, A: 2.5 },
  so: { levels: { 0: [4049, 33.154385], 10: [3932, 33.172706], 20: [3736, 34.08893], 30: [3598, 35.049553] }, voxels: 118986, p98: 0.809533, A: 1.0 },
}

const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1600, height: 950 } })
const errs = []
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 300)) })
await p.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await p.waitForFunction(() => window.__store?.getState().dataset && window.__oceanGL, undefined, { timeout: 90000 })
await p.waitForTimeout(2000)

const checkRef = async (variable) => {
  const js = await p.evaluate(() => {
    const a = window.__oceanAnomaly, ds = window.__store.getState().dataset, v = ds.meta.volume
    const lv = {}
    for (const j of [0, 10, 20, v.levelsReal - 1]) lv[j] = [a.count[j], a.meanValue[j]]
    return { levels: lv, voxels: [...a.count].reduce((s, c) => s + c, 0), p98: a.p98, A: a.A, ms: a.ms, window: [v.valueMin, v.valueMax] }
  })
  const r = REF[variable]
  let bad = 0
  const line = (label, a, e, tol) => {
    const ok = tol === 0 ? a === e : Math.abs(a - e) < tol
    if (!ok) bad++
    console.log(`   ${ok ? 'OK  ' : 'FAIL'} ${label.padEnd(18)} js ${String(+(+a).toFixed(6)).padStart(11)}   py ${String(e).padStart(11)}`)
  }
  console.log(`   (${variable}, baked window ${js.window.join('–')})`)
  for (const j of Object.keys(r.levels)) {
    line(`level ${j} count`, js.levels[j][0], r.levels[j][0], 0)
    line(`level ${j} mean`, js.levels[j][1], r.levels[j][1], 5e-6)
  }
  line('voxels', js.voxels, r.voxels, 0)
  line('p98', js.p98, r.p98, 5e-6)
  line('A', js.A, r.A, 0)
  console.log(`   ${bad ? bad + ' MISMATCHES' : 'all agree'} · computed in ${js.ms.toFixed(1)} ms`)
}

console.log('1. REFERENCE — JS vs PYTHON over the same RG8 bytes')
await p.evaluate(() => window.__store.setState({ colorMode: 'anomaly' }))
await p.waitForTimeout(800)
await checkRef('thetao')

console.log('')
console.log('2. THE SIGN ON SCREEN MATCHES THE DATA')
await p.click('.rail-btn[aria-label="Section"]'); await p.waitForTimeout(400)
await p.evaluate(() => { const i = document.querySelector('#sl-slice-from-top'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '20'); i.dispatchEvent(new Event('input', { bubbles: true })) })
await p.waitForTimeout(1100)
await p.click('.rail-btn[aria-label="Section"]'); await p.waitForTimeout(400)
await p.evaluate(() => { window.__store.setState({ homeOrbit: { az: 118, el: 70, dist: 380 } }); window.__store.getState().goHome() })
await p.waitForTimeout(900)
const sign = await p.evaluate(async () => {
  const { meanAtDepth } = await import('/src/scene/anomaly.js')
  const gl = window.__oceanGL, ctx = gl.getContext(), scene = window.__oceanScene, cam = window.__oceanCamera
  const st = window.__store.getState(), ds = st.dataset, a = window.__oceanAnomaly
  // only the block, so nothing else can colour a sampled pixel
  const hidden = []
  scene.traverse((o) => { if ((o.isMesh || o.isLine || o.isLineSegments || o.isPoints) && !o.userData?.pickTarget && o.visible) { o.visible = false; hidden.push(o) } })
  gl.render(scene, cam)
  const w = ctx.drawingBufferWidth, h = ctx.drawingBufferHeight
  const px = new Uint8Array(w * h * 4)
  ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, px)
  hidden.forEach((o) => { o.visible = true })

  const L = window.__oceanBlock
  const planeY = L.wallTop
  const depthM = L.clipDepthM
  const ref = meanAtDepth(ds, a, depthM)
  const inv = cam.projectionMatrixInverse, world = cam.matrixWorld
  const V3 = cam.position.constructor
  let agree = 0, disagree = 0, nearZero = 0, sampled = 0
  const worst = []
  for (let sy = 20; sy < h - 20; sy += 7) {
    for (let sx = 20; sx < w - 20; sx += 7) {
      const ndc = new V3((sx + 0.5) / w * 2 - 1, (sy + 0.5) / h * 2 - 1, 0.5).applyMatrix4(inv).applyMatrix4(world)
      const dir = ndc.sub(cam.position).normalize()
      if (Math.abs(dir.y) < 1e-6) continue
      const t = (planeY - cam.position.y) / dir.y
      if (t <= 0) continue
      const hit = cam.position.clone().add(dir.multiplyScalar(t))
      if (Math.abs(hit.x) > L.halfX * 0.97 || Math.abs(hit.z) > L.halfZ * 0.97) continue
      const s = ds.sampler(hit.x, ds.map.depthToY(depthM), hit.z)
      if (!s.valid) continue
      const i = (sy * w + sx) * 4
      const r = px[i], bl = px[i + 2]
      // a pixel that is not bluish-or-reddish is not a section pixel (rock, edge)
      if (Math.abs(r - bl) < 6) { continue }
      sampled++
      const an = s.value - ref
      if (Math.abs(an) < 0.08 * a.A) { nearZero++; continue }      // pale middle: sign not legible
      const onScreenWarm = r > bl
      if (onScreenWarm === an > 0) agree++
      else { disagree++; if (worst.length < 5) worst.push({ an: +an.toFixed(3), rgb: [r, px[i + 1], bl] }) }
    }
  }
  return { depthM: +depthM.toFixed(1), refMean: +ref.toFixed(3), A: a.A, sampled, nearZero, agree, disagree,
    agreement: +(agree / Math.max(1, agree + disagree) * 100).toFixed(2), worst }
})
console.log('  ', JSON.stringify(sign))
console.log('  ', sign.agreement >= 98 ? 'OK' : 'CHECK', `— ${sign.agreement}% of legible section pixels are red exactly where the data is above the tile mean`)
await p.screenshot({ path: 'screenshots/anomaly-1-section.png' })

console.log('')
console.log('3. CARD AND HOVER')
const c = await p.evaluate(() => { const r = document.querySelector('.scene-host canvas').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })
await p.mouse.click(c.x + c.w * 0.5, c.y + c.h * 0.5); await p.waitForTimeout(1100)
const card = await p.$$eval('.stat', (n) => n.map((x) => ({ k: x.querySelector('.stat-label')?.textContent, v: x.querySelector('.stat-value')?.textContent, s: x.querySelector('.stat-sub')?.textContent })).find((x) => x.k === 'Anomaly'))
const expect = await p.evaluate(async () => {
  const { meanAtDepth } = await import('/src/scene/anomaly.js')
  const st = window.__store.getState(), ds = st.dataset
  const levels = ds.meta.volume.depthLevels
  const d = levels[Math.min(levels.length - 1, st.probeIndex)]
  const s = ds.sampler(ds.map.lonToX(st.selected.lon), ds.map.depthToY(d), ds.map.latToZ(st.selected.lat))
  return s.valid ? +(s.value - meanAtDepth(ds, window.__oceanAnomaly, d)).toFixed(2) : null
})
console.log('   card         :', `${card.v}  (${card.s})`)
console.log('   recomputed   :', expect)
console.log('   hud          :', await p.$$eval('.hud-card.pinned .tchp', (n) => n.map((x) => x.textContent.trim()).join(' | ')).catch(() => 'none'))
console.log('   footer       :', await p.evaluate(() => [...document.querySelectorAll('.appfoot span')].map((s) => s.textContent.trim()).find((t) => /ANOMALY/.test(t)) ?? 'MISSING'))
await p.click('.rail-btn[aria-label="Scale"]'); await p.waitForTimeout(500)
console.log('   scale panel  :', await p.$eval('.rail-panel .scale-mode .badge', (n) => n.textContent), '·',
  (await p.$$eval('.rail-panel .cbar .ticks span', (n) => n.map((x) => x.textContent))).join(' '))
await p.screenshot({ path: 'screenshots/anomaly-2-panel.png' })
await p.click('.rail-btn[aria-label="Scale"]'); await p.waitForTimeout(300)

console.log('')
console.log('4. SALINITY')
await p.keyboard.press('Escape')
await p.evaluate(() => { const s = window.__store.getState(); s.setVariable('so'); window.__store.setState({ clipIndex: 0, depthClip: 0, homeOrbit: { az: 118, el: 25, dist: 430 } }) })
await p.waitForFunction(() => window.__store.getState().dataset?.meta.volume.variable === 'so', undefined, { timeout: 180000 })
await p.waitForTimeout(2000)
await p.evaluate(() => window.__store.getState().goHome()); await p.waitForTimeout(700)
await checkRef('so')
await p.evaluate(() => window.__store.setState({ colorMode: 'normal' })); await p.waitForTimeout(700)
await p.screenshot({ path: 'screenshots/anomaly-3-so-normal.png' })
await p.evaluate(() => window.__store.setState({ colorMode: 'anomaly' })); await p.waitForTimeout(700)
await p.screenshot({ path: 'screenshots/anomaly-4-so-anomaly.png' })

console.log('')
console.log('errors:', errs.length ? errs : 'none')
await b.close()
