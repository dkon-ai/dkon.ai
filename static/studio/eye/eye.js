// The eye, rough 1 (Nov 2 2026): the tree as an eye in the home office, worked backward from Rick's frame
// (work/room/refs/rick-eye-frame-2026-11-02.jpg) in MIST's colors, amber on dusk. Every part of the look is a lever:
// move it live; the address keeps it (the hash), so a link carries the look.
// Keys: H hides the levers, space freezes time.  Params: ?dpr=1.5  ?levers=0
import * as THREE from './vendor/three.module.js';
import { makeTree, SHAPES } from './tree.js';
import { TEMPLATE, params as skinParams, normalize as skinNormalize, RANGES as SKIN_RANGES, ground as pageOneGround } from './skin.js';
import { options as bgOptions, take as bgTake, loop as bgLoop, parentOrigin as bgParentOrigin } from './bg.js';
import { VOICE, RANGES as VOICE_RANGES, STALE_S, look as voiceLook, ease as voiceEase, envelopeAt, syntheticSpeech } from './voice.js';
import { KEY as CAP_KEY, FRAMES, DEFAULTS as CAP_DEFAULTS, RANGES as CAP_RANGES, settings as capSettings, labelPx } from './capture.js';

const params = new URLSearchParams(location.search);
const CY = Math.min(0.85, Math.max(0.15, Number(params.get('cy')) || 0.5));   // where the eye's centre sits, down the frame (crew B)
// ?bg=1: the eye as a glass's background (bg.js): no chrome, no pointer of its own, calmer, page one's ground, asleep while hidden or heads-down
const BG = bgOptions(location.search);
if (BG.bg) document.documentElement.classList.add('bg');
// ?capture=1 (capture.js), on the eye's own page only: one frame, the eye placed and scaled in it, the amounts of things; off, nothing below changes
const CAP = !BG.bg && params.get('capture') === '1';
if (CAP) document.documentElement.classList.add('cap');
const capS = CAP ? capSettings((() => { try { return JSON.parse(localStorage.getItem(CAP_KEY) || 'null'); } catch { return null; } })()) : null;
const TAU = Math.PI * 2;

// ---------- the look, baked (Rick, Nov 2 2026 17:03: "bake it to these settings"); a tweak bar comes back when he names
// what he wants to calibrate. crystal 0 is the tree's own shape; the rest of the orb's crystals are in tree.js's SHAPES.
const LOOK = {
  size: 1.12,
  pupil: 0.165,
  aperture: 0.78,
  core: 0.92,
  fibers: 1.16,
  ring: 0.4,
  glow: 0.3,
  heat: 0.24,
  crystal: 0,
  treeNodes: 2170,
  treeR: 2.37,
  nodeSize2: 1,
  ringNodes: 0.6,
  edgeLight: 0.91,
  lineLight: 0.48,
  blobLines: 0.79,
  longFade: 0.56,
  silver: 0.84,
  tiltK: 1.25,
  spin: 0.32,
  wobble: 0.3,
  pool: 1.07,
  flare: 0.85,
  fade: 4,
  pupilFar: 0.47,
  pupilNear: 0.97,
  nearM: 0.8,
  farM: 3.5,
  rings: 5,
  ringGap: 0.38,
  dots: 0.24,
  turn: 0.12,
  sweep: 0.62,
  motes: 900,
  drift: 0.71,
  shards: 650,
  shardSpeed: 0.53,
  dof: 0.26,
  focus: -3.2,
  dusk: 0.72,
  threads: 16,
  labels: 12,
  room: 1,
  ease: 0.35,
  wander: 0.5,
  follow: 0.81,
  breath: 0.7,
  blink: 0,
};
// behind words: half the field, slower, no threads and no labels; the eye itself as it is
// in capture mode the panel moves some of these (the amounts), so the look is the eye's own copy there
const look = CAP ? { ...LOOK } : Object.freeze(BG.bg ? { ...LOOK, shards: 320, shardSpeed: 0.4, threads: 0, labels: 0 } : LOOK);

