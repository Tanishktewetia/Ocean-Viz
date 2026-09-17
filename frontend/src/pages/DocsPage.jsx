import { useEffect, useMemo, useRef, useState } from 'react'
import raw from '../../../PROJECT_DOCUMENTATION.md?raw'
import { renderMarkdown, scanHeadings } from './markdown.js'

// The full technical reference, rendered from the repo's own
// PROJECT_DOCUMENTATION.md via Vite's ?raw import — ONE source of truth. The
// page cannot drift from the document, because it IS the document.
//
// Lazy-loaded from App.jsx, so the 250 kB of Markdown never enters the
// Explorer bundle.

export default function DocsPage() {
  const html = useMemo(() => renderMarkdown(raw), [])
  const heads = useMemo(() => scanHeadings(raw), [])
  const bodyRef = useRef(null)
  const [active, setActive] = useState(heads[0]?.slug ?? '')

  // Chapters, with their subsections nested. A flat list of all 212 headings is
  // a wall you scroll past rather than a map you navigate by, so the subsections
  // of the chapter you are actually in are the only ones on screen.
  const tree = useMemo(() => {
    const out = []
    for (const h of heads) {
      if (h.level === 1 || !out.length) out.push({ ...h, kids: [] })
      else out[out.length - 1].kids.push(h)
    }
    return out
  }, [heads])

  const openTop = useMemo(() => (
    tree.find((t) => t.slug === active || t.kids.some((k) => k.slug === active))?.slug ?? ''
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

  return (
    <div className="page-body docs">
      <aside className="docs-toc" aria-label="Contents">
        <div className="docs-toc-head">
          <span className="lbl">Contents</span>
          <span className="docs-meta">{tree.length} chapters</span>
        </div>
        <nav>
          {tree.map((t) => (
            <div key={t.slug} className={`toc-grp${openTop === t.slug ? ' open' : ''}`}>
              <a
                href={`#${t.slug}`}
                onClick={(e) => go(e, t.slug)}
                className={`lvl1${active === t.slug ? ' on' : ''}`}
              >
                {t.text}
              </a>
              {openTop === t.slug && t.kids.map((k) => (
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

      {/* The source is a repo file we authored, not user input, so it is
          rendered as-is. If this ever renders anything fetched, sanitize. */}
      <article
        className="docs-body"
        ref={bodyRef}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  )
}
