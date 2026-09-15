// Frame cost, same camera, same tile — run once per build and compare.
import { chromium } from 'playwright'
const label = process.argv[2] || 'build'
// --gpu: the machine's real GPU through ANGLE/D3D11. Without it headless
// Chromium falls back to SwiftShader, whose absolute numbers mean nothing.
const gpu = process.argv.includes('--gpu')
const b = await chromium.launch(gpu
  ? { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }
  : {})
// --hidpi-fullscreen: the worst case a demo can put it in — fullscreen canvas at
// the app's own DPR cap (1.75), about 4.5 million pixels a frame
const hidpi = process.argv.includes('--hidpi-fullscreen')
const p = await b.newPage({ viewport: { width: 1600, height: 950 }, deviceScaleFactor: hidpi ? 1.75 : 1 })
await p.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await p.waitForFunction(() => window.__oceanFloor, undefined, { timeout: 90000 })
await p.waitForTimeout(2500)
if (hidpi) {
  await p.evaluate(() => window.__store.getState().setSceneExpanded(true))
  await p.waitForTimeout(1500)
}
const info = await p.evaluate(() => {
  const ctx = window.__oceanGL.getContext()
  const ext = ctx.getExtension('WEBGL_debug_renderer_info')
  return { renderer: ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ctx.getParameter(ctx.RENDERER),
           size: [ctx.drawingBufferWidth, ctx.drawingBufferHeight] }
})
const run = () => p.evaluate(() => {
  const gl = window.__oceanGL, scene = window.__oceanScene, cam = window.__oceanCamera, ctx = gl.getContext()
  const px = new Uint8Array(4), sync = () => ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px)
  for (let i = 0; i < 6; i++) { gl.render(scene, cam); sync() }
  const t = []; for (let i = 0; i < 80; i++) { const t0 = performance.now(); gl.render(scene, cam); sync(); t.push(performance.now() - t0) }
  t.sort((a, b) => a - b); return { median: +t[40].toFixed(2), p90: +t[72].toFixed(2) }
})
const views = [
  ['home', { az: 118, el: 25, dist: 430 }],
  ['close, window-facing', { az: 60, el: 18, dist: 240 }],
]
const floorOff = process.argv.includes('--no-floor')
console.log(label, '·', info.renderer, '·', info.size.join('x'))
for (const [name, orbit] of views) {
  await p.evaluate((o) => { window.__store.setState({ homeOrbit: o }); window.__store.getState().goHome() }, orbit)
  await p.waitForTimeout(700)
  if (floorOff) await p.evaluate(() => window.__oceanScene.traverse((o) => { if (o.name === 'seafloor') o.visible = false }))
  const r = await run()
  console.log(`   ${name.padEnd(22)} median ${String(r.median).padStart(6)} ms   p90 ${String(r.p90).padStart(6)} ms`)
}
await b.close()