// ---------- MIST
const rgb = (h) => new THREE.Vector3(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const AMBER = rgb('#e6a14d'), EMBER = rgb('#ff5a1f'), CREAM = rgb('#f3e6cc'), LAVENDER = rgb('#c4baf0');

// ---------- the stage
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
let DPR = Math.min(Number(params.get('dpr')) || 1.5, window.devicePixelRatio || 1);
renderer.setPixelRatio(DPR);
const scene = new THREE.Scene();
const CAMZ = 10, FOV = 40;
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
camera.position.set(0, 0, CAMZ);

// the metal's skin (face/local/eye-skin.json through the glass): none, or not reachable, is the template, which renders as it always has
const skinLoaded = false   // SKETCH COPY: the template skin only
  
  ? await fetch('./skin.json', { cache: 'no-store', signal: AbortSignal.timeout(1500) }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
  : null;

const U = {
  uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: DPR }, uPx: { value: 500 },
  uAmber: { value: AMBER }, uEmber: { value: EMBER }, uCream: { value: CREAM }, uLav: { value: LAVENDER },
  uShow: { value: BG.state === 'down' ? 0 : 1 },   // heads-down fades every layer but the ground to nothing (1 outside the background: no change)
  uSilverTint: { value: new THREE.Vector3(1, 1, 1) }, uHeat: { value: 0 }, uFocus: { value: CAMZ }, uDof: { value: 1 }, uDusk: { value: 0.45 },
};
// ShaderMaterial declares only three's own uniforms; ours ride ahead of every shader
const COMMON = /* glsl */`uniform float uTime, uDpr, uPx, uHeat, uFocus, uDof, uDusk, uShow; uniform vec2 uRes; uniform vec3 uAmber, uEmber, uCream, uLav, uSilverTint;
`;
// every layer's light is scaled by uShow (its main wrapped once), except the ground's (ground = true)
const shown = (fs) => fs.replace(/void main\(\)\s*\{/, 'void dkonMain() {') + '\nvoid main() { dkonMain(); gl_FragColor *= uShow; }';
const material = (vs, fs, extra = {}, o = {}, ground = false) => new THREE.ShaderMaterial({
  vertexShader: COMMON + vs, fragmentShader: COMMON + (ground ? fs : shown(fs)), uniforms: { ...U, ...extra }, transparent: true, depthTest: false, depthWrite: false,
  blending: THREE.AdditiveBlending, ...o,
});

const NOISE = /* glsl */`
  float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h12(i), h12(i + vec2(1.0, 0.0)), u.x), mix(h12(i + vec2(0.0, 1.0)), h12(i + vec2(1.0, 1.0)), u.x), u.y); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;

// ---------- page one's ground, in the background mode: its dots are the mock's in heads-down, and fainter behind the living eye
const G = pageOneGround(), v3of = (a) => new THREE.Vector3(...a);
const GROUND_U = {
  uGround: { value: BG.bg ? 1 : 0 }, uTop: { value: v3of(G.top) }, uBottom: { value: v3of(G.bottom) }, uGlowC: { value: v3of(G.amber) }, uPoolA: { value: G.pool },
  uDotsA: { value: G.dots }, uGrid: { value: G.grid }, uPoolAt: { value: new THREE.Vector2(...G.poolAt) }, uPoolR: { value: new THREE.Vector2(...G.poolR) },
  uStops: { value: new THREE.Vector4(...G.poolStops.slice(1)) },
};
if (BG.bg) U.uAmber.value.copy(v3of(G.amber));   // the eye's own amber is page one's (a metal's skin may still set its own)

// ---------- the dusk behind everything: lavender paper going to the band's dark at the edges, the ghost grid's dots
const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material(
  `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.999, 1.0); }`,
  /* glsl */`varying vec2 vUv; uniform float uPool, uGround, uPoolA, uDotsA, uGrid, uGridA, uGrainA; uniform vec3 uTop, uBottom, uGlowC; uniform vec2 uPoolAt, uPoolR; uniform vec4 uStops; ${NOISE}
  void main() {
    vec2 p = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
    if (uGround > 0.5) {                            // page one's ground (skin.js PAGE_ONE), drawn as the mock's CSS draws it
      vec2 css = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr, vp = uRes / uDpr;   // CSS pixels from the top left, and the viewport
      vec3 g = mix(uTop, uBottom, css.y / vp.y);
      vec2 e = (css - uPoolAt * vp) / (uPoolR * vp.y);                                     // the ellipse 160vh x 63vh at 50% 77%
      float d = length(e) * 4.0, a = d >= 4.0 ? 0.0 : d >= 3.0 ? mix(uStops.z, uStops.w, d - 3.0) : d >= 2.0 ? mix(uStops.y, uStops.z, d - 2.0) : d >= 1.0 ? mix(uStops.x, uStops.y, d - 1.0) : mix(1.0, uStops.x, d);
      g = mix(g, uGlowC, uPoolA * a);
      vec2 f = mod(css, uGrid); f = min(f, uGrid - f);                                      // the dots at every 24th CSS pixel, 1px across
      g = mix(g, uGlowC, uDotsA * (1.0 - smoothstep(1.0, 1.3, length(f))));
      g += (h12(gl_FragCoord.xy) - 0.5) * (2.0 / 255.0);                                   // still grain: no banding, and nothing moves
      gl_FragColor = vec4(g, 1.0);
      return;
    }
    vec3 c = mix(vec3(0.150, 0.122, 0.098), vec3(0.106, 0.122, 0.137), smoothstep(0.0, 1.0, vUv.y));   // the orb's slate over warm
    vec2 g = (p - vec2(0.0, -0.2)) / vec2(0.95, 0.36);
    c += vec3(0.86, 0.55, 0.24) * exp(-dot(g, g) * 1.6) * 0.15 * uPool;                                  // its one warm light, pooled below
    c *= 1.0 - 0.38 * smoothstep(0.5, 1.2, length(p));
    vec2 f = fract(gl_FragCoord.xy / (22.0 * uDpr)) - 0.5;
    c += vec3(0.784, 0.745, 0.922) * smoothstep(0.1, 0.0, length(f)) * 0.02 * uGridA * (1.0 - smoothstep(0.15, 0.95 * max(1.0, uGridA), length(p)));   // more grid reaches further out
    c += (h12(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * (2.0 / 255.0) * uGrainA;
    gl_FragColor = vec4(c, 1.0);
  }`, { uPool: { value: 1 }, uGridA: { value: 1 }, uGrainA: { value: 1 }, ...GROUND_U }, { blending: THREE.NoBlending, transparent: false }, true));
bg.frustumCulled = false; bg.renderOrder = -10; scene.add(bg);

// ---------- the eye itself: one plane, drawn in polar light
const EW = CAP ? 120 : 30;                       // wide enough that the outer Fibonacci rings reach across an ultrawide (in capture, the panel's extra rings, the eye made small)
const EYE = {
  uW: { value: EW }, uSize: { value: 1 }, uPupil: { value: 0.12 },
  uFibers: { value: 0.8 }, uRing: { value: 1 }, uGlow: { value: 0.9 }, uRings: { value: 5 }, uRingGap: { value: 0.26 }, uDots: { value: 0.5 },
  uTurn: { value: 0.6 }, uSweep: { value: 1 }, uCore: { value: 0 }, uAperture: { value: 1 }, uIris: { value: 0.36 }, uBlink: { value: 0 }, uGaze: { value: new THREE.Vector2() },
  uPetals: { value: 5 }, uPetalW: { value: 0.7 }, uPetalLight: { value: 0 }, uPetalMotion: { value: 1 }, uFlareP: { value: 0 },
  uVoice: { value: 0 }, uVFlareLen: { value: 1 }, uVFlareThin: { value: 0.01 }, uVFlareLight: { value: 1 }, uVFlareHalo: { value: 0.3 },   // the voice (voice.js): off at level 0
  uVRays: { value: 18 }, uVRayLen: { value: 1 }, uVRayW: { value: 0.3 }, uVRayLight: { value: 1 }, uVSpectrum: { value: 0.8 }, uVSpin: { value: 0.05 },
  // the skin's petals: off (light 0) in the template
};
const eyeMat = material(
  `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  /* glsl */`varying vec2 vUv;
  uniform float uW, uSize, uPupil, uFibers, uRing, uGlow, uRings, uRingGap, uDots, uTurn, uSweep, uBlink, uCore, uAperture, uIris, uPetals, uPetalW, uPetalLight, uPetalMotion, uFlareP;
  uniform float uVoice, uVFlareLen, uVFlareThin, uVFlareLight, uVFlareHalo, uVRays, uVRayLen, uVRayW, uVRayLight, uVSpectrum, uVSpin;
  uniform vec2 uGaze;
  #define PI 3.14159265
  #define TAU 6.28318531
  ${NOISE}
  void main() {
    vec2 w = (vUv - 0.5) * uW;                       // world units on the eye's plane
    vec2 p = w / uSize;                              // eye units: the bright ring sits near r = 1
    vec2 pr = p - uGaze * 0.10, pi = p - uGaze * 0.28, pp = p - uGaze * 0.33;   // the pupil travels most, the rings least
    float r = length(pi), th = atan(pi.y, pi.x), rpp = length(pp);
    vec2 cs = vec2(cos(th), sin(th));
    float L = 0.0, H = 0.0;                          // amber light, and light that runs hot toward cream

    // the iris: a dark disk of fine grain around the aperture out to uIris (sized by distance), and its rim
    float collar = smoothstep(uPupil, uPupil + 0.04, rpp) * (1.0 - smoothstep(uIris - 0.035, uIris + 0.035, r));
    L += collar * 0.3 * pow(fbm(cs * 6.0 + r * 9.0 + uTime * 0.03), 2.0);
    L += 0.45 * exp(-pow((r - uIris) / 0.01, 2.0));

    // the petals (a skin's layer; Rough 1's lobes, Nov 2, made organic): each petal sways on its own slow noise, breathes in length and width,
    // its edges undulate, and it opens a little with the flare and leans with the gaze. No rigid rotation. Nothing here runs without a skin.
    if (uPetalLight > 0.0) {
      #define sq(x) ((x) * (x))
      float N = uPetals;
      float a = th / TAU * N + 0.05 * (cs.x * uGaze.x + cs.y * uGaze.y) * N * 0.3;
      float v0 = uIris + 0.02, vLen = max(0.90 - v0, 0.1);
      float pitch = TAU * max(r, 0.05) / N;
      float light = uPetalLight * (1.0 + 0.6 * uFlareP);
      for (int j = -1; j <= 1; j++) {
        float c = floor(a) + float(j);
        float id = mod(c, N);
        vec3 hs = vec3(h12(vec2(id, 11.0)), h12(vec2(id, 23.0)), h12(vec2(id, 37.0)));
        vec2 hp = vec2(h12(vec2(id, 41.0)), h12(vec2(id, 53.0)));
        float sway = uPetalMotion * (0.16 * sin(uTime * TAU / (7.0 + 9.0 * hs.x) + hp.x * TAU) + 0.08 * sin(uTime * TAU / (11.0 + 13.0 * hs.y) + hp.y * TAU));
        float u = a - (c + 0.5 + sway);                // across this petal, in petal pitches, from where it sways to
        float breathe = 1.0 + uPetalMotion * 0.10 * sin(uTime * TAU / (9.0 + 10.0 * hs.z) + hs.x * TAU);
        float v = (r - v0) / (vLen * breathe);         // along it: 0 at the iris, 1 at the ring
        float undul = 1.0 + uPetalMotion * (0.45 * (vnoise(vec2(v * 3.5 + hs.y * 20.0, uTime * 0.12 + hs.z * 9.0)) - 0.5) + 0.06 * sin(v * 11.0 - uTime * 0.5 + hp.x * 6.0));
        float shape = pow(max(sin(PI * clamp(pow(max(v, 0.0), 0.85), 0.0, 1.0)), 0.0), 0.7) * undul;
        float hw = max(0.5 * uPetalW * (1.0 + 0.25 * uFlareP) * (1.0 + uPetalMotion * 0.08 * sin(uTime * TAU / (8.0 + 8.0 * hs.y) + hp.y * TAU)) * shape, 0.0);
        float d1 = (abs(u) - hw) * pitch, d2 = (abs(u) - hw * 0.5) * pitch;
        float band = smoothstep(-0.02, 0.04, v) * smoothstep(1.02, 0.94, v);
        float petal = exp(-sq(d1 / 0.011)) + 0.45 * exp(-sq(d2 / 0.008)) * smoothstep(0.15, 0.35, v) * smoothstep(0.9, 0.65, v);
        float fill = smoothstep(0.01, -0.03, d1) * (0.12 + 0.2 * fbm(vec2(u * 7.0 + id * 3.1, v * 5.0 - uTime * 0.05)));
        float vein = exp(-sq(u * pitch / 0.007)) * smoothstep(0.1, 0.35, v) * smoothstep(0.95, 0.55, v) * 0.35;
        L += light * band * (petal + fill + vein);
        H += light * band * 0.35 * exp(-sq(d1 / 0.005));
      }
    }

    // fibers: a fine radial grain across the iris
    float fib = fbm(cs * 11.0 + vec2(r * 2.6, r * 1.7));
    L += uFibers * 0.45 * pow(fib, 3.0) * smoothstep(uIris - 0.05, uIris + 0.08, r) * smoothstep(1.05, 0.9, r);

    // the bright ring that holds the iris, and a hairline of ticks just outside it
    L += uRing * (1.1 * exp(-pow((r - 0.94) / 0.012, 2.0)) + 0.3 * exp(-pow((r - 0.94) / 0.08, 2.0)));
    H += uRing * 0.6 * exp(-pow((r - 0.94) / 0.006, 2.0));
    float tick = smoothstep(0.32, 0.26, abs(fract(th / TAU * 144.0 + uTime * 0.004) - 0.5));
    L += uRing * 0.35 * exp(-pow((r - 1.035) / 0.006, 2.0)) * tick;

    // the glow: a hazy cloud of light around the iris, granular where it is brightest
    float cloud = exp(-pow(r / 1.8, 2.0)) * (0.55 + 0.45 * fbm(pi * 2.4 + vec2(uTime * 0.05, -uTime * 0.04)));
    L += uGlow * 1.05 * cloud * smoothstep(0.2, 0.6, r) * mix(0.3, 1.0, smoothstep(0.86, 1.08, r));
    H += uGlow * 0.9 * pow(vnoise(pi * 48.0 + uTime * 0.4), 14.0) * exp(-pow(r / 1.7, 2.0));

    // the rings: dots and dashes turning both ways, broken into arcs, a bright sweep running along each
    float rr = length(pr), tr = atan(pr.y, pr.x);
    float dth = length(fwidth(pr)) / max(rr, 1e-3);  // one pixel, in radians (atan's seam would lie to fwidth)
    float fibA = 0.0, fibB = 1.0, rk = 1.3;          // the rings step out by Fibonacci (Rick): gaps of 1, 1, 2, 3, 5, 8, 13, 21 spacings
    for (int k = 0; k < 26; k++) {
      float fk = float(k);
      if (fk >= uRings) break;
      // past the fifth ring (only the capture panel asks for more) each steps out by the fifth's own step, 3 spacings, so they stay on the plane
      if (k > 0) { rk += (k < 5 ? fibB : 3.0) * uRingGap; float nb = fibA + fibB; fibA = fibB; fibB = nb; }
      float dir = mod(fk, 2.0) < 0.5 ? 1.0 : -1.0;
      float n = floor(36.0 + h12(vec2(fk, 1.0)) * 120.0);
      float spin = uTurn * (0.010 + 0.012 * h12(vec2(fk, 2.0))) * dir;
      float e = tr / TAU * n + uTime * spin * n;
      float ae = n / TAU * dth;
      float across = rr - rk, along = (fract(e) - 0.5) * TAU * rk / n;
      float dotR = 0.013 + 0.01 * h12(vec2(fk, 4.0));
      float dots = exp(-(along * along + across * across) / (dotR * dotR));
      float duty = 0.3 + 0.55 * h12(vec2(fk, 5.0));
      float dashes = smoothstep(0.0, ae, fract(e)) * smoothstep(duty + ae, duty, fract(e)) * exp(-pow(across / 0.0065, 2.0));
      float el = mix(dashes, dots, step(h12(vec2(fk, 3.0)), uDots));
      float base = 0.2 * exp(-pow(across / 0.004, 2.0));
      float gap = h12(vec2(fk, 6.0)) * 0.4;
      float arc = smoothstep(gap, gap + 0.02, fract(tr / TAU + h12(vec2(fk, 7.0)) + uTime * spin * 0.4));
      float s = fract(tr / TAU - uTime * (0.03 + 0.05 * h12(vec2(fk, 8.0))) * dir);
      float comet = pow(dir > 0.0 ? s : 1.0 - s, 16.0);
      float fade = 1.0 - 0.55 * fk / max(uRings - 1.0, 1.0);
      L += (el + base) * arc * fade * (1.0 + uSweep * 1.8 * comet);
      H += el * arc * uSweep * 0.5 * comet;
    }

    // the aperture: the amber light at the centre is the pupil, sized by distance and lit by the room's events
    float core = 1.0 - uCore * (1.0 - smoothstep(uPupil * 0.2, uPupil * 0.55, rpp));
    float ap = exp(-pow(rpp / max(uPupil, 1e-3), 2.0) * 1.7);
    L = (L + uAperture * (1.3 * ap + 0.3 * exp(-pow((rpp - uPupil) / 0.012, 2.0)))) * core;
    H = (H + uAperture * 0.8 * pow(ap, 3.0)) * core;
    float open = core;

    // the blink: the light folds to a seam and opens again
    float lid = (1.0 - uBlink) * 3.6;
    float shut = smoothstep(lid + 0.04, lid - 0.04, abs(p.y));
    L = L * shut + uBlink * 1.6 * exp(-pow(p.y / 0.012, 2.0)) * exp(-pow(p.x / 2.2, 2.0));
    H *= shut;

    float edge = smoothstep(uW * 0.5, uW * 0.42, length(w));   // the plane's edge never shows
    L *= edge; H *= edge;
    vec3 voiceLight = vec3(0.0);
    vec3 amber = mix(uAmber, uEmber, uHeat);
    vec3 col = amber * L + mix(amber, uCream, 0.65) * H + uCream * max(L - 1.0, 0.0) * 0.3;
    // DKON's voice (voice.js): a long thin flare across the centre, and spectrum-tinted rays shot from the ring between the pupil and the iris;
    // both scale with the voice's level (uVoice, 0..1), which the face measured from the sound the house made. Nothing runs at level 0.
    if (uVoice > 0.002) {
      vec3 V = vec3(0.0);
      float lv = uVoice;
      vec3 prism = vec3(0.0);
      // the flare: a thin horizontal line through the pupil, longer and thicker as the voice rises, with a faint haze; amber-cream at the heart, the prism toward its tips
      float len = max(uVFlareLen * (0.2 + 0.8 * lv), 0.02);
      float ax = abs(pp.x) / len;
      float line = exp(-pow(pp.y / (uVFlareThin * (0.6 + 0.8 * lv)), 2.0)) * exp(-pow(ax, 0.8) * 2.2);
      float haze = uVFlareHalo * exp(-pow(pp.y / (uVFlareThin * 10.0), 2.0)) * exp(-ax * 2.4);
      prism = 0.5 + 0.5 * cos(TAU * (vec3(0.0, 0.33, 0.67) + pp.x * 0.22 + uTime * 0.02));
      vec3 flareC = mix(mix(amber, uCream, 0.7), prism, uVSpectrum * smoothstep(0.05, 0.9, ax));
      V += flareC * (line + haze) * lv * uVFlareLight * 1.5;
      // the rays: from the ring halfway between the pupil's edge and the iris's, out along their angle; each has its own length and its own pulse,
      // and a colour that runs round the prism with its angle
      float n = max(floor(uVRays + 0.5), 1.0);
      float e = th / TAU * n + uTime * uVSpin;
      float rid = floor(e), rf = fract(e) - 0.5;
      float hs = h12(vec2(rid, 11.0)), hl = h12(vec2(rid, 12.0));
      float pulse = 0.65 + 0.35 * sin(uTime * (2.0 + 3.0 * hs) + hs * TAU);
      float r0 = 0.5 * (uPupil + uIris);
      float reach = max(uVRayLen * (0.4 + 0.6 * hl) * lv * pulse, 0.01);
      float along = r - r0;
      float prof = exp(-pow(rf / max(uVRayW * 0.5, 0.02), 2.0));
      float ray = prof * smoothstep(-0.03, 0.02, along) * pow(1.0 - clamp(along / reach, 0.0, 1.0), 1.6);
      vec3 rayC = mix(amber, 0.5 + 0.5 * cos(TAU * (vec3(0.0, 0.33, 0.67) + th / TAU + hs * 0.25 + uTime * 0.03)), uVSpectrum);
      V += rayC * ray * lv * uVRayLight * 1.4;
      voiceLight = V * edge * shut;
    }
    col += voiceLight;
    float occ = (1.0 - open) * 0.97 + collar * 0.35;          // the pupil and collar darken what lies behind them
    gl_FragColor = vec4(col, clamp(occ, 0.0, 1.0));
  }`, EYE, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
const eyeGroup = new THREE.Group();
const eye = new THREE.Mesh(new THREE.PlaneGeometry(EW, EW), eyeMat);
eye.frustumCulled = false; eye.renderOrder = 1;
eyeGroup.add(eye); scene.add(eyeGroup);

// ---------- the halo: motes born at the iris, carried out and around, twinkling
const MAXM = 12000;
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXM * 3), 3));
const seeds = new Float32Array(MAXM * 4);
for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
const MOTE = { uSize: EYE.uSize, uDrift: { value: 0.6 }, uGazeR: { value: new THREE.Vector2() }, uBlinkM: EYE.uBlink };
const motes = new THREE.Points(moteGeo, material(
  /* glsl */`attribute vec4 aSeed; uniform float uSize, uDrift, uBlinkM; uniform vec2 uGazeR;
  varying float vA, vHot, vCoc;
  void main() {
    float life = fract(aSeed.z + uTime * uDrift * (0.02 + 0.03 * aSeed.w));
    float r0 = 0.92 + pow(aSeed.y, 1.7) * 1.15;
    float r = (r0 + life * (0.3 + aSeed.y * 0.9)) * uSize;
    float ang = aSeed.x * 6.2831853 + uTime * uDrift * 0.06 / (0.5 + r0) + life * 0.5;
    vec3 pos = vec3(cos(ang) * r + uGazeR.x, sin(ang) * r + uGazeR.y, ((aSeed.w - 0.5) * 0.9 + (aSeed.y - 0.5) * 0.7) * uSize);
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    float depth = -mv.z;
    float coc = uDof * 0.045 * abs(depth - uFocus);
    gl_PointSize = max((0.016 + 0.03 * aSeed.w + coc * 1.6) * uPx / depth, 1.0);
    float fade = smoothstep(0.0, 0.15, life) * smoothstep(1.0, 0.55, life);
    float tw = 0.55 + 0.45 * sin(uTime * (1.0 + aSeed.w * 3.0) + aSeed.x * 40.0);
    vA = fade * tw * (0.3 + 0.7 * aSeed.w) / (1.0 + coc * 40.0) * (1.0 - 0.6 * uBlinkM);
    vHot = step(0.93, aSeed.w); vCoc = coc;
    gl_Position = projectionMatrix * mv;
  }`,
  /* glsl */`varying float vA, vHot, vCoc;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = 1.0 - smoothstep(mix(0.1, 0.8, clamp(vCoc * 12.0, 0.0, 1.0)), 1.0, d);
    vec3 amber = mix(uAmber, uEmber, uHeat);
    gl_FragColor = vec4(mix(amber, uCream, vHot * 0.75) * a * vA, 1.0);
  }`, MOTE));
