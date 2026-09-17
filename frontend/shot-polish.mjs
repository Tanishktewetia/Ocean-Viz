// Final UI polish pass — Explorer fixes and the Docs anchor/router collision.
import { chromium } from 'playwright'

const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1280, height: 800 } })
const errs = []
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 200)) })
const ok = (c, s) => console.log(`   ${c ? 'OK  ' : 'FAIL'} ${s}`)

await p.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await p.waitForFunction(() => window.__store?.getState().dataset, undefined, { timeout: 90000 })
await p.waitForTimeout(2000)

console.log('A. APP BAR')
const bar = await p.$$eval('.appbar .actions .ibtn', (n) => n.map((x) => x.getAttribute('aria-label')))
ok(bar.length === 1 && /shortcuts/i.test(bar[0]), `app bar actions: ${JSON.stringify(bar)} (Home only on the 3D panel)`)
ok((await p.$$('.scene-panel .ibtn[aria-label="Home view (H)"]')).length === 1, 'one Home, on the 3D panel')
await p.evaluate(() => { const s = window.__store.getState(), ds = s.dataset; s.setSelected({ lat: 15, lon: 82.5, depthM: 0, world: [0, 0, 0], value: 30, valid: true, kind: 'sea surface' }, 0) })
await p.click('.appbar .help .ibtn'); await p.waitForTimeout(300)
ok(!!(await p.$('.help-pop')), `help opens: ${(await p.$$eval('.help-row', (n) => n.length))} rows`)
await p.screenshot({ path: 'screenshots/polish-1-help.png' })
await p.keyboard.press('Escape'); await p.waitForTimeout(200)
ok(!(await p.$('.help-pop')) && await p.evaluate(() => !!window.__store.getState().selected), 'Esc closes help and does NOT clear the pin')
await p.click('.appbar .help .ibtn'); await p.waitForTimeout(200)
await p.mouse.click(640, 300); await p.waitForTimeout(200)
ok(!(await p.$('.help-pop')), 'outside click closes help')
await p.keyboard.press('Escape'); await p.waitForTimeout(200)

console.log('\nB. RAIL')
await p.click('.rail-btn[aria-label="Tools"]'); await p.waitForTimeout(300)
const tools = await p.$$eval('.rail-panel .layer .name', (n) => n.map((x) => x.textContent))
ok(JSON.stringify(tools) === '["Draw transect"]', `Tools rows: ${JSON.stringify(tools)}`)
ok(/map panel, left of the 3D view/.test(await p.$eval('.rail-panel', (n) => n.textContent)), 'Tools hint points at the map panel')
await p.click('.rail-btn[aria-label="Field"]'); await p.waitForTimeout(300)
ok(/Seafloor relief is always on/.test(await p.$eval('.rail-panel', (n) => n.textContent)) && !(await p.$$eval('.rail-panel .layer .name', (n) => n.some((x) => /Seafloor topography/.test(x.textContent)))), 'seafloor is a note, not a disabled row')
ok((await p.$$eval('.rail-panel .layer .badge', (n) => n.filter((x) => x.textContent === 'SOON').length)) === 2, 'CTD + Drifters SOON stubs kept')
await p.click('.rail-btn[aria-label="Operational"]'); await p.waitForTimeout(300)
const opsOrder = await p.$$eval('.rail-panel .field > .lbl, .rail-panel .layer .name', (n) => n.map((x) => x.textContent))
ok(opsOrder.indexOf('Isosurface') < opsOrder.indexOf('Scenario'), `Operational order: ${opsOrder.join(' | ')}`)
const label = await p.$eval('.rail-btn[aria-label="Operational"] .rail-label', (n) => ({ fs: getComputedStyle(n).fontSize, w: n.scrollWidth, box: n.parentElement.clientWidth }))
ok(parseFloat(label.fs) >= 8 && label.w <= label.box, `rail label ${label.fs}, OPERATIONAL ${label.w}px in a ${label.box}px button`)
ok((await p.$$eval('.rail-panel > .ibtn svg path', (n) => n[0].getAttribute('d'))).startsWith('M3.8'), 'rail close uses the close glyph')

