# Ocean-Viz — User Guide

> Ocean-Viz turns a day of ocean-model output into a solid block of ocean you can turn,
> slice open and click into, with real instrument measurements drawn in the same space and
> the quantities forecasters act on — cyclone heat potential, thermocline depth, anomalies
> and drift — computed from it. This guide covers what it shows, how to use it, and the
> ocean science behind each view.
>
> Every view says where its numbers come from. **REAL** marks measured or modelled data,
> **DERIVED** marks a quantity calculated here from that data, **STYLIZED** marks
> decoration drawn around real data, and **SOON** marks a layer that is planned but not yet
> connected.

# 1. What Ocean-Viz is for

Most ocean portals show the sea as a stack of flat maps: one for the surface, one for 50 m,
one for 100 m. The structure that matters for forecasting — where warm water ends, how deep
the thermocline sits, where the seafloor rises — lives *between* those maps. Ocean-Viz
shows the water column as one continuous object instead, and keeps the exact number
underneath anything you look at.

It is built for **Smart India Hackathon problem statement 26067** (INCOIS / Ministry of Earth
Sciences) and for the questions an ocean forecaster actually asks:

| Question | Where Ocean-Viz answers it |
|---|---|
| Could the ocean here feed a cyclone? | Cyclone heat potential — D26 and TCHP, with the 40 kJ/cm² threshold |
| How deep is the warm surface layer, and how sharp is its bottom? | Thermocline depth, profiles, transects |
| Where is it unusually warm or salty for its depth? | The anomaly view |
| If something went into the water here, where would the current take it? | Drift trajectory |
| Does the model agree with what instruments measured? | Argo floats and gliders, with the Model vs float panel |
| Where does the data end, and where does the seafloor begin? | The block itself — both are drawn and labelled |

# 2. The data

## Sources

| Source | What it provides | Kind |
|---|---|---|
| **GLORYS12V1**, Copernicus Marine | Daily ocean temperature, salinity and currents, plus seafloor depth | Model reanalysis — the best reconstruction of the past ocean, built from a model with observations fed in |
| **Argo** floats | Temperature and salinity profiles from free-drifting robotic floats | Measured |
| **OceanGliders** | Temperature and salinity along the saw-tooth path of an underwater glider | Measured |

## Coverage and resolution

- **One tile at a time**, between 1.5° and 10° on a side, anywhere on the North Indian Ocean
  map. The default is the Bay of Bengal off India's east coast (12–18°N, 79.5–85.5°E).
- **Horizontal resolution 1/12°**, about 9 km. Coastlines look blocky because the data is
  blocky; they are not smoothed into something the model does not know.
- **Depth**: temperature and salinity on the model's own 31 levels from the surface to about
  **454 m**. Levels are about 1 m apart near the surface and about 70 m apart near the
  bottom. The seafloor itself is drawn to its full depth — 3,591 m on the default tile —
  and below 454 m the view says there is no data rather than inventing it.
- **Time**: temperature and salinity are **one day**. Currents cover **eight consecutive
  days** from that date and can be played.
- **Instruments**: Argo profiles within **±10 days** of the model date, because a float
  surfaces only about every 10 days.

# 3. Reading the 3-D block

The block is one tile of ocean, cut clean on its sides like a slice of cake. Before reading
any colour, work out which surface you are looking at:

| If it looks like… | It is… | Is it data? |
|---|---|---|
| A flat wall with colour bands | A **cut face** — a vertical cross-section | **Yes** |
| A flat coloured lid, with a "horizontal section" badge on the canvas | The top, after you sliced the block down | **Yes** — at the named depth |
| Blue water with waves and a beach | The **top surface** before slicing | No — STYLIZED shading |
| Brown-grey broken rock around the sides | The outside of the chunk | No |
| Lit rock seen through the lower part of a cut face, in a blue tint | The **real seafloor** below the 454 m data limit | The shape is real; the rock texture and water tint are STYLIZED |

