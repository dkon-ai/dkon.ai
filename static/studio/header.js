/* header.js (crew A): the header's behaviour. Classic, deferred, no dependencies, no paths.
   - lights the tab whose data-to is the section the reader is in: the stage's studio:section, else <html data-section>;
   - while the stage is on (<html data-stage="on">), a tab's click is the stage's to move: it is prevented and sent as studio:goto;
   - keeps --head-h on :root: the bar, and the phone band while it shows;
   - the phone band (header.css, 943 px down): hidden on a scroll down, back on a scroll up, always shown at the top. The scroll is the window's,
     or on the landing the current slide's own (stage.js's studio:scroll). */
(() => {
  const head = document.getElementById('head')
  if (!head) return
  const root = document.documentElement
  const tabs = [...head.querySelectorAll('a[data-to]')]
  const band = head.querySelector('.ow-tabs')
  const phone = matchMedia('(max-width: 943px)')

  /* ---- the lit tab ---- */
  const KEYS = ['home', 'principles', 'properties', 'history', 'about']
  function light(key) {
    for (const t of tabs) {
      const on = t.dataset.to === key
      t.classList.toggle('on', on)
      if (on) t.setAttribute('aria-current', 'location'); else t.removeAttribute('aria-current')
    }
  }
  document.addEventListener('studio:section', (e) => { if (KEYS.includes(e.detail?.key)) light(e.detail.key) })
  // before the stage speaks: an inner page's own section, else on the landing the hash it was opened at, else the top
  const first = root.dataset.section || (root.dataset.page === 'home' ? (KEYS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home') : '')
  if (first) light(first)

  /* ---- the stage's motion ---- */
  head.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-to]')
    if (!a || root.dataset.stage !== 'on') return
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return   // a new tab or window is the browser's
    e.preventDefault()
    document.dispatchEvent(new CustomEvent('studio:goto', { detail: { to: a.dataset.to } }))
  })

  /* ---- --head-h and the phone band ---- */
  let off = false
  function setH() {
    const h = head.offsetHeight + (phone.matches && !off ? band.offsetHeight : 0)
    root.style.setProperty('--head-h', h + 'px')
  }
  function bandOff(v) {
    if (v === off) return
    off = v; head.classList.toggle('band-off', v); setH()
  }
  let lastY = scrollY, ticking = 0
  const STEP = 6   // px of scroll in one direction before the band answers it: a jitter is not a direction
  function moved(y) {
    if (!phone.matches || y <= head.offsetHeight) { bandOff(false); lastY = y; return }
    if (y - lastY > STEP) { bandOff(true); lastY = y } else if (lastY - y > STEP) { bandOff(false); lastY = y }
  }
  addEventListener('scroll', () => {
    if (ticking) return
    ticking = requestAnimationFrame(() => { ticking = 0; moved(scrollY) })
  }, { passive: true })
  document.addEventListener('studio:scroll', (e) => moved(e.detail?.y || 0))
  band.addEventListener('focusin', () => bandOff(false))
  phone.addEventListener('change', () => { if (!phone.matches) bandOff(false); setH() })

  new ResizeObserver(setH).observe(head)
  document.fonts?.ready?.then(setH)
  setH()
})()
