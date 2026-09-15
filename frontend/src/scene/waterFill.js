// ===========================================================================
// STYLIZED WATER below the field's depth extent.                    (P3)
//
// Below ~454 m the model carries no temperature, and the cut faces open onto the
// seafloor there. Open onto nothing, that reads as a void with rock at the
// bottom — disconnected from the block above it. This tints what you see through
// the opening as if through water, so the block reads as one body of ocean.
//
// IT IS NOT DATA, and is built so it cannot be mistaken for data:
//   * one hue, off the colour ramp, with no variation that could encode a value
//   * the only thing that changes it is geometry — how much water the view ray
//     crosses inside the block — never anything sampled from the field
//   * capped well short of opaque, so the real seafloor always shows through
//   * badged STYLIZED with its own toggle, and disclosed in the footer
//
// HOW. No volume and no transparent geometry. Every surface you can see through
// an opening — the floor, the inner walls, the far wall — tints ITSELF by the
// length of its view ray inside the water body: the box bounded by the cut
// planes and the top of the band. That is an analytic ray-box exit, cheap per
// pixel, and it needs nothing sorted or blended. It also leaves the no-data
// discard exactly as it was: the opening stays open, and what is behind it is
// what changes colour.
//
// One definition, shared by DioramaBlock (inner faces) and SeafloorTerrain.
// ===========================================================================

// Raw shader constants — both materials are RawShaderMaterials writing straight
// to the framebuffer, so these are the bytes on screen (x 255).
// Shallow end continues from the navy at the bottom of the data band, so the
// fill reads as the same water carrying on down rather than a new layer.
export const WATER_SHALLOW = [0.090, 0.360, 0.620]
export const WATER_DEEP = [0.030, 0.170, 0.400]

// the same colour as a CSS swatch, for the legend
export const WATER_CSS = `rgb(${WATER_SHALLOW.map((c) => Math.round(c * 255)).join(',')})`

const f = (v) => v.toFixed(3)

export const WATER_GLSL = /* glsl */ `
uniform float uWater;         // 1 = stylized water fill on
uniform float uWaterTop;      // world Y where the fill starts: the field's extent, or a lower slice
uniform float uWaterFloor;    // world Y of the box floor, for the depth grade
uniform vec2  uWaterMax;      // (+X, +Z) cut planes
uniform float uWaterWest;     // -X bound: the west cut, or the tile edge

const vec3  WATER_SHALLOW = vec3(${WATER_SHALLOW.map(f).join(', ')});
const vec3  WATER_DEEP    = vec3(${WATER_DEEP.map(f).join(', ')});
// Tuned against the reference look, and checked against the floor: the first
// values (0.22 / 0.012 / 0.72) were near-invisible beside the untinted build.
const float WATER_FILM    = 0.40;   // tint even where rock sits right behind the face
const float WATER_K       = 0.028;  // extinction per world unit of water crossed
// never opaque. Luminance contrast of the floor inside an opening keeps ~50% at
// ordinary views and ~31% at a grazing one (measured, shot-water.mjs); most of
// that is the film and the shift to blue, not this cap — lowering it from 0.80
// barely moved the number. The screenshots are the real test: the slope and the
// rock read through the water at every view checked.
const float WATER_MAX     = 0.72;

// Distance from p back toward the camera before the ray leaves the water body.
float waterPath(vec3 p) {
  vec3 d = cameraPosition - p;
  float L = length(d);
  d /= max(L, 1e-6);
  float t = L;
  if (d.x >  1e-5) t = min(t, (uWaterMax.x - p.x) / d.x);
  if (d.x < -1e-5) t = min(t, (uWaterWest  - p.x) / d.x);
  if (d.z >  1e-5) t = min(t, (uWaterMax.y - p.z) / d.z);
  if (d.z < -1e-5) t = min(t, (-uWaterMax.y - p.z) / d.z);
  if (d.y >  1e-5) t = min(t, (uWaterTop   - p.y) / d.y);
  return max(t, 0.0);
}

vec3 waterFill(vec3 col, vec3 p) {
  if (uWater < 0.5 || p.y > uWaterTop) return col;
  float a = WATER_FILM + (1.0 - WATER_FILM) * (1.0 - exp(-waterPath(p) * WATER_K));
  a = min(a, WATER_MAX);
  float deep = clamp((uWaterTop - p.y) / max(uWaterTop - uWaterFloor, 1e-3), 0.0, 1.0);
  return mix(col, mix(WATER_SHALLOW, WATER_DEEP, deep), a);
}
`

export function waterUniforms() {
  return {
    uWater: { value: 1 },
    uWaterTop: { value: 0 },
    uWaterFloor: { value: -48 },
    uWaterMax: { value: [0, 0] },
    uWaterWest: { value: 0 },
  }
}

// Called from each consumer's layout effect with the live blockLayout.
export function setWaterUniforms(u, L, extentDepthM, on) {
  u.uWater.value = on ? 1 : 0
  // A slice below the extent lowers the top of the water with it.
  u.uWaterTop.value = Math.min(L.yOfDepthM(extentDepthM), L.wallTop)
  u.uWaterFloor.value = L.boxMinY
  u.uWaterMax.value = [L.halfX, L.halfZ]
  u.uWaterWest.value = L.xWest
}
