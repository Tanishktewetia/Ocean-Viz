// Seafloor Step B — the four correctness checks, by pixel count, not by eye.
//
// Every check renders the live scene to the real framebuffer and reads it back,
// toggling one thing at a time, so what is measured is what is on screen:
//
//   WINDOW MASK   pixels that change when the cut faces' WINDOW discard is
//                 compiled out (navy fill back) = exactly the window pixels
//   GHOST TEST    for a two-pass layer, which pass contributes inside the mask.
//                 Inside a window nothing occludes the layer, so the SOLID pass
//                 must draw there and the GREATER-DEPTH ghost pass must not.
//   CRACK TEST    background pixels inside the mask: a ray that enters a window
//                 must end on the floor, an inner wall or the base, never on
//                 empty space. Rendered against PURE GREEN: against the real
//                 near-black background, a dark wall matches it by quantisation
//                 and the first version of this test reported thousands of
//                 "holes" that were solid navy.
import { chromium } from 'playwright'

const GPU = { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }
const b = await chromium.launch(GPU)
const p = await b.newPage({ viewport: { width: 1600, height: 950 } })
const errs = []
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()) })

await p.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await p.waitForFunction(() => window.__oceanFloor && window.__oceanGL, undefined, { timeout: 90000 })
await p.waitForTimeout(2500)

// ---- in-page instruments ---------------------------------------------------
await p.evaluate(() => {
  const THREE_GREATER = 6            // THREE.GreaterDepth (three r169 constants.js)
  const gl = window.__oceanGL, ctx = gl.getContext()
  const frame = () => {
    gl.render(window.__oceanScene, window.__oceanCamera)
    const w = ctx.drawingBufferWidth, h = ctx.drawingBufferHeight
    const a = new Uint8Array(w * h * 4)
    ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, a)
    return a
  }
  const block = () => {
    let m = null
    window.__oceanScene.traverse((o) => { if (o.isMesh && o.userData?.pickTarget) m = o })
    return m
  }
  const setWindow = (on) => {
    const mat = block().material[0]
    mat.defines = on ? { WINDOW: '' } : {}
    mat.needsUpdate = true
  }
  const differs = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6
  window.__inst = {
    frame, setWindow, THREE_GREATER,
    windowMask() {
      setWindow(false); const off = frame()
      setWindow(true); const on = frame()
      const mask = new Uint8Array(off.length / 4)
      let n = 0
      for (let k = 0; k < mask.length; k++) if (differs(off, on, k * 4)) { mask[k] = 1; n++ }
      return { mask, n, on }
    },
    // meshes of a two-pass layer: ghost = GreaterDepth material, solid = the rest
    passes(pred) {
      const ghost = [], solid = []
      window.__oceanScene.traverse((o) => {
        if (!o.isMesh || !pred(o)) return
        ;(o.material.depthFunc === THREE_GREATER ? ghost : solid).push(o)
      })
      return { ghost, solid }
    },
    ghostTest(pred) {
      const { mask, n } = this.windowMask()
      const { ghost, solid } = this.passes(pred)
      const vis = (list, v) => list.forEach((o) => { o.visible = v })
      const full = frame()
      vis(ghost, false); const noGhost = frame(); vis(ghost, true)
      vis(solid, false); const noSolid = frame(); vis(solid, true)
      let ghostIn = 0, solidIn = 0, ghostOut = 0, solidOut = 0
      for (let k = 0; k < mask.length; k++) {
        const g = differs(full, noGhost, k * 4), s = differs(full, noSolid, k * 4)
        if (mask[k]) { if (g) ghostIn++; if (s) solidIn++ } else { if (g) ghostOut++; if (s) solidOut++ }
      }
      return { windowPx: n, ghostMeshes: ghost.length, solidMeshes: solid.length, ghostIn, solidIn, ghostOut, solidOut }
    },
    crackTest() {
      const scene = window.__oceanScene, prevBg = scene.background
      scene.background = new prevBg.constructor(0, 1, 0)
      const { mask, n, on } = this.windowMask()
      scene.background = prevBg
      // background = the canvas corner, read, not assumed
      const bg = [on[0], on[1], on[2]]
      let bgIn = 0
      for (let k = 0; k < mask.length; k++) {
        if (!mask[k]) continue
        const i = k * 4
        if (Math.abs(on[i] - bg[0]) + Math.abs(on[i + 1] - bg[1]) + Math.abs(on[i + 2] - bg[2]) <= 3) bgIn++
      }
      return { windowPx: n, backgroundPxInWindows: bgIn, bg }
    },
  }
})
const orbit = async (o) => {
  await p.evaluate((x) => { window.__store.setState({ homeOrbit: x }); window.__store.getState().goHome() }, o)
  await p.waitForTimeout(800)
}
const slider = async (id, v) => {
  await p.evaluate(([sel, val]) => {
    const i = document.querySelector(sel)
    const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    set.call(i, String(val)); i.dispatchEvent(new Event('input', { bubbles: true }))
  }, [id, v])
  await p.waitForTimeout(1200)
}
const openSection = () => p.click('.rail-btn[aria-label="Section"]').then(() => p.waitForTimeout(400))

