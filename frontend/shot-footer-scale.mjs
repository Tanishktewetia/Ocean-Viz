// Footer rows with the scale clause alone and on top of heat, per width — the
// states the narrow-width scale collapse is meant to help.
import { chromium } from 'playwright'

const b = await chromium.launch()
for (const w of [1280, 1366, 1440, 1600, 1920]) {
  const p = await b.newPage({ viewport: { width: w, height: 950 } })
  await p.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
  await p.waitForFunction(() => window.__store?.getState().dataset, undefined, { timeout: 60000 })
  await p.waitForTimeout(1500)
  const rows = () => p.evaluate(() => {
    const f = document.querySelector('.appfoot'); const t = new Set()
    for (const el of f.children) { if (!el.offsetWidth && !el.offsetHeight) continue; t.add(Math.round(el.getBoundingClientRect().top)) }
    return t.size
  })
  const out = []
  await p.evaluate(() => window.__store.setState({ palette: 'viridis', customRange: [24, 30], logScale: true })); await p.waitForTimeout(500)
  out.push(`scale ${await rows()}r`)
  await p.evaluate(() => window.__store.setState({ showIso: true })); await p.waitForTimeout(500)
  out.push(`+iso ${await rows()}r`)
  await p.evaluate(() => window.__store.setState({ showHeat: true })); await p.waitForTimeout(500)
  out.push(`+heat ${await rows()}r`)
  const txt = await p.evaluate(() => document.querySelector('.appfoot .scale-note')?.innerText)
  console.log(String(w).padEnd(5), out.join('  '), ' |', txt)
  await p.close()
}
await b.close()