**Colours that mean "no data"** are deliberately off the colour scale: grey-brown rock is
below the seafloor, and the blue water tint (or flat dark blue with the tint off) is below
the model's 454 m limit. Both are in the legend at the top right of the view.

**Depth is stretched.** The vertical axis is exaggerated and compressed toward the deep end
so the shelf and the abyss fit in one block. Never read a distance off the block by eye —
the depth ruler beside the block is in true metres, and its uneven spacing is the stretch
made visible.

**What to look for:**

- A **horizontal colour boundary** 50–150 m down is the **thermocline**: warm surface water
  above, cold water below.
- **Contour lines bunching** together mean a sharp vertical change.
- **Contours tilting** across a face mean the thermocline is deeper on one side — often an
  eddy or a current.
- Where the colour band **ends against rock**, that is the seafloor. Where it ends against
  **water tint**, that is the edge of the data.

# 4. Using the Explorer

## Layout

- **Top bar** — the model, date, region and variable you are looking at. The **?** lists
  every shortcut.
- **Map view** (left) — where the tile is. **Drag a box** on it to load a different region.
- **3D volume** (right) — the block. **Home** resets the camera; **Full view** gives it the
  whole window.
- **Charts row** (bottom) — Pinned point numbers, Profile, Transect, and Model vs float.
- **Footer** — a live sentence stating the source of everything currently on screen.

## The rail

Every control is behind five icons down the left edge of the 3-D view. One panel opens at a
time; click the icon again or the × to close it.

| Icon | What it holds |
|---|---|
| **Field** | Temperature or salinity; the stylized surface, seafloor texture and water tint; Argo floats and gliders; current flow lines |
| **Section** | Slice from the top, slice from the west, vertical exaggeration, contour lines |
| **Operational** | Cyclone heat potential, thermocline depth, drift trajectory, isosurface, and the cyclone scenario |
| **Scale** | Colour palette, colour range, Normal or Anomaly, linear or log |
| **Tools** | Draw transect |

## Reading a value

- **Hover** any cut face or section: a card shows latitude, longitude, depth and the value.
- **Click** to pin that point. A card appears in the view with a **depth cursor** — step it
  up and down the water column with `↑` `↓`. The Pinned point cards, the Profile and the
  Transect all follow the pin.
- The **Server check** card reads the same point from the original model file, as an
  independent confirmation of the number on screen.

## Slicing

- **Slice from top** removes water from above, one real model level at a time (`←` `→` with
  the Section panel open). The new lid is a real horizontal section, and a badge names its
  depth and level.
- **Slice from west** cuts in from the west edge to expose a north–south section.
- **Vertical exaggeration** stretches the block from 3× to 30×. The ruler still reads true
  metres.

## Shortcuts

| Input | Action |
|---|---|
| drag / scroll | Orbit / zoom |
| `H` | Home view |
| click | Pin a point — or place a transect endpoint while drawing |
| `↑` `↓` | Step the pinned depth cursor |
| `←` `→` | Step the top slice (Section panel open) |
| `Esc` | Close the shortcuts list → leave full view → cancel a transect → clear the pin |

# 5. Colour and scale

Open **Scale** before trusting a colour. Its badge says what the colours mean:

- **FIXED SCALE** (temperature) — the same 8–33 °C scale on every tile, so colours can be
  compared between tiles.
- **FITTED TO TILE** (salinity) — this tile's own range, because salinity is set by geography
  (river water, evaporation). The same colour on another tile is **not** the same salinity.
- **CUSTOM RANGE** — narrowed by hand, to pull out detail inside a small span.

**Anomaly** switches the block's faces from values to *difference from typical*: red is warmer
(or saltier) than this tile's average **at the same depth**, blue is colder, the pale middle
is that average. It answers "what is unusual here?" rather than "what is the temperature?".
Only the block changes; charts and cards keep real values.

# 6. Operational layers and the science behind them

These are **DERIVED**: calculated in the browser from the data already loaded, and checked
against an independent calculation of the same quantity.

## Cyclone heat potential — D26 and TCHP

