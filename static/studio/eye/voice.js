// The eye speaks (N3, Nov 30 2026; Rick, 8:51 PM: "when DKON talks, the radial eye pulses with light: a long, thin, horizontal lens flare from the
// center; and light, spectrum-tinted rays shooting out from the ring between the iris and the pupil, driven by the voice's level").
// The glass's face posts the level of DKON's voice (0..1) as { dkon: 'wall', v: 1, t: 'voice', level }; the house measured it from the sound it
// made, so nothing here listens to a speaker. Every number of the look is below, in one place: clay, tuned by Rick's eyes (the panel on ?skin=1
// or ?voice=1 moves them live; they are kept in this browser). No test pins a look value.
export const VOICE = Object.freeze({
  gain: 1.0,          // the level is multiplied by this before anything is drawn
  flareLen: 2.4,      // the flare's reach each way from the centre at full level, in eye units (the bright ring is 1)
  flareThin: 0.010,   // its thickness (half-height) in eye units
  flareLight: 1.0,    // its brightness
  flareHalo: 0.35,    // the soft haze round the thin line, as a fraction of its brightness
  rays: 18,           // how many rays leave the ring between the iris and the pupil
  rayLen: 0.95,       // how far a ray reaches at full level, in eye units, from that ring
  rayWidth: 0.30,     // a ray's width, as a fraction of the gap between rays
  rayLight: 1.0,      // their brightness
  spectrum: 0.8,      // how far the light leaves amber for the colours of a prism (0 amber alone, 1 full spectrum)
  attack: 0.05,       // seconds for the light to rise to a louder level
  release: 0.30,      // seconds for it to fall to a quieter one
  spin: 0.05,         // how fast the rays turn, in turns a minute divided by ten
});
export const RANGES = Object.freeze({
  gain: [0, 3, 0.01], flareLen: [0.2, 4, 0.01], flareThin: [0.002, 0.05, 0.001], flareLight: [0, 3, 0.01], flareHalo: [0, 1.5, 0.01],
  rays: [4, 40, 1], rayLen: [0.1, 3, 0.01], rayWidth: [0.05, 0.9, 0.01], rayLight: [0, 3, 0.01], spectrum: [0, 1, 0.01],
  attack: [0.005, 0.5, 0.005], release: [0.05, 1.5, 0.01], spin: [0, 0.4, 0.005],
});
/** after this long without a level from the glass the eye lets the light go: a face that closed or lost its stream never leaves it lit (s) */
export const STALE_S = 0.6;

/** a look as the eye wears it: known keys only, clamped, bad values dropped (never thrown on). Starts from VOICE */
export function look(over) {
  const out = { ...VOICE };
  if (over && typeof over === 'object') for (const [k, [lo, hi]] of Object.entries(RANGES)) {
    const v = over[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.min(hi, Math.max(lo, k === 'rays' ? Math.round(v) : v));
  }
  return out;
}

/** the level eases toward its target: it rises over `attack` seconds and falls over `release`, so it breathes and does not flicker */
export function ease(level, target, dt, { attack, release }) {
  const tau = target > level ? attack : release;
  return level + (target - level) * (1 - Math.exp(-Math.max(0, dt) / Math.max(1e-3, tau)));
}

/** a level the glass sent, or null: a finite number, held to 0..1 */
export const levelOf = (x) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : null);

/** the demo's source: an envelope { frameMs, levels (0..255) } played from t0 on a loop; `at(ms)` is its level 0..1, eased between frames */
export function envelopeAt(env, ms) {
  const n = env?.levels?.length ?? 0;
  if (!n) return 0;
  const x = (((ms / env.frameMs) % n) + n) % n, i = Math.floor(x), a = env.levels[i] / 255, b = env.levels[(i + 1) % n] / 255;
  return a + (b - a) * (x - i);
}

/** a speech-like envelope with no recording behind it: syllables of 120 to 220 ms, words of a few, a breath between phrases. Seeded, so it repeats */
export function syntheticSpeech(seconds = 12, frameMs = 20, seed = 7) {
  let s = seed >>> 0;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const levels = [], n = Math.round((seconds * 1000) / frameMs);
  let i = 0;
  while (i < n) {
    const words = 3 + Math.floor(rnd() * 5);
    for (let w = 0; w < words && i < n; w++) {
      const syl = 1 + Math.floor(rnd() * 3), loud = 0.45 + rnd() * 0.55;
      for (let k = 0; k < syl; k++) {
        const len = Math.round((110 + rnd() * 110) / frameMs), peak = loud * (0.6 + rnd() * 0.4);
        for (let j = 0; j < len && i < n; j++, i++) levels.push(Math.round(255 * peak * Math.sin(Math.PI * ((j + 0.5) / len)) ** 0.8));
      }
      for (let j = 0, gap = Math.round((30 + rnd() * 50) / frameMs); j < gap && i < n; j++, i++) levels.push(0);
    }
    for (let j = 0, gap = Math.round((350 + rnd() * 500) / frameMs); j < gap && i < n; j++, i++) levels.push(0);
  }
  return { frameMs, levels };
}
