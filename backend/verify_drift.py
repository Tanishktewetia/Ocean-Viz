"""Reference drift trajectories over the cached float32 uo/vo frames.

Mirrors frontend/src/currents/drift.js step for step, in float64, so the browser
path can be checked for equality. Also measures the integration step: the same
drift at dt/4 tells how much of the answer is the step and how much the field.

    python verify_drift.py [region] [date]

Model (the same one the panel discloses):
  * frames are GLORYS daily MEANS, each taken as valid at 12:00 UTC of its date;
    velocity is linear in time between consecutive frames
  * release at frame 0's 12:00, horizon at most the last frame's 12:00 (7 days)
  * RK2 midpoint in space AND time, metres -> degrees at the particle's latitude
  * bilinear in space; any NaN corner = no current (coast / below the floor),
    and the particle stops there, as it does off the tile edge
"""
import json
import math
import pathlib
import sys

import numpy as np

REGION = sys.argv[1] if len(sys.argv) > 1 else "bengal"
DATE = sys.argv[2] if len(sys.argv) > 2 else "2026-06-11"
DIR = pathlib.Path(__file__).parent / "cache" / "derived" / f"cur_{REGION}_{DATE}_8d"
R_KM = 111.32
DT = 1800.0

meta = json.loads((DIR / "meta.json").read_text())
W, D, NL = meta["W"], meta["D"], meta["levels"]
frames = [np.fromfile(DIR / f"{d}.bin", dtype=np.float32).astype(np.float64)
          for d in meta["dates"]]


def bilinear(field, level, lat, lon):
    nx = (lon - meta["lonMin"]) / (meta["lonMax"] - meta["lonMin"])
    nz = (lat - meta["latMin"]) / (meta["latMax"] - meta["latMin"])
    fx, fy = nx * (W - 1), nz * (D - 1)
    if not (0 <= fx <= W - 1 and 0 <= fy <= D - 1):
        return None
    i0 = min(W - 2, math.floor(fx)); tx = fx - i0
    j0 = min(D - 2, math.floor(fy)); ty = fy - j0
    plane = level * D * W * 2
    u = v = 0.0
    for dj in (0, 1):
        for di in (0, 1):
            o = plane + ((j0 + dj) * W + i0 + di) * 2
            uu, vv = field[o], field[o + 1]
            if math.isnan(uu) or math.isnan(vv):
                return None
            w = (tx if di else 1 - tx) * (ty if dj else 1 - ty)
            u += uu * w; v += vv * w
    return u, v


def velocity(t, level, lat, lon):
    """t in seconds since frame 0's 12:00."""
    f = min(len(frames) - 1, max(0.0, t / 86400.0))
    k = min(len(frames) - 2, math.floor(f)); a = f - k
    p = bilinear(frames[k], level, lat, lon)
    q = bilinear(frames[k + 1], level, lat, lon)
    if p is None or q is None:
        return None
    return p[0] + a * (q[0] - p[0]), p[1] + a * (q[1] - p[1])


def move(lat, lon, u, v, secs):
    return (lat + v * secs / (R_KM * 1000.0),
            lon + u * secs / (R_KM * 1000.0 * math.cos(math.radians(lat))))


def drift(lat, lon, level, hours, dt=DT):
    n = round(hours * 3600 / dt)
    path = [(lat, lon)]
    km = 0.0
    if velocity(0, level, lat, lon) is None:
        return dict(path=path, km=0.0, stop="no-current", steps=0)
    for s in range(n):
        t = s * dt
        a = velocity(t, level, lat, lon)
        mlat, mlon = move(lat, lon, a[0], a[1], dt / 2)
        b = velocity(t + dt / 2, level, mlat, mlon)
        if b is None:
            return dict(path=path, km=km, stop="coast", steps=s)
        nlat, nlon = move(lat, lon, b[0], b[1], dt)
        if velocity(t + dt, level, nlat, nlon) is None:
            outside = not (meta["latMin"] <= nlat <= meta["latMax"] and meta["lonMin"] <= nlon <= meta["lonMax"])
            return dict(path=path, km=km, stop="edge" if outside else "coast", steps=s)
        km += math.hypot((nlat - lat) * R_KM, (nlon - lon) * R_KM * math.cos(math.radians((nlat + lat) / 2)))
        lat, lon = nlat, nlon
        path.append((lat, lon))
    return dict(path=path, km=km, stop="horizon", steps=n)


def gc_km(a, b):
    return math.hypot((b[0] - a[0]) * R_KM, (b[1] - a[1]) * R_KM * math.cos(math.radians((a[0] + b[0]) / 2)))


CASES = [(15.0, 82.5, 0, 168), (14.0, 84.0, 10, 72), (12.05, 81.65, 0, 168), (12.05, 79.95, 0, 168), (16.5, 82.0, 0, 24)]
print(f"{REGION} {DATE}  frames {meta['dates'][0]}..{meta['dates'][-1]}  dt {DT:.0f} s")
for lat, lon, lvl, h in CASES:
    r = drift(lat, lon, lvl, h)
    fine = drift(lat, lon, lvl, h, dt=DT / 4)
    end, endf = r["path"][-1], fine["path"][-1]
    print(f"seed {lat:.4f},{lon:.4f} level {lvl} ({meta['depthLevels'][lvl]:.2f} m) {h} h")
    print(f"   end {end[0]:.6f},{end[1]:.6f}  steps {r['steps']}  stop {r['stop']}"
          f"  path {r['km']:.3f} km  net {gc_km(r['path'][0], end):.3f} km")
    print(f"   dt/4 end differs by {gc_km(end, endf):.3f} km"
          f" ({100 * gc_km(end, endf) / max(1e-9, gc_km(r['path'][0], end)):.2f}% of net)")