**The science.** A tropical cyclone draws its energy from warm ocean water. What matters is
not just the surface temperature but **how much warm water there is**: a storm stirs up the
layer beneath it, and if that layer is thin, cold water mixes to the surface and the storm
weakens. Two numbers capture this:

- **D26** — the depth of the 26 °C isotherm, the bottom of water warm enough to sustain a
  cyclone.
- **TCHP** (tropical cyclone heat potential) — the heat stored in the water above 26 °C,
  down to D26, in kJ/cm². Values around **40 kJ/cm²** are commonly cited as favourable for
  intensification in the Bay of Bengal.

**On screen.** D26 is a **sheet inside the block** that dips where the warm layer is deep and
rises where it is thin; slice the block down past it to see it in the open. TCHP colours the
**top of the block**, and a bright **40 kJ/cm² contour** is drawn on both. Pin a point to
read D26 and TCHP there.

**Reading it.** Inside the contour, the upper ocean holds enough heat to feed a cyclone.
Where the warm layer reaches the seafloor, D26 is shown as **≥ d** — the true depth is at
least that. On near-uniform columns D26 is poorly defined, and the panel says so. Treat the
absolute kJ/cm² as a well-grounded estimate, and the pattern — which water clears the
threshold — as the robust result.

**The cyclone scenario** (Operational panel) loads the Bay of Bengal on 1 May 2019, two
days before Cyclone Fani made landfall at Puri, with the heat layer on. It shows the ocean
state on that date; it does not claim where the storm was.

## Thermocline depth

**The science.** The thermocline is the band where temperature falls fastest with depth. It
separates the wind-mixed surface layer from the cold deep ocean. Its depth controls how much
cold, nutrient-rich water can reach the surface — which matters for fisheries — and how
much heat a cyclone can draw on.

**On screen.** A sheet at the depth of the sharpest temperature drop in each column,
coloured by **how sharp** that drop is. Holes are columns so well mixed that there is no
clear thermocline, and they are left empty rather than given an invented depth.

## Anomaly view