motes.frustumCulled = false; motes.renderOrder = 2;
eyeGroup.add(motes);

const tree = makeTree(THREE, material, eyeGroup, look);

// ---------- the field: shards of data at every depth, drifting toward us, sharp only where the focus is
const MAXS = CAP ? 4000 : 1500, ZMIN = -14, ZMAX = 6.2;   // the capture panel's field reaches 5x today's 650
const S = {
  x: new Float32Array(MAXS), y: new Float32Array(MAXS), z: new Float32Array(MAXS), vx: new Float32Array(MAXS), vy: new Float32Array(MAXS), vz: new Float32Array(MAXS),
  w: new Float32Array(MAXS), h: new Float32Array(MAXS), k: new Float32Array(MAXS * 4), gen: new Uint32Array(MAXS), alive: new Uint8Array(MAXS),
};
const tanHalf = Math.tan((FOV / 2) * Math.PI / 180);
let aspect = 1;
const rand = (a, b) => a + Math.random() * (b - a);
// capture: the kind of a new shard by the panel's amounts (bars and blocks, data dots), u (0..1) carried onto the same thresholds as today's mix
function capKind(u) {
  const wT = 0.55 * capS.junk, wB = 0.25 * capS.junk, wP = 0.2 * capS.dots, v = u * (wT + wB + wP);
  return v < wT ? 0.55 * v / wT : v < wT + wB ? 0.55 + 0.25 * (v - wT) / wB : 0.8 + 0.2 * (v - wT - wB) / wP;
}
function spawnShard(i, z = rand(ZMIN, ZMAX)) {
  const depth = CAMZ - z, hh = depth * tanHalf * 1.15, hw = hh * aspect;
  S.x[i] = rand(-hw, hw); S.y[i] = rand(-hh, hh); S.z[i] = z;
  S.vx[i] = rand(-0.03, 0.03); S.vy[i] = rand(-0.02, 0.02); S.vz[i] = rand(0.15, 0.6);
  const t = CAP ? capKind(Math.random()) : Math.random();
  if (t < 0.55) { S.w[i] = rand(0.08, 0.7); S.h[i] = rand(0.025, 0.06); S.k[i * 4] = 1; }          // a line of text
  else if (t < 0.8) { S.w[i] = rand(0.05, 0.25); S.h[i] = rand(0.05, 0.16); S.k[i * 4] = 0; }      // a block
  else { S.w[i] = S.h[i] = rand(0.02, 0.05); S.k[i * 4] = 0; }                                       // a point
  S.k[i * 4 + 1] = Math.random(); S.k[i * 4 + 2] = Math.random(); S.k[i * 4 + 3] = rand(0.35, 1);
  S.gen[i]++; S.alive[i] = 1;
}
const SHARD_VS = /* glsl */`attribute vec3 aPos; attribute vec2 aDim; attribute vec4 aKind;
  varying vec2 vL, vD; varying float vB, vDepth; varying vec4 vK;
  void main() {
    vec4 c = modelViewMatrix * vec4(aPos, 1.0);
    float depth = -c.z;
    float coc = uDof * 0.045 * abs(depth - uFocus);
    vec2 size = aDim + 2.0 * coc;
    vL = position.xy * size; vD = aDim; vB = coc; vK = aKind; vDepth = depth;
    c.xy += position.xy * size;
    gl_Position = projectionMatrix * c;
  }`;
