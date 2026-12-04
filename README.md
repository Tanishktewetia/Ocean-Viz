<div align="center">

<img src="docs/assets/banner.svg" width="100%" alt="Ocean-Viz: the ocean as a block you can cut open. A volumetric explorer for Copernicus GLORYS12V1 ocean data, built for Smart India Hackathon PS 26067.">

<br>

<a href="https://sih-67.vercel.app"><img src="https://img.shields.io/badge/demo-live-4fc3f7?style=flat-square&labelColor=0e131b" alt="Live demo"></a>
<img src="https://img.shields.io/badge/SIH-PS%2026067-ffc46b?style=flat-square&labelColor=0e131b" alt="Smart India Hackathon PS 26067">
<img src="https://img.shields.io/badge/data-Copernicus%20GLORYS12V1-1f7fd6?style=flat-square&labelColor=0e131b" alt="Copernicus GLORYS12V1">
<img src="https://img.shields.io/badge/three.js-r169-a98cf0?style=flat-square&labelColor=0e131b" alt="three.js r169">
<img src="https://img.shields.io/badge/FastAPI-Python%203.12-7fd4a8?style=flat-square&labelColor=0e131b" alt="FastAPI on Python 3.12">
<img src="https://img.shields.io/github/last-commit/Tanishktewetia/Ocean-Viz?style=flat-square&color=77879e&labelColor=0e131b" alt="Last commit">

<a href="https://sih-67.vercel.app"><img src="https://img.shields.io/badge/Open%20the%20Explorer-sih--67.vercel.app-4fc3f7?style=for-the-badge&labelColor=0e131b" alt="Open the Explorer"></a>
<a href="https://sih-67.vercel.app/#/docs"><img src="https://img.shields.io/badge/User%20Guide-in%20the%20app-a2b3ca?style=for-the-badge&labelColor=0e131b" alt="User Guide"></a>
<a href="https://sih-67.vercel.app/#/roadmap"><img src="https://img.shields.io/badge/Roadmap-PS%20gaps%20vs%20built-ffc46b?style=for-the-badge&labelColor=0e131b" alt="Roadmap"></a>

<sub>Smart India Hackathon <b>PS 26067</b> · INCOIS / Ministry of Earth Sciences</sub>

<br><br>

<img src="docs/assets/screenshots/tour.webp" width="94%" alt="Animated tour: the Bay of Bengal block turning while it switches from temperature to cyclone heat potential, a horizontal section, and salinity">

</div>

Ocean models are four-dimensional: longitude, latitude, **depth**, time. Almost every tool for looking at them throws the depth away. You get a surface map with a depth dropdown, and you rebuild the vertical structure in your head.

**Ocean-Viz** takes Copernicus **GLORYS12V1** reanalysis and renders a region of the ocean as a solid block you can turn, cut open and probe. Then it computes the quantities a forecaster acts on, such as **cyclone heat potential** and the depth of the 26 °C isotherm, live in the browser from the data already loaded.

> Sea-surface temperature tells you the ocean is warm. It cannot tell you **how deep** the warm layer goes, and depth decides whether a cyclone crossing that water intensifies or fizzles.

<img src="docs/assets/divider.svg" width="100%" alt="">

## ✨ Highlights

<table>
<tr>
<td width="33%" valign="top">

### 🧊 A block, not a fog
The ocean is a bounded chunk with real bathymetry. Its cut faces are exact vertical sections on the model's own 31 levels, and slicing the top gives a real horizontal section.

</td>
<td width="33%" valign="top">

### 🌀 Cyclone heat potential
**D26** (the depth of the 26 °C isotherm) and **TCHP** (the heat stored above it) are computed in 5–10 ms, with the 40 kJ/cm² intensification threshold drawn as a contour.

</td>
<td width="33%" valign="top">

### 🛰️ Real instruments, same scene
Live **Argo** floats and **OceanGliders** tracks from the Ifremer GDACs, drawn in the volume and compared with the model column on shared axes.

