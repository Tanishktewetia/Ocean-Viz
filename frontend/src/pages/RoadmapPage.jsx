// What Ocean-Viz does, where it is headed, and what it deliberately leaves out.
//
// Organised around capabilities rather than quoting the problem statement's gap
// list back as a scorecard. The badges are the honesty mechanism: LIVE means a
// judge can open the Explorer and use it now; PARTIAL means part of it works now
// and the copy says which part, then what comes next. Nothing is promoted.
//
// USER-FACING ONLY. Everything in this file ships inside the page's JavaScript,
// so it names no endpoints, file paths, frameworks, libraries or internal
// structure — the team's technical reference is a repo file, never bundled.

const GROUPS = [
  {
    id: 'rm-volume',
    title: 'See the ocean in three dimensions',
    lede: 'The water column as one continuous object you turn, slice and click into — with the exact number under anything you look at.',
    items: [
      { name: 'A solid, sliceable ocean', state: 'live',
        text: 'A day of Copernicus Marine model output as a bounded block. Its sides are real vertical cross-sections on the model’s own depth levels; slicing down turns the top into a real horizontal section at any model level; the real seafloor shows through below the data.' },
      { name: 'Isosurfaces', state: 'live',
        text: 'The 3-D surface where temperature or salinity equals a chosen value — at 20 °C, the shape of the thermocline itself, with its domes and dips.' },
      { name: 'A readout at every point', state: 'live',
        text: 'Hover to read any value; pin a point to step down its water column level by level, with the value cross-checked against the original model file.' },
    ],
  },
  {
    id: 'rm-ops',
    title: 'Decision layers',
    lede: 'The quantities forecasters act on, calculated from the ocean data already loaded and checked against an independent calculation.',
    items: [
      { name: 'Cyclone heat potential', state: 'live',
        text: 'How deep water warmer than 26 °C reaches (D26) and how much heat it stores (TCHP) — the fuel available to a cyclone — with the ~40 kJ/cm² intensification threshold drawn as a contour. One click opens the Bay of Bengal two days before Cyclone Fani’s landfall.' },
      { name: 'Thermocline depth', state: 'live',
        text: 'The depth where temperature falls fastest, for every column at once, coloured by how sharp that boundary is — the layer that governs mixing, fisheries and cyclone strength.' },
      { name: 'Anomaly view', state: 'live',
        text: 'Colours the ocean by how far each value is from the region’s typical value at the same depth, so eddies, upwelling and fronts stand out.' },
      { name: 'Drift trajectory', state: 'live',
        text: 'Where water released at a point is carried over one, three or seven days, with nearby releases showing how sensitive the path is to the start — the current’s contribution to a search-and-rescue or spill question.' },
    ],
  },
  {
    id: 'rm-obs',
    title: 'Model meets measurement',
    lede: 'Real instruments drawn in the same space as the model, so a prediction and a reading can be compared directly.',
    items: [
      { name: 'Argo float comparison', state: 'live',
        text: 'Real Argo floats in the scene; select one to set its measured profile against the model at the same place, with the size and depth of the disagreement, the data’s quality level, and a note when the float measured on a different day.' },
      { name: 'Underwater gliders', state: 'live',
        text: 'Real glider deployments drawn as their saw-tooth path through the water, coloured by what the instrument measured on the same scale as the model.' },
      { name: 'Instrument networks', state: 'partial',
        text: 'Argo and gliders are connected through one shared interface that new networks plug into.',
        next: 'CTD stations and drifters, already shown in the interface as coming soon.' },
    ],
  },
  {
    id: 'rm-tools',
    title: 'Explore interactively',
    lede: 'Controls built around the questions an analyst asks, inside the 3-D view.',
    items: [
      { name: 'Draw-your-own transect', state: 'live',
        text: 'Click two points on the block to see the vertical section between them — contour depths, the seafloor, or current speed along the line.' },
      { name: 'Colour and scale', state: 'live',
        text: 'Four palettes, custom ranges, log scaling and an anomaly mode, with the scale stating plainly whether its colours can be compared between regions.' },
      { name: 'Time', state: 'partial',
        text: 'Currents play across eight consecutive days, with profiles and transects following the frame.',
        next: 'The same playback for temperature and salinity, which show a single day today.' },
      { name: 'An extensible platform', state: 'partial',
        text: 'New instrument networks and model variables are added without changing anything that displays them.',
        next: 'A general plugin system for data sources and analyses.' },
    ],
  },
]

