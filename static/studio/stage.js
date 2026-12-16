// DKON STUDIOS, the landing (crew G, Dec 1 2026; crew H, the framework's five, Dec 1 2026): five slides side by side over the eye, one viewport
// each: home, principles, properties, history, about. One move goes one slide; a slide's words come in once it arrives, in reading order. The
// eye (sketch A's) stays fixed and central behind every slide. Ways to move: the header's tabs (studio:goto), the slide indicator, the arrow
// keys, the wheel or trackpad (one gesture, one slide), a swipe, home's scroll cue, and the hash (#home, #principles, #properties, #history,
// #about). It speaks the contract's two events:
// studio:goto in, studio:section out; and studio:scroll out (the current slide's own scroll, for the phone band). Paths are relative to this file.
const { gsap } = window;
gsap.ticker.lagSmoothing(0);   // a slow frame never stretches a move: a slide always lands, and its words always finish, on time

const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEYS = ['home', 'principles', 'properties', 'history', 'about'];
const $ = (s, r = document) => r.querySelector(s);
const track = $('.track');
const slides = KEYS.map((k) => $(`.slide[data-slide="${k}"]`));
const dots = [...document.querySelectorAll('.dots .dot')];
const steps = [...document.querySelectorAll('.dots [data-step]')];

// the numbers that make it feel the way it does (each is in the report)
const MOVE = 0.8;           // s, one slide's travel
const MOVE_MAX = 1.15;      // s, the longest travel (home to about)
const WORDS_AT = 0.6;       // the share of a travel after which the arriving slide's words begin
const WORD_IN = 0.55;       // s, one line of words coming in
const WORD_GAP = 0.055;     // s, between one and the next, in reading order
const WORD_RISE = 16;       // px each comes up from
const WHEEL_STEP = 24;      // px of wheel in one gesture before it moves a slide
const WHEEL_QUIET = 180;    // ms without a wheel event that ends a gesture, if the next one is no weaker (a glide only weakens)
const WHEEL_LONG = 600;     // ms without a wheel event that always ends a gesture
const WHEEL_COOL = 650;     // ms after a move before any wheel may move again
const SWIPE_SHARE = 0.18;   // a drag past this share of the width moves a slide
const SWIPE_FLICK = 0.35;   // px/ms: a shorter drag this fast moves one too (past 30 px)
const SWIPE_END = 60;       // px of vertical swipe at a slide's end that moves to its neighbour

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const setVh = () => root.style.setProperty('--vh', `${window.innerHeight}px`);
setVh();

// ---- the eye: sketch A's, in its own frame behind the slides. It takes the pointer from here; it pauses on a hidden tab, and under reduced
// motion after its first frame. It is started after the first slide's words have landed: words first, motion after.
const eye = $('iframe.eye');
const tellEye = (m) => { try { eye?.contentWindow?.postMessage({ dkon: 'wall', v: 1, ...m }, location.origin); } catch { /* not ready */ } };
const EYE_CY = 0.5;   // the eye's centre this far down the window (the eye's own ?cy=): central, behind every slide
const startEye = () => { if (eye && !eye.src) eye.src = `${eye.dataset.src}&cy=${EYE_CY}`; };
function point(cx, cy) {
  const x = Math.max(-1.6, Math.min(1.6, (cx / window.innerWidth) * 2 - 1));
  const y = Math.max(-1.6, Math.min(1.6, (EYE_CY - cy / window.innerHeight) * 2));
  tellEye({ t: 'pointer', x, y });
}
addEventListener('pointermove', (e) => point(e.clientX, e.clientY), { passive: true });
addEventListener('pointerdown', (e) => point(e.clientX, e.clientY), { passive: true });
let eyeDrawn = false, eyePaused = null;
function applyEye() {
  const pause = document.hidden || (reduce && eyeDrawn);
  if (pause !== eyePaused) { eyePaused = pause; tellEye({ t: 'render', paused: pause }); }
  root.dataset.eye = pause ? 'paused' : 'live';
}
addEventListener('message', (e) => {
  if (e.source !== eye?.contentWindow || e.origin !== location.origin || e.data?.dkon !== 'eye') return;
  if (e.data.t === 'ready') { eyeDrawn = true; eyePaused = null; applyEye(); }
});
eye?.addEventListener('load', () => { eyePaused = null; applyEye(); });
document.addEventListener('visibilitychange', applyEye);

