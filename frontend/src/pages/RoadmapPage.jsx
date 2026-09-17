// What Ocean-Viz is for, what it does today, what comes next, and what it
// deliberately does not do. Statuses were checked against the running build.
//
// USER-FACING ONLY. Everything in this file ships inside the page's JavaScript,
// so it names no endpoints, file paths, frameworks, libraries or internal
// structure — the team's technical reference is a repo file, never bundled.
// It also imports no spec document: an imported Markdown file ships whole.

// SIH PS 26067's five stated gaps, with what the build does about each.
const GAPS = [
  {
    n: 1,
    gap: 'No web-based 3D depth-resolved volumetric views of model fields.',
    state: 'live',
    detail: 'The ocean model is shown as a solid block you turn and slice. Its sides are real '
      + 'vertical cross-sections on the model’s own depth levels, the top becomes a real '
      + 'horizontal section once sliced, the real seafloor shows through below the data, and the '
      + '3-D shape of any chosen temperature or salinity can be pulled out as a surface.',
  },
  {
    n: 2,
    gap: 'No unified display of Argo/Glider/CTD profiles ALONGSIDE model fields.',
    state: 'partial',
    detail: 'Real Argo floats and underwater-glider tracks are drawn in the same space as the '
      + 'model, and a float’s measured profile is compared against the model at the same place, '
      + 'with the average and worst disagreement and the depth where it occurs. CTD stations and '
      + 'drifters are planned and marked SOON.',
  },
  {
    n: 3,
    gap: 'No interactive controls for variable selection, depth-slice navigation, time-step '
      + 'animation, colorbars.',
    state: 'partial',
    detail: 'Temperature and salinity, slicing that steps through real model depths, and a full '
      + 'colour-scale editor with palettes, custom ranges, log scaling and an anomaly mode. '
      + 'Currents play across eight consecutive days; temperature and salinity show a single day.',
  },
  {
    n: 4,
    gap: 'No extensible ingestion of new variables/sensors.',
    state: 'partial',
    detail: 'New instrument networks plug in behind one shared interface — real Argo data replaced '
      + 'a placeholder without changing anything that displays it — and new model variables are '
      + 'added as configuration. A general plugin system is future work.',
  },
  {
    n: 5,
    gap: 'No tools for intuitive, rapid understanding of complex 3D phenomena.',
    state: 'live',
    detail: 'Slicing, point readouts down the water column, isosurfaces and animated currents, plus '
      + 'the full operational layer: cyclone heat potential with the 26 °C isotherm and the '
      + '~40 kJ/cm² threshold, thermocline depth, the anomaly view and drift trajectories. Any '
      + 'vertical section can be drawn between two clicked points.',
  },
]

// The operational quantities, in the order they were built.
const OPS = [
  { n: 1, name: 'Cyclone heat potential (D26 + TCHP)', state: 'live',
    note: 'How deep the water warmer than 26 °C reaches, and how much heat it stores — the fuel '
      + 'available to a cyclone — with the ~40 kJ/cm² intensification threshold drawn as a '
      + 'contour. A one-click Bay of Bengal scenario opens the ocean two days before Cyclone '
      + 'Fani’s landfall.' },
  { n: 2, name: 'Anomaly view', state: 'live',
    note: 'Colours the block by how far each value is from the region’s typical value at the '
      + 'same depth, so eddies, upwelling and fronts stand out against an already-warm sea.' },
  { n: 3, name: 'Model vs Argo comparison', state: 'live',
    note: 'A real float’s measured profile against the model at the same place, with the size and '
      + 'depth of the disagreement, the data’s quality level, and a warning when the float '
      + 'measured on a different day.' },
  { n: 4, name: 'Thermocline depth', state: 'live',
    note: 'The depth where temperature falls fastest, drawn for every column at once and coloured '
      + 'by how sharp that boundary is — the layer that governs mixing, fisheries and cyclone '
      + 'strength.' },
  { n: 5, name: 'Drift trajectory', state: 'live',
    note: 'Where water released at a point is carried over one, three or seven days, with a spread '
      + 'of nearby releases showing how sensitive the path is to the starting point. Water motion '
      + 'only — wind and waves are not included.' },
  { n: 6, name: 'Isosurfaces', state: 'live',
    note: 'The 3-D surface where temperature or salinity equals a chosen value — at 20 °C, the '
      + 'shape of the thermocline itself.' },
]

// Shipped beyond the problem statement's list, because the demo needed them.
const EXTRAS = [
  ['Draw-your-own transect', 'Click two points on the block to see the vertical section between them, including current speed along it.'],
  ['The seafloor below the data', 'Below the model’s depth limit the real seafloor is drawn, with decorative texture clearly labelled as such.'],
  ['Every source labelled', 'Each view states whether it is measured, calculated or decorative, so nothing on screen reads as data it is not.'],
]

