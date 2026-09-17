// Information-disclosure check on the shipped Docs and Roadmap bundles.
// Run after `npx vite build`. Every hit is printed with context; the success
// condition is zero hits in both page chunks.
import fs from 'fs'
import path from 'path'

// `--control <file>` runs the same rules over any file instead, to show they
// do catch things (the technical reference should light up everywhere).
const control = process.argv.indexOf('--control')
const dir = control > 0 ? path.dirname(process.argv[control + 1]) : 'dist/assets'
const chunks = control > 0
  ? [path.basename(process.argv[control + 1])]
  : fs.readdirSync(dir).filter((f) => /^(DocsPage|RoadmapPage|markdown)-.*\.js$/.test(f))

const RULES = {
  'endpoint path': /\/(api|dataset|slice\/volume|currents\/(meta|field)|bathymetry(\/meta|\/height)?|point|argo\/(floats|profile)|gliders\/tracks?|regions|health)\b(?=[?"'`\s/]|$)/g,
  'port / host': /\b(localhost|127\.0\.0\.1|:8000|:5173)\b/g,
  // `.jsx(` / `.jsxs(` are the compiled JSX runtime's calls, not filenames
  'file path': /\b[\w-]+\.(jsx|py|mjs|env|nc|bin)\b(?!s?\()|\b(backend|frontend|adapters|node_modules|src)\/|PROJECT_DOCUMENTATION|OPERATIONAL_LAYER_SPEC|INTERACTION_LAYER_SPEC|PRODUCT\.md|README\.md|\.env\b/g,
  'framework / library': /\b(FastAPI|uvicorn|xarray|copernicusmarine|numpy|zustand|recharts|Playwright|WebGL2?|GLSL3?|three\.js|React|Vite|Python|Node\.js|CORS|ERDDAP|RG8|Data3DTexture|marching[- ]tetrahedra|OrbitControls)\b/g,
  // bare "token" is the Markdown parser's own vocabulary, so it is not a rule
  'credential / env': /\b(CMEMS_\w+|password|api[_-]?key|access[_-]?token|secret)\b/gi,
}

let total = 0
for (const f of chunks) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8')
  console.log(`\n${f}  (${(src.length / 1024).toFixed(1)} kB)`)
  for (const [name, re] of Object.entries(RULES)) {
    const hits = [...src.matchAll(re)]
    total += hits.length
    console.log(`   ${hits.length ? 'HIT ' : 'ok  '} ${name.padEnd(20)} ${hits.length}`)
    for (const h of hits.slice(0, 8)) {
      const i = h.index
      console.log(`        …${src.slice(Math.max(0, i - 50), i + 40).replace(/\s+/g, ' ')}…`)
    }
  }
}
// the scan only means something if the content really is in these chunks
const read = (prefix) => fs.readFileSync(path.join(dir, chunks.find((f) => f.startsWith(prefix))), 'utf8')
if (control < 0) {
  const present = /tropical cyclone heat potential/i.test(read('DocsPage'))
    && /Glossary/.test(read('DocsPage')) && /Production hosting/.test(read('RoadmapPage'))
  console.log(`\ncontent present in the chunks: ${present}`)
}
console.log(total ? `${total} HITS` : 'CLEAN — zero hits in both page bundles')
