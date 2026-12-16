/* ==========================================================================
   crystals.mjs — the shapes the swarm finds in its own noise.
   --------------------------------------------------------------------------
   Rick's drive-home memo, Oct 27 2026: the tree's particles, nodes and lines
   cohere into crystalline and bio-organic geometry (a pentagon inside a
   pentagon with the edges connected, crystal forms), hold for a while, then
   decohere back into the swarm. "Signal in the noise."

   Pure math, no rendering. Every shape is { name, points: Float32Array
   (x,y,z,...), edges: Uint16Array (a,b,...), feel } normalized to fit the
   unit sphere, with dense anchors sampled along its edges, so any number of
   particles can land on it. The renderer owns the morph and the look.

     import { SHAPES, shape, anchors, assign, LUT } from './crystals.mjs';
     const s = shape('nestedPentagons');        // the frame: corners + edges
     const a = anchors(s, 2400);                 // 2400 points along its edges
     const target = assign(particles, a);        // particle i → anchor target[i]

   PRIME@CLOUDBREAKER, play hour, Oct 27 2026. Clay: rename, add, delete freely.
   ========================================================================== */

const TAU = Math.PI * 2, PHI = (1 + Math.sqrt(5)) / 2;

/* ── sin/cos once, look up forever (Rick: "compute a sine or cosine table once") ── */
export const LUT = (() => {
  const N = 4096, sin = new Float32Array(N), cos = new Float32Array(N);
  for (let i = 0; i < N; i++) { sin[i] = Math.sin((i / N) * TAU); cos[i] = Math.cos((i / N) * TAU); }
  const idx = (a) => ((((a / TAU) * N) | 0) % N + N) % N;
  return { N, sin, cos, s: (a) => sin[idx(a)], c: (a) => cos[idx(a)] };
})();

/* ── helpers ── */
function build(name, pts, edges, feel) {
  let r = 0;
  for (const p of pts) r = Math.max(r, Math.hypot(...p));
  const k = r ? 1 / r : 1;
  return { name, feel, points: Float32Array.from(pts.flatMap((p) => p.map((v) => v * k))), edges: Uint16Array.from(edges.flat()) };
}
const ring = (n, r, z = 0, rot = 0) => Array.from({ length: n }, (_, i) => [r * Math.cos(rot + (i / n) * TAU), r * Math.sin(rot + (i / n) * TAU), z]);
const cycle = (n, off = 0) => Array.from({ length: n }, (_, i) => [off + i, off + ((i + 1) % n)]);
/** every pair of points at the shortest distance (± tol): the edges of a regular solid */
function shortestEdges(pts, tol = 1e-3) {
  let d0 = Infinity; const E = [];
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) d0 = Math.min(d0, Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1], pts[i][2] - pts[j][2]));
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) if (Math.abs(Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1], pts[i][2] - pts[j][2]) - d0) < tol * d0 + 1e-9) E.push([i, j]);
  return E;
}

