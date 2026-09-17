import { useEffect, useRef, useState } from 'react'
import { IconButton } from './Panel.jsx'
import { IconHelp } from './icons.jsx'

// The "?" in the app bar. It used to be a native tooltip on a button that did
// nothing on click. Every row here is a handler that exists: App.jsx (H, Esc),
// SectionControls (← → while SECTION is open), PinnedControls (↑ ↓ while a
// point is pinned), ScenePanel (Esc leaves full view), PointSelection (click,
// and the two-click transect). Esc is listed in the order the handlers actually
// take it: this popover and full view listen in the capture phase.
const ROWS = [
  ['View', [
    [['drag'], 'orbit the block'],
    [['scroll'], 'zoom'],
    [['H'], 'home view'],
  ]],
  ['Read', [
    [['hover'], 'read the value under the cursor'],
    [['click'], 'pin a point — profile, transect and stat cards follow it'],
    [['↑', '↓'], 'step the pinned depth cursor one model level'],
    [['←', '→'], 'step the top slice one level (SECTION panel open)'],
  ]],
  ['Tools', [
    [['click', 'click'], 'place A and B while drawing a transect (TOOLS)'],
    [['drag'], 'on the map panel: box a new region'],
  ]],
  ['Back out', [
    [['Esc'], 'close this · else leave full view · else cancel a transect being drawn · else clear the pin'],
  ]],
]

export default function HelpPopover() {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    // capture phase, so Esc closes this before it reaches the pin or full view
    const onKey = (e) => { if (e.code === 'Escape') { e.stopPropagation(); setOpen(false) } }
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('pointerdown', onDown, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('pointerdown', onDown, true)
    }
  }, [open])

  return (
    <div className="help" ref={ref}>
      <IconButton label="Keyboard and mouse shortcuts" active={open} onClick={() => setOpen(!open)}>
        <IconHelp size={14} />
      </IconButton>
      {open && (
        <div className="help-pop" role="dialog" aria-label="Shortcuts">
          <div className="help-head">
            <span className="lbl">Shortcuts</span>
            <span className="help-sub">Explorer</span>
          </div>
          {ROWS.map(([group, rows]) => (
            <section key={group} className="help-grp">
              <h3>{group}</h3>
              <dl>
                {rows.map(([keys, what]) => (
                  <div key={what} className="help-row">
                    <dt>{keys.map((k, i) => <kbd key={i}>{k}</kbd>)}</dt>
                    <dd>{what}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