const SHARD_FS = /* glsl */`varying vec2 vL, vD; varying float vB, vDepth; varying vec4 vK;
  ${NOISE}
  void main() {
    vec2 hd = vD * 0.5;
    float rad = min(hd.x, hd.y) * 0.35;
    vec2 q = abs(vL) - (hd - rad);
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;
    float blur = max(vB, vDepth / uPx);
    float a = 1.0 - smoothstep(-blur, blur, d);
    float area = (vD.x * vD.y) / ((vD.x + 2.0 * vB) * (vD.y + 2.0 * vB));
    float sharp = 1.0 - clamp(vB / max(vD.y, 1e-3) * 2.5, 0.0, 1.0);
    float glyph = 1.0;
    if (vK.x > 0.5) {                                // rows of tiny glyphs, legible only in focus
      vec2 g = (vL + hd) / vec2(vD.y * 0.62, vD.y);
      vec2 ci = floor(g), cf = fract(g), bit = floor(cf * vec2(3.0, 5.0));
      float on = step(0.45, h12(ci * 7.13 + bit * 1.7 + floor(vK.y * 50.0 + uTime * 0.25 * step(0.8, vK.z))));
      float inset = step(0.12, cf.x) * step(cf.x, 0.88) * step(0.1, cf.y) * step(cf.y, 0.9);
      glyph = mix(1.0, 0.22 + 0.95 * on * inset, sharp);
    }
    float flick = mix(1.0, step(0.25, fract(uTime * (0.2 + vK.y) + vK.y * 13.0)), step(0.82, vK.z));
    float far = smoothstep(uFocus + 2.0, uFocus + 14.0, vDepth), near = smoothstep(uFocus - 2.0, uFocus - 7.0, vDepth);
    vec3 amber = mix(uAmber, uEmber, uHeat);
    vec3 col = mix(mix(amber, uLav * 0.8, far * uDusk), uCream, near * 0.25);
    float bright = vK.w * (0.35 + 0.65 * (1.0 - far * 0.6)) * 1.35;
    gl_FragColor = vec4(col * a * area * glyph * flick * bright, 1.0);
  }`;