/* ── the shapes ── */
export const SHAPES = {
  /** Rick's own: a small pentagon inside a large one, edges connected (corner to corner, and each inner corner to the two nearest outer) */
  nestedPentagons() {
    const o = ring(5, 1, 0, -Math.PI / 2), i = ring(5, 0.42, 0, Math.PI / 2);
    const E = [...cycle(5), ...cycle(5, 5)];
    for (let k = 0; k < 5; k++) { E.push([k, 5 + ((k + 2) % 5)]); E.push([k, 5 + ((k + 3) % 5)]); }
    return build('nestedPentagons', [...o, ...i], E, 'flat, sacred, the first one Rick named');
  },
  /** the same idea in depth: two nested pentagonal prisms, a crystal you can turn */
  pentaPrism() {
    const P = [...ring(5, 1, 0.45, -Math.PI / 2), ...ring(5, 1, -0.45, -Math.PI / 2), ...ring(5, 0.45, 0.2, Math.PI / 2), ...ring(5, 0.45, -0.2, Math.PI / 2)];
    const E = [...cycle(5), ...cycle(5, 5), ...cycle(5, 10), ...cycle(5, 15)];
    for (let k = 0; k < 5; k++) { E.push([k, 5 + k]); E.push([10 + k, 15 + k]); E.push([k, 10 + ((k + 2) % 5)]); E.push([5 + k, 15 + ((k + 3) % 5)]); }
    return build('pentaPrism', P, E, 'the pentagon given depth');
  },
  /** Rick's favourite */
  icosahedron() {
    const P = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) { P.push([0, a, b * PHI]); P.push([a, b * PHI, 0]); P.push([a * PHI, 0, b]); }
    return build('icosahedron', P, shortestEdges(P), 'Rick\'s favourite: twenty triangles');
  },
  /** arabesque: a girih rosette — an outer {10/3} star, an inner {10/4} star turned half a step, a decagon ring between, tied
      point to point, gently domed so it turns like a medallion */
  girih() {
    const P = [], E = [];
    const star = (n, r, z, rot) => { const o = P.length; P.push(...ring(n, r, z, rot)); return o; };
    const a = star(10, 1, 0, -Math.PI / 2), b = star(10, 0.62, 0.12, -Math.PI / 2 + TAU / 20), c = star(10, 0.36, 0.22, -Math.PI / 2), d = star(5, 0.16, 0.28, -Math.PI / 2);
    for (let i = 0; i < 10; i++) { E.push([a + i, a + ((i + 3) % 10)]); E.push([b + i, b + ((i + 4) % 10)]); E.push([c + i, c + ((i + 1) % 10)]); E.push([a + i, b + i]); E.push([b + i, c + ((i + 1) % 10)]); }
    for (let i = 0; i < 5; i++) { E.push([d + i, d + ((i + 2) % 5)]); E.push([d + i, c + 2 * i]); }
    return build('girih', P, E, 'arabesque: the ten-fold star of the tile makers');
  },
  /** pentagons all the way down (Dürer's pentaflake): a pentagon, five smaller ones at its corners, and theirs, edges tied to the parent */
  pentaflake(depth = 3) {
    const P = [], E = [], s = 1 / (1 + PHI);
    const go = (cx, cy, r, rot, lvl, parent) => {
      const o = P.length; P.push(...ring(5, r, (3 - lvl) * 0.06, rot).map(([x, y, z]) => [cx + x, cy + y, z]));
      E.push(...cycle(5, o));
      if (parent != null) for (let k = 0; k < 5; k++) E.push([o + k, parent]);
      if (lvl <= 1) return;
      for (let k = 0; k < 5; k++) { const ang = rot + (k / 5) * TAU; go(cx + (r - r * s) * Math.cos(ang), cy + (r - r * s) * Math.sin(ang), r * s, rot + Math.PI, lvl - 1, o + k); }
    };
    go(0, 0, 1, -Math.PI / 2, depth, null);
    return build('pentaflake', P, E, 'pentagons nested in pentagons: Rick\'s nesting, carried down three generations');
  },
  /** bio-crystal: a Haeckel radiolarian — a geodesic lattice sphere with spines out of its twelve fivefold points */
  radiolarian() {
    const ico = []; for (const a of [-1, 1]) for (const b of [-1, 1]) { ico.push([0, a, b * PHI]); ico.push([a, b * PHI, 0]); ico.push([a * PHI, 0, b]); }
    const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
    const P = ico.map(norm), E0 = shortestEdges(ico), mid = new Map(), E = [];
    const m = (i, j) => { const k = i < j ? `${i},${j}` : `${j},${i}`; if (!mid.has(k)) { mid.set(k, P.length); P.push(norm([(P[i][0] + P[j][0]) / 2, (P[i][1] + P[j][1]) / 2, (P[i][2] + P[j][2]) / 2])); } return mid.get(k); };
    for (const [i, j] of E0) { const k = m(i, j); E.push([i, k], [k, j]); }
    /* the faces' inner triangle (frequency 2) */
    const nb = (i) => E0.filter(([a, b]) => a === i || b === i).map(([a, b]) => (a === i ? b : a));
    for (const [i, j] of E0) for (const k of nb(i)) if (k > j && nb(j).includes(k)) { E.push([m(i, j), m(j, k)], [m(j, k), m(i, k)], [m(i, k), m(i, j)]); }
    for (let i = 0; i < 12; i++) { const o = P.length; P.push(P[i].map((x) => x * 1.7)); E.push([i, o]); }
    return build('radiolarian', P, E, 'bio-crystal: a Haeckel radiolarian, lattice and spines');
  },
  /** bio: a nautilus — a golden logarithmic spiral with its chambers' septa */
  nautilus(n = 90) {
    const P = [], E = [], b = Math.log(PHI) / (Math.PI / 2);
    for (let i = 0; i < n; i++) { const t = (i / n) * 3.2 * TAU, r = 0.02 * Math.exp(b * t); P.push([r * Math.cos(t), r * Math.sin(t), 0.08 * Math.sin(t * 0.5)]); }
    for (let i = 0; i < n - 1; i++) E.push([i, i + 1]);
    const per = Math.round(n / (3.2 * 4));                // a quarter turn
    for (let i = per * 4; i < n; i += 3) E.push([i, i - per * 4]);   // septa: each wall to the whorl inside it
    return build('nautilus', P, E, 'bio: the chambered shell, growing by the golden ratio');
  },
  /** crystal: a six-fold snowflake dendrite, branching twice */
  snowflake() {
    const P = [[0, 0, 0]], E = [];
    const arm = (from, ang, len, lvl) => {
      const [x, y] = P[from], steps = 3; let prev = from;
      for (let s = 1; s <= steps; s++) {
        const i = P.length; P.push([x + Math.cos(ang) * len * (s / steps), y + Math.sin(ang) * len * (s / steps), 0.04 * lvl * (s % 2 ? 1 : -1)]); E.push([prev, i]); prev = i;
        if (lvl > 0 && s < steps) { arm(i, ang + Math.PI / 3, len * 0.42, lvl - 1); arm(i, ang - Math.PI / 3, len * 0.42, lvl - 1); }
      }
    };
    for (let k = 0; k < 6; k++) arm(0, (k / 6) * TAU, 1, 2);
    return build('snowflake', P, E, 'crystal: ice finding six directions at once');
  },
  /** woven: a (7,3) torus knot, one line that never ends */
  knot(p = 7, q = 3, n = 280) {
    const P = [], E = [];
    for (let i = 0; i < n; i++) { const t = (i / n) * TAU, r = 0.65 + 0.3 * Math.cos(q * t); P.push([r * Math.cos(p * t), r * Math.sin(p * t), 0.3 * Math.sin(q * t)]); E.push([i, (i + 1) % n]); }
    return build('knot', P, E, 'woven: a (7,3) torus knot, the arabesque\'s endless line');
  },
  /** bio-organic: a sunflower shell (golden-angle phyllotaxis on a sphere), each seed tied to its spiral neighbours */
  phyllotaxis(n = 233) {
    const P = []; const ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) { const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), t = ga * i; P.push([r * Math.cos(t), y, r * Math.sin(t)]); }
    const E = []; for (let i = 0; i < n; i++) { if (i + 21 < n) E.push([i, i + 21]); if (i + 34 < n) E.push([i, i + 34]); }
    return build('phyllotaxis', P, E, 'living: the seed spiral (Fibonacci 21 and 34)');
  },
};