Covered in [Colour and scale](#5-colour-and-scale). Use it to find eddies, upwelling
patches and fronts that are hard to see when every face is already warm.

## Drift trajectory

**The science.** For search and rescue or a pollution release, the first question is where
the water goes. Following a particle through the current field, day by day, gives its path.

**On screen.** Pin a point, then turn on **Drift trajectory**. A white line shows where water
released there travels over **24 hours, 72 hours or 7 days**, at the surface or at the pinned
depth, with a tick for each day. Faint lines around it start half a grid cell (~4.6 km)
away: when they spread widely, the answer depends strongly on the exact starting point. If
the path stops early, a label says whether it reached the **coast** or the **edge of the
tile**.

**Reading it.** This is **water motion only**, from daily-average currents. A person or a
life raft is also pushed by wind and waves, and tides are averaged out of daily data — so
treat the path as the current's contribution, not a search area.

## Isosurface

The 3-D surface where the field equals one value you choose. At 20 °C in the tropics this is
a standard marker of the thermocline, turned into a shape: domes and dips in it often mark
eddies.

# 7. Profiles, transects and currents

## Profile

The column of water under the pin, with depth increasing downward. Each dot is one real model
level. A near-vertical line at the top is the **mixed layer**; the sharp bend below it is the
**thermocline**. The line stops at the seafloor or the data limit — it never guesses beyond.

## Transect

A vertical section: the depth of each contour value along a line, with the seafloor
underneath. By default the line runs **west to east through the pin**. To choose your own,
open **Tools → Draw transect** and click two points on the block; the panel shows that
section until you press **Clear line**.

- Contours **rising toward the coast** — upwelling, cold water brought toward the surface.
- Contours **dipping in the middle** — a warm eddy pressing the thermocline down.
- Contours **converging** — a front between water masses.

## Currents

Turn on **Current flow lines** (Field). Streamlines show the modelled flow at one depth, with
arrowheads for direction; longer lines are faster water. Press **play** to run eight real
days, and use the depth tabs to compare the surface with deeper water. With currents on, the
Profile and Transect can show speed and direction instead of temperature.

# 8. Comparing with real instruments

## Argo floats

Argo floats sink to about 1,000 m, drift with the current, then rise while measuring and
report by satellite roughly every ten days. Turn on **Argo floats** (on by default) and click
one — a small sphere at the waterline with a line below it.

The **Model vs float** panel then shows the float's measured profile against the model at the
same place:

- **mean |Δ|** — the average difference between them;
- **max … at … m** — the largest difference and the depth where it occurs, usually at the
  thermocline, where a small vertical offset makes a large difference in value;
- the institution that processed the float's data, and whether it is **delayed-mode**
  (checked by a scientist) or **real-time** (automatic checks only);
- a warning when the float measured on a **different day** from the model date — normal for
  Argo, and worth knowing before judging the model.

## Gliders

Gliders dive and climb in a saw-tooth while travelling, so their data is a path through the
water rather than one column. Turn on **Gliders**. No glider has operated near the default
tile, and the panel says so rather than showing an empty layer silently; **Go to real data**
travels to a July 2016 Bay of Bengal deployment. Pick a deployment to draw its path, coloured
by what it measured on the same scale as the block.

**CTD stations** and **drifters** are marked **SOON** — planned instrument layers not yet
connected.

# 9. What the tool can and cannot tell you

**It can tell you:**

- the modelled temperature or salinity at a specific place and depth on a specific day;
- the three-dimensional shape of the thermocline and of any chosen value;
- where upper-ocean heat could favour cyclone intensification, relative to the 40 kJ/cm²
  threshold;
- what is unusual for its depth within the loaded region;
- where surface water released at a point is carried by the modelled current;
- whether the model agrees with a particular float, where it disagrees most, and by how much;
- exactly where the data ends and the seafloor begins.

**It cannot tell you:**

- **anything below 454 m** for temperature and salinity — empty is not "cold" or "zero";
- **a trend** — one day is a snapshot, and only currents span eight days;
- **what is unusual for the season** — the anomaly compares against this region today, not
  a long-term average;
- **where a person in the water will end up** — drift ignores wind, waves and tides;
- **a forecast** — this is a reanalysis of the past, not a prediction;
- **anything finer than about 9 km** horizontally, or between the model's depth levels;
- **cross-region colour comparisons for salinity**, unless both use the same custom range.

# 10. Glossary

| Term | Meaning |
|---|---|
| **Anomaly** | How far a value is from the typical value — here, this region's average at the same depth |
| **Argo float** | A free-drifting robot that sinks, drifts and rises while measuring, reporting about every 10 days |
| **Cut face** | A flat side of the block showing a vertical cross-section through the data |
| **D20 / D26** | Depth of the 20 °C / 26 °C isotherm. D20 marks the thermocline; D26 the base of cyclone-favourable water |
| **DERIVED** | Calculated here from loaded data — neither measured nor decorative |
| **Drift trajectory** | The path water takes from a release point as the current carries it |
| **Eddy** | A rotating body of water, tens to hundreds of kilometres across |
| **Glider** | An underwater vehicle that measures along a saw-tooth path of dives and climbs |
| **Isosurface** | The 3-D surface where a quantity equals one chosen value |
| **Isotherm / isohaline** | A line or surface of constant temperature / salinity |
| **Mixed layer** | The top layer stirred uniform by wind and waves |
| **Profile** | Measurements down one vertical column |
| **PSU** | Practical salinity unit, roughly grams of salt per kilogram of seawater |
| **Reanalysis** | A model rerun over the past with observations fed in — the best reconstruction of what happened |
| **STYLIZED** | Decoration drawn on or around real data, labelled so it is never read as data |
| **TCHP** | Tropical cyclone heat potential — heat above 26 °C stored down to D26, in kJ/cm² |
| **Thermocline** | The depth band where temperature falls fastest, between warm surface water and cold deep water |
| **Transect / section** | A vertical slice through the ocean along a line |
| **Upwelling** | Cold, nutrient-rich deep water rising toward the surface |
