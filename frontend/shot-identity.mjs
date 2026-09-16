// Pixel identity of the block in NORMAL mode, across builds.
//
//   node shot-identity.mjs save  frames-before.json   (on the old build)
//   node shot-identity.mjs check frames-before.json   (on the new build)
//
// Renders only the block and the seafloor (everything that animates or pulses is
// hidden), from fixed cameras, and compares every pixel. "Additive, default
// off" is a claim; this is how it gets checked.
import { chromium } from 'playwright'
import fs from 'fs'

const [mode, file] = process.argv.slice(2)
const VIEWS = [
  { az: 118, el: 25, dist: 430, clip: 0 },
  { az: 45, el: 20, dist: 330, clip: 0 },
  { az: 118, el: 60, dist: 380, clip: 20 },
]

const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1600, height: 950 } })
await p.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await p.waitForFunction(() => window.__store?.getState().dataset && window.__oceanGL && window.__oceanFloor, undefined, { timeout: 90000 })
await p.waitForTimeout(2500)

const frames = []
for (const v of VIEWS) {
  if (v.clip) {
    await p.click('.rail-btn[aria-label="Section"]'); await p.waitForTimeout(400)
    await p.evaluate((c) => { const i = document.querySelector('#sl-slice-from-top'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, String(c)); i.dispatchEvent(new Event('input', { bubbles: true })) }, v.clip)
    await p.waitForTimeout(1200)
    await p.click('.rail-btn[aria-label="Section"]'); await p.waitForTimeout(400)
  }
  await p.evaluate((o) => { window.__store.setState({ homeOrbit: o }); window.__store.getState().goHome() }, { az: v.az, el: v.el, dist: v.dist })
  await p.waitForTimeout(900)
  frames.push(await p.evaluate(() => {
    const gl = window.__oceanGL, ctx = gl.getContext(), scene = window.__oceanScene, cam = window.__oceanCamera
    const hidden = []
    scene.traverse((o) => {
      const keep = o.userData?.pickTarget || o.name === 'seafloor'
      if ((o.isMesh || o.isLine || o.isLineSegments || o.isPoints || o.isSprite) && !keep && o.visible) { o.visible = false; hidden.push(o) }
    })
    gl.render(scene, cam)
    const w = ctx.drawingBufferWidth, h = ctx.drawingBufferHeight
    const a = new Uint8Array(w * h * 4)
    ctx.readPixels(0, 0, w, h, ctx.RGBA, ctx.UNSIGNED_BYTE, a)
    hidden.forEach((o) => { o.visible = true })
    let bin = ''
    for (let i = 0; i < a.length; i += 0x8000) bin += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000))
    return { w, h, b64: btoa(bin) }
  }))
}

if (mode === 'save') {
  fs.writeFileSync(file, JSON.stringify(frames))
  console.log('saved', frames.length, 'frames', frames.map((f) => `${f.w}x${f.h}`).join(' '))
} else {
  const before = JSON.parse(fs.readFileSync(file, 'utf8'))
  frames.forEach((f, i) => {
    const A = Buffer.from(before[i].b64, 'base64'), B = Buffer.from(f.b64, 'base64')
    let diff = 0, maxd = 0
    for (let k = 0; k < A.length; k += 4) {
      const d = Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2])
      if (d) { diff++; maxd = Math.max(maxd, d) }
    }
    const v = VIEWS[i]
    console.log(`   view az ${v.az} el ${v.el}${v.clip ? ` sliced@${v.clip}` : ''}: ${diff} of ${A.length / 4} pixels differ${diff ? ` (max channel-sum diff ${maxd})` : ' — identical'}`)
  })
}
await b.close()
