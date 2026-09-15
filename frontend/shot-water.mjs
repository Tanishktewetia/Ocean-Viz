// Stylized water fill below the data: looks like water, touches nothing else.
//
//   1. the opening is still open     — the discard is untouched in the diff; the
//                                      colour-difference window counts below move
//                                      only because what you see through it changed
//   2. the fill stays in the opening — every pixel it changes is inside an opening,
//                                      by a GEOMETRIC mask, not a colour one
//   3. the floor still shows through — tinted, not replaced (luminance variance
//                                      inside the windows survives the tint)
//   4. no see-through                — 0 background pixels in windows (green bg)
import { chromium } from 'playwright'

const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1600, height: 950 } })
const errs = []
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 300)) })
await p.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await p.waitForFunction(() => window.__oceanFloor && window.__oceanGL, undefined, { timeout: 90000 })
await p.waitForTimeout(2500)

const measure = () => p.evaluate(() => {
  const gl = window.__oceanGL, ctx = gl.getContext(), scene = window.__oceanScene, cam = window.__oceanCamera
  const w = ctx.drawingBufferWidth, h = ctx.drawingBufferHeight
  const frame = () => { gl.render(scene, cam); const a = new Uint8Array(w * h * 4); ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, a); return a }
  let block = null, floor = null
  scene.traverse((o) => { if (o.isMesh && o.userData?.pickTarget) block = o; if (o.name === 'seafloor') floor = o })
  const cut = block.material[0]
  const setWater = (on) => { block.material[0].uniforms.uWater.value = on ? 1 : 0; floor.material.uniforms.uWater.value = on ? 1 : 0 }
  const diff = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6
  const lum = (a, i) => 0.2126 * a[i] + 0.7152 * a[i + 1] + 0.0722 * a[i + 2]

  // window mask, water OFF, exactly as Step B measured it
  const mask = (waterOn) => {
    setWater(waterOn)
    cut.defines = {}; cut.needsUpdate = true; const off = frame()
    cut.defines = { WINDOW: '' }; cut.needsUpdate = true; const on = frame()
    const m = new Uint8Array(w * h); let n = 0
    for (let k = 0; k < m.length; k++) if (diff(off, on, k * 4)) { m[k] = 1; n++ }
    return { m, n }
  }
  const dry = mask(false)
  const wet = mask(true)

  setWater(false); const a0 = frame()
  setWater(true); const a1 = frame()
  let changed = 0, changedOutside = 0
  const stats = (a) => { let s = 0, s2 = 0, n = 0; for (let k = 0; k < dry.m.length; k++) if (dry.m[k]) { const L = lum(a, k * 4); s += L; s2 += L * L; n++ } const mean = s / n; return { mean: +mean.toFixed(1), std: +Math.sqrt(Math.max(0, s2 / n - mean * mean)).toFixed(1) } }
  for (let k = 0; k < dry.m.length; k++) {
    if (diff(a0, a1, k * 4)) { changed++; if (!dry.m[k]) changedOutside++ }
  }
  const avg = (a) => { let r = 0, g = 0, bl = 0, n = 0; for (let k = 0; k < dry.m.length; k++) if (dry.m[k]) { r += a[k * 4]; g += a[k * 4 + 1]; bl += a[k * 4 + 2]; n++ } return [Math.round(r / n), Math.round(g / n), Math.round(bl / n)] }

  // GEOMETRIC window mask, independent of colour: with the floor hidden, the
  // inside faces culled and a green background, every pixel of an opening shows
  // green. A colour-difference mask misses window pixels whose view happens to
  // match the navy fill, which is what made the fill look like it leaked.
  {
    const prevBg0 = scene.background
    scene.background = new prevBg0.constructor(0, 1, 0)
    floor.visible = false
    block.material[0].side = 0; block.material[1].side = 0
    block.material[0].needsUpdate = true; block.material[1].needsUpdate = true
    const geo = frame()
    block.material[0].side = 2; block.material[1].side = 2
    block.material[0].needsUpdate = true; block.material[1].needsUpdate = true
    floor.visible = true
    scene.background = prevBg0
    // "any green in it": an antialiased edge pixel is part face, part opening,
    // and resolves to a blend — it belongs to the opening's boundary, not to
    // the face. Then grow the mask by 1 px for the other half of that blend.
    const open = new Uint8Array(w * h)
    for (let k = 0; k < w * h; k++) {
      const r = geo[k * 4], gg = geo[k * 4 + 1], bb = geo[k * 4 + 2]
      if (gg > r + 30 && gg > bb + 30) open[k] = 1
    }
    const grown = new Uint8Array(w * h)
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const k = y * w + x
      if (open[k] || open[k - 1] || open[k + 1] || open[k - w] || open[k + w]) grown[k] = 1
    }
    var geoOutside = 0, geoOutsideStrict = 0
    for (let k = 0; k < w * h; k++) {
      const strictGreen = geo[k * 4] < 40 && geo[k * 4 + 1] > 215 && geo[k * 4 + 2] < 40
      if (!diff(a0, a1, k * 4)) continue
      if (!strictGreen) geoOutsideStrict++
      if (!grown[k]) geoOutside++
    }
  }

  // see-through with water on, against green
  const prevBg = scene.background; scene.background = new prevBg.constructor(0, 1, 0)
  const g = frame(); scene.background = prevBg
  let green = 0
  for (let k = 0; k < wet.m.length; k++) if (wet.m[k] && g[k * 4] < 40 && g[k * 4 + 1] > 215 && g[k * 4 + 2] < 40) green++

  return {
    windowPx_waterOff: dry.n, windowPx_waterOn: wet.n,
    pxChangedByFill: changed, ofWhichOutsideWindows_colourMask: changedOutside, ofWhichOutsideWindows_geometric: geoOutside, strictMaskWouldSay: geoOutsideStrict,
    insideWindows_meanRGB: { off: avg(a0), on: avg(a1) },
    insideWindows_luminance: { off: stats(a0), on: stats(a1) },
    seeThroughPx_waterOn: green,
  }
})

