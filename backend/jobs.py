"""
Heavy tile work, run in a short-lived child process.

Why this exists: the free Render instance has 512 MB. A Copernicus Marine
subset (copernicusmarine + xarray + dask + zarr) followed by a tile build
peaks at a few hundred MB, and CPython/glibc do not hand that memory back to
the OS afterwards. Done inside the web server, every cold tile ratcheted the
resident size up (measured: 60 MB idle -> 380 MB after one page load) until
the next build crossed the limit and Render restarted the instance.

Running each fetch+build in a spawned child bounds that: the child exits and
the kernel reclaims everything it used, so the server returns to its idle
footprint. A global lock keeps it to ONE child at a time, so two cold requests
can never stack two peaks on top of each other.

Each job writes its products to disk and returns nothing; the parent reads the
files exactly as it reads a warm cache.
"""
from __future__ import annotations

import json
import multiprocessing as mp
import pathlib
import threading
import traceback

_heavy = threading.Lock()
_ctx = mp.get_context("spawn")      # never fork a threaded server


class JobFailed(RuntimeError):
    """The child raised. Message carries the child's exception."""


class JobKilled(RuntimeError):
    """The child died without reporting (OOM kill or signal)."""


def _child(conn, fn_name: str, args: tuple):
    try:
        globals()[fn_name](*args)
        conn.send(None)
    except BaseException as e:      # report everything, the parent decides
        conn.send(f"{type(e).__name__}: {e}\n{traceback.format_exc()}")
    finally:
        conn.close()


# Memory guard. Render restarts the WHOLE instance when the container hits its
# limit, even if the process the kernel kills is only this child. So the
# parent watches the container's own memory accounting and kills the child
# first, turning an overrun into one failed request instead of an outage.
#
# It reads the cgroup, not per-process RSS: summing RSS counts the shared
# libraries (libpython, numpy, ...) once per process and tripped at ~360 MB
# real usage. Reclaimable file cache is excluded, as the kernel would drop it
# before an OOM kill.
GUARD_FRACTION = 0.90
POLL_S = 0.1
_CG2 = pathlib.Path("/sys/fs/cgroup")


def _read_int(path: pathlib.Path) -> int | None:
    try:
        v = path.read_text().strip()
        return int(v) if v.isdigit() else None
    except OSError:
        return None


def _memory_limit() -> int:
    """The container's limit (cgroup v2, then v1), else Render free's 512 MB."""
    for p in (_CG2 / "memory.max", _CG2 / "memory/memory.limit_in_bytes"):
        v = _read_int(p)
        if v and v < 1 << 50:
            return v
    return 512 * 1024 * 1024


def _container_used() -> int | None:
    """Container memory minus reclaimable file cache (cgroup v2, then v1)."""
    for cur, stat, key in ((_CG2 / "memory.current", _CG2 / "memory.stat", "inactive_file"),
                           (_CG2 / "memory/memory.usage_in_bytes",
                            _CG2 / "memory/memory.stat", "total_inactive_file")):
        used = _read_int(cur)
        if used is None:
            continue
        try:
            for line in stat.read_text().splitlines():
                k, _, v = line.partition(" ")
                if k == key:
                    used -= int(v)
                    break
        except OSError:
            pass
        return used
    return None


def run(fn_name: str, *args) -> None:
    """Run one job function from this module in a fresh process and wait."""
    import sys
    import time
    budget = int(_memory_limit() * GUARD_FRACTION)
    t0 = time.monotonic()
    with _heavy:
        parent, child = _ctx.Pipe(duplex=False)
        p = _ctx.Process(target=_child, args=(child, fn_name, args), daemon=True)
        p.start()
        child.close()
        err, over, peak = None, 0, 0
        try:
            while not parent.poll(POLL_S):
                if not p.is_alive():
                    break
                used = _container_used()
                if used is None:
                    continue
                peak = max(peak, used)
                if used > budget:
                    over = used
                    p.kill()
                    break
            if not over and parent.poll():
                err = parent.recv()
            elif not over:
                err = EOFError
        except EOFError:
            err = EOFError
        finally:
            p.join()
            parent.close()
    print(f"[job] {fn_name} {'KILLED' if over else 'done'} in "
          f"{time.monotonic() - t0:.1f}s, container peak {peak >> 20} MB "
          f"of {budget >> 20} MB guard", file=sys.stderr, flush=True)
    if over:
        raise JobKilled(f"{fn_name} stopped at {over >> 20} MB "
                        f"(guard {budget >> 20} MB)")
    if err is EOFError or (err is None and p.exitcode != 0):
        raise JobKilled(f"{fn_name} child exited with code {p.exitcode}")
    if err is not None:
        raise JobFailed(err)


# --------------------------------------------------------------------------
# job functions — run in the child only. Imports stay inside them so the
# server process never loads copernicusmarine at all.
# --------------------------------------------------------------------------
def bathy(bbox: dict, nc: str, out: str, user: str, password: str) -> None:
    from adapters import bathymetry
    nc_p, out_p = pathlib.Path(nc), pathlib.Path(out)
    if not nc_p.exists():
        bathymetry.fetch_static(bbox, nc_p, user, password)
    built = bathymetry.build(nc_p)
    out_p.mkdir(parents=True, exist_ok=True)
    built["bathy_f32"].astype("<f4").tofile(out_p / "bathy.bin")
    built["height_u8"].tofile(out_p / "height.bin")
    # meta last: its presence is what marks the product complete
    (out_p / "meta.json").write_text(json.dumps(built["meta"], indent=2))


def volume(bbox: dict, date: str, variable: str, bathy_max_m: float,
           nc: str, out: str, user: str, password: str) -> None:
    from adapters import glorys
    nc_p, out_p = pathlib.Path(nc), pathlib.Path(out)
    if not nc_p.exists():
        glorys.fetch_subset(bbox, date, variable, nc_p, user, password)
    built = glorys.build(nc_p, variable, bathy_max_m)
    out_p.mkdir(parents=True, exist_ok=True)
    built["field_rg8"].tofile(out_p / "field.bin")
    (out_p / "meta.json").write_text(json.dumps(built["meta"], indent=2))


def currents(bbox: dict, dates: list, ncs: list, fetch_nc: str | None,
             out: str, user: str, password: str) -> None:
    from adapters import glorys
    out_p = pathlib.Path(out)
    if not ncs:
        glorys.fetch_subset_range(bbox, dates[0], dates[-1],
                                  list(glorys.CURRENT_VARS), fetch_nc, user, password)
        ncs = [fetch_nc]
    built = glorys.build_currents([pathlib.Path(p) for p in ncs], dates)
    out_p.mkdir(parents=True, exist_ok=True)
    for d, arr in built["fields"].items():
        arr.tofile(out_p / f"{d}.bin")
    (out_p / "meta.json").write_text(json.dumps(built["meta"], indent=2))
