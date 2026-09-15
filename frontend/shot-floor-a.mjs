// Seafloor Step A: the terrain surface exists, agrees with the cut-face floor
// line, and costs what it costs. The block still hides it — that is Step B.
import { chromium } from 'playwright'

const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1600, height: 950 } })
const errs = []
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()) })

await p.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await p.waitForFunction(() => window.__store?.getState().dataset && window.__oceanFloor, undefined, { timeout: 90000 })
await p.waitForTimeout(2500)

console.log('1. BUILT')
console.log('  ', JSON.stringify(await p.evaluate(() => window.__oceanFloor)))

console.log('')
console.log('2. AGREES WITH THE SHADER FLOOR LINE ON THE CUT FACES')
// The block shader's floor at a point: bilinear read of the 512² R8 texture at
// huv, mapped through uFloorRange. Compare with the mesh along the +X and +Z
// faces, where the two actually meet on screen.
const seam = await p.evaluate(() => {
  const ds = window.__store.getState().dataset
  const tex = ds.height.image
  const N = tex.width, data = tex.data
  const { spanX, spanZ, boxDepth } = ds.map
  const exag = window.__store.getState().vertExag
  const floorAt = (x, z) => {
    const u = Math.min(0.998, Math.max(0.002, x / spanX + 0.5))
    const w = Math.min(0.998, Math.max(0.002, z / spanZ + 0.5))
    const fx = u * N - 0.5, fz = w * N - 0.5
    const x0 = Math.max(0, Math.floor(fx)), z0 = Math.max(0, Math.floor(fz))
    const x1 = Math.min(N - 1, x0 + 1), z1 = Math.min(N - 1, z0 + 1)
    const tx = Math.min(1, Math.max(0, fx - x0)), tz = Math.min(1, Math.max(0, fz - z0))
    const at = (i, j) => data[j * N + i] / 255
    const v = (at(x0, z0) * (1 - tx) + at(x1, z0) * tx) * (1 - tz)
      + (at(x0, z1) * (1 - tx) + at(x1, z1) * tx) * tz
    return -boxDepth + v * boxDepth          // unexaggerated world Y
  }
  let g = null
  window.__oceanScene.traverse((o) => { if (o.name === 'seafloor') g = o.geometry })
  const pos = g.attributes.position.array
  const S = Math.round(Math.sqrt(pos.length / 3)) - 1
  const cols = S + 1
  let worst = 0, sum = 0, n = 0
  for (let r = 0; r <= S; r++) {           // +X face: last column
    const k = r * cols + S
    const d = Math.abs(pos[k * 3 + 1] - floorAt(pos[k * 3], pos[k * 3 + 2]))
    worst = Math.max(worst, d); sum += d; n++
  }
  for (let c = 0; c <= S; c++) {           // +Z face: last row
    const k = S * cols + c
    const d = Math.abs(pos[k * 3 + 1] - floorAt(pos[k * 3], pos[k * 3 + 2]))
    worst = Math.max(worst, d); sum += d; n++
  }
  // one 8-bit texture step, the resolution the shader's own line has
  const step = boxDepth / 255
  return { samples: n, meanWorld: +(sum / n * exag).toFixed(4), worstWorld: +(worst * exag).toFixed(4),
           oneTexelStepWorld: +(step * exag).toFixed(4), exag }
})
console.log('  ', JSON.stringify(seam))
console.log('   worst / one 8-bit step:', (seam.worstWorld / seam.oneTexelStepWorld).toFixed(2),
  '(≤ ~0.5 means the mesh is as close as the texture can express)')

// perf baseline for Step B: forced renders, synchronised with gl.finish
const perf = async (label) => {
  const r = await p.evaluate(async () => {
    const gl = window.__oceanGL, scene = window.__oceanScene, cam = window.__oceanCamera
    const ctx = gl.getContext()
    // readPixels forces the pipeline to drain; finish() alone returns early on
    // the software rasteriser and measured 0.2 ms for a full frame
    const px = new Uint8Array(4)
    const sync = () => ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px)
    for (let i = 0; i < 5; i++) { gl.render(scene, cam); sync() }
    const t = []
    for (let i = 0; i < 30; i++) {
      const t0 = performance.now(); gl.render(scene, cam); sync(); t.push(performance.now() - t0)
    }
    t.sort((a, b) => a - b)
    return { median: +t[15].toFixed(1), p90: +t[27].toFixed(1) }
  })
  console.log(`   ${label.padEnd(28)} median ${r.median} ms  p90 ${r.p90} ms`)
  return r
}
console.log('')
console.log('3. RENDER COST (headless software GL — compare, do not quote)')
await perf('with terrain, home view')
await p.evaluate(() => window.__oceanScene.traverse((o) => { if (o.name === 'seafloor') o.visible = false }))
await perf('terrain hidden (pre-floor cost)')
await p.evaluate(() => window.__oceanScene.traverse((o) => { if (o.name === 'seafloor') o.visible = true }))

await p.screenshot({ path: 'screenshots/floor-a-1-block.png' })

console.log('')
console.log('4. THE TERRAIN ITSELF — block hidden for inspection only')
const toggleBlock = (v) => p.evaluate((vis) => {
  window.__oceanScene.traverse((o) => {
    if (o.isMesh && o.userData?.pickTarget) o.visible = vis
    if (o.type === 'LineSegments' && o.parent?.children.some((c) => c.userData?.pickTarget)) o.visible = vis
  })
}, v)
await toggleBlock(false)
await p.waitForTimeout(500)
await p.screenshot({ path: 'screenshots/floor-a-2-terrain.png' })
await p.evaluate(() => window.__store.setState({ showFloorTexture: false }))
await p.waitForTimeout(1500)
await toggleBlock(false)
await p.waitForTimeout(400)
await p.screenshot({ path: 'screenshots/floor-a-3-relief-only.png' })
console.log('   texture off rebuild:', JSON.stringify(await p.evaluate(() => window.__oceanFloor)))
await p.evaluate(() => window.__store.setState({ showFloorTexture: true }))
await p.waitForTimeout(1500)

// closer, lower — the slope and the shelf
await p.evaluate(() => window.__store.setState({ homeOrbit: { az: 150, el: 22, dist: 250 } }))
await p.evaluate(() => window.__store.getState().goHome())
await p.waitForTimeout(800)
await toggleBlock(false)
await p.waitForTimeout(400)
await p.screenshot({ path: 'screenshots/floor-a-4-close.png' })

console.log('')
console.log('errors:', errs.length ? errs : 'none')
await b.close()
