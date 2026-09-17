import { useMemo } from 'react'
import opsSpec from '../../../OPERATIONAL_LAYER_SPEC.md?raw'
import { renderMarkdown, section } from './markdown.js'

// What this tool is for, what it does today, and what it deliberately does not
// do. Every status below was checked against the implementation, not against a
// plan — the two disagree in places and this page reports the implementation.
//
// The "out of scope" block is NOT paraphrased: it is spliced live out of
// OPERATIONAL_LAYER_SPEC.md §8 so the page cannot drift from the spec. §8 also
// records why naming them matters — the PS explicitly rewards an extensible
// plugin architecture, and naming the excluded work satisfies that without
// building research-grade features.

// SIH 26067's five stated gaps, verbatim from INTERACTION_LAYER_SPEC.md §1,
// with what the build actually does about each.
const GAPS = [
  {
    n: 1,
    gap: 'No web-based 3D depth-resolved volumetric views of model fields.',
    state: 'live',
    detail: 'Real GLORYS12V1 rendered as a bounded 3-D block. Cut faces are real vertical '
      + 'cross-sections on the model’s own 31 non-uniform levels; the top face becomes a real '
      + 'horizontal section once sliced, and the real seafloor shows through below the data. '
      + 'Marching-tetrahedra isosurfaces extract the 3-D shape of any value.',
  },
  {
    n: 2,
    gap: 'No unified display of Argo/Glider/CTD profiles ALONGSIDE model fields.',
    state: 'partial',
    detail: 'Argo and gliders are live from the Ifremer ERDDAP GDACs, drawn in the same scene '
      + 'as the model and compared on shared axes in a permanent Model-vs-float panel, with a '
      + 'mean |Δ| and a worst-disagreement depth. CTD stations and drifters have no feed '
      + 'connected and are badged SOON in the interface.',
  },
  {
    n: 3,
    gap: 'No interactive controls for variable selection, depth-slice navigation, time-step '
      + 'animation, colorbars.',
    state: 'partial',
    detail: 'Variable switching, depth and west slices snapped to real model levels and columns, '
      + 'and a full colorbar editor (4 palettes, custom range, log/linear, an anomaly mode) are '
      + 'live. Time-step animation exists for currents only — eight consecutive GLORYS days; the '
      + 'scalar field is a single day with no date picker.',
  },
  {
    n: 4,
    gap: 'No extensible ingestion of new variables/sensors.',
    state: 'partial',
    detail: 'The seam is real and was proven, not asserted: swapping the Argo mock for the real '
      + 'GDAC adapter changed one line, because every consumer reads the ObservationSource '
      + 'contract. Variables are a declarative table in the GLORYS adapter. There is no plugin '
      + 'registry or dynamic loading.',
  },
  {
    n: 5,
    gap: 'No tools for intuitive, rapid understanding of complex 3D phenomena.',
    state: 'live',
    detail: 'Slicing, probing, the depth cursor, isosurfaces and animated streamlines, plus the '
      + 'full operational layer: cyclone heat potential with the 26 °C isotherm as a warped '
      + 'sheet and the ~40 kJ/cm² contour, thermocline depth, the anomaly view, and drift '
      + 'trajectories. Any vertical section can be drawn between two clicked points and read in '
      + 'the Transect panel.',
  },
]

// OPERATIONAL_LAYER_SPEC.md §9's build order, against what exists.
const OPS = [
  { n: 1, name: 'D26 + TCHP', state: 'live',
    note: 'Depth of the 26 °C isotherm as a warped surface inside the block, the heat integral '
      + 'above it as a field on top, and the ~40 kJ/cm² contour drawn on both. Computed in the '
      + 'browser from the loaded volume in 5–10 ms — no new fetch — and equal to an independent '
      + 'Python implementation on every statistic. A one-click Bay of Bengal cyclone scenario '
      + 'loads a tile where the threshold has an edge to draw.' },
  { n: 2, name: 'Anomaly view', state: 'live',
    note: 'The block’s faces show value minus the loaded tile’s own mean at the same depth, on '
      + 'a Red–Blue ramp whose pale middle is that mean. Reference equal to a Python '
      + 'implementation on both variables; normal mode stayed pixel-identical.' },
  { n: 3, name: 'Model-vs-Argo profile overlay', state: 'live',
    note: 'Against REAL Argo rather than the mock the spec assumed. Two curves on one axis, with '
      + 'mean |Δ|, the worst-disagreement depth, the float’s DAC and data mode, and an explicit '
      + 'warning when the profile date differs from the model date.' },
  { n: 4, name: 'Thermocline-depth surface', state: 'live',
    note: 'Depth of maximum |dT/dz| per column as a warped sheet coloured by sharpness, over a '
      + '10 m gradient window chosen by measuring the 8-bit volume against float64 (97% of '
      + 'columns within 5 m).' },
  { n: 5, name: 'Drift trajectory', state: 'live',
    note: 'RK2 advection from the pinned point through the eight daily uo/vo frames, linear in '
      + 'time, 24 h to 7 d, with day ticks and a ring of seed-sensitivity releases. Equal to a '
      + 'float64 Python reference on every stop case; water only, no wind or tides.' },
  { n: 6, name: 'Isosurface with isovalue slider', state: 'live',
    note: 'The spec’s §6 trap was avoided: extraction uses a standalone marching-TETRAHEDRA '
      + 'function over the scalar array, never three.js’s metaball MarchingCubes addon. '
      + 'Verified at 28,064 triangles in ~58 ms on the demo tile.' },
]

