"""Ground truth for the anomaly reference: the tile's mean at each depth, and ±A.

The browser computes, over the 8-bit RG8 volume, the mean of each model level
over valid water, and the 98th percentile of |value - level mean| (nearest
rank) rounded up to a readable step. This does the same over the exact bytes
the backend bakes — round(clip((T - vmin) / span, 0, 1) * 255) where valid — so
the two are compared for equality, not closeness.

    python verify_anomaly.py cache/raw/vol_bengal_2026-06-11_thetao.nc thetao
    python verify_anomaly.py cache/raw/vol_bengal_2026-06-11_so.nc so
"""
from __future__ import annotations

import math
import sys

import numpy as np
import xarray as xr

LADDER = [1, 2, 2.5, 5, 10]


def nice_up(x: float) -> float:
    if not x > 0:
        return 1.0
    e = math.floor(math.log10(x))
    base = 10.0 ** e
    for m in LADDER:
        if m * base >= x - 1e-12:
            return m * base
    return 10 * base


def value_window(raw, variable):
    """The backend's own clamp (adapters/glorys.py::build)."""
    if variable == "thetao":
        return 8.0, 33.0
    lo = float(np.floor(np.nanmin(raw) * 4) / 4)
    hi = float(np.ceil(np.nanmax(raw) * 4) / 4)
    if hi - lo < 0.25:
        lo, hi = lo - 0.125, hi + 0.125
    return lo, hi


def report(path, variable):
    ds = xr.open_dataset(path, decode_timedelta=True)
    raw = ds[variable].isel(time=0).values.astype("float64")      # (level, lat, lon)
    vmin, vmax = value_window(raw, variable)
    span = vmax - vmin
    valid = np.isfinite(raw)
    R = np.round(np.clip((np.nan_to_num(raw) - vmin) / span, 0, 1) * 255)

    HR = raw.shape[0]
    means = np.zeros(HR)
    counts = np.zeros(HR, int)
    last = 0.0
    for j in range(HR):
        c = int(valid[j].sum())
        counts[j] = c
        m = float(R[j][valid[j]].sum() / c / 255) if c else last
        means[j] = m
        last = m

    absv = []
    for j in range(HR):
        absv.append(np.abs(R[j][valid[j]] - means[j] * 255) / 255 * span)
    absv = np.sort(np.concatenate(absv).astype(np.float32))
    n = absv.size
    p98 = float(absv[min(n - 1, math.ceil(0.98 * n) - 1)])

    print("=" * 72)
    print(path.rsplit("/", 1)[-1], variable, f"window {vmin}-{vmax}")
    print("  RG8 path -- compare the JS to THESE")
    for j in [0, 10, 20, HR - 1]:
        print(f"    level {j:2d}  count {counts[j]:5d}  mean {vmin + means[j] * span:.6f}")
    print(f"    voxels {n}  p98 {p98:.6f}  A {nice_up(p98)}")


if __name__ == "__main__":
    args = sys.argv[1:]
    for i in range(0, len(args), 2):
        report(args[i], args[i + 1])
