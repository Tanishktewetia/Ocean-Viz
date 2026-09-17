// UI audit: every interactive element on each page, whether React wired a
// handler to it, and its size. Plus screenshots. Read-only.
import { chromium } from 'playwright'
const S = 'C:/Users/asmit/AppData/Local/Temp/claude/c--Users-asmit-Desktop-project-ocean/bac1d18e-f47d-4cb0-a190-934f0422ce00/scratchpad/audit/'
import fs from 'fs'; fs.mkdirSync(S, { recursive: true })

const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const errs = []
const inventory = (p) => p.evaluate(() => {
  const out = []
  for (const el of document.querySelectorAll('button, a, input, select, [role=button], [tabindex]')) {
    const r = el.getBoundingClientRect()
    if (!r.width && !r.height) continue
    const pk = Object.keys(el).find((k) => k.startsWith('__reactProps$'))
    const props = pk ? el[pk] : {}
    const handler = ['onClick', 'onChange', 'onInput', 'onPointerDown', 'onMouseDown', 'onKeyDown'].filter((h) => props[h])
    const label = (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || el.getAttribute('href') || el.id || '').replace(/\s+/g, ' ').trim().slice(0, 70)
    out.push({ tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 40), label, handler: handler.join('+') || (el.tagName === 'A' && el.getAttribute('href') ? 'href' : 'NONE'), disabled: el.disabled || false, w: Math.round(r.width), h: Math.round(r.height), focusVisible: getComputedStyle(el).outlineStyle })
  }
  return out
})

const p = await b.newPage({ viewport: { width: 1600, height: 950 } })
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)) })
await p.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await p.waitForFunction(() => window.__store?.getState().dataset, undefined, { timeout: 90000 })
await p.waitForTimeout(2500)
await p.screenshot({ path: S + 'explorer-1600.png' })
const exp = await inventory(p)
// open each rail group to enumerate its controls too
const rail = {}
for (const g of ['Field', 'Section', 'Operational', 'Scale', 'Tools']) {
  await p.click(`.rail-btn[aria-label="${g}"]`); await p.waitForTimeout(400)
  rail[g] = (await inventory(p)).filter((x) => !exp.some((e) => e.label === x.label && e.cls === x.cls))
  await p.screenshot({ path: S + `rail-${g}.png` })
  await p.click(`.rail-btn[aria-label="${g}"]`); await p.waitForTimeout(200)
}
// what the two home buttons + help do
const cam0 = await p.evaluate(() => window.__store.getState().homeNonce)
await p.evaluate(() => window.__oceanCamera.position.set(40, 60, 90))
await p.click('.appbar .ibtn[aria-label="Home view (H)"]'); await p.waitForTimeout(100)
const cam1 = await p.evaluate(() => window.__store.getState().homeNonce)
await p.click('.scene-panel .ibtn[aria-label="Home view (H)"]'); await p.waitForTimeout(100)
const cam2 = await p.evaluate(() => window.__store.getState().homeNonce)
const helpBefore = await p.evaluate(() => document.body.innerHTML.length)
await p.click('.appbar .actions .ibtn:last-child'); await p.waitForTimeout(300)
const helpAfter = await p.evaluate(() => document.body.innerHTML.length)
console.log('HOME appbar nonce', cam0, '->', cam1, '| HOME scene-panel ->', cam2, '| HELP dom change', helpAfter - helpBefore)

await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(900)
await p.screenshot({ path: S + 'explorer-1280.png' })

const pages = {}
for (const r of ['docs', 'roadmap']) {
  await p.setViewportSize({ width: 1600, height: 950 })
  await p.goto(`http://localhost:5173/#/${r}`, { waitUntil: 'networkidle' }); await p.waitForTimeout(1800)
  await p.screenshot({ path: S + `${r}-1600.png` })
  await p.screenshot({ path: S + `${r}-full.png`, fullPage: true })
  pages[r] = await inventory(p)
  pages[r + 'Meta'] = await p.evaluate(() => ({ h: document.documentElement.scrollHeight, headings: [...document.querySelectorAll('main h1, main h2, h1, h2')].slice(0, 40).map((h) => h.tagName + ' ' + h.textContent.trim().slice(0, 60)), scrollers: [...document.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => e.className.toString().slice(0, 30)) }))
  await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(500)
  await p.screenshot({ path: S + `${r}-1280.png` })
}
const line = (x) => `  ${x.handler.padEnd(9)} ${x.disabled ? 'DIS ' : '    '}${String(x.w).padStart(4)}x${String(x.h).padEnd(3)} ${x.tag} .${x.cls.split(' ')[0]} — ${x.label}`
console.log('\nEXPLORER'); exp.forEach((x) => console.log(line(x)))
for (const [g, xs] of Object.entries(rail)) { console.log(`\nRAIL ${g}`); xs.forEach((x) => console.log(line(x))) }
for (const r of ['docs', 'roadmap']) { console.log(`\n${r.toUpperCase()}`, JSON.stringify(pages[r + 'Meta'])); pages[r].forEach((x) => console.log(line(x))) }
console.log('\nerrors', errs.length ? errs : 'none')
await b.close()