// ============================================================================
console.log('1. GHOST PASSES WHERE THE NO-DATA BAND IS DISCARDED')
console.log('   inside a window nothing occludes a layer: solid pass must draw, ghost must not')

// isosurface — deep isovalue, close to the window's top edge
await orbit({ az: 118, el: 25, dist: 430 })
await p.evaluate(() => window.__store.setState({ showIso: true, isoValue: 11 }))
await p.waitForFunction(() => window.__oceanIso?.built, undefined, { timeout: 30000 })
await p.waitForTimeout(1200)
const iso = await p.evaluate(() => window.__inst.ghostTest((o) => o.geometry === window.__oceanIso.built.geometry))
console.log('   isosurface 11 °C  ', JSON.stringify(iso))
await p.screenshot({ path: 'screenshots/floor-b-ghost-iso.png' })
await p.evaluate(() => window.__store.setState({ showIso: false }))

// D26 sheet
await p.evaluate(() => window.__store.setState({ showHeat: true, heatField: false }))
await p.waitForTimeout(1500)
const d26 = await p.evaluate(() => window.__inst.ghostTest((o) => o.geometry === window.__oceanHeatMesh.built.surface))
console.log('   D26 sheet         ', JSON.stringify(d26))
await p.evaluate(() => window.__store.setState({ showHeat: false, heatField: true }))

// glider — dives to ~1000 m, straight through the window band
await p.evaluate(() => window.__store.getState().applyPreset({
  id: 'g', region: 'bbox:85.0,90.0,5.0,10.0', date: '2016-07-08', layer: 'gliders',
}))
await p.waitForFunction(() => window.__store.getState().dataset?.meta.region.startsWith('bbox:85'), undefined, { timeout: 240000 })
await p.waitForFunction(() => window.__oceanFloor, undefined, { timeout: 60000 })
await p.waitForTimeout(3000)
await p.evaluate(() => window.__store.setState({ showGliders: true, selectedGliderId: 'Bellatrix_368' }))
await p.waitForFunction(() => window.__oceanGlider?.built, undefined, { timeout: 240000 })
await p.waitForTimeout(2000)
// The ribbon is inside the block, and its deep part sits just under 454 m far
// from either cut face: rays through a window pass beneath it from every
// camera tried (a 108-view sweep found none). A ghost test on a view where it
// crosses no window proves nothing, so put a window through the track itself:
// a west cut at the track's median longitude below 454 m. The ribbon is not
// clipped by the cut, so right behind that window is ribbon inside the block.
const trackCut = await p.evaluate(() => {
  const ds = window.__store.getState().dataset
  const pts = window.__oceanGlider.track.points.filter((q) => q.pres > ds.meta.volume.maxDepthM)
  const lons = pts.map((q) => q.lon).sort((a, b) => a - b)
  const lon = lons[Math.floor(lons.length / 2)]
  const { W } = ds.meta.volume
  const i = Math.round((lon - ds.map.lonMin) / (ds.map.lonMax - ds.map.lonMin) * (W - 1))
  return { lon: +lon.toFixed(3), westIndex: i, deepPoints: pts.length }
})
await openSection(); await slider('#sl-slice-from-west', trackCut.westIndex); await openSection()
let glider = null, gliderView = null
for (const el of [6, 12, 20]) {
  for (let az = 180; az <= 360; az += 15) {
    await orbit({ az, el, dist: 280 })
    const r = await p.evaluate(() => {
      const g = window.__oceanGlider.built.geometry
      return window.__inst.ghostTest((o) => o.geometry === g)
    })
    if (!glider || r.solidIn > glider.solidIn) { glider = r; gliderView = { az, el, dist: 280 } }
  }
}
console.log('   west cut through the track:', JSON.stringify(trackCut))
await orbit(gliderView)
console.log('   glider ribbon     ', JSON.stringify(glider), 'at', JSON.stringify(gliderView))
await p.screenshot({ path: 'screenshots/floor-b-ghost-glider.png' })

