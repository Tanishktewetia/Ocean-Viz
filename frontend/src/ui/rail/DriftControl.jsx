import { Layer } from '../DataLayersPanel.jsx'
import { useVisualizationState } from '../../state/useVisualizationState.js'
import { useDrift } from '../../state/useDrift.js'
import { HORIZONS, RING } from '../../currents/drift.js'
import { compass } from '../../charts/currentsSampling.js'

const STOP = {
  horizon: null,
  coast: 'reached the coast',
  edge: 'left the loaded tile',
}
const hLabel = (h) => (h % 24 === 0 && h >= 48 ? `${h / 24} d` : `${h} h`)
const fmtDepth = (d) => (d < 10 ? d.toFixed(1) : d.toFixed(0))

export function DriftRow() {
  const show = useVisualizationState((s) => s.showDrift)
  const setShow = useVisualizationState((s) => s.setShowDrift)
  return (
    <Layer
      on={show}
      swatch="#f3f6fb"
      badge="DERIVED"
      onClick={() => setShow(!show)}
      title="Where the current carries something released at the pinned point: RK2 advection through the daily GLORYS uo/vo frames for this tile. Water motion only — no wind or waves."
    >
      Drift trajectory
    </Layer>
  )
}

export function DriftDetails({ dataset, compact }) {
  const show = useVisualizationState((s) => s.showDrift)
  const hours = useVisualizationState((s) => s.driftHours)
  const setHours = useVisualizationState((s) => s.setDriftHours)
  const atPin = useVisualizationState((s) => s.driftAtPinDepth)
  const setAtPin = useVisualizationState((s) => s.setDriftAtPinDepth)
  const res = useDrift(dataset)
  if (!show) return null

  const d = res.drift
  return (
    <>
      <div className="layers sub">
        {HORIZONS.map((h) => (
          <Layer key={h} on={hours === h} onClick={() => setHours(h)}
            title={`Advect for ${hLabel(h)} from the release time`}>
            {hLabel(h)}
          </Layer>
        ))}
        <Layer on={atPin} onClick={() => setAtPin(!atPin)}
          title="Off: drift at the surface (0.49 m, the search-and-rescue case). On: at the model level nearest the pinned point's depth.">
          At pinned depth
        </Layer>
      </div>

      {res.status === 'loading' && <p className="obs-note">Loading the daily current frames…</p>}
      {res.status === 'error' && (
        <p className="obs-note bad">Current frames unavailable — {String(res.error).slice(0, 110)}</p>
      )}
      {res.status === 'no-seed' && (
        <p className="hint" style={{ margin: '9px 0 0' }}>
          <b>Click the block to pin a release point.</b> The drift starts there and
          follows the pin when it moves.
        </p>
      )}

      {res.status === 'ready' && d.stop === 'no-current' && (
        <p className="hint" style={{ margin: '9px 0 0' }}>
          <b>No current at the pinned point</b> at {fmtDepth(d.depthM)} m — it is land,
          or below the seafloor at that depth
          {res.tooDeep && `, and deeper than the deepest current level loaded (${fmtDepth(res.meta.depthLevels.at(-1))} m)`}.
          Pin a point over open water.
        </p>
      )}

      {res.status === 'ready' && d.stop !== 'no-current' && (
        <>
          <p className="hint" style={{ margin: '9px 0 0' }}>
            <b>
              {d.netKm.toFixed(0)} km {compass(d.bearing)}
            </b>{' '}
            in {d.hoursRun.toFixed(0)} h at {fmtDepth(d.depthM)} m, released {d.release}.
            Path {d.km.toFixed(0)} km, mean {d.meanSpeed.toFixed(2)} m/s, ends{' '}
            {d.path.at(-1)[0].toFixed(2)}°N {d.path.at(-1)[1].toFixed(2)}°E.
            {STOP[d.stop] && <> <b>Stopped after {d.hoursRun.toFixed(0)} of {d.hours} h — {STOP[d.stop]}.</b></>}
            {res.tooDeep && ` The pin is deeper than the deepest current level; this is the ${fmtDepth(d.depthM)} m level.`}
          </p>
          <p className="hint" style={{ margin: '7px 0 0' }}>
            Faint lines: {d.members.length} of {RING} releases half a grid cell (~4.6 km)
            around the pin, ending up to <b>{d.spreadKm.toFixed(0)} km</b> apart. That is
            how much the answer depends on where in a 1/12° cell the object started —
            not a forecast uncertainty.
          </p>
          {!compact && (
            <p className="hint" style={{ margin: '7px 0 0' }}>
              Advected through GLORYS <b>daily means</b>, each taken at 12:00 UTC and linear
              in time between days, with a 30-minute RK2 step (a quarter of that moves a
              7-day endpoint by metres). Daily means carry no tides or inertial motion, and
              this is water only — a person or a liferaft also moves with the wind and
              waves, which can matter as much. A reanalysis, not a forecast.
            </p>
          )}
        </>
      )}
    </>
  )
}
