import { useEffect, useMemo, useRef, useState } from 'react'
import raw from '../../../PROJECT_DOCUMENTATION.md?raw'
import { marked } from 'marked'
import { renderMarkdown, scanHeadings } from './markdown.js'

// The full technical reference, rendered from the repo's own
// PROJECT_DOCUMENTATION.md via Vite's ?raw import — ONE source of truth. The
// page cannot drift from the document, because it IS the document.
//
// Lazy-loaded from App.jsx, so the 250 kB of Markdown never enters the
// Explorer bundle.

// The file opens with a title, a provenance blockquote and a hand-written
// contents table. On this page the sidebar IS the contents and the header is
// designed, so those three are lifted out of the body rather than rendered as a
// Markdown dump above the first chapter. The file itself is untouched.
function splitFrontMatter(src) {
  const title = (/^#\s+(.+)$/m.exec(src) || [, 'Documentation'])[1].trim()
  const firstChapter = src.search(/^#\s+1\.\s/m)
  const front = firstChapter > 0 ? src.slice(0, firstChapter) : ''
  const body = firstChapter > 0 ? src.slice(firstChapter) : src
  // blockquote paragraphs in the front matter, unquoted
  const quote = front.split('\n').filter((l) => l.startsWith('>')).map((l) => l.replace(/^>\s?/, '')).join('\n')
  const paras = quote.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  return { title, lede: paras[0] ?? '', notes: paras.slice(1), body }
}

// Presentation-only passes over the rendered HTML: chapter numbers set apart
// from their titles, tables in a scroll container, diagram sources labelled.
function dress(html) {
  return html
    .replace(/<h1 id="([^"]+)">(\d+)\.\s*/g, '<h1 id="$1"><span class="ch-n">$2</span>')
    .replace(/<table>/g, '<div class="tbl"><table>')
    .replace(/<\/table>/g, '</table></div>')
    .replace(/<pre><code class="language-mermaid">/g, '<pre class="diagram-src" data-label="Diagram source · Mermaid"><code class="language-mermaid">')
}

const inline = (md) => marked.parseInline(md)

export default function DocsPage() {
  const doc = useMemo(() => splitFrontMatter(raw), [])
  const html = useMemo(() => dress(renderMarkdown(doc.body)), [doc])
  const heads = useMemo(() => scanHeadings(doc.body), [doc])
  const lines = useMemo(() => raw.split('\n').length, [])
  const bodyRef = useRef(null)
  const [active, setActive] = useState(heads[0]?.slug ?? '')

  // Chapters, with their subsections nested. A flat list of all 212 headings is
  // a wall you scroll past rather than a map you navigate by, so the subsections
  // of the chapter you are actually in are the only ones on screen.
  const tree = useMemo(() => {
    const out = []
    for (const h of heads) {
      if (h.level === 1 || !out.length) {
        const m = /^(\d+)\.\s*(.*)$/.exec(h.text)
        out.push({ ...h, n: m?.[1] ?? '', title: m?.[2] ?? h.text, kids: [] })
      } else out[out.length - 1].kids.push(h)
    }
    return out
  }, [heads])

  const openTop = useMemo(() => (
    tree.find((t) => t.slug === active || t.kids.some((k) => k.slug === active))
  ), [tree, active])

  // Highlight the section currently under the top of the viewport. Threshold
  // rather than IntersectionObserver: chapters here are far taller than the
  // viewport, so "which heading did we last pass" is the honest question.
  useEffect(() => {
    const el = bodyRef.current
    if (!el) return undefined
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const marks = el.querySelectorAll('h1[id], h2[id]')
        let current = marks[0]?.id ?? ''
        for (const m of marks) {
          if (m.getBoundingClientRect().top - el.getBoundingClientRect().top > 90) break
          current = m.id
        }
        setActive(current)
      })
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => { el.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame) }
  }, [])

  // The app routes on the hash (#/docs), and the document's own anchors are
  // hashes too (#16-netcdf-...). Left to the browser, following one replaced
  // #/docs, the router read an unknown route and fell back to Explorer — every
  // cross-reference in the document emptied the page. So in-document anchors
  // never touch location.hash: they scroll, and the address records the section
  // as #/docs#slug, which the router already reads as "docs".
  const scrollTo = (id, smooth = true) => {
    const el = bodyRef.current?.querySelector(`#${CSS.escape(id)}`)
    if (!el) return false
    el.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' })
    history.replaceState(null, '', `#/docs#${id}`)
    return true
  }
  const go = (e, id) => { e.preventDefault(); scrollTo(id) }

  // every in-body link, by delegation — the body is one HTML string
  useEffect(() => {
    const el = bodyRef.current
    if (!el) return undefined
    const onClick = (e) => {
      const a = e.target.closest('a[href^="#"]')
      if (!a || !el.contains(a)) return
      const href = a.getAttribute('href')
      if (href.startsWith('#/')) return            // a real route: let it through
      e.preventDefault()
      scrollTo(decodeURIComponent(href.slice(1)))
    }
    el.addEventListener('click', onClick)
    // arriving on #/docs#slug (a shared link, or Back) lands on that section
    const deep = window.location.hash.split('#')[2]
    if (deep) requestAnimationFrame(() => scrollTo(decodeURIComponent(deep), false))
    return () => el.removeEventListener('click', onClick)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const chapterIdx = openTop ? tree.indexOf(openTop) + 1 : 1

  return (
    <div className="page-body docs">
      <aside className="docs-toc" aria-label="Contents">
        <div className="docs-toc-head">
          <span className="lbl">Contents</span>
          <span className="docs-meta">{chapterIdx} / {tree.length}</span>
        </div>
        <nav>
          {tree.map((t) => (
            <div key={t.slug} className={`toc-grp${openTop === t ? ' open' : ''}`}>
              <a
                href={`#${t.slug}`}
                onClick={(e) => go(e, t.slug)}
                className={`lvl1${active === t.slug ? ' on' : ''}`}
              >
                <span className="toc-n">{t.n}</span>
                <span className="toc-t">{t.title}</span>
              </a>
              {openTop === t && t.kids.map((k) => (
                <a
                  key={k.slug}
                  href={`#${k.slug}`}
                  onClick={(e) => go(e, k.slug)}
                  className={`lvl2${active === k.slug ? ' on' : ''}`}
                >
                  {k.text}
                </a>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <div className="docs-body" ref={bodyRef}>
        <header className="docs-head">
          <h1 className="docs-title">{doc.title.replace(/^Ocean-Viz\s*—\s*/, '')}</h1>
          <p className="docs-lede" dangerouslySetInnerHTML={{ __html: inline(doc.lede) }} />
          <dl className="docs-facts">
            <div><dt>Source</dt><dd><code>PROJECT_DOCUMENTATION.md</code></dd></div>
            <div><dt>Chapters</dt><dd>{tree.length}</dd></div>
            <div><dt>Length</dt><dd>{lines.toLocaleString()} lines</dd></div>
            <div><dt>Method</dt><dd>read from source and live responses</dd></div>
          </dl>
          {doc.notes.map((n, i) => (
            <p key={i} className="docs-note" dangerouslySetInnerHTML={{ __html: inline(n) }} />
          ))}
        </header>

        {/* The source is a repo file we authored, not user input, so it is
            rendered as-is. If this ever renders anything fetched, sanitize. */}
        <article className="docs-article" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </div>
  )
}
