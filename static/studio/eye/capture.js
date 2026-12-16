// The capture panel (Rick, Dec 10 2026, 6:08 PM: "I need you to give me a settings panel for the eye, so i can increase the amount of noise and
// words and chart junk stuff, and offset the center of the eye along the x, y of the page so I can get a good screen capture"). ?capture=1 on the
// eye's own page: the view becomes one frame of a preset size, and the panel moves the eye in it, scales it, and sets how much of each thing is
// drawn. Every amount is a multiple of today's (1 is the eye exactly as it is); the panel's numbers are kept in this browser (KEY).
// Save PNG writes the frame at its preset's pixel size; tools/eye-loop.mjs takes the panel's JSON and writes a looping GIF of the same frame.
export const KEY = 'eye-capture';

/** the frames, as [width, height] in pixels: what Save PNG writes */
export const FRAMES = Object.freeze({ '4:1': [2500, 625], '16:9': [1920, 1080], '2.3:1': [1380, 600], '1:1': [1024, 1024] });

export const DEFAULTS = Object.freeze({
  frame: '16:9',
  x: 0.5, y: 0.5,   // the eye's centre, as fractions of the frame's width and height from its top left (0.5, 0.5 is the middle)
  scale: 1,         // the eye's size: its rings, glow, halo and memory graph together
  grid: 1, rings: 1, halo: 1, dots: 1, junk: 1, threads: 1, words: 1, graph: 1, grain: 1,
  spin: 1,          // how fast the memory graph and the rings turn
  paused: false,    // time stands still: nothing moves, the panel still does
});

/** [min, max, step] of every number */
export const RANGES = Object.freeze({
  x: [-0.6, 1.6, 0.005], y: [-0.6, 1.6, 0.005], scale: [0.3, 5, 0.01],
  grid: [0, 5, 0.05], rings: [0, 5, 0.2], halo: [0, 5, 0.05], dots: [0, 5, 0.05], junk: [0, 5, 0.05], threads: [0, 5, 0.05], words: [0, 5, 0.05],
  graph: [0, 1, 0.01], grain: [0, 5, 0.05], spin: [0, 3, 0.01],
});

/** settings as the eye takes them: known keys only, clamped, a frame it knows; anything else is the default (never thrown on) */
export function settings(over) {
  const out = { ...DEFAULTS };
  if (!over || typeof over !== 'object' || Array.isArray(over)) return out;
  if (Object.hasOwn(FRAMES, over.frame)) out.frame = over.frame;
  for (const [k, [lo, hi]] of Object.entries(RANGES)) {
    const v = over[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.min(hi, Math.max(lo, v));
  }
  if (typeof over.paused === 'boolean') out.paused = over.paused;
  return out;
}

/** the labels' type size in a frame `h` pixels tall: what the page's own CSS gives a window that tall, clamp(10px, 0.8vh, 16px) */
export const labelPx = (h) => Math.min(16, Math.max(10, 0.008 * h));