function shardMesh(order) {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(MAXS * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aDim', new THREE.InstancedBufferAttribute(new Float32Array(MAXS * 2), 2).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(MAXS * 4), 4).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.InstancedMesh(geo, material(SHARD_VS, SHARD_FS), MAXS);
  m.frustumCulled = false; m.renderOrder = order; m.count = 0; scene.add(m);
  return m;
}
const shardsBack = shardMesh(0), shardsFront = shardMesh(3);   // behind the eye's plane the pupil hides them; in front, nothing does

// ---------- threads between nearby shards, and a few labels riding them
const MAXT = CAP ? 100 : 60;
const threadGeo = new THREE.BufferGeometry();
threadGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXT * 6), 3).setUsage(THREE.DynamicDrawUsage));
threadGeo.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(MAXT * 2), 1).setUsage(THREE.DynamicDrawUsage));
const threadLines = new THREE.LineSegments(threadGeo, material(
  `attribute float aA; varying float vA; void main() { vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  `varying float vA; void main() { gl_FragColor = vec4(mix(mix(uAmber, uEmber, uHeat), uCream, 0.3) * vA * 0.55, 1.0); }`));
threadLines.frustumCulled = false; threadLines.renderOrder = 4; scene.add(threadLines);
const threads = [];
const labelsEl = document.getElementById('labels');
const labels = [];
const HEX = '0123456789ABCDEF', WORDS = ['LEAF', 'BEAM', 'POUR', 'CHORD', 'BOX', 'RING'];
const hexId = () => Array.from({ length: 5 }, () => HEX[(Math.random() * 16) | 0]).join('');

// ---------- the room's gaze: who the room is looking at, as yaw and pitch from the eye's pivot (the mind's /gaze.json,
// after calib.json), mapped as the glass's orb maps it (yaw / 45, pitch / 30)
// crunch (the glass's { dkon: 'wall', t: 'render', paused }): paused, the eye draws nothing and asks nothing; no timer is left running
let paused = false, gazeTimer = 0, roomTimer = 0, run = 0;   // run: a poll that was in the air across a pause ends its chain
const room = { g: null, at: 0, who: null, dist: 0, bodies: 0, voice: false, seen: {} };
const ev = { text: '', at: -10 };
const named = (w) => !!w && w !== 'UNK' && w !== 'someone';
function flare(amount, text) { st.flareT = Math.max(st.flareT, amount * look.flare); ev.text = text; ev.at = t; }
async function pollRoom(mine = run) {                       // bodies and voices, for the glow's events
  let next = 500;
  try {
    const r = await fetch('./room.json', { cache: 'no-store' });
    if (r.ok) {
      const j = await r.json(), n = (j.bodies || []).length, speaking = (j.voice || []).length > 0;
      if (n > room.bodies) flare(0.5, 'someone came in');
      if (speaking && !room.voice) flare(0.35, 'a voice');
      room.bodies = n; room.voice = speaking;
    } else next = 5000;                           // no room mind behind this glass (404), or one out of reach (502): ask rarely
  } catch { next = 5000; }
  if (!paused && mine === run) roomTimer = setTimeout(pollRoom, next);
}
const cap = document.getElementById('cap');
if (BG.bg || params.get('hud') !== '1') cap.style.display = 'none';
async function pollGaze(mine = run) {
  let next = 125;
  try {
    const r = await fetch('./gaze.json', { cache: 'no-store' });
    if (!r.ok) next = 5000;                       // no room mind (404) or one out of reach (502): the eye rests and scans, and asks rarely
    room.g = r.ok ? await r.json() : null;
    const g = room.g, w = g && g.why !== 'rest' ? g.who : null;
    room.dist = g && g.why !== 'rest' && Array.isArray(g.room_m) ? Math.hypot(...g.room_m) : 0;
    if (named(w)) { if (t - (room.seen[w] ?? -1e9) > 30) flare(1, `recognized ${w}`); room.seen[w] = t; }   // a name not seen for 30 s
  } catch { room.g = null; next = 5000; }
  room.at = performance.now() / 1000;
  if (!paused && mine === run) gazeTimer = setTimeout(pollGaze, next);
}
const polls = false;   // SKETCH COPY: the public eye never reads the room
if (polls) { pollGaze(); pollRoom(); }
const clamp1 = (v) => Math.max(-1, Math.min(1, v));
// ---------- aim (Rick, Nov 2 17:23): left-right turns by how far to the side you stand in meters, not by angle, so the far
// corners swing the eye hardest and up close it settles; up-down maps the pitch between his top and bottom, set by feel
const AIM0 = { fullM: 2.0, metres: 1, top: 30, bottom: -30, pitchK: 1.15 };
const aim = Object.assign({}, AIM0, JSON.parse(localStorage.getItem('eye-aim') || '{}'));
const aimNow = { side: 0, dist: 0, yaw: 0, pitch: 0, height: 0, x: 0, y: 0, on: false };
function roomTarget() {
  const g = room.g;
  aimNow.on = false;
  if (!look.room || !g || g.why === 'rest' || !Number.isFinite(+g.yaw) || !Number.isFinite(+g.pitch)) return null;
  const m = Array.isArray(g.room_m) ? g.room_m : null, byAngle = +g.yaw / 45;
  const byMetres = m ? m[0] / Math.max(0.1, aim.fullM) : byAngle;
  const span = aim.top - aim.bottom || 1;
  const x = clamp1(byAngle + (byMetres - byAngle) * aim.metres), y = clamp1(((2 * (+g.pitch - aim.bottom)) / span - 1) * aim.pitchK);
  Object.assign(aimNow, { side: m ? m[0] : 0, dist: room.dist, yaw: +g.yaw, pitch: +g.pitch, height: m ? m[1] : 0, x, y, on: true });
  return { x, y, who: g.who || 'someone', pinned: !!g.pinned };
}

// the aim panel (?hud=1, or A to toggle): live numbers, and the four values Rick tunes; saved on this browser, so the
// glass's background on the same browser takes them; "copy" hands them to DKON to bake
if (!BG.bg) {   // the panels, their keys and the cap's words exist only on the eye's own page: the background has no chrome
const aimEl = document.createElement('div');
aimEl.id = 'aim';
aimEl.innerHTML = `<b>AIM</b><pre id="aimLive"></pre>
  <label>full turn at <input data-k="fullM" type="number" step="0.1"> m to the side</label>
  <label>angle 0 ↔ 1 meters <input data-k="metres" type="number" step="0.1" min="0" max="1"></label>
  <label>top (all the way up) <input data-k="top" type="number" step="1"> ° <button data-set="top">= now</button></label>
  <label>bottom (all the way down) <input data-k="bottom" type="number" step="1"> ° <button data-set="bottom">= now</button></label>
  <label>up-down × <input data-k="pitchK" type="number" step="0.05"></label>
  <button id="aimCopy">copy</button> <button id="aimReset">reset</button>`;
document.body.appendChild(aimEl);
const aimInputs = [...aimEl.querySelectorAll('input')];
const aimSave = () => { localStorage.setItem('eye-aim', JSON.stringify(aim)); aimInputs.forEach((i) => { if (document.activeElement !== i) i.value = aim[i.dataset.k]; }); };
aimInputs.forEach((i) => i.addEventListener('input', () => { const v = parseFloat(i.value); if (Number.isFinite(v)) { aim[i.dataset.k] = v; localStorage.setItem('eye-aim', JSON.stringify(aim)); } }));
aimEl.querySelectorAll('[data-set]').forEach((b) => b.addEventListener('click', () => { if (aimNow.on) { aim[b.dataset.set] = Math.round(aimNow.pitch); aimSave(); } }));
aimEl.querySelector('#aimCopy').addEventListener('click', () => navigator.clipboard?.writeText(JSON.stringify(aim)));
aimEl.querySelector('#aimReset').addEventListener('click', () => { Object.assign(aim, AIM0); aimSave(); });
aimSave();
aimEl.style.display = params.get('hud') === '1' ? 'block' : 'none';
addEventListener('keydown', (e) => { if ((e.key === 'a' || e.key === 'A') && e.target.tagName !== 'INPUT') aimEl.style.display = aimEl.style.display === 'none' ? 'block' : 'none'; });
const aimLive = aimEl.querySelector('#aimLive');
setInterval(() => {
  if (aimEl.style.display === 'none') return;
  const n = aimNow, f = (v, d = 2) => (v >= 0 ? '+' : '') + v.toFixed(d);
  aimLive.textContent = n.on
    ? `side   ${f(n.side)} m    distance ${n.dist.toFixed(2)} m\nheight ${f(n.height)} m (from the lens)\nyaw    ${f(n.yaw, 1)}°    pitch ${f(n.pitch, 1)}°\neye    x ${f(n.x)}   y ${f(n.y)}   (−1 … +1)`
    : 'nobody to aim at';
}, 150);
}

// ---------- the skin (Nov 5 2026): this metal's overrides on the template. The panel (S, or ?skin=1) moves them live; Save keeps them on this metal's
// glass (POST /eye/skin, which writes face/local/eye-skin.json); Reset puts the template back and removes the file.
const DEF = { amber: U.uAmber.value.clone(), ember: U.uEmber.value.clone() };
function applySkin(skin) {
  const p = skinParams(skin);
  U.uAmber.value.copy(DEF.amber); U.uEmber.value.copy(DEF.ember); U.uSilverTint.value.set(1, 1, 1);
  if (p.tint?.amber) U.uAmber.value.set(...p.tint.amber);
  if (p.tint?.ember) U.uEmber.value.set(...p.tint.ember);
  if (p.tint?.silverTint) U.uSilverTint.value.set(...p.tint.silverTint);
  EYE.uPetalLight.value = p.petalLight; EYE.uPetals.value = p.petals; EYE.uPetalW.value = p.petalWidth; EYE.uPetalMotion.value = p.petalMotion;
  document.documentElement.style.setProperty('--accent', p.tint?.amber ? '#' + p.tint.amber.map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('') : TEMPLATE.tint.amber);
}
let skinNow = skinNormalize(skinLoaded);
applySkin(skinNow);
if (!BG.bg) {
const skinEl = document.createElement('div');
skinEl.id = 'skin';
skinEl.innerHTML = `<b>SKIN</b> <i>make the eye yours</i>
  <fieldset><legend>Colours</legend>
    <label>glow <input data-k="tint.amber" type="color"></label>
    <label>heat <input data-k="tint.ember" type="color"></label>
    <label>tree <input data-k="tint.silver" type="color"></label></fieldset>
  <fieldset><legend>Petals</legend>
    <label><input data-k="petals.on" type="checkbox"> petals on</label>
    <label>how many <input data-k="petals.count" type="range" min="${SKIN_RANGES.count[0]}" max="${SKIN_RANGES.count[1]}" step="1"><output></output></label>
    <label>fatness <input data-k="petals.width" type="range" min="${SKIN_RANGES.width[0]}" max="${SKIN_RANGES.width[1]}" step="0.01"><output></output></label>
    <label>glow <input data-k="petals.light" type="range" min="${SKIN_RANGES.light[0]}" max="${SKIN_RANGES.light[1]}" step="0.01"><output></output></label>
    <label>aliveness <input data-k="petals.motion" type="range" min="${SKIN_RANGES.motion[0]}" max="${SKIN_RANGES.motion[1]}" step="0.01"><output></output></label></fieldset>
  <button id="skinSave">Save to this machine</button> <button id="skinReset">Reset to the original eye</button> <span id="skinMsg"></span>`;
document.body.appendChild(skinEl);
const skinInputs = [...skinEl.querySelectorAll('input')], skinMsg = skinEl.querySelector('#skinMsg');
const skinGet = (k) => { const [a, b] = k.split('.'); return skinNow[a]?.[b] ?? TEMPLATE[a][b]; };
const skinShow = () => skinInputs.forEach((i) => {
  const v = skinGet(i.dataset.k);
  if (i.type === 'checkbox') i.checked = !!v; else if (document.activeElement !== i) i.value = v;
  const o = i.nextElementSibling; if (o && o.tagName === 'OUTPUT') o.textContent = Number(v).toFixed(i.step === '1' ? 0 : 2);
});
skinInputs.forEach((i) => i.addEventListener('input', () => {
  const [a, b] = i.dataset.k.split('.');
  const v = i.type === 'checkbox' ? i.checked : i.type === 'range' ? parseFloat(i.value) : i.value;
  // the panel holds the whole skin it shows; what it saves is what you see
  skinNow = skinNormalize({ tint: { ...TEMPLATE.tint, ...skinNow.tint }, petals: { ...TEMPLATE.petals, ...skinNow.petals }, [a]: { ...TEMPLATE[a], ...skinNow[a], [b]: v } });
  applySkin(skinNow); skinShow(); skinMsg.textContent = 'not saved yet';
}));
const skinSay = (m) => { skinMsg.textContent = m; };
skinEl.querySelector('#skinSave').addEventListener('click', async () => {
  try {
    const r = await fetch('./skin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(skinNow) });
    skinSay(r.ok ? (Object.keys(skinNow).length ? 'saved: this machine keeps it' : 'nothing set: the original eye') : `could not save (${r.status})`);
  } catch { skinSay('could not save: the glass did not answer'); }
});
skinEl.querySelector('#skinReset').addEventListener('click', async () => {
  if (!confirm('Put the original eye back? Your skin on this machine is removed.')) return;
  skinNow = {}; applySkin(skinNow); skinShow();
  try { const r = await fetch('./skin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); skinSay(r.ok ? 'the original eye is back' : `reset here, but could not remove the saved skin (${r.status})`); }
  catch { skinSay('reset here, but the glass did not answer'); }
});
skinShow();
skinEl.style.display = params.get('skin') === '1' ? 'block' : 'none';
addEventListener('keydown', (e) => { if ((e.key === 's' || e.key === 'S') && !e.metaKey && !e.ctrlKey && e.target.tagName !== 'INPUT') skinEl.style.display = skinEl.style.display === 'none' ? 'block' : 'none'; });
}

// ---------- the voice (voice.js): the level the glass's face posts while DKON speaks, eased so the light breathes. The look's numbers are voice.js's, and
// the panel (?skin=1 or ?voice=1) moves them live; this browser keeps them. ?demo drives the eye with no glass and no sound from a recorded
// envelope (./demo/line.json, DKON's own reference clip's level) or, failing that, a synthetic speech-like one; ?demo=synthetic forces the synthetic.
// ?level=0.8 holds a level (for a still).
const VOICE_KEY = 'eye-voice';
const voiceSaved = () => { try { return JSON.parse(localStorage.getItem(VOICE_KEY) || 'null'); } catch { return null; } };
const vs = { target: 0, level: 0, heard: -1e9, look: voiceLook(voiceSaved()), hold: null, demo: null, demoAt: 0 };
{
  const d = params.get('demo'), h = Number(params.get('level'));
  if (params.has('level') && Number.isFinite(h)) vs.hold = Math.min(1, Math.max(0, h));
  if (d) {
    const synth = syntheticSpeech(14);
    const pick = d === 'synthetic' ? Promise.resolve(synth)
      : fetch(/^[a-z0-9-]{1,40}$/.test(d) && d !== '1' ? `./demo/${d}.json` : './demo/line.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : synth)).catch(() => synth);
    pick.then((env) => { vs.demo = env?.levels?.length && env.frameMs > 0 ? env : synth; vs.demoAt = performance.now(); });
  }
}
// the voice panel: every number of the look, live; kept in this browser; Reset puts voice.js's defaults back
const voiceEl = document.createElement('div');
voiceEl.id = 'voice';
const voiceRows = Object.entries(VOICE_RANGES).map(([k, [lo, hi, st]]) => `<label>${k} <input data-k="${k}" type="range" min="${lo}" max="${hi}" step="${st}"><output></output></label>`).join('');
voiceEl.innerHTML = `<b>VOICE</b> <i>the flare and the rays</i>
  <label>hold a level <input data-hold type="range" min="0" max="1" step="0.01" value="0"><output></output></label>
  <label><input data-demo type="checkbox"> demo (a recorded level, no sound)</label>
  <fieldset><legend>the look</legend>${voiceRows}</fieldset>
  <button data-reset>Reset to the defaults</button> <button data-json>Show the numbers</button><pre data-out></pre>`;
document.body.appendChild(voiceEl);
const voiceIn = [...voiceEl.querySelectorAll('input[data-k]')], voiceOut = voiceEl.querySelector('[data-out]');
const voiceShow = () => voiceIn.forEach((i) => { i.value = vs.look[i.dataset.k]; i.nextElementSibling.textContent = Number(vs.look[i.dataset.k]).toFixed(i.dataset.k === 'rays' ? 0 : 3); });
voiceIn.forEach((i) => i.addEventListener('input', () => {
  vs.look = voiceLook({ ...vs.look, [i.dataset.k]: Number(i.value) });
  try { localStorage.setItem(VOICE_KEY, JSON.stringify(vs.look)); } catch { /* private mode */ }
  voiceShow();
}));
const holdIn = voiceEl.querySelector('[data-hold]'), demoIn = voiceEl.querySelector('[data-demo]');
holdIn.value = vs.hold ?? 0; holdIn.nextElementSibling.textContent = vs.hold ?? '';
holdIn.addEventListener('input', () => { vs.hold = Number(holdIn.value); holdIn.nextElementSibling.textContent = holdIn.value; });
demoIn.checked = !!params.get('demo');
demoIn.addEventListener('input', () => {
  if (demoIn.checked) { const env = syntheticSpeech(14); vs.demo = env; vs.demoAt = performance.now(); vs.hold = null; }
  else { vs.demo = null; vs.hold = Number(holdIn.value); }
});
voiceEl.querySelector('[data-reset]').addEventListener('click', () => { vs.look = voiceLook(null); try { localStorage.removeItem(VOICE_KEY); } catch { /* none */ } voiceShow(); });
voiceEl.querySelector('[data-json]').addEventListener('click', () => { voiceOut.textContent = JSON.stringify(vs.look, null, 1); });
voiceShow();
voiceEl.style.display = params.get('skin') === '1' || params.get('voice') === '1' || params.has('panel') ? 'block' : 'none';

// ---------- the gaze: the room's look when it has someone, else the mouse when it wakes after a quiet spell, else it wanders
const gz = { x: 0, y: 0, mx: 0, my: 0, tx: 0, ty: 0, next: 0, at: -1e9, px: 0, py: 0, edge: 0, mode: '', attnAt: -1e9, attnEnd: -1e9, glanceEnd: -1e9, lens: null };
// the mouse (Rick, Nov 6 2026): when it moves after being still a while, the eye notices, turns slowly toward it and follows a
// few seconds, then loses interest and eases back to forward. Resting, it now and then glances back at where the mouse was last.
// The lens opens with how far out the mouse is: small and focused over the middle of the page, wide at its edges. When the room's
// gaze has someone (the ambient eye) the mouse is ignored.
const ATTN = { quiet: 3, hold: [4.5, 7.5], keep: 1.5, max: 11, ease: 1.2, glance: 0.3, glanceHold: [1.3, 2.4], glanceFor: 300, lensMid: 0.28, lensEdge: 0.74 };
// ?site=1, behind DKON STUDIOS' landing (crew I, Dec 1 2026): the page's pointer moves all the time, so the eye looks where the mouse came to
// rest, settle seconds after it stops (or a tap), holds, and eases back; a shake (legs quick back-and-forth runs, each at least leg of the
// half-window, inside win seconds) makes it look at once (fast ease) and hold. The glass's own eye (no ?site) is as it was.
const SITE = params.get('site') === '1';
const SITE_ATTN = { settle: 1.4, legs: 3, leg: 0.05, win: 0.8, hold: [2.4, 3.2], fast: 0.3 };
const shake = { x: 0, y: 0, dx: 0, dy: 0, run: 0, flips: [] };
function shook(x, y, now) {
  let flip = false;
  for (const k of ['x', 'y']) {
    const d = (k === 'x' ? x : y) - shake[k], dir = Math.sign(d), dk = 'd' + k;
    if (!dir) continue;
    if (dir === Math.sign(shake[dk])) shake[dk] += d;
    else { if (Math.abs(shake[dk]) >= SITE_ATTN.leg) flip = true; shake[dk] = d; }
  }
  shake.x = x; shake.y = y;
  if (flip) shake.flips.push(now);
  shake.flips = shake.flips.filter((f) => now - f <= SITE_ATTN.win);
  if (shake.flips.length < SITE_ATTN.legs) return false;
  shake.flips = [];
  return true;
}
// x, y: the pointer as -1..+1 of the window from its center, y up
function pointer(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const now = performance.now() / 1000;
  const m = Math.min(innerWidth, innerHeight) * 0.5;
  let px = x * innerWidth * 0.5 / m, py = y * innerHeight * 0.5 / m;
  const l = Math.hypot(px, py);
  if (l > 1) { px /= l; py /= l; }
  if (SITE) {
    if (shook(x, y, now)) { gz.attnAt = now; gz.attnEnd = now + rand(...SITE_ATTN.hold); gz.fast = gz.attnEnd; }
  } else if (now - gz.at > ATTN.quiet && now >= gz.attnEnd) { gz.attnAt = now; gz.attnEnd = now + rand(...ATTN.hold); }
  else if (now < gz.attnEnd) gz.attnEnd = Math.min(gz.attnAt + ATTN.max, Math.max(gz.attnEnd, now + ATTN.keep));
  gz.px = px; gz.py = py; gz.edge = Math.min(1, Math.max(Math.abs(x), Math.abs(y))); gz.at = now;
}
// on its own page the eye reads its canvas; behind the glass the glass passes its pointer in ({ dkon: 'wall', t: 'pointer', x, y })
// in the background the eye takes no pointer of its own (the canvas lets it through), only the glass's
if (!BG.bg) canvas.addEventListener('pointermove', (e) => pointer(2 * e.clientX / innerWidth - 1, 1 - 2 * e.clientY / innerHeight));
addEventListener('message', (e) => {
  // from the page that frames this one (the glass may sit on another origin, as on CLOUDBREAKER, where the eye is :8966), or this page itself;
  // in the background only from a glass bg.js admits (the same list the header gives the browser)
  const m = bgTake(e, { parent, self: window, origin: location.origin, bg: BG.bg });
  if (!m) return;
  if (m.t === 'pointer') pointer(m.x, m.y);
  else if (m.t === 'render') setPaused(m.paused);
  else if (m.t === 'state' && BG.bg) setState(m.state);
  else if (m.t === 'voice') { vs.target = m.level; vs.heard = performance.now() / 1000; }
});
const lensAt = (edge) => ATTN.lensMid + (ATTN.lensEdge - ATTN.lensMid) * edge;
let t = 0;
// critically damped easing (SmoothDamp): a value eases toward its target with no jump and no overshoot
function damp(o, k, target, smooth, dt) {
  const v = o[k + 'V'] || 0, w = 2 / Math.max(1e-3, smooth), x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = o[k] - target, tmp = (v + w * change) * dt;
  o[k + 'V'] = (v - w * tmp) * e;
  o[k] = target + (change + tmp) * e;
  return o[k];
}
const st = { flare: 0, flareT: 0, iris: 0.3, apGlow: 1.3, show: U.uShow.value };
const DIST = { farM: 4.0, nearM: 1.0, irisFar: 0.3, irisNear: 0.7, glowFar: 1.3, glowNear: 1.0 };
// losing someone (Rick, Nov 2 17:44): linger where they were for 2 s in case they pop back in, then ease slowly home
// to forward, where it rests with a subtle scan, a few degrees off forward about every ten seconds
const LINGER = 2, HOME_EASE = 2.4, SCAN = { x: 0.08, y: 0.06, every: 10 };
function stepGaze(dt) {
  const now = performance.now() / 1000;
  const rt = roomTarget();
  let mode = 'resting', smooth = look.ease;
  gz.lens = null;
  // the site's eye: the mouse came to rest a while ago and the eye has not looked there yet
  if (SITE && !rt && now >= gz.attnEnd && gz.at > (gz.attended ?? -1e9) && now - gz.at >= SITE_ATTN.settle) { gz.attnAt = now; gz.attnEnd = now + rand(...ATTN.hold); }
  if (SITE && now < gz.attnEnd) gz.attended = gz.at;   // what it is looking at now is looked at: no second look at the same rest
  if (rt) {
    gz.tx = rt.x; gz.ty = rt.y; gz.seen = now; gz.home = false; gz.attnEnd = gz.glanceEnd = -1e9;
    mode = `looking at ${String(rt.who).toUpperCase()}${rt.pinned ? ' · pinned' : ''}${room.dist ? ` · ${room.dist.toFixed(1)} m` : ''}`;
  } else if (now < gz.attnEnd) {
    gz.tx = gz.px * look.follow; gz.ty = gz.py * look.follow; gz.lens = lensAt(gz.edge);
    smooth = now < (gz.fast ?? 0) ? SITE_ATTN.fast : ATTN.ease; mode = 'following you'; gz.seen = now; gz.home = false;
  } else if (now < gz.glanceEnd) {
    gz.tx = gz.px * look.follow * 0.85; gz.ty = gz.py * look.follow * 0.85; gz.lens = lensAt(gz.edge * 0.85);
    smooth = ATTN.ease; mode = 'a glance back'; gz.seen = now; gz.home = false;
  } else if (now - (gz.seen ?? -1e9) < LINGER) mode = 'lingering';
  else {
    smooth = HOME_EASE;
    if (!gz.home) { gz.home = true; gz.tx = 0; gz.ty = 0; gz.next = t + SCAN.every * (0.6 + 0.4 * Math.random()); }
    else if (t >= gz.next) {
      if (now - gz.at < ATTN.glanceFor && Math.random() < ATTN.glance) gz.glanceEnd = now + rand(...ATTN.glanceHold);
      else { gz.tx = (Math.random() * 2 - 1) * SCAN.x * look.wander * 2; gz.ty = (Math.random() * 2 - 1) * SCAN.y * look.wander * 2; }
      gz.next = t + SCAN.every * (0.7 + 0.6 * Math.random());
    }
  }
  const dx = 0.006 * (Math.sin(t * 1.7) + 0.6 * Math.sin(t * 2.9 + 1.1)), dy = 0.005 * (Math.sin(t * 1.3 + 0.4) + 0.6 * Math.sin(t * 2.3 + 2.0));
  // two stages of easing, so every move eases in as well as out
  damp(gz, 'mx', gz.tx + dx, smooth * 0.5, dt); damp(gz, 'my', gz.ty + dy, smooth * 0.5, dt);
  damp(gz, 'x', gz.mx, smooth * 0.5, dt); damp(gz, 'y', gz.my, smooth * 0.5, dt);
  if (!rt) room.who = null;
  const capText = `DKON · THE EYE · ${mode.toUpperCase()}${t - ev.at < 3 ? ' · ' + ev.text.toUpperCase() : ''}`;
  gz.why = mode;
  if (capText !== gz.mode) { gz.mode = capText; cap.textContent = capText; }
}

// ---------- blinks
let blinkAt = 4, blinkT0 = -10;
function blinkValue() {
  if (look.blink <= 0) return 0;
  if (t >= blinkAt) { blinkT0 = t; blinkAt = t + 2 + (-Math.log(1 - Math.random())) * (60 / look.blink); }
  const s = t - blinkT0;
  if (s < 0.09) return s / 0.09;
  if (s < 0.13) return 1;
  if (s < 0.29) return 1 - (s - 0.13) / 0.16;
  return 0;
}

// ---------- size and time
function resize() {
  // re-read the pixel ratio every time (a browser zoom changes it), and keep the drawing buffer inside what the card can
  // draw: on the ultrawide a zoomed-out buffer outgrew the viewport limit and the eye slid off centre
  layout();
  const w = view.w, h = view.h, gl = renderer.getContext();
  const maxV = gl.getParameter(gl.MAX_VIEWPORT_DIMS), maxR = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
  const want = Math.min(Number(params.get('dpr')) || 1.5, window.devicePixelRatio || 1);
  DPR = Math.max(0.25, Math.min(want, maxV[0] / w, maxV[1] / h, maxR / w, maxR / h));
  renderer.setPixelRatio(DPR);
  renderer.setSize(w, h, false);
  camera.aspect = aspect = w / h;
  // DKON STUDIOS (crew B, Dec 1 2026): ?cy= puts the eye's centre that far down the frame (0.5, the middle, is the original), so a page can
  // hang it below its own words; the ground is drawn in screen space and does not move
  if (!CAP && CY !== 0.5) camera.setViewOffset(w, h, 0, (0.5 - CY) * h, w, h); else camera.clearViewOffset();   // capture places the eye itself
  camera.updateProjectionMatrix();
  U.uDpr.value = DPR;
  U.uRes.value.set(w * DPR, h * DPR);
  U.uPx.value = (h * DPR) / 2 / tanHalf;
  if (paused) renderer.render(scene, camera);   // asleep (heads-down, crunch, hidden), a resize would leave a blank buffer: draw the still once
}
// where the eye is drawn, in CSS pixels: the window, or in capture mode the frame, as large as fits beside the panel
const view = { x: 0, y: 0, w: innerWidth, h: innerHeight };
let capGuide = null, capPanel = null, capLb = 10;   // capLb: the labels' type size in the view (CSS px)
function layout() {
  if (!CAP) { view.w = innerWidth; view.h = innerHeight; return; }
  const [fw, fh] = FRAMES[capS.frame], m = 28, side = capPanel && capPanel.style.display !== 'none' ? capPanel.offsetWidth + 18 : 0;
  const aw = Math.max(80, innerWidth - side - 2 * m), ah = Math.max(80, innerHeight - 2 * m), k = Math.min(aw / fw, ah / fh);
  Object.assign(view, { w: fw * k, h: fh * k, x: m + (aw - fw * k) / 2, y: m + (ah - fh * k) / 2 });
  for (const el of [canvas, labelsEl, capGuide]) if (el) Object.assign(el.style, { left: view.x + 'px', top: view.y + 'px', width: view.w + 'px', height: view.h + 'px' });
  if (capGuide) capGuide.dataset.size = `${capS.frame} · ${fw} × ${fh}`;
  capLb = labelPx(fh) / k;   // the labels as Save PNG draws them, at the view's scale
  document.documentElement.style.setProperty('--cap-lb', capLb + 'px');
}
addEventListener('resize', resize);
new ResizeObserver(() => resize()).observe(document.documentElement);
resize();
for (let i = 0; i < MAXS; i++) spawnShard(i);

const v3 = new THREE.Vector3();
const toScreen = (i) => { v3.set(S.x[i], S.y[i], S.z[i]).project(camera); return [(v3.x * 0.5 + 0.5) * view.w, (-v3.y * 0.5 + 0.5) * view.h, v3.z]; };   // in the view
const inFocus = (i, span) => Math.abs((CAMZ - S.z[i]) - U.uFocus.value) < span;

function pickThread(n) {
  for (let tries = 0; tries < 30; tries++) {
    const i = (Math.random() * n) | 0;
    if (!inFocus(i, 3.5)) continue;
    const [ax, ay, az] = toScreen(i);
    if (az > 1) continue;
    let best = -1, bestD = 1e9;
    for (let s = 0; s < 60; s++) {
      const j = (Math.random() * n) | 0;
      if (j === i || !inFocus(j, 3.5)) continue;
      const [bx, by, bz] = toScreen(j);
      const d = Math.hypot(bx - ax, by - ay);
      if (bz <= 1 && d > view.h * 0.02 && d < view.h * 0.22 && d < bestD) { best = j; bestD = d; }
    }
    if (best >= 0) return { i, j: best, gi: S.gen[i], gj: S.gen[best], born: t, life: rand(2.5, 6.5) };
  }
  return null;
}
function pickLabel(n) {
  for (let tries = 0; tries < 40; tries++) {
    const i = (Math.random() * n) | 0;
    if (!inFocus(i, 2.2) || S.k[i * 4] < 0.5) continue;
    const [x, y, z] = toScreen(i);
    // not over the eye: in capture, wherever the panel put it and as large as it made it
    const [ex, ey, er] = CAP ? [capS.x * view.w, capS.y * view.h, 0.2 * capS.scale] : [view.w / 2, view.h / 2, 0.2];
    if (z > 1 || Math.hypot(x - ex, y - ey) < view.h * er) continue;
    if (x < 30 || x > view.w - 120 || y < 20 || y > view.h - 30) continue;
    return i;
  }
  return -1;
}

let last = performance.now();
function frame(nowMs) {
  if (paused) return;
  if (BG.bg && nowMs - last < 31) { tick.next(); return; }   // behind the glass, 30 frames a second is plenty
  const wall = Math.min(0.25, (nowMs - last) / 1000), dt = Math.min(0.05, wall); last = nowMs;   // the fade below keeps the clock's time even on a slow machine
  update(CAP && capS.paused ? 0 : dt, wall);
  renderer.render(scene, camera);
  if (!told) { told = true; tell('ready'); }
  if (BG.bg && BG.state === 'down' && st.show === 0) hold('down', true);
  if (!paused) tick.next();
}
// one step of the eye's time: `step` seconds of its motion (0 holds it still), `wall` the clock's own for the heads-up fade
function update(step, wall) {
  t += step;
  if (!CAP) stepGaze(step);   // in capture the eye looks straight out, so the frame holds still and a loop can close

  // the look, live
  const breath = Math.sin(t * TAU / 6.5) * look.breath;
  const blink = blinkValue();
  U.uTime.value = t; U.uHeat.value = look.heat; U.uDof.value = look.dof; U.uDusk.value = look.dusk; U.uFocus.value = CAMZ - look.focus;
  EYE.uSize.value = look.size;
  EYE.uFibers.value = look.fibers; EYE.uRing.value = look.ring; st.flareT *= Math.exp(-step / Math.max(0.1, look.fade));
  damp(st, 'flare', st.flareT, 0.3, step);
  EYE.uGlow.value = (look.glow + st.flare) * (1 + 0.08 * breath);
  EYE.uRings.value = look.rings; EYE.uRingGap.value = look.ringGap; EYE.uDots.value = look.dots; EYE.uTurn.value = look.turn; EYE.uSweep.value = look.sweep;
  // distance (Rick, Nov 2 17:52): the iris opens from 0.3 of the eye's ring at 4 m to 0.7 at 1 m, quickly; the aperture
  // keeps its size and glows 1.3x when the person is far, easing to 1.0x up close, more slowly, on the same reading
  const close = room.dist ? Math.max(0, Math.min(1, (DIST.farM - room.dist) / (DIST.farM - DIST.nearM))) : 0;
  // with the mouse it is the lens that tracks it (gz.lens), opened by how far out the mouse is, a touch slower than a person's
  if (gz.lens != null) damp(st, 'iris', gz.lens, 0.6, step);
  else damp(st, 'iris', DIST.irisFar + (DIST.irisNear - DIST.irisFar) * close, gz.seen && performance.now() / 1000 - gz.seen < 6 ? 1.2 : 0.3, step);
  damp(st, 'apGlow', DIST.glowFar + (DIST.glowNear - DIST.glowFar) * close, 1.2, step);
  EYE.uIris.value = st.iris * 0.94;                          // the eye's bright ring sits at 0.94: its diameter is 1.0
  EYE.uPupil.value = look.pupil * 0.82 * (1 + 0.04 * breath);
  EYE.uCore.value = look.core; EYE.uAperture.value = look.aperture * st.apGlow * (1 + 0.5 * st.flare);
  bg.material.uniforms.uPool.value = look.pool;
  tree.update(t, gz, st, look.size, EYE.uPupil.value);
  EYE.uBlink.value = blink;
  {   // the voice: from the glass (stale after STALE_S with none), the demo, or a held level; eased, then to the shader
    const nowS = performance.now() / 1000, k = vs.look;
    if (vs.demo) vs.target = envelopeAt(vs.demo, performance.now() - vs.demoAt);
    else if (vs.hold != null) vs.target = vs.hold;
    else if (nowS - vs.heard > STALE_S) vs.target = 0;
    vs.level = voiceEase(vs.level, Math.min(1.5, vs.target * k.gain), step, k);
    if (vs.level < 0.002 && vs.target === 0) vs.level = 0;
    EYE.uVoice.value = vs.level; EYE.uVFlareLen.value = k.flareLen; EYE.uVFlareThin.value = k.flareThin; EYE.uVFlareLight.value = k.flareLight; EYE.uVFlareHalo.value = k.flareHalo;
    EYE.uVRays.value = k.rays; EYE.uVRayLen.value = k.rayLen; EYE.uVRayW.value = k.rayWidth; EYE.uVRayLight.value = k.rayLight; EYE.uVSpectrum.value = k.spectrum; EYE.uVSpin.value = k.spin;
  }
  EYE.uFlareP.value = Math.min(1, st.flare);
  EYE.uGaze.value.set(gz.x * 0.9, gz.y * 0.9);
  MOTE.uDrift.value = look.drift; MOTE.uGazeR.value.set(gz.x * 0.15 * look.size, gz.y * 0.15 * look.size);
  moteGeo.setDrawRange(0, Math.round(look.motes));
  eyeGroup.rotation.set(-gz.y * 0.1, gz.x * 0.12, 0);
  if (CAP) {   // the panel's place and size: the centre as a fraction of the frame, on the eye's plane (z 0) the camera looks at square on
    const hh = CAMZ * tanHalf;
    eyeGroup.position.set((capS.x - 0.5) * 2 * hh * aspect, (0.5 - capS.y) * 2 * hh, 0);
    eyeGroup.scale.set(capS.scale, capS.scale, 1);   // across the frame, not toward the camera: the graph's depth and its perspective stay as they are
    look.treeNodes = Math.round(capS.graph * Math.min(LOOK.treeNodes, tree.leaves || LOOK.treeNodes));
  }
  camera.position.set(-gz.x * 0.35, -gz.y * 0.25, CAMZ); camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();

  // the field drifts toward us; whatever passes us is born again far off
  const n = Math.round(look.shards), sp = look.shardSpeed * step;
  const back = shardsBack.geometry.attributes, front = shardsFront.geometry.attributes;
  let nb = 0, nf = 0;
  for (let i = 0; i < n; i++) {
    if (!S.alive[i]) spawnShard(i);
    S.x[i] += S.vx[i] * sp; S.y[i] += S.vy[i] * sp; S.z[i] += S.vz[i] * sp;
    if (S.z[i] > ZMAX) spawnShard(i, ZMIN);
    const isBack = S.z[i] < -0.3;
    const at = isBack ? back : front, j = isBack ? nb++ : nf++;
    at.aPos.array[j * 3] = S.x[i]; at.aPos.array[j * 3 + 1] = S.y[i]; at.aPos.array[j * 3 + 2] = S.z[i];
    at.aDim.array[j * 2] = S.w[i]; at.aDim.array[j * 2 + 1] = S.h[i];
    for (let c = 0; c < 4; c++) at.aKind.array[j * 4 + c] = S.k[i * 4 + c];
  }
  for (let i = n; i < MAXS; i++) S.alive[i] = 0;
  for (const at of [back, front]) { at.aPos.needsUpdate = at.aDim.needsUpdate = at.aKind.needsUpdate = true; }
  shardsBack.count = nb; shardsFront.count = nf;

  // threads come and go between near neighbours in focus
  for (let q = threads.length - 1; q >= 0; q--) {
    const th = threads[q];
    if (t - th.born > th.life || th.i >= n || th.j >= n || S.gen[th.i] !== th.gi || S.gen[th.j] !== th.gj || threads.length > look.threads) threads.splice(q, 1);
  }
  if (n > 1 && threads.length < look.threads && Math.random() < (CAP ? 0.25 * Math.max(1, capS.threads) : 0.25)) { const th = pickThread(n); if (th) threads.push(th); }
  const tp = threadGeo.attributes.position.array, ta = threadGeo.attributes.aA.array;
  threads.forEach((th, q) => {
    const f = Math.min(1, (t - th.born) / 0.8, (th.born + th.life - t) / 1.2);
    tp[q * 6] = S.x[th.i]; tp[q * 6 + 1] = S.y[th.i]; tp[q * 6 + 2] = S.z[th.i]; tp[q * 6 + 3] = S.x[th.j]; tp[q * 6 + 4] = S.y[th.j]; tp[q * 6 + 5] = S.z[th.j];
    ta[q * 2] = ta[q * 2 + 1] = Math.max(0, f);
  });
  threadGeo.attributes.position.needsUpdate = threadGeo.attributes.aA.needsUpdate = true;
  threadGeo.setDrawRange(0, threads.length * 2);

  // labels ride a few shards in focus
  for (let q = labels.length - 1; q >= 0; q--) {
    const lb = labels[q];
    if (t - lb.born > lb.life || lb.i >= n || S.gen[lb.i] !== lb.g || labels.length > look.labels) { lb.el.remove(); labels.splice(q, 1); }
  }
  if (n > 0 && labels.length < look.labels && Math.random() < (CAP ? 0.05 * Math.max(1, capS.words) : 0.05)) {   // more of them come as often as more are asked for
    const i = pickLabel(n);
    if (i >= 0) {
      const el = document.createElement('div');
      el.className = 'lb';
      el.innerHTML = `${hexId()}<i>${WORDS[(Math.random() * WORDS.length) | 0]} · ${String((Math.random() * 9999) | 0).padStart(4, '0')}</i>`;
      labelsEl.appendChild(el);
      labels.push({ el, i, g: S.gen[i], born: t, life: rand(3.5, 8) });
    }
  }
  for (const lb of labels) {
    const [x, y] = toScreen(lb.i);
    const f = Math.max(0, Math.min(1, (t - lb.born) / 0.9, (lb.born + lb.life - t) / 0.9));
    lb.el.style.transform = CAP ? `translate(${x + capLb}px, ${y - 0.6 * capLb}px)` : `translate(${x + 10}px, ${y - 6}px)`;
    lb.el.style.opacity = (f * 0.85).toFixed(3);
  }

  // heads-up or heads-down: every layer but the ground eases in or out; fully down, this frame is the last until the glass asks for the eye again
  const down = BG.bg && BG.state === 'down';
  damp(st, 'show', down ? 0 : 1, 0.45, wall);
  if (down && st.show < 0.01) st.show = st.showV = 0;   // 1% of the eye's light is not seen: let it sleep
  if (!down && st.show > 0.997) st.show = 1;
  U.uShow.value = st.show;
}
// one loop, one handle (bg.js loop): a wake asks for a frame only if none is asked for, a sleep cancels the one there is
const tick = bgLoop(frame);
tick.next();
// what keeps the eye asleep: the glass's crunch (render), a hidden page (background only), heads-down once it has faded (background only)
const why = { render: false, hidden: false, down: false };
function hold(k, on) {
  why[k] = on;
  const p = why.render || why.hidden || why.down;
  if (p === paused) return;
  paused = p; run++;
  clearTimeout(gazeTimer); clearTimeout(roomTimer);
  if (paused) { tick.stop(); return; }
  last = performance.now(); tick.next();
  if (polls) { pollGaze(); pollRoom(); }
}
function setPaused(on) { hold('render', on); }
function setState(s) {
  if (s === BG.state) return;
  BG.state = s; tell('state');
  if (s === 'up') hold('down', false);   // down: the running loop fades it and then sleeps (asleep for another reason, it fades when it wakes)
}
// the eye tells its glass when it has drawn, its state, and when it lost its GPU (then the glass shows its own gradient); only to an admitted parent
let told = false;
const toParent = parent !== window ? bgParentOrigin(location.ancestorOrigins, document.referrer, location.origin) : null;
function tell(t) { if (BG.bg && toParent) try { parent.postMessage({ dkon: 'eye', v: 1, t, state: BG.state }, toParent); } catch {} }
canvas.addEventListener('webglcontextlost', () => tell('lost'));
canvas.addEventListener('webglcontextrestored', () => { told = false; if (!paused) tick.next(); });
if (BG.bg) {
  const vis = () => hold('hidden', document.hidden);
  document.addEventListener('visibilitychange', vis); vis();
}
// ---------- the capture panel (capture.js, ?capture=1): the frame and its guide, the eye's place and size, how much of each thing, the motion.
// H hides it (the frame then takes the window). The numbers are kept in this browser; Copy JSON hands them on, Copy GIF command hands them to
// tools/eye-loop.mjs, which writes the looping GIF of the same frame.
function capApply(k) {
  look.rings = Math.round(LOOK.rings * capS.rings);
  look.motes = LOOK.motes * capS.halo;
  look.shards = LOOK.shards * (0.8 * capS.junk + 0.2 * capS.dots);   // today's field is 80% bars and blocks, 20% dots
  look.threads = Math.round(LOOK.threads * capS.threads);
  look.labels = Math.round(LOOK.labels * capS.words);
  look.spin = LOOK.spin * capS.spin; look.turn = LOOK.turn * capS.spin;
  bg.material.uniforms.uGridA.value = capS.grid; bg.material.uniforms.uGrainA.value = capS.grain;
  if (k === 'frame') resize();
  if (k === 'frame' || k === 'junk' || k === 'dots') S.alive.fill(0);   // the field is born again: the new mix, across the new frame
}
/** the frame at W x H pixels, as a 2D canvas: the eye drawn at that size, and the labels on it as the page sets them; nothing of the panel */
function capShot(W, H) {
  const k = W / view.w;                    // frame pixels per CSS pixel of the view (both have the frame's shape)
  camera.aspect = W / H; camera.updateProjectionMatrix();
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  U.uDpr.value = k; U.uRes.value.set(W, H); U.uPx.value = H / 2 / tanHalf;
  renderer.render(scene, camera);
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const g = out.getContext('2d');
  g.drawImage(canvas, 0, 0);
  const css = getComputedStyle(document.documentElement), col = (v) => css.getPropertyValue(v).trim();
  const fs = labelPx(H), mono = col('--mono'), accent = col('--accent');
  for (const lb of labels) {                // the CSS's .lb in capture mode: a dot at -1em, .4em; a line of 1.3em; the second line .8em
    const a = Number(lb.el.style.opacity) || 0;
    if (a <= 0) continue;
    v3.set(S.x[lb.i], S.y[lb.i], S.z[lb.i]).project(camera);
    const x = (v3.x * 0.5 + 0.5) * W + fs, y = (-v3.y * 0.5 + 0.5) * H - 0.6 * fs;
    g.globalAlpha = a;
    g.save(); g.fillStyle = g.shadowColor = accent; g.shadowBlur = 0.6 * fs; g.beginPath(); g.arc(x - 0.75 * fs, y + 0.65 * fs, 0.25 * fs, 0, TAU); g.fill(); g.restore();
    g.textBaseline = 'middle';
    g.font = `${fs}px ${mono}`; g.letterSpacing = `${0.1 * fs}px`; g.fillStyle = col('--ink');
    g.fillText(lb.el.firstChild.textContent, x, y + 0.65 * fs);
    g.font = `${0.8 * fs}px ${mono}`; g.letterSpacing = `${0.128 * fs}px`; g.fillStyle = col('--pencil');
    g.fillText(lb.el.lastChild.textContent, x, y + 1.82 * fs);
  }
  resize();                                // the view's own size and pixel ratio back
  return out;
}
if (CAP) {
  capGuide = document.createElement('div'); capGuide.id = 'capGuide'; document.body.appendChild(capGuide);
  capPanel = document.createElement('div'); capPanel.id = 'capture';
  const row = (k, name) => { const [lo, hi, st] = CAP_RANGES[k]; return `<label>${name} <input data-k="${k}" type="range" min="${lo}" max="${hi}" step="${st}"><output></output></label>`; };
  capPanel.innerHTML = `<b>CAPTURE</b> <i>H hides this</i>
    <fieldset><legend>frame</legend><select data-frame>${Object.entries(FRAMES).map(([k, [w, h]]) => `<option value="${k}">${k} · ${w} × ${h}</option>`).join('')}</select></fieldset>
    <fieldset><legend>the eye</legend>${row('x', 'centre across')}${row('y', 'centre down')}${row('scale', 'size')}</fieldset>
    <fieldset><legend>how much · 1 is today</legend>${row('grid', 'background dot grid')}${row('rings', 'dashed rings')}${row('halo', 'motes round the iris')}${row('dots', 'data dots')}${row('junk', 'bars &amp; blocks')}${row('threads', 'threads between them')}${row('words', 'labels (codes)')}${row('graph', 'memory graph · 0 off, 1 all')}${row('grain', 'grain')}</fieldset>
    <fieldset><legend>motion</legend>${row('spin', 'rotation')}<label><input data-paused type="checkbox"> pause</label></fieldset>
    <button data-png>Save PNG</button> <button data-json>Copy JSON</button> <button data-gif>Copy GIF command</button> <button data-reset>Reset</button>
    <pre data-msg></pre>`;
  document.body.appendChild(capPanel);
  const ins = [...capPanel.querySelectorAll('input[data-k]')], frameIn = capPanel.querySelector('[data-frame]'), pausedIn = capPanel.querySelector('[data-paused]');
  const msg = (m) => { capPanel.querySelector('[data-msg]').textContent = m; };
  const save = () => { try { localStorage.setItem(CAP_KEY, JSON.stringify(capS)); } catch { /* private mode */ } };
  const show = () => {
    ins.forEach((i) => { i.value = capS[i.dataset.k]; i.nextElementSibling.textContent = Number(capS[i.dataset.k]).toFixed(i.dataset.k === 'x' || i.dataset.k === 'y' ? 3 : 2); });
    frameIn.value = capS.frame; pausedIn.checked = capS.paused;
  };
  ins.forEach((i) => i.addEventListener('input', () => { capS[i.dataset.k] = Number(i.value); capApply(i.dataset.k); save(); show(); }));
  frameIn.addEventListener('change', () => { capS.frame = frameIn.value; capApply('frame'); save(); });
  pausedIn.addEventListener('change', () => { capS.paused = pausedIn.checked; save(); });
  const copy = (text, said) => navigator.clipboard.writeText(text).then(() => msg(said), () => msg(text));   // no clipboard: the text, to copy by hand
  capPanel.querySelector('[data-json]').addEventListener('click', () => copy(JSON.stringify(capS), 'copied the settings'));
  capPanel.querySelector('[data-gif]').addEventListener('click', () => copy(`node tools/eye-loop.mjs --settings '${JSON.stringify(capS)}'`, 'copied: run it in the site\'s folder'));
  capPanel.querySelector('[data-reset]').addEventListener('click', () => { Object.assign(capS, CAP_DEFAULTS); capApply('frame'); save(); show(); msg('reset: the eye as it is'); });
  capPanel.querySelector('[data-png]').addEventListener('click', () => {
    const [W, H] = FRAMES[capS.frame], name = `dkon-eye-${capS.frame.replace(':', 'x')}-${W}x${H}.png`;
    capShot(W, H).toBlob((b) => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000); msg(`saved ${name}`);
    }, 'image/png');
  });
  addEventListener('keydown', (e) => {
    if ((e.key !== 'h' && e.key !== 'H') || e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'SELECT') return;
    const on = capPanel.style.display === 'none';
    capPanel.style.display = capGuide.style.display = on ? '' : 'none';
    resize();                                // the frame takes the room the panel leaves
  });
  show(); capApply('frame');
}
window.__eye = { look, voice: { get level() { return vs.level; }, set(l) { vs.hold = l; }, snap(l) { vs.hold = l; vs.level = l; vs.target = l; }, get look() { return vs.look; } }, get asleep() { return paused; }, get state() { return BG.state; }, get show() { return st.show; },
  get gaze() { return { x: gz.x, y: gz.y, tx: gz.tx, ty: gz.ty, px: gz.px, py: gz.py, mode: gz.why, site: SITE }; } };   // read-only, for the headless eyes
if (CAP) window.__eye.capture = { drive: () => setPaused(true), step: (dt) => update(dt, dt), shot: capShot, gaze: (x, y) => { gz.x = x; gz.y = y; }, get settings() { return { ...capS }; } };   // tools/eye-loop.mjs: the loop stepped by hand