const cache = new Map();
/** a shape by name, built once */
export function shape(name) {
  if (!SHAPES[name]) throw new Error(`no shape ${name}; have ${Object.keys(SHAPES).join(', ')}`);
  if (!cache.has(name)) cache.set(name, SHAPES[name]());
  return cache.get(name);
}

/** n points spread along the shape's edges by length (corners always included), Float32Array x,y,z */
export function anchors(s, n) {
  const P = s.points, E = s.edges, m = E.length / 2;
  const len = new Float32Array(m); let total = 0;
  for (let e = 0; e < m; e++) { const a = E[2 * e] * 3, b = E[2 * e + 1] * 3; len[e] = Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]); total += len[e]; }
  const corners = P.length / 3, out = new Float32Array(n * 3);
  let k = 0;
  for (let c = 0; c < Math.min(corners, n); c++, k++) out.set(P.subarray(c * 3, c * 3 + 3), k * 3);
  const rest = n - k;
  for (let e = 0; e < m && k < n; e++) {
    const share = Math.max(0, Math.round((len[e] / total) * rest));
    const a = E[2 * e] * 3, b = E[2 * e + 1] * 3;
    for (let j = 1; j <= share && k < n; j++, k++) { const t = j / (share + 1); out[k * 3] = P[a] + (P[b] - P[a]) * t; out[k * 3 + 1] = P[a + 1] + (P[b + 1] - P[a + 1]) * t; out[k * 3 + 2] = P[a + 2] + (P[b + 2] - P[a + 2]) * t; }
  }
  for (; k < n; k++) { const e = (k * 7919) % m, a = E[2 * e] * 3, b = E[2 * e + 1] * 3, t = ((k * 0.618034) % 1); for (let d = 0; d < 3; d++) out[k * 3 + d] = P[a + d] + (P[b + d] - P[a + d]) * t; }
  return out;
}

/** particle i → anchor index, greedy nearest-free by a spatial sort (cheap, and morphs don't cross much). Both Float32Array x,y,z of equal count. */
export function assign(particles, anch) {
  const n = particles.length / 3;
  const key = (A, i) => Math.atan2(A[i * 3 + 1], A[i * 3]) * 4 + A[i * 3 + 2];   // azimuth band, then height
  const pi = Array.from({ length: n }, (_, i) => i).sort((x, y) => key(particles, x) - key(particles, y));
  const ai = Array.from({ length: n }, (_, i) => i).sort((x, y) => key(anch, x) - key(anch, y));
  const out = new Uint32Array(n);
  for (let r = 0; r < n; r++) out[pi[r]] = ai[r];
  return out;
}

/** the cycle Rick described: swarm → crystal (hold) → swarm → the next crystal. Times in seconds; the renderer reads phase(t). */
export const CYCLE = { order: ['nestedPentagons', 'radiolarian', 'girih', 'nautilus', 'icosahedron', 'phyllotaxis', 'pentaflake', 'snowflake', 'knot'], swarm: 14, cohere: 4, hold: 9, decohere: 5 };
export function phase(t, c = CYCLE) {
  const per = c.swarm + c.cohere + c.hold + c.decohere, k = Math.floor(t / per), u = t - k * per;
  const name = c.order[k % c.order.length];
  if (u < c.swarm) return { name, stage: 'swarm', amount: 0 };
  if (u < c.swarm + c.cohere) return { name, stage: 'cohere', amount: (u - c.swarm) / c.cohere };
  if (u < c.swarm + c.cohere + c.hold) return { name, stage: 'hold', amount: 1 };
  return { name, stage: 'decohere', amount: 1 - (u - c.swarm - c.cohere - c.hold) / c.decohere };
}