// ---- the words: one way in for every slide. Once a slide arrives its words (.in) come up and in, one after the next in reading order
// (the head's kicker and title, then the body; on home the left, then the right). History's line draws itself under its moments meanwhile.
const wordTweens = new Map();
function hideWords(s) {
  wordTweens.get(s)?.kill(); wordTweens.delete(s);
  s.classList.remove('shown');
  gsap.set(s.querySelectorAll('.in, .timeline'), { clearProps: 'all' });
}
function showWords(s, { first = false } = {}) {
  wordTweens.get(s)?.kill();
  s.classList.add('shown');
  if (reduce) return null;
  const slow = first ? 1.4 : 1;   // the first load is the room fading up: a little slower
  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  const words = s.querySelectorAll('.in');
  if (words.length) tl.fromTo(words, { autoAlpha: 0, y: WORD_RISE }, { autoAlpha: 1, y: 0, duration: WORD_IN * slow, stagger: WORD_GAP * slow, clearProps: 'transform,opacity,visibility' }, 0);
  const line = s.querySelector('.timeline');
  if (line) tl.fromTo(line, { '--tl': 0 }, { '--tl': 1, duration: 1.1, ease: 'power2.inOut' }, 0.1);
  wordTweens.set(s, tl);
  return tl;
}

// ---- where you are: the indicator, the header's tab (studio:section), the hash, the cards' clips, what can take focus
let at = -1, travel = null;
const keyOf = (h) => (h === '' || h === 'top' ? 'home' : KEYS.includes(h) ? h : null);
function mark(i, { quiet }) {
  const key = KEYS[i];
  slides.forEach((s, n) => { s.inert = n !== i; });
  dots.forEach((d, n) => d.setAttribute('aria-current', n === i ? 'true' : 'false'));
  steps.forEach((b) => { b.disabled = (b.dataset.step < 0 && i === 0) || (b.dataset.step > 0 && i === KEYS.length - 1); });
  root.classList.toggle('cards-on', key === 'properties');
  const clipsOn = key === 'properties' && !matchMedia('(prefers-reduced-motion: reduce)').matches;   // a card's clip plays only while its slide is up
  document.querySelectorAll('.card video').forEach((v) => { if (clipsOn) v.play().catch(() => {}); else v.pause(); });
  root.dataset.slide = key;
  if (!quiet) history.replaceState(null, '', `#${key}`);
  document.dispatchEvent(new CustomEvent('studio:section', { detail: { key } }));
  document.dispatchEvent(new CustomEvent('studio:scroll', { detail: { y: slides[i].scrollTop } }));
}
// go to slide i. instant: no travel (a load, reduced motion).
function go(i, { instant = false, quiet = false, first = false } = {}) {
  i = Math.max(0, Math.min(KEYS.length - 1, i));
  travel?.kill(); travel = null;
  const x = -100 / KEYS.length * i;
  if (i === at) {   // the same slide: settle back where it belongs (a swipe too short)
    if (reduce) gsap.set(track, { xPercent: x }); else travel = gsap.to(track, { xPercent: x, duration: 0.45, ease: 'power3.out' });
    return;
  }
  const from = at;
  at = i;
  const s = slides[i];
  hideWords(s);
  s.scrollTop = 0;
  mark(i, { quiet });
  const done = () => {
    slides.forEach((o, n) => { if (n !== at) hideWords(o); });
  };
  if (instant || reduce) {
    gsap.set(track, { xPercent: x });
    const words = showWords(s, { first });
    done();
    return words;
  }
  const duration = Math.min(MOVE_MAX, MOVE + 0.12 * (Math.abs(i - from) - 1));
  travel = gsap.timeline({ onComplete: () => { travel = null; done(); } })
    .to(track, { xPercent: x, duration, ease: 'power3.inOut' }, 0)
    .add(() => showWords(s), duration * WORDS_AT);
  return null;
}
const goKey = (key, o) => { const k = keyOf(key); if (k) go(KEYS.indexOf(k), o); };

// ---- the ways to move ----
// the header's tabs and home (header.js sends studio:goto while <html data-stage="on">), and the page's own links (the scroll cue)
document.addEventListener('studio:goto', (e) => goKey(e.detail?.to));
root.dataset.stage = 'on';
$('#page').addEventListener('click', (e) => {
  const a = e.target.closest('a[data-to]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  goKey(a.dataset.to);
});
// the indicator
dots.forEach((d) => d.addEventListener('click', () => goKey(d.dataset.go)));
steps.forEach((b) => b.addEventListener('click', () => go(at + Number(b.dataset.step))));
// the arrow keys (not while typing, not a held key's repeats)
addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (!d) return;
  e.preventDefault();
  go(at + d);
});
// the hash: a link, the back of a typed URL
addEventListener('hashchange', () => goKey(location.hash.slice(1)));

// can this slide still scroll its own way (dir 1 down, -1 up)?
const canScroll = (s, dir) => (dir > 0 ? s.scrollTop + s.clientHeight < s.scrollHeight - 1 : s.scrollTop > 0);