for (const [name, o] of [
  ['home', { az: 118, el: 25, dist: 430 }],
  ['both cut faces', { az: 45, el: 20, dist: 330 }],
  ['+X face, low', { az: 95, el: 8, dist: 260 }],
  ['close three-quarter', { az: 62, el: 18, dist: 250 }],
]) {
  await p.evaluate((x) => { window.__store.setState({ homeOrbit: x }); window.__store.getState().goHome() }, o)
  await p.waitForTimeout(900)
  const r = await measure()
  console.log(name)
  console.log('  ', JSON.stringify(r))
  console.log('   fill confined to openings (geometric mask):', r.ofWhichOutsideWindows_geometric === 0 ? 'OK' : `${r.ofWhichOutsideWindows_geometric} px outside`,
    '· floor still visible (luminance std inside openings kept):', r.insideWindows_luminance.on.std > 0.35 * r.insideWindows_luminance.off.std ? 'OK' : 'LOW',
    '· see-through:', r.seeThroughPx_waterOn)
  const tag = name.split(' ')[0].replace(/[^a-z+]/gi, '')
  await p.screenshot({ path: `screenshots/water-${tag}-on.png` })
  await p.evaluate(() => window.__store.setState({ showWaterFill: false }))
  await p.waitForTimeout(600)
  await p.screenshot({ path: `screenshots/water-${tag}-off.png` })
  await p.evaluate(() => window.__store.setState({ showWaterFill: true }))
  await p.waitForTimeout(600)
}

console.log('')
console.log('footer :', await p.evaluate(() => [...document.querySelectorAll('.appfoot span')].map((s) => s.textContent.trim()).filter((t) => /Water|Seafloor/.test(t)).join('  |  ')))
console.log('legend :', await p.evaluate(() => [...document.querySelectorAll('.scene-legend span')].map((s) => s.textContent.trim()).filter((t) => /no data/.test(t)).join('')))
await p.click('.rail-btn[aria-label="Field"]'); await p.waitForTimeout(400)
console.log('panel  :', await p.evaluate(() => [...document.querySelectorAll('.rail-panel .layer')].filter((l) => /Water fill|Seafloor texture|Stylized top/.test(l.textContent)).map((l) => `${l.querySelector('.name').textContent} [${l.querySelector('.badge')?.textContent}]`).join('  |  ')))
console.log('errors :', errs.length ? errs : 'none')
await b.close()
