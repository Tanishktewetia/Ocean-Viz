// Footer rows per layer state at five widths — the quick table, no glider load.
import { chromium } from 'playwright'

const b = await chromium.launch()
const texts = {}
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
  const text = () => p.evaluate(() => document.querySelector('.appfoot').innerText.replace(/\s+/g, ' ').trim())
  const out = []
  const snap = async (k) => { out.push([k, await rows()]); if (w === 1600) texts[k] = await text() }
  await snap('default')
  await p.evaluate(() => window.__store.setState({ showIso: true })); await p.waitForTimeout(600); await snap('+iso')
  await p.locator('.rail-btn[aria-label="Field"]').click(); await p.waitForTimeout(300)
  await p.locator('.rail-panel .layer', { hasText: 'Current flow lines' }).click()
  await p.waitForFunction(() => document.querySelector('.flow-chip'), undefined, { timeout: 120000 }).catch(() => {})
  await p.waitForTimeout(1000); await snap('+currents')
  await p.evaluate(() => window.__store.setState({ showHeat: true })); await p.waitForTimeout(600); await snap('+heat')
  await p.evaluate(() => window.__store.setState({ palette: 'viridis', customRange: [24, 30], logScale: true })); await p.waitForTimeout(600); await snap('+scale')
  console.log(String(w).padEnd(5), out.map(([k, v]) => `${k} ${v}r`).join('  '))
  await p.close()
}
if (process.argv.includes('--text')) {
  console.log('')
  for (const [k, t] of Object.entries(texts)) console.log(`1600 ${k}:\n   ${t}`)
}
await b.close()