// What comes next, grouped by horizon.
const NEXT = [
  { term: 'Near term', items: [
    ['Anomaly against a climatology', 'Compare against a long-term seasonal average, so the view shows what is unusual for the time of year.'],
    ['Drift with wind and waves', 'Add wind leeway, wave drift and tides, so a drift path approaches a search area for a person or a raft.'],
    ['Production hosting', 'A security review and access control before Ocean-Viz is hosted anywhere beyond a controlled demo.'],
  ] },
  { term: 'Mid term', items: [
    ['Time for temperature and salinity', 'Play the whole field through time, as currents already do — the largest remaining gap in stated need 3.'],
    ['CTD and drifter data', 'Connect the two instrument networks marked SOON.'],
    ['More variables', 'Mixed-layer depth, sea-surface height, dissolved oxygen.'],
    ['Cut the block along any line', 'A drawn section is charted today; the block itself still cuts along its sides only.'],
  ] },
  { term: 'Long term', items: [
    ['Plugins', 'Let new data sources and analyses be added without changing the tool.'],
    ['Basin-scale views', 'Several regions at once, with detail that adapts to zoom.'],
    ['Comparative mode', 'Two dates or two models side by side on linked cameras.'],
    ['Export', 'Save a profile, a section or a derived field for use elsewhere.'],
  ] },
]

// Named so the absence reads as a decision.
const OUT = [
  ['Full volume rendering', 'Rendering the whole field as a translucent cloud looks striking but gives no number to act on; slices and isosurfaces answer the quantitative question far more cheaply.'],
  ['Automatic eddy detection', 'Still an open research problem. Eddies are visible in the currents and the anomaly view; the tool does not claim to have found them.'],
  ['Heat potential from satellite data by machine learning', 'An advanced method used operationally. Integrating the model’s own temperature profile is simpler, transparent and valid for this purpose.'],
]

const STATE_LABEL = { live: 'LIVE', partial: 'PARTIAL', planned: 'PLANNED' }

function Tag({ state }) {
  return <span className={`badge tag-${state}`}>{STATE_LABEL[state]}</span>
}

const count = (xs, st) => xs.filter((x) => x.state === st).length

// In-page jumps scroll the page instead of writing a hash the router reads.
function jump(e, id) {
  e.preventDefault()
  document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
}

function Rows({ items, title, body }) {
  return (
    <ol className="rm-rows">
      {items.map((x) => (
        <li key={x.n} className={`rm-row is-${x.state}`}>
          <span className="rm-n">{x.n}</span>
          <div className="rm-row-main">
            <h3>{title(x)}</h3>
            <p>{body(x)}</p>
          </div>
          <Tag state={x.state} />
        </li>
      ))}
    </ol>
  )
}

export default function RoadmapPage() {
  return (
    <div className="page-body roadmap">
      <div className="rm-inner">
        <header className="rm-head">
          <h1>Scope and roadmap</h1>
          <p className="rm-lede">
            Built for <b>Smart India Hackathon PS 26067</b> (INCOIS / Ministry of Earth Sciences):
            a way to see the ocean in three dimensions and pull out the quantities forecasters act
            on — cyclone heat, thermocline depth, anomalies and drift. What the problem statement
            asks for, what Ocean-Viz does about it today, what comes next, and what is deliberately
            left out.
          </p>
          <p className="rm-status">
            <span><b>{count(GAPS, 'live')} of {GAPS.length}</b> stated needs met,{' '}
              <b>{count(GAPS, 'partial')}</b> partly</span>
            <span className="rm-dot" aria-hidden>·</span>
            <span><b>{count(OPS, 'live')} of {OPS.length}</b> operational layers live</span>
          </p>
          <nav className="rm-jump" aria-label="On this page">
            <a href="#rm-gaps" onClick={(e) => jump(e, 'rm-gaps')}>Stated needs</a>
            <a href="#rm-ops" onClick={(e) => jump(e, 'rm-ops')}>Operational layer</a>
            <a href="#rm-next" onClick={(e) => jump(e, 'rm-next')}>What comes next</a>
            <a href="#rm-out" onClick={(e) => jump(e, 'rm-out')}>Out of scope</a>
          </nav>
        </header>

        <section className="rm-sec" id="rm-gaps">
          <div className="rm-sec-head">
            <h2>The problem statement’s five stated needs</h2>
            <p className="rm-note">
              Each is a gap the problem statement names in today’s ocean tools. Co-visualising
              instrument measurements alongside the model is its headline need.
            </p>
          </div>
          <Rows items={GAPS} title={(g) => g.gap} body={(g) => g.detail} />
        </section>

        <section className="rm-sec" id="rm-ops">
          <div className="rm-sec-head">
            <h2>Operational layer</h2>
            <p className="rm-note">
              The quantities a forecaster acts on, calculated from the ocean data already loaded and
              checked against an independent calculation of the same quantity.
            </p>
          </div>
          <Rows items={OPS} title={(o) => o.name} body={(o) => o.note} />
          <h3 className="rm-sub">Also shipped</h3>
          <dl className="rm-defs">
            {EXTRAS.map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </section>

        <section className="rm-sec" id="rm-next">
          <div className="rm-sec-head">
            <h2>What comes next</h2>
          </div>
          <div className="rm-horizon">
            {NEXT.map((t) => (
              <div key={t.term} className="rm-term">
                <h3>{t.term}</h3>
                <ul>
                  {t.items.map(([k, v]) => (
                    <li key={k}><b>{k}</b><span>{v}</span></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className="rm-sec" id="rm-out">
          <div className="rm-sec-head">
            <h2>Deliberately out of scope</h2>
            <p className="rm-note">
              Considered and left out on purpose: each costs far more than it would add at this scale.
            </p>
          </div>
          <dl className="rm-defs">
            {OUT.map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          <p className="rm-note" style={{ marginTop: 18 }}>
            How to use each view, and the ocean science behind it, is in the{' '}
            <a href="#/docs">user guide</a>.
          </p>
        </section>
      </div>
    </div>
  )
}