const verdict = (r) => (r.ghostIn === 0 ? 'OK' : `FAIL — ghost drew ${r.ghostIn} px inside windows`)
console.log('   verdicts: iso', verdict(iso), '· D26', verdict(d26), '· glider', verdict(glider),
  glider.solidIn > 0 ? `· glider solid inside windows: ${glider.solidIn} px (it crosses them)` : '· glider never crossed a window in this view')

// back to the default tile for the rest
await openSection(); await slider('#sl-slice-from-west', 0); await openSection()
await p.evaluate(() => window.__store.setState({ showGliders: false, selectedGliderId: null }))
await p.evaluate(() => window.__store.getState().applyPreset({ id: 'd', region: 'bengal', date: '2026-06-11' }))
await p.waitForFunction(() => window.__store.getState().dataset?.meta.date === '2026-06-11'
  && window.__store.getState().dataset?.meta.region === 'bengal', undefined, { timeout: 120000 })
await p.waitForTimeout(3000)

// ============================================================================
console.log('')
console.log('2. WEST-CUT SYNC')
await openSection()
await slider('#sl-slice-from-west', 30)
await openSection()
const west = await p.evaluate(() => {
  const st = window.__store.getState()
  const ds = st.dataset
  let g = null, mat = null
  window.__oceanScene.traverse((o) => { if (o.name === 'seafloor') { g = o.geometry; mat = o.material } })
  const pos = g.attributes.position.array, idx = g.index.array
  const blockX = window.__oceanBlock.xWest
  // leftmost x any drawn triangle reaches
  let minX = Infinity
  for (let i = 0; i < idx.length; i++) minX = Math.min(minX, pos[idx[i] * 3])
  // floor line on the west face, from the height texture, vs the snapped column
  const tex = ds.height.image, N = tex.width, data = tex.data, { spanX, spanZ, boxDepth } = ds.map
  const tAt = (i, j) => data[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))] / 255 * boxDepth - boxDepth
  let worst = 0, sum = 0, n = 0, cliffs = 0
  for (let k = 0; k < pos.length / 3; k++) {
    if (Math.abs(pos[k * 3] - blockX) > 1e-4) continue
    const u = Math.min(0.998, Math.max(0.002, pos[k * 3] / spanX + 0.5)), w = Math.min(0.998, Math.max(0.002, pos[k * 3 + 2] / spanZ + 0.5))
    const fx = u * N - 0.5, fz = w * N - 0.5, x0 = Math.floor(fx), z0 = Math.floor(fz), tx = fx - x0, tz = fz - z0
    const vals = [tAt(x0, z0), tAt(x0 + 1, z0), tAt(x0, z0 + 1), tAt(x0 + 1, z0 + 1)]
    if (Math.max(...vals) - Math.min(...vals) > 0.05) { cliffs++; continue }
    const f = (vals[0] * (1 - tx) + vals[1] * tx) * (1 - tz) + (vals[2] * (1 - tx) + vals[3] * tx) * tz
    const d = Math.abs(pos[k * 3 + 1] - f); worst = Math.max(worst, d); sum += d; n++
  }
  const exag = st.vertExag
  return {
    westIndex: st.westIndex, blockWestX: +blockX.toFixed(4),
    floorWeldUniform: +mat.uniforms.uXWest.value.toFixed(4),
    leftmostTriangleX: +minX.toFixed(4),
    westFaceColumn: { samples: n, cliffsSkipped: cliffs, meanWorld: +(sum / n * exag).toFixed(4), worstWorld: +(worst * exag).toFixed(4), oneTexelStepWorld: +(boxDepth / 255 * exag).toFixed(4) },
  }
})
console.log('  ', JSON.stringify(west))
console.log('   terrain ends on the cut plane:', Math.abs(west.leftmostTriangleX - west.blockWestX) < 1e-3 ? 'OK' : 'FAIL',
  '· weld plane on the cut:', Math.abs(west.floorWeldUniform - west.blockWestX) < 1e-3 ? 'OK' : 'FAIL')
await orbit({ az: 250, el: 22, dist: 330 })
const westCracks = await p.evaluate(() => window.__inst.crackTest())
console.log('   facing the west cut —', JSON.stringify(westCracks))
await p.screenshot({ path: 'screenshots/floor-b-west.png' })
await openSection(); await slider('#sl-slice-from-west', 0); await openSection()