// the depth ruler must not hang its labels under the open panel
await p.click('.rail-btn[aria-label="Operational"]'); await p.waitForTimeout(200)
await p.click('.rail-btn[aria-label="Section"]'); await p.waitForTimeout(500)
const ruler = await p.evaluate(() => {
  const host = document.querySelector('.scene-host'), panel = document.querySelector('.rail-panel')
  const pr = panel.getBoundingClientRect()
  const texts = [...document.querySelectorAll('.depth-ruler text')].map((t) => t.getBoundingClientRect())
  return { n: texts.length, under: texts.filter((r) => r.left < pr.right && r.right > pr.left).length, host: host.style.cssText }
})
ok(ruler.n > 0 && ruler.under === 0, `depth ruler: ${ruler.n} labels, ${ruler.under} under the rail panel`)
await p.screenshot({ path: 'screenshots/polish-2-rail-ruler.png' })
await p.click('.rail-btn[aria-label="Section"]'); await p.waitForTimeout(200)

console.log('\nC. CHARTS + CARDS')
const foot = await p.evaluate(() => {
  const f = document.querySelector('.chart-transect .chart-opts')
  const kids = [...f.children].filter((c) => c.offsetWidth).map((c) => c.getBoundingClientRect())
  let overlap = 0
  for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
    const a = kids[i], c = kids[j]
    if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) overlap++
  }
  const sel = [...f.querySelectorAll('select')].map((s) => s.scrollWidth <= s.clientWidth + 1)
  const cb = getComputedStyle(f.querySelector('input[type=checkbox]'))
  return { overlap, selectsFit: sel.every(Boolean), right: Math.max(...kids.map((k) => k.right)), fRight: f.getBoundingClientRect().right, cb: cb.width + ' ' + cb.appearance }
})
ok(foot.overlap === 0 && foot.right <= foot.fRight + 1, `transect footer at 1280: ${foot.overlap} overlaps, contained ${foot.right.toFixed(0)} <= ${foot.fRight.toFixed(0)}, checkbox ${foot.cb}`)
await p.keyboard.press('Escape'); await p.waitForTimeout(300)
const d26 = await p.$$eval('.stat', (n) => n.map((x) => [x.querySelector('.stat-label')?.textContent, x.querySelector('.stat-sub')?.textContent]).filter(([k]) => k === 'D26' || k === 'TCHP'))
ok(d26.find(([k]) => k === 'D26')?.[1] === 'depth of the 26 °C isotherm', `empty cards: ${JSON.stringify(d26)}`)
await p.screenshot({ path: 'screenshots/polish-3-explorer-1280.png' })

console.log('\nD. DOCS — the user guide, and its anchors (hash router collision)')
await p.setViewportSize({ width: 1600, height: 950 })
await p.goto('http://localhost:5173/#/docs', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500)
const links = await p.$$eval('.docs-body a[href^="#"]:not([href^="#/"])', (n) => n.length)
const head = await p.evaluate(() => ({ title: document.querySelector('.docs-title')?.textContent, chapters: document.querySelectorAll('.docs-toc a.lvl1').length, first: document.querySelector('.docs-toc a.lvl1')?.textContent, bar: [...document.querySelectorAll('.appbar .ctx .cell')].map((c) => c.textContent).join(' | ') }))
ok(head.title === 'User Guide' && head.chapters === 10 && /^1What Ocean-Viz is for/.test(head.first), `Docs renders the user guide: "${head.title}", ${head.chapters} chapters, first "${head.first}"; app bar ${head.bar}`)
const visible = await p.evaluate(() => document.querySelector('.page-body').innerText)
const leaks = visible.match(/\/(dataset|slice|currents\/|bathymetry|point\?|argo\/|gliders\/)|uvicorn|FastAPI|localhost|\.jsx\b|\.py\b|PROJECT_DOCUMENTATION|README\.md/g)
ok(!leaks, `rendered Docs text names no endpoints, files or frameworks${leaks ? ': ' + leaks.join(', ') : ''}`)
await p.screenshot({ path: 'screenshots/polish-4-docs-top.png' })
await p.click('.docs-toc a.lvl1 >> nth=5'); await p.waitForTimeout(1200)
let st = await p.evaluate(() => ({ hash: location.hash, docs: !!document.querySelector('.docs-body'), top: document.querySelector('.docs-body')?.scrollTop }))
ok(st.docs && st.top > 1000, `sidebar link: stays on Docs, scrolled to ${st.top}`)
await p.screenshot({ path: 'screenshots/polish-5-docs-chapter.png' })
const xref = p.locator('.docs-article a[href="#5-colour-and-scale"]').first()
await xref.click(); await p.waitForTimeout(1000)
st = await p.evaluate(() => ({ hash: location.hash, docs: !!document.querySelector('.docs-body') }))
ok(st.docs && /5-colour-and-scale/.test(st.hash), `in-guide cross-reference: ${st.hash}  (${links} in-body anchors)`)
const bad = await p.evaluate(() => [...document.querySelectorAll('.docs-body a[href^="#"]:not([href^="#/"])')].map((a) => decodeURIComponent(a.getAttribute('href').slice(1))).filter((id) => !document.getElementById(id)))
ok(bad.length === 0, `anchors with no target: ${bad.length}${bad.length ? ' ' + JSON.stringify(bad.slice(0, 6)) : ''}`)
const p2 = await b.newPage({ viewport: { width: 1600, height: 950 } })
await p2.goto('http://localhost:5173/#/docs#6-operational-layers-and-the-science-behind-them', { waitUntil: 'networkidle' }); await p2.waitForTimeout(1500)
ok(await p2.evaluate(() => { const h = document.getElementById('6-operational-layers-and-the-science-behind-them'); return !!h && Math.abs(h.getBoundingClientRect().top - document.querySelector('.docs-body').getBoundingClientRect().top) < 60 }), 'deep link #/docs#slug opens on that section')