// Beyond the spec's list, shipped because the demo needed them.
const EXTRAS = [
  ['Draw-your-own transect', 'Two clicks on the block define any section; the Transect panel samples it, including current speed along it.'],
  ['Seafloor below the data', 'The no-data band is a window onto the real GLORYS relief, with the texture and water tint badged STYLIZED.'],
  ['Shortcuts and navigation', 'Every control sits in a rail inside the 3-D view; the app bar’s ? lists every binding.'],
]

// What comes next, mirrored from README.md's roadmap so the two agree.
const NEXT = [
  { term: 'Near term', items: [
    ['Anomaly against a climatology', 'The reference today is the tile’s own mean; a stored climatology is the operational one.'],
    ['Drift with wind leeway', 'Wind leeway, Stokes drift and hourly tidal forcing — each a new data source, not new geometry.'],
  ] },
  { term: 'Mid term', items: [
    ['Time animation for the scalar field', 'Currents animate across eight days; temperature and salinity are one day. The largest gap left in requirement 3.'],
    ['CTD and drifter feeds', 'Adapter work behind the ObservationSource seam the Argo swap already proved.'],
    ['More variables', 'Mixed-layer depth, sea-surface height, oxygen — each with its range policy validated.'],
    ['An arbitrary cut face in the block', 'A drawn section is charted today; the block itself still cuts only along its axes.'],
  ] },
  { term: 'Long term', items: [
    ['A plugin architecture', 'Requirement 4 rewards extensibility. The seams exist; a registry and dynamic loading do not.'],
    ['Multi-tile and basin-scale views', 'With level-of-detail — one tile at a time today, by design.'],
    ['Comparative mode', 'Two dates or two models side by side on locked cameras.'],
    ['Export', 'The pinned column as CSV, a section as an image, derived fields as NetCDF.'],
  ] },
]

const STATE_LABEL = { live: 'LIVE', partial: 'PARTIAL', planned: 'PLANNED' }

function Tag({ state }) {
  return <span className={`badge tag-${state}`}>{STATE_LABEL[state]}</span>
}

const count = (xs, st) => xs.filter((x) => x.state === st).length

