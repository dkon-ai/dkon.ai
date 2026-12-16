// The tree as the eye (rough 5, Nov 2 2026): the orb's own leaves and lines (GET /graph, the orb's server on this box),
// laid on one of the orb's crystals (crystals.js, the snowflake by default) and turned toward whoever the eye watches,
// so the gaze tilts the tree's world. Cool silver ring nodes and lines around the amber aperture: the orb's tension.
// On load the tree morphs from its own layout into the crystal.
import { shape, anchors, assign, CYCLE } from './crystals.js';

export const CRYSTALS = CYCLE.order;
export const SHAPES = ['tree', ...CYCLE.order];   // 0 is the tree's own shape, the orb's blob; then the orb's crystals

export function makeTree(THREE, material, eyeGroup, look) {
  const MAX = 2904, MAXL = 9000;
  const group = new THREE.Group();
  eyeGroup.add(group);
  const T = {
    uMorph: { value: 0 }, uScale: { value: 1 }, uWobble: { value: 0.3 }, uHole: { value: 0.2 }, uNodeSz: { value: 1 }, uRingFrac: { value: 0.6 },
    uSilver: { value: 0.8 }, uFlareT: { value: 0 }, uLineLight: { value: 0.8 }, uLongFade: { value: 0.6 }, uMaxLen: { value: 0.7 },
  };
  const PLACE = /* glsl */`
    uniform float uMorph, uScale, uWobble, uHole, uSilver;
    vec3 place(vec3 from, vec3 to, float seed) {
      vec3 p = mix(from, to, smoothstep(0.0, 1.0, uMorph));
      p += uWobble * 0.03 * vec3(sin(uTime * 0.7 + seed * 40.0), sin(uTime * 0.53 + seed * 71.0), sin(uTime * 0.61 + seed * 23.0));
      return p * uScale;
    }`;

  // the leaves: small, clear, many of them empty rings (the orb's pours)
  const nFrom = new Float32Array(MAX * 3), nTo = new Float32Array(MAX * 3), nAt = new Float32Array(MAX * 4);   // seed, weight, charge, ring seed
  const nGeo = new THREE.BufferGeometry();
  nGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
  nGeo.setAttribute('aFrom', new THREE.BufferAttribute(nFrom, 3).setUsage(THREE.DynamicDrawUsage));
  nGeo.setAttribute('aTo', new THREE.BufferAttribute(nTo, 3).setUsage(THREE.DynamicDrawUsage));
  nGeo.setAttribute('aN', new THREE.BufferAttribute(nAt, 4).setUsage(THREE.DynamicDrawUsage));
  nGeo.setDrawRange(0, 0);
  const nodes = new THREE.Points(nGeo, material(
    /* glsl */`attribute vec3 aFrom, aTo; attribute vec4 aN; uniform float uNodeSz, uRingFrac, uFlareT;
    ${PLACE}
    varying float vA, vRing; varying vec3 vCol;
    void main() {
      vec3 p = place(aFrom, aTo, aN.x);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = max(uNodeSz * (0.035 + 0.05 * aN.y) * uPx / -mv.z, 1.5);
      float hole = smoothstep(uHole * 0.8, uHole * 1.6, length(p.xy));         // the aperture stays clear
      vRing = step(aN.w, uRingFrac);
      vec3 base = (aN.z > 1.5 && aN.z < 2.5) ? vec3(0.66, 0.52, 0.42) : vec3(0.62, 0.66, 0.70) * uSilverTint;   // the orb's heart and node
      vCol = mix(mix(uAmber, uEmber, uHeat), base, uSilver);
      vA = (0.55 + 0.45 * aN.y) * hole * (1.0 + 0.3 * uFlareT);
      gl_Position = projectionMatrix * mv;
    }`,
    /* glsl */`varying float vA, vRing; varying vec3 vCol;
    void main() {
      vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length(q);
      if (d > 1.0) discard;
      float a = vRing > 0.5 ? smoothstep(1.0, 0.82, d) * smoothstep(0.5, 0.68, d) : (1.0 - d) * (1.0 - d);
      gl_FragColor = vec4(vCol * a * vA, 1.0);
    }`, T));
  nodes.frustumCulled = false; nodes.renderOrder = 2;
  group.add(nodes);

  // the tree's own lines between the leaves shown; long chords fade
  const lFrom = new Float32Array(MAXL * 6), lTo = new Float32Array(MAXL * 6), lAt = new Float32Array(MAXL * 4);   // per end: seed, length
  const lGeo = new THREE.BufferGeometry();
  lGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXL * 6), 3));
  lGeo.setAttribute('aFrom', new THREE.BufferAttribute(lFrom, 3).setUsage(THREE.DynamicDrawUsage));
  lGeo.setAttribute('aTo', new THREE.BufferAttribute(lTo, 3).setUsage(THREE.DynamicDrawUsage));
  lGeo.setAttribute('aL', new THREE.BufferAttribute(lAt, 2).setUsage(THREE.DynamicDrawUsage));
  lGeo.setDrawRange(0, 0);
  const lines = new THREE.LineSegments(lGeo, material(
    /* glsl */`attribute vec3 aFrom, aTo; attribute vec2 aL; uniform float uLineLight, uLongFade, uMaxLen;
    ${PLACE}
    varying float vA; varying vec3 vCol;
    void main() {
      vec3 p = place(aFrom, aTo, aL.x);
      float hole = smoothstep(uHole * 0.8, uHole * 1.8, length(p.xy));
      vA = uLineLight * 0.32 * mix(1.0, 1.0 - smoothstep(0.0, uMaxLen, aL.y), uLongFade) * hole;
      vCol = mix(mix(uAmber, uEmber, uHeat), vec3(0.52, 0.57, 0.62) * uSilverTint, uSilver);   // the orb's line
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`,
    `varying float vA; varying vec3 vCol; void main() { gl_FragColor = vec4(vCol * vA, 1.0); }`, T));
  lines.frustumCulled = false; lines.renderOrder = 2;
  group.add(lines);

  // the crystal's own edges: the network that makes the shape read (a snowflake is its branches)
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4000 * 6), 3).setUsage(THREE.DynamicDrawUsage));
  sGeo.setDrawRange(0, 0);
  const SK = { uEdgeLight: { value: 0.9 } };
  const skeleton = new THREE.LineSegments(sGeo, material(
    /* glsl */`uniform float uEdgeLight;
    ${PLACE}
    varying float vA; varying vec3 vCol;
    void main() {
      vec3 p = position * uScale;
      vA = uEdgeLight * 0.42 * smoothstep(0.35, 1.0, uMorph) * smoothstep(uHole * 0.8, uHole * 1.8, length(p.xy));
      vCol = mix(mix(uAmber, uEmber, uHeat), vec3(0.62, 0.66, 0.70) * uSilverTint, uSilver);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`,
    `varying float vA; varying vec3 vCol; void main() { gl_FragColor = vec4(vCol * vA, 1.0); }`, { ...T, ...SK }));
  skeleton.frustumCulled = false; skeleton.renderOrder = 2;
  group.add(skeleton);
  function drawSkeleton(sh) {
    if (!sh) { sGeo.setDrawRange(0, 0); return; }
    const P = sh.points, E = sh.edges, A = sGeo.attributes.position.array, m = Math.min(E.length / 2, 4000);
    for (let e = 0; e < m; e++) for (let k = 0; k < 2; k++) { const i = E[e * 2 + k] * 3; A.set([P[i], P[i + 1], P[i + 2]], (e * 2 + k) * 3); }
    sGeo.attributes.position.needsUpdate = true; sGeo.setDrawRange(0, m * 2);
  }

  let G = null, order = null, wMax = 1, curShape = -1, curN = -1, morphT0 = 0, now = 0;
  fetch('./graph.json', { cache: 'no-store' }).then((r) => r.json()).then((g) => {
    G = g;
    order = Array.from({ length: G.n }, (_, i) => i).sort((a, b) => G.w[b] - G.w[a]);   // the heaviest leaves first
    wMax = Math.max(1e-6, ...G.w);
  }).catch(() => {});

  function relayout() {
    const n = Math.min(Math.round(look.treeNodes), G.n), chosen = order.slice(0, n);
    const slot = new Int32Array(G.n).fill(-1);
    chosen.forEach((g, i) => { slot[g] = i; });
    const P = new Float32Array(n * 3);       // the tree's own layout, normalized: assign keeps neighbours near on the crystal
    let maxR = 1e-6;
    chosen.forEach((g, i) => { for (let d = 0; d < 3; d++) P[i * 3 + d] = G.pos[g * 3 + d]; maxR = Math.max(maxR, Math.hypot(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); });
    for (let k = 0; k < P.length; k++) P[k] /= maxR;
    const name = SHAPES[look.crystal | 0] || 'snowflake', own = name === 'tree';
    const sh = own ? null : shape(name), A = own ? P : anchors(sh, n), map = own ? Uint32Array.from({ length: n }, (_, i) => i) : assign(P, A);
    drawSkeleton(sh);
    const m0 = smoothstep01(Math.min(1, (now - morphT0) / 2.5));
    for (let i = 0; i < n; i++) {
      for (let d = 0; d < 3; d++) {                         // from where each leaf is now (its tree place, the first time)
        const k = i * 3 + d;
        nFrom[k] = curN < 0 ? P[k] : nFrom[k] + (nTo[k] - nFrom[k]) * m0;
        nTo[k] = A[map[i] * 3 + d];
      }
      const g = chosen[i];
      nAt[i * 4] = (g * 0.6180339887) % 1; nAt[i * 4 + 1] = Math.min(1, G.w[g] / wMax); nAt[i * 4 + 2] = G.charge[g]; nAt[i * 4 + 3] = (g * 0.7548776662) % 1;
    }
    let m = 0;
    for (let k = 0; k + 1 < G.lines.length && m < MAXL; k += 3) {
      const a = slot[G.lines[k]], b = slot[G.lines[k + 1]];
      if (a < 0 || b < 0) continue;
      const len = Math.hypot(nTo[a * 3] - nTo[b * 3], nTo[a * 3 + 1] - nTo[b * 3 + 1], nTo[a * 3 + 2] - nTo[b * 3 + 2]);
      for (let e = 0; e < 2; e++) {
        const i = e ? b : a, v = m * 2 + e;
        lFrom[v * 3] = nFrom[i * 3]; lFrom[v * 3 + 1] = nFrom[i * 3 + 1]; lFrom[v * 3 + 2] = nFrom[i * 3 + 2];
        lTo[v * 3] = nTo[i * 3]; lTo[v * 3 + 1] = nTo[i * 3 + 1]; lTo[v * 3 + 2] = nTo[i * 3 + 2];
        lAt[v * 2] = nAt[i * 4]; lAt[v * 2 + 1] = len;
      }
      m++;
    }
    for (const at of [nGeo.attributes.aFrom, nGeo.attributes.aTo, nGeo.attributes.aN, lGeo.attributes.aFrom, lGeo.attributes.aTo, lGeo.attributes.aL]) at.needsUpdate = true;
    nGeo.setDrawRange(0, n); lGeo.setDrawRange(0, m * 2);
    morphT0 = now;
  }
  const smoothstep01 = (x) => x * x * (3 - 2 * x);

  return {
    get leaves() { return G ? G.n : 0; },   // how many leaves the graph has (0 until it is in)
    update(t, gz, st, size, pupil) {
      now = t;
      if (G && ((look.crystal | 0) !== curShape || Math.round(look.treeNodes) !== curN)) {
        relayout();
        curShape = look.crystal | 0; curN = Math.round(look.treeNodes);
      }
      T.uMorph.value = Math.min(1, (t - morphT0) / 2.5);
      T.uScale.value = look.treeR * size; T.uWobble.value = look.wobble; T.uHole.value = pupil * size * 1.1;
      T.uNodeSz.value = look.nodeSize2; T.uRingFrac.value = look.ringNodes; T.uSilver.value = look.silver; T.uFlareT.value = st.flare;
      T.uLineLight.value = (SHAPES[look.crystal | 0] === 'tree') ? look.blobLines : look.lineLight;   // the blob's network is its own lines T.uLongFade.value = look.longFade; SK.uEdgeLight.value = look.edgeLight;
      // the gaze tilts the tree's world: it turns to face whoever the eye watches, and spins slowly in its own plane
      group.rotation.set(-gz.y * (30 * Math.PI / 180) * look.tiltK, gz.x * (45 * Math.PI / 180) * look.tiltK, t * look.spin * 0.08);
      group.position.set(gz.x * 0.9 * 0.28 * size, gz.y * 0.9 * 0.28 * size, 0);
    },
  };
}
