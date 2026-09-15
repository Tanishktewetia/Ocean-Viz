import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useVisualizationState } from '../state/useVisualizationState.js'
import { blockLayout } from './blockLayout.js'
import { westStops, westCutForIndex } from './sliceStops.js'
import { ruggedChunk, chunkSeed } from './chunkGeometry.js'
import { makeInsideShell } from './marchingCubes.js'
import { buildSeafloorBase, applySeafloorCut } from './seafloorMesh.js'
import { WATER_GLSL, waterUniforms, setWaterUniforms } from './waterFill.js'

// ===========================================================================
// The seafloor surface: real relief, lit by real normals, textured procedurally.
//
// WHAT IS REAL AND WHAT IS NOT, since this layer mixes both on one surface:
//
//   REAL      the height at every vertex — GLORYS deptho, 1/12°, reproduced from
//             the backend's own height-texture recipe (seafloorMesh.js)
//   REAL      the large-scale shading — normals from that surface
//   STYLIZED  the colour: sand, silt and rock are a RULE driven by the real depth
//             and the real slope, not imagery of the seabed. No seabed imagery
//             exists for this area at a resolution that would mean anything, and
//             a photographic drape would present invented pictures as the floor.
//   SYNTHETIC the sub-grid roughness, and the fine grain in the fragment shader
//
// The STYLIZED/SYNTHETIC parts switch off together ("Seafloor texture"),
// leaving a neutral surface that is nothing but the real relief under light.
//
// NO GHOST PASS, unlike the isosurface and the D26 sheet. Those are layers the
// user asks for; this one is always there. A ghost of the floor would tint every
// cut face it sits behind — permanently altering the colours of a real section
// to show decoration. The floor is drawn only where it is genuinely visible.
//
// LIGHTING is the block's own model (same key light, fill and sky bounce, same
// raw colour space as its RawShaderMaterial), so the floor reads as part of the
// same object rather than a model dropped into it.
// ===========================================================================

// Same trick as the D26 sheet and the isosurface: the shell is rebuilt at a
// fixed exaggeration purely to read back its rings. The inside test is
// exaggeration-invariant, so the index does not rebuild when the slider moves.
const BUILD_EXAG = 8

// Width of the band, in world units, over which synthetic roughness fades to
// zero approaching a cut face. Inside it the surface is exactly the real one, so
// it meets the shader's floor line on the face with nothing in between.
const WELD = 5

const vertexShader = /* glsl */ `
precision highp float;
in vec3 position;
in vec3 normal;
in float aDetail;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform float uExag;
uniform float uHx;
uniform float uHz;
uniform float uXWest;
uniform float uWeld;
uniform float uBoxDepth;

out vec3 vWorld;
out vec3 vNormal;
out float vDepthN;

void main() {
  // weld the synthetic roughness to zero at the +X, +Z and west cut faces
  float edge = min(min(uHx - position.x, uHz - position.z), position.x - uXWest);
  float weld = smoothstep(0.0, uWeld, edge);
  float y = position.y + aDetail * weld;

  vec4 world = modelMatrix * vec4(position.x, y * uExag, position.z, 1.0);
  vWorld = world.xyz;
  // a normal of the unexaggerated surface, re-sloped for the live exaggeration
  vNormal = normalize(vec3(normal.x * uExag, normal.y, normal.z * uExag));
  vDepthN = clamp(-position.y / uBoxDepth, 0.0, 1.0);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

const fragmentShader = /* glsl */ `
precision highp float;
in vec3 vWorld;
in vec3 vNormal;
in float vDepthN;
out vec4 outColor;

uniform vec3 cameraPosition;
uniform float uSliced;
uniform float uClipY;
uniform float uTexture;
${WATER_GLSL}

const vec3 LIGHT = vec3(0.42, 0.78, 0.46);

// 3-D value noise. The floor's continental slope is near-vertical at 8x, and
// any noise sampled in the horizontal plane smears into vertical streaks on a
// wall — the first build did exactly that. Isotropic noise has no plane to smear
// along, and needs no triplanar blend.
float hash31(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float vnoise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i), hash31(i + vec3(1, 0, 0)), u.x),
        mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), u.x), u.y),
    mix(mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), u.x),
        mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), u.x), u.y),
    u.z);
}
float fbm3(vec3 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * vnoise3(p); p = p * 2.03 + vec3(1.7, 9.2, 4.1); a *= 0.5; }
  return v;
}

