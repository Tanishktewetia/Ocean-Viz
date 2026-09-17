import TopNav from './TopNav.jsx'
import HelpPopover from './HelpPopover.jsx'
import { IconWave } from './icons.jsx'

const PAGE_CTX = {
  docs: [['Reference', <em key="d">PROJECT_DOCUMENTATION.md</em>], ['Read from', 'source code + live API']],
  roadmap: [['Built for', <em key="r">SIH PS 26067</em>], ['For', 'INCOIS · Ministry of Earth Sciences']],
}

// One header for all three pages. The context cells and the view actions
// describe a loaded tile, so they stand down on Docs and Roadmap rather than
// being duplicated into a second, nearly-identical bar.
export default function AppBar({ dataset, route = 'explorer' }) {
  const m = dataset?.meta
  const b = m?.bbox
  const deg = (v, pos, neg) => `${Math.abs(v).toFixed(1)}°${v >= 0 ? pos : neg}`
  const onExplorer = route === 'explorer'

  return (
    <header className="appbar">
      <div className="brand">
        <IconWave size={19} className="mark" />
        <div>
          <div className="name">Ocean-Viz</div>
          <div className="tag">Volumetric ocean explorer</div>
        </div>
      </div>

      <TopNav route={route} />

      {onExplorer && m && (
        <div className="ctx">
          <div className="cell">
            <span className="k">Model</span>
            <span className="v"><em>{m.volume.source}</em> · 1/12°</span>
          </div>
          <div className="cell">
            <span className="k">Date</span>
            <span className="v">{m.date}</span>
          </div>
          <div className="cell">
            <span className="k">Region</span>
            <span className="v">
              {deg(b.lat_min, 'N', 'S')}–{deg(b.lat_max, 'N', 'S')}&ensp;
              {deg(b.lon_min, 'E', 'W')}–{deg(b.lon_max, 'E', 'W')}
            </span>
          </div>
          <div className="cell">
            <span className="k">Field</span>
            <span className="v">
              {m.volume.variableLabel} {m.volume.units} · 0–{m.volume.maxDepthM.toFixed(0)} m
            </span>
          </div>
        </div>
      )}

      {/* Docs and Roadmap describe the project, not a tile, so they name what
          the page is instead of leaving the bar empty but for the ?. */}
      {!onExplorer && PAGE_CTX[route] && (
        <div className="ctx">
          {PAGE_CTX[route].map(([k, v]) => (
            <div className="cell" key={k}>
              <span className="k">{k}</span>
              <span className="v">{v}</span>
            </div>
          ))}
        </div>
      )}

      <span className="spacer" />

      {/* Home lives on the 3D panel it moves, not here twice. */}
      <div className="actions">
        <HelpPopover />
      </div>
    </header>
  )
}