</td>
</tr>
<tr>
<td valign="top">

### 🔪 Slice, probe, pin
Hover any cut face to read the value. Pin a point to step down its water column, and draw a transect between any two points.

</td>
<td valign="top">

### 🧮 Computed where you look
Isosurfaces, thermocline depth, anomalies and drift are arithmetic over the **same bytes** that are being drawn. No second endpoint, no round trip.

</td>
<td valign="top">

### 🏷️ Honest labels
Every layer is badged **REAL**, **DERIVED**, **STYLIZED** or **SOON**. An empty layer says it is empty, and a missing number shows an em dash, never a plausible zero.

</td>
</tr>
</table>

<img src="docs/assets/divider.svg" width="100%" alt="">

## 🖼️ Screenshots

<p align="center"><img src="docs/assets/screenshots/explorer.jpg" width="100%" alt="The Explorer: map of the North Indian Ocean, the 3-D block of the Bay of Bengal with Argo floats, the temperature profile, a west-to-east transect with isotherms, and the model-versus-float panel"></p>
<p align="center"><sub><b>The Explorer.</b> Pick a tile on the map, then read the block, the profile and the transect together.</sub></p>

<table>
<tr>
<td width="50%"><img src="docs/assets/screenshots/cyclone.jpg" alt="Cyclone heat potential drawn over the block with its colour bar and the 40 kJ/cm² threshold"><p align="center"><sub><b>Cyclone heat potential</b> (TCHP) with its threshold contour</sub></p></td>
<td width="50%"><img src="docs/assets/screenshots/section.jpg" alt="The block sliced at 15.8 m, model level 11 of 31, with isotherm contours on the cut"><p align="center"><sub><b>Horizontal section</b> snapped to a real model level</sub></p></td>
</tr>
<tr>
<td><img src="docs/assets/screenshots/thermocline.jpg" alt="Thermocline depth drawn as a warped sheet inside the block"><p align="center"><sub><b>Thermocline depth</b>: the strongest vertical gradient in each column</sub></p></td>
<td><img src="docs/assets/screenshots/salinity.jpg" alt="Salinity volume showing the low-salinity river plume along the coast"><p align="center"><sub><b>Salinity</b>: the Ganges–Brahmaputra freshwater lens</sub></p></td>
</tr>
</table>

<details>
<summary><b>▶ More: the cyclone scenario, the User Guide and the Roadmap</b></summary>
<br>

<p align="center"><img src="docs/assets/screenshots/cyclone-scenario.jpg" width="100%" alt="Cyclone scenario preset: a coastal Bay of Bengal tile on 1 May 2019 with D26 and TCHP switched on"></p>
<p align="center"><sub><b>Cyclone scenario</b>: one click to a coastal tile on 2019-05-01, where the threshold contour has something to say</sub></p>