// What comes next, grouped by horizon.
const NEXT = [
  { term: 'Near term', items: [
    ['Anomaly against a climatology', 'Compare against a long-term seasonal average, so the view shows what is unusual for the time of year.'],
    ['Drift with wind and waves', 'Add wind leeway, wave drift and tides, so a drift path approaches a search area for a person or a raft.'],
    ['Production hosting', 'A security review and access control before Ocean-Viz is hosted anywhere beyond a controlled demo.'],
  ] },
  { term: 'Mid term', items: [
    ['Time for temperature and salinity', 'Play the whole field through time, as currents already do.'],
    ['CTD and drifter data', 'Connect the two instrument networks already seated in the interface.'],
    ['More variables', 'Mixed-layer depth, sea-surface height, dissolved oxygen.'],
    ['Cut the block along any line', 'Drawn sections are charted today; next, the block itself cuts along them.'],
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

// In-page jumps scroll the page instead of writing a hash the router reads.
function jump(e, id) {
  e.preventDefault()
  document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
}

export default function RoadmapPage() {
  return (
    <div className="page-body roadmap">
      <div className="rm-inner">
        <header className="rm-head">
          <h1>Scope and roadmap</h1>
          <p className="rm-lede">
            Ocean-Viz shows the ocean the way forecasters need to reason about it: as a continuous
            three-dimensional volume, with the quantities that drive cyclone, fisheries and
            search-and-rescue decisions calculated inside it and real instrument measurements drawn
            beside the model. Built for <b>Smart India Hackathon PS 26067</b> (INCOIS / Ministry of
            Earth Sciences).
          </p>
          <nav className="rm-jump" aria-label="On this page">
            {GROUPS.map((g) => (
              <a key={g.id} href={`#${g.id}`} onClick={(e) => jump(e, g.id)}>{g.title}</a>
            ))}
            <a href="#rm-next" onClick={(e) => jump(e, 'rm-next')}>Where it’s headed</a>
          </nav>
        </header>

        <section className="rm-part">
          <h2 className="rm-part-title">What Ocean-Viz does</h2>
          <p className="rm-note">
            <span className="badge tag-live">LIVE</span> works in the Explorer today.{' '}
            <span className="badge tag-partial">PARTIAL</span> works today, with more of it on the way.
          </p>
          {GROUPS.map((g) => (
            <section key={g.id} className="rm-sec" id={g.id}>
              <div className="rm-sec-head">
                <h3 className="rm-group">{g.title}</h3>
                <p className="rm-note">{g.lede}</p>
              </div>
              <ul className="rm-rows">
                {g.items.map((x) => (
                  <li key={x.name} className={`rm-row is-${x.state}`}>
                    <div className="rm-row-main">
                      <h4>{x.name}</h4>
                      <p>
                        {x.text}
                        {x.next && <> <span className="rm-next">Next: {x.next}</span></>}
                      </p>
                    </div>
                    <Tag state={x.state} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </section>

        <section className="rm-part" id="rm-next">
          <h2 className="rm-part-title">Where it’s headed</h2>
          <p className="rm-lede small">
            The foundation — one volume, one colour scale, one way of reading every number — is
            what makes each next step an addition rather than a rebuild.
          </p>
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

          <section className="rm-sec" id="rm-out">
            <div className="rm-sec-head">
              <h3 className="rm-group">Deliberately out of scope</h3>
              <p className="rm-note">
                Considered and left out on purpose: each costs far more than it would add to a
                decision.
              </p>
            </div>
            <dl className="rm-defs">
              {OUT.map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
          </section>

          <p className="rm-note" style={{ marginTop: 22 }}>
            How to use each view, and the ocean science behind it, is in the{' '}
            <a href="#/docs">user guide</a>.
          </p>
        </section>
      </div>
    </div>
  )
}
