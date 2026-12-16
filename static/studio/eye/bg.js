// The eye as a glass's background (Nov 16 2026, for the glass's page one): ?bg=1 is the eye with no chrome of its own, quiet enough to sit
// behind words, asleep while its page is hidden. Two states the glass asks for: 'up' (heads-up: the eye, alive, the family sees it) and 'down'
// (heads-down: the eye fades away to page one's ground, the slate to amber gradient and its amber dots, and then draws nothing at all).
//   first state:  ?bg=1&state=down   (anything else, or none, is up)
//   after that:   the parent posts { dkon: 'wall', v: 1, t: 'state', state: 'up' | 'down' }   (also, as before: t 'pointer' {x, y}, t 'render' {paused})
//   while DKON speaks: { dkon: 'wall', v: 1, t: 'voice', level } (0..1, steady while a line plays, 0 after it); the eye draws the flare and rays (voice.js)
//   the eye says: { dkon: 'eye', v: 1, t: 'ready' | 'state' | 'lost', state }   to its parent, only on an admitted origin, so a glass can keep its own
//                 gradient up until the eye has drawn, and put it back if the eye loses its GPU
// A message is taken only from the frame's parent, on an origin below or the eye's own. serve.py sends the same list as CSP frame-ancestors, so
// no other page can frame it (bg.test.mjs pins the two copies equal).
// DKON STUDIOS' public copy (crew B, Dec 1 2026): no glass frames this eye, only the landing on its own origin, so the list is empty
// (the glass's private addresses stay off the public site). accepts() still takes the eye's own origin.
export const FRAMERS = Object.freeze([]);
const STATES = new Set(['up', 'down']);

/** The mode and the first state, from location.search. Only bg=1 turns the mode on; a state means nothing outside it. */
export function options(search) {
  const q = new URLSearchParams(search || '');
  const bg = q.get('bg') === '1';
  return { bg, state: bg && q.get('state') === 'down' ? 'down' : 'up' };
}

/** Whether a message from `origin` may move the eye: an admitted glass, or the eye's own origin. */
export const accepts = (origin, self) => typeof origin === 'string' && origin !== '' && origin !== 'null' && (origin === self || FRAMERS.includes(origin));

/** A message from the glass as the eye acts on it, or null. */
export function readMessage(d) {
  if (!d || typeof d !== 'object' || d.dkon !== 'wall') return null;
  if (d.t === 'state') return STATES.has(d.state) ? { t: 'state', state: d.state } : null;
  if (d.t === 'pointer') return Number.isFinite(d.x) && Number.isFinite(d.y) ? { t: 'pointer', x: d.x, y: d.y } : null;   // finite numbers, both
  if (d.t === 'render') return { t: 'render', paused: d.paused === true };
  if (d.t === 'voice') return Number.isFinite(d.level) ? { t: 'voice', level: Math.min(1, Math.max(0, d.level)) } : null;   // DKON's voice level, 0..1 (voice.js)
  return null;
}

/** What the eye does with one `message` event: the message, or null. It comes from the page that frames this one, or this page itself; in the
 *  background only from an origin the glass list admits (so a page that is not an admitted glass can move nothing: not the pointer, the state,
 *  and not the voice's light). ctx: { parent, self (windows), origin (the eye's own), bg } */
export function take(e, { parent, self, origin, bg }) {
  if (!e || !(e.source === parent || e.source === self)) return null;
  if (bg && !accepts(e.origin, origin)) return null;
  return readMessage(e.data);
}

/** The header serve.py sends on every answer. */
export const csp = () => "frame-ancestors 'self' " + FRAMERS.join(' ');

/** Where the eye may tell its parent: the frame's real parent (ancestorOrigins), or failing that (Firefox) the referrer's origin, if admitted; else null. */
export function parentOrigin(ancestors, referrer, self) {
  let o = ancestors && ancestors.length ? ancestors[0] : '';
  if (!o) try { o = new URL(referrer).origin; } catch { o = ''; }
  return accepts(o, self) ? o : null;
}

/** The one animation loop: one handle at most. next() asks for a frame unless one is asked for already; stop() cancels it. A hidden page keeps
 *  its queued callback and runs it when shown, so a loop restarted on every wake without this grew by one chain each hide and show (CR1). */
export function loop(tick, raf = (f) => requestAnimationFrame(f), caf = (i) => cancelAnimationFrame(i)) {
  let id = 0;
  const run = (now) => { id = 0; tick(now); };
  return {
    next() { if (!id) id = raf(run); },
    stop() { if (id) caf(id); id = 0; },
    get scheduled() { return id !== 0; },
  };
}