// ============================================================================
console.log('')
console.log('3. HORIZONTAL SECTION PAST 454 m')
await openSection()
await p.evaluate(() => window.__store.getState().setSliceExtended(true))
await p.waitForTimeout(500)
const maxIdx = await p.$eval('#sl-slice-from-top', (n) => +n.max)
await slider('#sl-slice-from-top', maxIdx - 8)
await openSection()
const sect = await p.evaluate(() => ({
  clip: document.querySelector('.section-badge .d')?.textContent,
  sliced: window.__oceanBlock.clipNorm,
}))
console.log('   section at', sect.clip)
// straight down: the side cut faces are edge-on, so anything of the floor that
// shows at all must be showing THROUGH the section
await orbit({ az: 118, el: 89.9, dist: 430 })
const holes = await p.evaluate(() => {
  const scene = window.__oceanScene
  const gl = window.__oceanGL, ctx = gl.getContext()
  const w = ctx.drawingBufferWidth, h = ctx.drawingBufferHeight
  const diff = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6
  const vis = (v) => scene.traverse((o) => { if (o.name === 'seafloor') o.visible = v })
  let block = null; scene.traverse((o) => { if (o.isMesh && o.userData?.pickTarget) block = o })
  const withF = window.__inst.frame(); vis(false); const without = window.__inst.frame()
  // the section's own footprint: pixels that change when the lid material alone
  // is switched off
  block.material[2].visible = false; const noLid = window.__inst.frame(); block.material[2].visible = true
  vis(true)
  const lid = new Uint8Array(w * h)
  for (let k = 0; k < lid.length; k++) if (diff(without, noLid, k * 4)) lid[k] = 1
  // erode 3 px: a pixel is deep inside the section only if its whole
  // neighbourhood is section too
  const R = 3, inner = new Uint8Array(w * h)
  for (let y = R; y < h - R; y++) for (let x = R; x < w - R; x++) {
    let all = 1
    for (let dy = -R; dy <= R && all; dy++) for (let dx = -R; dx <= R; dx++) if (!lid[(y + dy) * w + x + dx]) { all = 0; break }
    inner[y * w + x] = all
  }
  let total = 0, inside = 0, lidPx = 0
  for (let k = 0; k < lid.length; k++) {
    if (lid[k]) lidPx++
    if (diff(withF, without, k * 4)) { total++; if (inner[k]) inside++ }
  }
  return { sectionPx: lidPx, floorPxVisibleFromAbove: total, ofWhichInsideTheSection: inside, onItsEdges: total - inside }
})
console.log('  ', JSON.stringify(holes))
console.log('  ', holes.ofWhichInsideTheSection === 0
  ? 'OK — no floor shows through the section itself; the rest is its outline and the side faces a hair off vertical'
  : 'FAIL — the section has holes')
await p.screenshot({ path: 'screenshots/floor-b-section-top.png' })
await orbit({ az: 60, el: 24, dist: 360 })
const deepCracks = await p.evaluate(() => window.__inst.crackTest())
console.log('   oblique, sliced deep —', JSON.stringify(deepCracks))
await p.screenshot({ path: 'screenshots/floor-b-section-oblique.png' })
await openSection(); await slider('#sl-slice-from-top', 0)
await p.evaluate(() => window.__store.getState().setSliceExtended(false)); await openSection()

// ============================================================================
console.log('')
console.log('4. SHELL WELD SEAM — any window pixel that sees straight through to the background')
for (const [name, o] of [
  ['home', { az: 118, el: 25, dist: 430 }],
  ['both cut faces', { az: 45, el: 20, dist: 330 }],
  ['+X face, low', { az: 95, el: 8, dist: 260 }],
  ['+Z face, low', { az: 5, el: 8, dist: 260 }],
  ['D corner (+X / torn -Z)', { az: 150, el: 14, dist: 200 }],
  ['B corner (+Z / torn -X)', { az: 330, el: 14, dist: 200 }],
]) {
  await orbit(o)
  const r = await p.evaluate(() => window.__inst.crackTest())
  console.log(`   ${name.padEnd(26)} window ${String(r.windowPx).padStart(6)} px   background inside windows ${r.backgroundPxInWindows}`)
  await p.screenshot({ path: `screenshots/floor-b-seam-${name.split(' ')[0].replace(/[^a-z+]/gi, '')}.png` })
}

console.log('')
console.log('errors:', errs.length ? errs : 'none')
await b.close()