// the wheel and the trackpad: one gesture moves one slide. A gesture is a run of wheel events; it ends after a gap of WHEEL_QUIET, unless what
// comes after the gap is smaller than what came before it (a trackpad's glide only decays; a new push starts strong), and always after
// WHEEL_LONG. So a flick and its whole glide are one gesture. A vertical gesture that begins with the slide able to scroll that way scrolls the
// slide, all of it; only a gesture that starts at the slide's end moves to the next.
let wheelT = -Infinity, wheelLast = 0, wheelAcc = 0, wheelSpent = false, wheelInside = false, coolUntil = 0;
addEventListener('wheel', (e) => {
  if (e.ctrlKey) return;   // a pinch is the browser's zoom
  const now = e.timeStamp;   // when the system made the event, not when a busy page got to it
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
  const dx = e.deltaX * unit, dy = e.deltaY * unit;
  const horiz = Math.abs(dx) > Math.abs(dy), size = Math.max(Math.abs(dx), Math.abs(dy));
  const gap = now - wheelT;
  if (gap > WHEEL_LONG || (gap > WHEEL_QUIET && size >= wheelLast)) { wheelAcc = 0; wheelSpent = false; wheelInside = !horiz && canScroll(slides[at], Math.sign(dy)); }
  wheelT = now; wheelLast = size;
  if (wheelInside && !horiz) return;   // the slide's own scroll, to its end
  e.preventDefault();
  if (wheelSpent || wheelInside || now < coolUntil) return;
  wheelAcc += horiz ? dx : dy;
  if (Math.abs(wheelAcc) < WHEEL_STEP) return;
  wheelSpent = true; coolUntil = now + WHEEL_COOL;
  go(at + Math.sign(wheelAcc));
}, { passive: false });

// the swipe: sideways, the track follows the finger and lets go to a slide; up or down, a slide moves only when the swipe began at its end
const deck = $('#page');
let touch = null;
deck.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1) { touch = null; return; }
  const t = e.touches[0], s = slides[at];
  touch = { x: t.clientX, y: t.clientY, t: performance.now(), axis: null, top: !canScroll(s, -1), end: !canScroll(s, 1), x0: gsap.getProperty(track, 'xPercent') };
}, { passive: true });
deck.addEventListener('touchmove', (e) => {
  if (!touch || e.touches.length !== 1) return;
  const t = e.touches[0], dx = t.clientX - touch.x, dy = t.clientY - touch.y;
  if (!touch.axis && Math.hypot(dx, dy) > 10) touch.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
  if (touch.axis !== 'x') return;
  e.preventDefault();
  travel?.kill(); travel = null;
  const edge = (at === 0 && dx > 0) || (at === KEYS.length - 1 && dx < 0);   // nothing beyond the ends: the track gives a little and comes back
  gsap.set(track, { xPercent: touch.x0 + (dx / window.innerWidth) * (100 / KEYS.length) * (edge ? 0.3 : 1) });
}, { passive: false });
deck.addEventListener('touchend', (e) => {
  if (!touch) return;
  const t = e.changedTouches[0], dx = t.clientX - touch.x, dy = t.clientY - touch.y, v = Math.abs(dx) / Math.max(1, performance.now() - touch.t);
  const { axis, top, end } = touch;
  touch = null;
  if (axis === 'x') {
    const far = Math.abs(dx) > window.innerWidth * SWIPE_SHARE || (Math.abs(dx) > 30 && v > SWIPE_FLICK);
    go(far ? at - Math.sign(dx) : at);
  } else if (axis === 'y') {
    if (dy < -SWIPE_END && end && !canScroll(slides[at], 1)) go(at + 1);
    else if (dy > SWIPE_END && top && !canScroll(slides[at], -1)) go(at - 1);
  }
}, { passive: true });
deck.addEventListener('touchcancel', () => { if (touch?.axis === 'x') go(at); touch = null; }, { passive: true });

// the current slide's own scroll, for the header's phone band (hide on the way down, back on the way up)
slides.forEach((s, n) => s.addEventListener('scroll', () => {
  if (n === at) document.dispatchEvent(new CustomEvent('studio:scroll', { detail: { y: s.scrollTop } }));
}, { passive: true }));

// ---- size: the slides follow the window; a phone's toolbar sliding is not worth a jump ----
addEventListener('resize', setVh);

// ---- the first slide: from the hash, at once; its words come in, then the eye starts ----
window.scrollTo(0, 0);
const startKey = keyOf(location.hash.slice(1)) || 'home';
const intro = go(KEYS.indexOf(startKey), { instant: true, quiet: true, first: startKey === 'home' });
if (intro) {
  intro.eventCallback('onComplete', startEye);
  setTimeout(() => { if (intro.progress() < 1) intro.progress(1); startEye(); }, 3200);   // a starved main thread never leaves the words half risen
} else startEye();
applyEye();

window.__stage = { go, goKey, KEYS, get at() { return at; }, get moving() { return !!travel; }, get eye() { return { paused: eyePaused, drawn: eyeDrawn, opacity: eye?.style.opacity, src: eye?.src }; } };   // for the headless eyes
