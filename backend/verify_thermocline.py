"""Ground truth for the thermocline surface — and the choice of gradient window.

Thermocline depth, per OPERATIONAL_LAYER_SPEC.md §4, is the depth of maximum
|dT/dz| in each column. The browser computes it from the 8-bit RG8 volume, and
that is where it can go wrong: GLORYS levels near the surface are ~1 m apart,
and one 8-bit code on the thetao clamp is 0.098 degC. A single code step across
1 m reads as 0.098 degC/m — as steep as a real Bay of Bengal thermocline — so a
naive adjacent-level gradient can crown quantisation noise in the mixed layer
as the thermocline.

The fix is a gradient taken over a minimum depth WINDOW. This script measures,
for several windows, how far the RG8 answer lands from the float64 one, so the
window is chosen by measurement rather than by taste. It also prints the RG8
reference statistics the browser implementation is checked against for
equality.

    python verify_thermocline.py cache/raw/vol_bengal_2026-06-11_thetao.nc
"""
from __future__ import annotations

import sys

import numpy as np
import xarray as xr

VMIN, VMAX = 8.0, 33.0
WINDOWS = [0.0, 5.0, 10.0, 20.0]
WEAK = 0.02          # degC/m: below this there is no thermocline worth drawing


def quantise(T):
    q = np.round(np.clip((T - VMIN) / (VMAX - VMIN), 0, 1) * 255)
    return VMIN + (q / 255.0) * (VMAX - VMIN)


def column(t, z, window):
    """-> (depth_m, |grad| degC/m, floor_limited) or (nan, nan, False)."""
    n = t.size
    if n < 3:
        return np.nan, np.nan, False
    gs, ds = [], []
    for j in range(n - 1):
        # the first level at least `window` metres below j (adjacent if 0)
        k = j + 1
        while k < n - 1 and z[k] - z[j] < window:
            k += 1
        if z[k] - z[j] < window:
            break                               # the column ran out of depth
        gs.append(abs(t[j] - t[k]) / (z[k] - z[j]))
        ds.append(0.5 * (z[j] + z[k]))
    if not gs:
        return np.nan, np.nan, False
    gs = np.asarray(gs)
    ds = np.asarray(ds)
    i = int(np.argmax(gs))
    g = float(gs[i])
    if g < WEAK:
        return np.nan, g, False
    d = float(ds[i])
    # parabola through the peak and its neighbours, for a depth that moves
    # smoothly between levels instead of snapping to window midpoints
    if 0 < i < gs.size - 1:
        x0, x1, x2 = ds[i - 1], ds[i], ds[i + 1]
        y0, y1, y2 = gs[i - 1], gs[i], gs[i + 1]
        den = (x0 - x1) * (x0 - x2) * (x1 - x2)
        if abs(den) > 1e-12:
            a = (x2 * (y1 - y0) + x1 * (y0 - y2) + x0 * (y2 - y1)) / den
            b = (x2 * x2 * (y0 - y1) + x1 * x1 * (y2 - y0) + x0 * x0 * (y1 - y2)) / den
            if a < 0:
                d = float(np.clip(-b / (2 * a), x0, x2))
    return d, g, i == gs.size - 1


def field(T, depth, window):
    H, D, W = T.shape
    zd = np.full((D, W), np.nan)
    gg = np.full((D, W), np.nan)
    fl = np.zeros((D, W), bool)
    for k in range(D):
        for i in range(W):
            col = T[:, k, i]
            ok = np.isfinite(col)
            if not ok[0]:
                continue
            # contiguous valid run from the surface, as the browser reads it
            n = int(np.argmin(ok)) if not ok.all() else ok.size
            zd[k, i], gg[k, i], fl[k, i] = column(col[:n], depth[:n], window)
    return zd, gg, fl


def pct(a, p):
    return float(np.nanpercentile(a, p)) if np.isfinite(a).any() else float("nan")


def report(path):
    ds = xr.open_dataset(path, decode_timedelta=True)
    T = ds["thetao"].isel(time=0).values.astype("float64")
    depth = ds["depth"].values.astype("float64")
    Tq = quantise(T)
    print("=" * 72)
    print(path.rsplit("/", 1)[-1])
    print(f"  window   float z p50   RG8 z p50   |dz| mean   p95     within 5 m   noise-picked (<15 m) float / RG8")
    for w in WINDOWS:
        zf, gf, _ = field(T, depth, w)
        zq, gq, _ = field(Tq, depth, w)
        both = np.isfinite(zf) & np.isfinite(zq)
        dz = np.abs(zf - zq)[both]
        within = float((dz <= 5).mean() * 100) if dz.size else float("nan")
        shallow_f = float((zf[np.isfinite(zf)] < 15).mean() * 100)
        shallow_q = float((zq[np.isfinite(zq)] < 15).mean() * 100)
        print(f"  {w:5.0f} m  {pct(zf, 50):9.1f}   {pct(zq, 50):9.1f}   {dz.mean():9.2f}  {np.percentile(dz, 95):6.2f}   "
              f"{within:9.1f}%    {shallow_f:5.1f}% / {shallow_q:5.1f}%")

    w = 10.0
    zq, gq, flq = field(Tq, depth, w)
    print()
    print(f"  RG8 path, window {w:.0f} m -- compare the JS to THESE")
    print(f"    columns {int(np.isfinite(zq).sum())}  weak(no thermocline) {int((np.isnan(zq) & np.isfinite(gq)).sum())}"
          f"  floorLimited {int(flq.sum())}")
    print(f"    depth min {np.nanmin(zq):.4f}  max {np.nanmax(zq):.4f}")
    print(f"    grad  min {np.nanmin(gq[np.isfinite(zq)]):.6f}  max {np.nanmax(gq):.6f}")


if __name__ == "__main__":
    for p in sys.argv[1:]:
        report(p)