export default function RoadmapPage() {
  const extensions = useMemo(
    // the spec's closing line is a note to the builders ("name these as future
    // extensions in the UI/docs"), not something a reader of this page needs
    () => renderMarkdown(
      section(opsSpec, '## 8.').replace(/\n+---\s*$/, '').replace(/\n\nThe PS explicitly rewards[\s\S]*$/, ''),
      6,
    ),
    [],
  )

  return (
    <div className="page-body roadmap">
      <div className="rm-inner">
        <header className="rm-head">
          <h1>Scope and roadmap</h1>
          <p className="rm-lede">
            Built for <b>Smart India Hackathon PS 26067</b> (INCOIS / Ministry of Earth Sciences).
            What the problem statement asks for, what this build does about it today, what comes
            next, and what is deliberately excluded. Statuses were checked against the
            implementation, not against the plan.
          </p>
          <p className="rm-status">
            <span><b>{count(GAPS, 'live')} of {GAPS.length}</b> stated gaps closed,{' '}
              <b>{count(GAPS, 'partial')}</b> partly</span>
            <span className="rm-dot" aria-hidden>·</span>
            <span><b>{count(OPS, 'live')} of {OPS.length}</b> operational layers shipped</span>
          </p>
          <nav className="rm-jump" aria-label="On this page">
            <a href="#rm-gaps" onClick={(e) => jump(e, 'rm-gaps')}>Stated gaps</a>
            <a href="#rm-ops" onClick={(e) => jump(e, 'rm-ops')}>Operational layer</a>
            <a href="#rm-next" onClick={(e) => jump(e, 'rm-next')}>What comes next</a>
            <a href="#rm-out" onClick={(e) => jump(e, 'rm-out')}>Out of scope</a>
            <a href="#rm-built" onClick={(e) => jump(e, 'rm-built')}>How it is built</a>
          </nav>
        </header>

        <section className="rm-sec" id="rm-gaps">
          <div className="rm-sec-head">
            <h2>The problem statement’s five stated gaps</h2>
            <p className="rm-note">
              Quoted from <code>INTERACTION_LAYER_SPEC.md</code> §1. Gap 2 — co-visualising
              observations alongside the model — is named there as the headline differentiator.
            </p>
          </div>
          <ol className="rm-rows">
            {GAPS.map((g) => (
              <li key={g.n} className={`rm-row is-${g.state}`}>
                <span className="rm-n">{g.n}</span>
                <div className="rm-row-main">
                  <h3>{g.gap}</h3>
                  <p>{g.detail}</p>
                </div>
                <Tag state={g.state} />
              </li>
            ))}
          </ol>
        </section>

        <section className="rm-sec" id="rm-ops">
          <div className="rm-sec-head">
            <h2>Operational layer</h2>
            <p className="rm-note">
              The decision quantities from <code>OPERATIONAL_LAYER_SPEC.md</code>, in its §9 build
              order. All six are shipped, each computed from data already loaded and checked against
              an independent float64 reference.
            </p>
          </div>
          <ol className="rm-rows">
            {OPS.map((o) => (
              <li key={o.n} className={`rm-row is-${o.state}`}>
                <span className="rm-n">{o.n}</span>
                <div className="rm-row-main">
                  <h3>{o.name}</h3>
                  <p>{o.note}</p>
                </div>
                <Tag state={o.state} />
              </li>
            ))}
          </ol>
          <h3 className="rm-sub">Shipped beyond the spec</h3>
          <dl className="rm-defs">
            {EXTRAS.map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </section>

        <section className="rm-sec" id="rm-next">
          <div className="rm-sec-head">
            <h2>What comes next</h2>
            <p className="rm-note">The same list as the README’s roadmap, grouped by horizon.</p>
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
            <h2>Explicitly out of scope</h2>
            <p className="rm-note">
              Spliced live out of <code>OPERATIONAL_LAYER_SPEC.md</code> §8, so this page cannot drift
              from the spec. Named rather than built on purpose: each is a research-grade problem
              whose cost is not repaid at this scale.
            </p>
          </div>
          <div className="rm-md" dangerouslySetInnerHTML={{ __html: extensions }} />
        </section>

        <section className="rm-sec" id="rm-built">
          <div className="rm-sec-head">
            <h2>How it is built</h2>
          </div>
          <dl className="rm-defs wide">
            <div>
              <dt>Backend</dt>
              <dd>
                FastAPI + <code>copernicusmarine</code> + xarray. Subsets GLORYS12V1 and its static
                bathymetry, derives an RG8 volume texture (R = value, G = validity) plus a 128-entry
                depth LUT, and caches every product on disk by region + date + variable. Also proxies
                the Argo and OceanGliders GDACs, which send no CORS headers.
              </dd>
            </div>
            <div>
              <dt>Frontend</dt>
              <dd>
                React + three.js. One GLSL3 shader draws the block; a CPU sampler walks the
                <em> same bytes</em> so a hovered number is the number being rendered. Marching
                tetrahedra, the derived layers, RK2 streamlines and drift, and the chart samplers
                all read that one dataset object.
              </dd>
            </div>
            <div>
              <dt>Discipline</dt>
              <dd>
                One function per concern — one colour definition, one vertical mapping, one sampler.
                Anything not measured says so on screen: REAL, DERIVED, STYLIZED, SOON. An empty
                instrument layer is rendered as an empty layer, never quietly replaced by a mock.
              </dd>
            </div>
          </dl>
          <p className="rm-note">
            Full detail, chapter by chapter, is on the <a href="#/docs">Docs</a> page.
          </p>
        </section>
      </div>
    </div>
  )
}

// In-page jumps scroll the page body instead of writing a hash the router reads.
function jump(e, id) {
  e.preventDefault()
  document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
}
