// An eye skin (Nov 5 2026): a small JSON of overrides on the primary template, per metal. The glass serves it at /eye/skin.json (from the metal's untracked
// face/local/eye-skin.json) and saves it at POST /eye/skin; no skin is the template, and the template renders exactly as the eye always has.
//   { "tint":   { "amber": "#rrggbb", "ember": "#rrggbb", "silver": "#rrggbb" },     the glow and pupil, the heat it runs to, the tree's cool ring
//     "petals": { "on": true, "count": 5, "width": 0.7, "light": 1, "motion": 1 } }   an optional layer of petals of light around the iris
// Every key is optional; a key that is absent keeps the template's. The ranges here are the glass's too (http/eye-skin.mjs): a test pins them equal.
export const TEMPLATE = Object.freeze({
  tint: Object.freeze({ amber: '#e6a14d', ember: '#ff5a1f', silver: '#9ea8b3' }),   // silver is the tree's (0.62, 0.66, 0.70)
  petals: Object.freeze({ on: false, count: 5, width: 0.7, light: 1, motion: 1 }),
});
export const SILVER_BASE = Object.freeze([0.62, 0.66, 0.70]);
export const RANGES = Object.freeze({ count: [3, 12, 1], width: [0.2, 0.95], light: [0, 2], motion: [0, 2] });
const HEX = /^#[0-9a-fA-F]{6}$/;

/** A skin as the eye wears it: only known keys, clamped, bad values dropped (never thrown on). Returns { tint?, petals? } holding only what the skin sets. */
export function normalize(skin) {
  const out = {};
  if (!skin || typeof skin !== 'object' || Array.isArray(skin)) return out;
  const t = skin.tint;
  if (t && typeof t === 'object' && !Array.isArray(t)) {
    const tint = {};
    for (const k of Object.keys(TEMPLATE.tint)) if (typeof t[k] === 'string' && HEX.test(t[k])) tint[k] = t[k].toLowerCase();
    if (Object.keys(tint).length) out.tint = tint;
  }
  const p = skin.petals;
  if (p && typeof p === 'object' && !Array.isArray(p)) {
    const petals = {};
    if (typeof p.on === 'boolean') petals.on = p.on;
    for (const k of Object.keys(RANGES)) {
      const v = p[k];
      if (typeof v !== 'number' || !Number.isFinite(v)) continue;
      const [lo, hi] = RANGES[k];
      petals[k] = Math.min(hi, Math.max(lo, k === 'count' ? Math.round(v) : v));
    }
    if (Object.keys(petals).length) out.petals = petals;
  }
  return out;
}

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

/** What the eye's uniforms take for a skin. No skin (null, {}, junk) gives `tint: null` and `petalLight: 0`: nothing is touched, which is today's render. */
export function params(skin) {
  const s = normalize(skin), tint = s.tint ?? null, pt = { ...TEMPLATE.petals, ...(s.petals ?? {}) };
  return {
    tint: tint && {
      ...(tint.amber ? { amber: rgb(tint.amber) } : {}),
      ...(tint.ember ? { ember: rgb(tint.ember) } : {}),
      ...(tint.silver ? { silverTint: rgb(tint.silver).map((c, i) => c / SILVER_BASE[i]) } : {}),   // the tree's silver is multiplied by this
    },
    petalLight: pt.on ? pt.light : 0, petals: pt.count, petalWidth: pt.width, petalMotion: pt.motion,
  };
}

// Page one's ground (the new glass's tuner, briefs/mock/page-one.html, Rick's "the slate blue to amber gradient we see in the tree"): the orb's slate
// top to warm bottom, one amber pool low, and a 24px grid of amber dots. The eye's background mode draws it, so the eye sits on the page's own ground.
export const PAGE_ONE = Object.freeze({ top: '#1b1f23', bottom: '#261f19', amber: '#db8c3d', pool: 0.26, dots: 0.135, grid: 24 });

/** The ground as the eye's shader takes it: colours as 0..1, the pool as the mock's CSS ellipse (centre and radii as fractions of the
 *  viewport's height, x centre as a fraction of its width) with its alpha stops at 0, 25, 50, 75 and 100% of the way out. */
export function ground(p = PAGE_ONE) {
  return { top: rgb(p.top), bottom: rgb(p.bottom), amber: rgb(p.amber), pool: p.pool, dots: p.dots, grid: p.grid,
    poolAt: [0.5, 0.77], poolR: [1.6, 0.63], poolStops: [1, 0.67, 0.2, 0.027, 0] };
}