<table>
<tr>
<td width="50%"><img src="docs/assets/screenshots/docs.jpg" alt="The in-app User Guide"><p align="center"><sub><b>Docs</b> (<code>#/docs</code>): the User Guide, rendered in the app</sub></p></td>
<td width="50%"><img src="docs/assets/screenshots/roadmap.jpg" alt="The in-app Scope and roadmap page"><p align="center"><sub><b>Roadmap</b> (<code>#/roadmap</code>): the PS gaps against what is built</sub></p></td>
</tr>
</table>

</details>

<sub>Screenshots and the tour above were captured from the live deployment at <a href="https://sih-67.vercel.app">sih-67.vercel.app</a>.</sub>

<img src="docs/assets/divider.svg" width="100%" alt="">

## 🎯 The problem

PS 26067 names five gaps in how operational ocean data is viewed today:

1. No web-based 3-D, depth-resolved volumetric views of model fields.
2. No unified display of Argo, glider and CTD profiles **alongside** model fields.
3. No interactive controls for variable selection, depth-slice navigation, time-step animation and colorbars.
4. No extensible ingestion of new variables and sensors.
5. No tools for intuitive, rapid understanding of complex 3-D phenomena.

Gap 5 matters most and is the easiest to fake. Understanding is not a prettier render. It is a derived, decision-relevant number with a threshold attached and an honest statement of where it came from.

### Capability status

| # | Gap | State | What exists |
|---|---|---|---|
| 1 | 3-D depth-resolved views | 🟢 **Live** | Real GLORYS as a bounded block. Cut faces are exact sections on the model's 31 levels; marching-tetrahedra isosurfaces extract the 3-D shape of any value |
| 2 | Observations alongside model | 🟡 **Partial** | Argo and gliders live from the GDACs, compared on shared axes with mean \|Δ\| and the worst-disagreement depth. CTD and drifters have no feed and are badged SOON |
| 3 | Interactive controls | 🟡 **Partial** | Variable switching, slices snapped to real levels, and a full colorbar editor (4 palettes, custom range, log/linear). Time animation exists for currents only |
| 4 | Extensible ingestion | 🟡 **Partial** | The `ObservationSource` seam is proven: swapping the Argo mock for the real GDAC adapter changed one line. Variables are a declarative table. No plugin registry yet |
| 5 | Rapid understanding | 🟡 **Partial** | Slicing, probing, isosurfaces, streamlines, and the flagship **cyclone heat potential**. Thermocline depth, the anomaly view and drift trajectories are live too |

<details>
<summary><b>🌀 The flagship: cyclone heat potential, in detail</b></summary>
<br>

**D26** is the depth where temperature crosses 26 °C. **TCHP** is the heat stored above it:

```
TCHP = ρ · c_p · ∫₀^D26 (T − 26) dz        reported in kJ/cm²
```

The ~40 kJ/cm² Bay of Bengal intensification threshold is drawn as a contour. Height encodes D26 and colour encodes TCHP, so the layer has one legend and one threshold.

It is computed in the browser from the loaded temperature volume in 5–10 ms and was checked against an independent Python implementation over the source NetCDF. Water columns, threshold crossings, censored columns and both grids' extrema all agreed. The cost of reading it off an 8-bit texture was measured and is stated in the UI: 0.26 kJ/cm² mean error, with one column in 4,049 changing side of the threshold.

**A finding from the data.** The pre-monsoon Bay is almost uniformly above the threshold: across five April–May tiles the open-ocean ones run 96–100 % over it. The contour only becomes a *line* where the continental shelf cuts the depth integral short, which is why the cyclone scenario uses a coastal tile.

> *"This warm pool clears 40 kJ/cm² and the warm layer is 120 m deep here. A cyclone crossing it would intensify. A 2-D SST map cannot show the depth."*

</details>

<img src="docs/assets/divider.svg" width="100%" alt="">

## 🏗️ Architecture

<p align="center"><img src="docs/assets/architecture.svg" width="100%" alt="Architecture: Copernicus Marine and the Ifremer ERDDAP feeds go into a FastAPI backend that builds each tile once into an RG8 volume, a depth lookup table and a seafloor grid, cached on disk. The browser holds that one buffer, uploads it to the GPU and samples it on the CPU, where isosurfaces, heat potential and contours are derived."></p>

**Why the split falls there.** The server does what needs the source files and the credentials (subsetting, decoding, masking, normalising) and does it once per tile into a cache. The client does what needs to be interactive. Nothing a user can change with a slider needs a round trip.

**Transport is binary.** A 73 × 32 × 73 volume as JSON numbers would be megabytes of text. As an RG8 buffer it is 341 KB that uploads straight to a GPU texture. The JSON manifest carries only the metadata needed to read it.

### Loading a tile, step by step

```mermaid
sequenceDiagram
    autonumber
    participant B as 🖥️ Browser
    participant A as ⚙️ FastAPI
    participant J as 🧵 Child job
    participant C as 🌊 Copernicus Marine
    B->>A: GET /dataset?region&date&variable
    alt Tile already cached
        A-->>B: manifest (volume meta, bathymetry meta, blob URLs)
    else Cold tile
        A->>J: spawn one child (global lock, one at a time)
        J->>C: subset GLORYS12V1 + static bathymetry
        C-->>J: NetCDF
        J->>J: mask, normalise, build RG8 + depth LUT + seafloor
        J-->>A: products written to cache/, child exits
        A-->>B: manifest
    end
    B->>A: GET /slice/volume, /bathymetry, /bathymetry/height
    A-->>B: binary blobs
    Note over B: One buffer → GPU Data3DTexture + CPU sampler
    Note over B: D26, TCHP, isosurfaces and contours derived locally
```

<details>
<summary><b>Four ideas that carry the whole build</b></summary>
<br>

**1. A bounded object, not an infinite volume.** The ocean is a finite chunk you walk around: a torn block of seafloor cut clean through by two knife planes. A bounded object has edges, and edges are where the honest statements live. The cut faces are exact vertical sections, the torn faces carry no data and report none, and the field visibly stops where the real bathymetry says it does. There is no fog, because an exponential falloff would dissolve those edges.

**2. Compute in the browser.** Every derived quantity is arithmetic over the bytes already in memory for rendering. A derived layer toggles in milliseconds, and its number under the cursor is the number being drawn.

**3. One definition of everything shared.**

| One definition | Shared by |
|---|---|
| Vertical mapping `ynorm = (m / bathy_max)^0.42` | shader, depth ruler, point picker, charts, camera |
| The colour ramp (256-entry LUT built from byte stops) | shader, isosurface, glider ribbon, chart strokes, colorbar |
| The RG8 volume buffer | GPU texture, CPU sampler, isosurface mesher, heat-potential maths |
| Block geometry in world space | every layer drawn inside the block |

A depth means the same thing everywhere, and a colour on the block and on a chart for the same value are the same three bytes.

**4. Honest labelling as a feature.**

| Badge | Claim |
|---|---|
| **REAL** | Measured or modelled data as published |
| **DERIVED** | Computed here from the loaded volume; reproducible from the same bytes |
| **STYLIZED** | Decoration, disclosed and toggleable |
| **SOON** | The interface exists, the data or the maths does not; shows an em dash, never a plausible zero |

A disclosure that stops being true disappears: the footer claims a stylized sea surface only while one is on screen.

</details>

<details>
<summary><b>Engineering decisions worth knowing</b></summary>
<br>

- **Non-uniform depth levels are a first-class problem.** GLORYS levels run 0.49 m to 453.9 m, with ~1 m spacing at the top and ~74 m at the bottom (a 70× ratio). A 128-entry lookup table maps box-depth fraction to texture row, so the field sits at physically correct heights instead of evenly spaced slabs.
- **The volume carries its own validity mask.** In RG8, `R` is the value, dilate-filled from valid neighbours so trilinear filtering near a coast blends valid with plausible. `G` is the true mask and is never dilated. Every reader gates on it, so land never bleeds into water.
- **A guard row,** one extra all-invalid depth level, makes "no data below 454 m" mask itself with no special-case shader code.
- **Marching tetrahedra, not marching cubes.** Six tets per cell sharing one diagonal give three topological cases each, correct by construction, instead of a transcribed table where one wrong row is a hole. Three.js's `MarchingCubes` addon is a metaball renderer and the wrong tool here.
- **Colour range policy is per variable, and physical.** Temperature gets a fixed clamp because its range is set by the thermocline, which every tile has. Salinity gets a per-tile range because its range is set by geography: 9.4 PSU in the Ganges plume, 36.7 in the Arabian Sea.
- **Buried layers are drawn twice,** the second pass with an inverted depth test, so a surface inside the block shows through only where the block is in front of it.
- **Heavy tile builds run in a child process** (`backend/jobs.py`). The free Render instance has 512 MB, and CPython does not hand memory back after a Copernicus subset. A spawned child per build, one at a time, returns the server to its idle footprint after every cold tile.

</details>

<img src="docs/assets/divider.svg" width="100%" alt="">

## 🌊 Datasets

| Dataset | Used for | Notes |
|---|---|---|
| **GLORYS12V1** reanalysis<br><sub>`cmems_mod_glo_phy_my_0.083deg_P1D-m`</sub> | Temperature `thetao`, salinity `so`, currents `uo`/`vo` | 1/12° ≈ 9 km, daily, 1993-01-01 → 2026-06-23 (checked against the store's own time axis). 31 levels, 0.49 m to 453.9 m |
| **GLORYS static bathymetry**<br><sub>`cmems_mod_glo_phy_my_0.083deg_static`</sub> | Seafloor geometry, land mask | `deptho`. Bounds the block and terminates every cut face |
| **Argo GDAC** via Ifremer ERDDAP | Measured T/S profiles | Proxied by the backend because ERDDAP sends no CORS headers. ±10 days of the model date, since an Argo cycle is ~10 days |
| **OceanGliders GDAC** via Ifremer ERDDAP | Glider trajectories | `OceanGlidersGDACTrajectories`. No QC flags in the source, and the UI says so |

**Region of interest: the Bay of Bengal.** It is cyclone-prone and strongly stratified, its river-plume freshwater lens makes salinity interesting, and it is INCOIS's own operational area. The default tile (79.5–85.5 °E, 12–18 °N) holds coastline, shelf, slope and deep basin in one block.

<img src="docs/assets/divider.svg" width="100%" alt="">

## 🚀 Quick start

The fastest way in is the **[live Explorer](https://sih-67.vercel.app)**. To run it locally you need **Python 3.12**, **Node 18+**, and a free [Copernicus Marine account](https://data.marine.copernicus.eu/register) (only needed to fetch a tile that is not cached yet).

```bash
# backend → http://localhost:8001
cd backend
uv venv --python 3.12 && uv pip install -r requirements.txt
cp .env.example .env            # add CMEMS_USERNAME and CMEMS_PASSWORD
.venv/bin/uvicorn main:app --port 8001
```

```bash
# frontend → http://localhost:5173
cd frontend
npm install && npm run dev
```

Open <http://localhost:5173>. Vite proxies `/api/*` to the backend on port 8001, so the browser talks to one origin.

- **A warm cache serves fully offline.** `backend/cache/` is gitignored and regenerable. The first request for a tile downloads it once (1–2 minutes).
- **Config edits need a restart.** Regions and presets are read at startup.
- **Credentials live only in `backend/.env`,** which is gitignored. `.env.example` is the tracked template.
- On Windows, run the backend under WSL; `copernicusmarine` and `netCDF4` are much easier there.

<details>
<summary><b>Deploying (Vercel + Render)</b></summary>
<br>

The frontend deploys to **Vercel** with `frontend/` as the project root and `VITE_API_BASE_URL` pointing at the backend. The backend deploys to **Render** from `render.yaml` with `CMEMS_USERNAME` and `CMEMS_PASSWORD` set in the dashboard. The full checklist is in [`DEPLOYMENT_PLAN.md`](DEPLOYMENT_PLAN.md).

</details>

<details>
<summary><b>Repository structure</b></summary>
<br>

```
Ocean-Viz/
├── backend/                 Python · FastAPI
│   ├── main.py              routes, region and preset config, caching, per-tile locks
│   ├── jobs.py              heavy fetch + build in a short-lived child process
│   └── adapters/            one module per source
│       ├── glorys.py        subset → RG8 volume + depth LUT + range policy
│       ├── bathymetry.py    deptho → world-space seafloor + the depth curve
│       ├── argo.py          Argo GDAC (ERDDAP)
│       └── gliders.py       OceanGliders GDAC (ERDDAP)
│
├── frontend/                JavaScript · React + Three.js (@react-three/fiber)
│   └── src/
│       ├── scene/           the 3-D block, every layer inside it, the derived maths
│       ├── ui/ · ui/rail/   app bar, panels, stat cards, the in-canvas control rail
│       ├── charts/          profile · transect · model vs observation
│       ├── interaction/     hover HUD, picking, depth probe
│       ├── currents/        streamline tracer and state
│       ├── observations/    the ObservationSource seam and its adapters
│       ├── pages/           Docs and Roadmap
│       └── state/           one zustand store and derived-value hooks
│
├── docs/assets/             README banner, diagrams, screenshots
├── USER_GUIDE.md            the guide rendered in-app at #/docs
├── PRODUCT.md               users, purpose, positioning
├── DEPLOYMENT_PLAN.md       Vercel + Render deployment
└── render.yaml              Render blueprint for the API
```

Three files in `frontend/src/scene/` are present but not mounted: `VolumeRaymarch.jsx` (superseded by the block renderer), `FreeFlyCamera.jsx` (the app is orbit-only) and `BathymetryTerrain.jsx` (its mesh technique now serves the derived surfaces).

</details>

<img src="docs/assets/divider.svg" width="100%" alt="">

## 🧭 Roadmap

| Horizon | Next |
|---|---|
| **Near term** | Anomaly against a stored climatology instead of the tile's own mean · drift with wind leeway and Stokes drift |
| **Mid term** | Time animation for temperature and salinity · CTD and drifter feeds through the existing `ObservationSource` seam · mixed-layer depth, SSH, oxygen · an arbitrary cut face in the block |
| **Long term** | A real plugin registry · multi-tile, basin-scale views with level of detail · two dates or models side by side · export as CSV, image and NetCDF |

**Considered and deliberately excluded:** GPU ray-cast volume rendering with transfer functions (isosurfaces give the quantitative answer far more cheaply), automated eddy detection (an open research problem; users can see eddies in the streamlines, and the app will not claim to have found them), and neural-network TCHP from altimetry (the direct depth integral from the model's own profiles is simpler and honest).

<details>
<summary><b>⚠️ Known limits, stated plainly</b></summary>
<br>

- **The scalar volume stops at 453.9 m,** while the default tile's bathymetry reaches 3591 m. Below the model's extent the readout says so instead of extrapolating, and the cut faces are open there rather than filled.
- **Land and water is a binary 1/12° mask,** so coastlines are visibly ~9 km blocky.
- **The depth axis is exaggerated non-linearly** (curve 0.42, plus a user multiplier), and the footer says so.
- **One variable is loaded at a time.** Layers that need temperature disable themselves on the salinity volume, with a stated reason.
- **The seafloor's look is stylized; its shape is not.** Relief is real GLORYS bathymetry. The sand, silt and rock colouring is a rule driven by real depth and slope, badged STYLIZED and toggleable.
- **Absolute heat-content values depend on the constants chosen.** The spatial pattern and which side of the threshold a column falls on are the robust claims.
- **The API is not hardened.** It allows any origin (CORS `*`) and has no authentication or rate limiting, so anyone who can reach it can trigger Copernicus fetches. Fine for a demo; fix before wider deployment.

</details>

<img src="docs/assets/divider.svg" width="100%" alt="">

## 📚 Documentation

| Where | What it is |
|---|---|
| [`#/docs`](https://sih-67.vercel.app/#/docs) · [`USER_GUIDE.md`](USER_GUIDE.md) | What the tool does, how to read it, and the ocean science behind each view |
| [`#/roadmap`](https://sih-67.vercel.app/#/roadmap) | The five PS gaps, live against what is shipped |
| [`PRODUCT.md`](PRODUCT.md) | Users, purpose and positioning |
| [`DEPLOYMENT_PLAN.md`](DEPLOYMENT_PLAN.md) | Deploying the frontend to Vercel and the API to Render |

<div align="center">
<br>

<sub>Built for Smart India Hackathon PS 26067, INCOIS / Ministry of Earth Sciences.<br>
Data © Copernicus Marine Service. Argo and OceanGliders data from the Ifremer GDACs.</sub>

</div>