console.log('\nE. ROADMAP')
await p.goto('http://localhost:5173/#/roadmap', { waitUntil: 'networkidle' }); await p.waitForTimeout(1200)
const rm = await p.evaluate(() => ({
  rows: [...document.querySelectorAll('.rm-row')].map((r) => ({ name: r.querySelector('h4').textContent, tag: r.querySelector('.badge').textContent, next: !!r.querySelector('.rm-next') })),
  scorecard: /of \d+ stated needs|stated needs met|operational layers live|five stated/i.test(document.querySelector('.roadmap').textContent),
  headed: !!document.getElementById('rm-next') && !!document.getElementById('rm-out'),
  bar: [...document.querySelectorAll('.appbar .ctx .cell')].map((c) => c.textContent),
  leaks: document.querySelector('.page-body').innerText.match(/\/(dataset|slice|currents\/|bathymetry|point\?|argo\/|gliders\/)|uvicorn|FastAPI|React|three\.js|xarray|CORS|localhost|\.jsx\b|\.py\b|_SPEC\.md|PROJECT_DOCUMENTATION/g),
}))
// The three things that are only partly done must stay PARTIAL, and each must
// say what works and what is next; everything else must be usable today.
const partial = rm.rows.filter((r) => r.tag === 'PARTIAL').map((r) => r.name)
ok(JSON.stringify(partial) === JSON.stringify(['Instrument networks', 'Time', 'An extensible platform'])
  && rm.rows.every((r) => (r.tag === 'PARTIAL') === r.next),
  `badges: ${rm.rows.length - partial.length} LIVE, PARTIAL = ${partial.join(', ')}; every PARTIAL carries a Next note`)
ok(!rm.scorecard && rm.headed, `no self-scoring or stated-needs scorecard (${rm.scorecard}); roadmap and out-of-scope kept (${rm.headed})`)
ok(!rm.leaks, `rendered Roadmap text names no endpoints, files or frameworks${rm.leaks ? ': ' + rm.leaks.join(', ') : ''}`)
ok(rm.bar.length === 2, `app bar context on Roadmap: ${rm.bar.join(' | ')}`)
await p.screenshot({ path: 'screenshots/polish-6-roadmap-top.png' })
await p.click('.rm-jump a >> nth=4'); await p.waitForTimeout(1200)
ok(await p.evaluate(() => location.hash === '#/roadmap' && !!document.querySelector('.roadmap')), 'in-page jump keeps the Roadmap route')
await p.screenshot({ path: 'screenshots/polish-7-roadmap-next.png' })
await p.setViewportSize({ width: 1280, height: 800 })
await p.goto('http://localhost:5173/#/docs', { waitUntil: 'networkidle' }); await p.waitForTimeout(1000)
const over = await p.evaluate(() => { const bd = document.querySelector('.docs-body'); return bd.scrollWidth - bd.clientWidth })
ok(over <= 1, `Docs at 1280: body horizontal overflow ${over}px (tables scroll inside their own box)`)
await p.screenshot({ path: 'screenshots/polish-8-docs-1280.png' })

console.log('\nerrors:', errs.length ? errs : 'none')
await b.close()