// three.js's own bump-map perturbation (Mikkelsen), from screen-space
// derivatives: one noise sample per pixel instead of four for a finite
// difference.
vec3 perturbNormal(vec3 pos, vec3 n, float h, float scale) {
  vec3 sx = dFdx(pos), sy = dFdy(pos);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dFdx(h) * scale * r1 + dFdy(h) * scale * r2);
  return normalize(abs(det) * n - grad);
}

void main() {
#ifdef SLICED
  // The depth slice: nothing of the floor above the cut plane, exactly. Only
  // compiled in while a slice exists — a discard anywhere in a shader switches
  // off early depth rejection for every pixel it draws, and on the unsliced
  // default view the whole floor is hidden behind the block, so every one of
  // those pixels would be shaded for nothing. Measured: +170 ms a frame on the
  // software rasteriser with the discard in, for a floor nobody could see.
  //
  // A hair below the plane rather than exactly at it, so the floor never shares
  // the lid's depth. That alone is not enough — see polygonOffset on the mesh.
  if (vWorld.y > uClipY - 0.05) discard;
#endif

  vec3 n = normalize(gl_FrontFacing ? vNormal : -vNormal);
  vec3 base;

  if (uTexture > 0.5) {
    // fine grain as a normal perturbation — decorative, and it never moves the
    // surface, so it cannot put the floor anywhere the data does not
    vec3 q = vWorld * vec3(1.0, 0.5, 1.0);   // squash Y: the wall is exaggerated
    float g0 = fbm3(q * 0.42);
    n = perturbNormal(vWorld, n, g0, 1.4);

    // the sediment rule: sand on the shallow shelf, grey silt on the deep plain,
    // bare rock wherever the real slope is steep. A rule, not a survey.
    float slope = 1.0 - clamp(normalize(vNormal).y, 0.0, 1.0);
    vec3 sand = vec3(0.600, 0.545, 0.430);
    vec3 silt = vec3(0.392, 0.380, 0.357);
    vec3 rock = vec3(0.298, 0.290, 0.282);
    vec3 sed = mix(sand, silt, smoothstep(0.10, 0.55, vDepthN));
    float lowF = fbm3(q * 0.06);
    float breakup = (lowF - 0.5) * 0.30;
    float rockAmt = smoothstep(0.22, 0.52, slope + breakup);
    base = mix(sed, rock, rockAmt);
    // grain and mottle, so a flat plain is not one tone
    base *= 0.80 + 0.22 * lowF + 0.20 * g0;
    // ripple-marks on the gentle sandy shelf only
    float ripple = sin(dot(vWorld.xz, vec2(0.83, 0.56)) * 2.3 + g0 * 5.0);
    base *= 1.0 + 0.045 * ripple * (1.0 - rockAmt) * (1.0 - smoothstep(0.05, 0.35, vDepthN));
  } else {
    // texture off: nothing but the real relief under light
    base = vec3(0.420, 0.440, 0.470);
  }

  // the block's own lighting model
  vec3 L = normalize(LIGHT);
  float diff = max(dot(n, L), 0.0);
  float fill = max(dot(n, normalize(vec3(-0.62, 0.28, -0.55))), 0.0);
  float shade = 0.46 + 0.46 * diff + 0.22 * fill;
  vec3 col = base * shade;
  col += base * vec3(0.06, 0.09, 0.14) * max(n.y, 0.0) * 0.6;

  // deep water absorbs: the abyss sits a little darker and cooler than the shelf
  col = mix(col, col * vec3(0.72, 0.80, 0.92), smoothstep(0.35, 1.0, vDepthN) * 0.55);

  // stylized water between the camera and the floor, below the field's extent
  col = waterFill(col, vWorld);

  outColor = vec4(col, 1.0);
}
`

export default function SeafloorTerrain({ dataset }) {
  const vertExag = useVisualizationState((s) => s.vertExag)
  const depthClip = useVisualizationState((s) => s.depthClip)
  const westIndex = useVisualizationState((s) => s.westIndex)
  const texture = useVisualizationState((s) => s.showFloorTexture)
  const showWater = useVisualizationState((s) => s.showWaterFill)
  const prev = useRef(null)

  const westCut = westCutForIndex(dataset, westStops(dataset), westIndex)
  const L = blockLayout(dataset, vertExag, depthClip, westCut)
  const tileKey = `${dataset.meta.region}|${dataset.meta.date}|${dataset.meta.volume.variable}`
  const sliced = L.clipNorm > 0.001

  // per tile, per texture toggle: the expensive part
  const base = useMemo(
    () => buildSeafloorBase(dataset, { detail: texture }),
    [dataset, texture],
  )
  useEffect(() => {
    if (prev.current && prev.current !== base.geometry) prev.current.dispose()
    prev.current = base.geometry
  }, [base])
  useEffect(() => () => prev.current?.dispose(), [])

  // per cut: which quads survive, and the column that lands on the west plane
  const cut = useMemo(() => {
    const t0 = performance.now()
    const B = blockLayout(dataset, BUILD_EXAG, depthClip, westCut)
    const shellGeom = ruggedChunk(
      B.spanX, B.spanZ, B.wallTop - B.centerY, B.geomBot - B.centerY,
      chunkSeed(tileKey), B.westCut,
    )
    const r = shellGeom.userData.rings
    const lift = (ring) => ring.map((q) => [q[0], q[1] + B.centerY, q[2]])
    const inside = makeInsideShell({ top: lift(r.top), bot: lift(r.bot) }, B.wallTop, B.geomBot)
    shellGeom.dispose()
    const triangles = applySeafloorCut(base, {
      xWest: B.xWest, noCut: B.westCut <= 1e-6, inside, exag: BUILD_EXAG,
      hx: B.halfX, hz: B.halfZ,
    })
    return { triangles, ms: performance.now() - t0 }
  }, [base, dataset, tileKey, depthClip, westCut])

  const uniforms = useMemo(() => ({
    uExag: { value: vertExag },
    uHx: { value: L.halfX },
    uHz: { value: L.halfZ },
    uXWest: { value: L.xWest },
    uWeld: { value: WELD },
    uBoxDepth: { value: dataset.map.boxDepth },
    uSliced: { value: 0 },
    uClipY: { value: 0 },
    uTexture: { value: 1 },
    ...waterUniforms(),
  }), [dataset])   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    uniforms.uExag.value = vertExag
    uniforms.uHx.value = L.halfX
    uniforms.uHz.value = L.halfZ
    // no cut: put the weld plane far outside the tile so it never engages
    uniforms.uXWest.value = L.westCut > 1e-6 ? L.xWest : -L.halfX - 1e6
    uniforms.uSliced.value = L.clipNorm > 0.001 ? 1 : 0
    uniforms.uClipY.value = L.wallTop
    uniforms.uTexture.value = texture ? 1 : 0
    setWaterUniforms(uniforms, L, dataset.meta.volume.maxDepthM, showWater)
  }, [uniforms, vertExag, L, texture, showWater, dataset])

  useEffect(() => {
    if (import.meta.env.DEV) {
      window.__oceanFloor = {
        baseMs: base.ms, cutMs: cut.ms, triangles: cut.triangles,
        vertices: base.geometry.attributes.position.count, texture,
      }
    }
  })

  return (
    <mesh
      geometry={base.geometry}
      raycast={() => null}
      // positions are pre-exaggeration and the shader scales them, so the CPU
      // bounding sphere is the wrong shape for frustum culling
      frustumCulled={false}
      // After the block, always. With no discard in this shader, drawing second
      // lets the depth test reject every hidden floor pixel before it is shaded.
      renderOrder={1}
      name="seafloor"
    >
      <rawShaderMaterial
        // a new program per slice state: see the SLICED note in the shader
        key={sliced ? 'sliced' : 'whole'}
        glslVersion={THREE.GLSL3}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        defines={sliced ? { SLICED: '' } : {}}
        side={THREE.DoubleSide}
        // Where the real slope crosses a depth section, the floor is a wall seen
        // almost edge-on from above, and its depth changes by several world units
        // inside ONE pixel. The discard above is decided once, at the pixel
        // centre; with multisampling, depth is tested per sample — so off-centre
        // samples of a wall the centre had already cut away still beat the lid.
        // Measured: 181 speckled pixels tracing the contour on the section from
        // directly above, with a 24-bit depth buffer, so not precision. A
        // slope-scaled offset pushes back hardest exactly where a surface is
        // edge-on and barely at all on the flat plain facing the camera.
        polygonOffset
        polygonOffsetFactor={2}
        polygonOffsetUnits={1}
      />
    </mesh>
  )
}
