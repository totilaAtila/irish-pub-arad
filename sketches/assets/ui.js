// Meniu rapid (hamburger) în bara de sus pe telefon + buton „sus” — comun pentru ambele design-uri.
(() => {
  const nav = document.querySelector('nav'), links = nav && nav.querySelector('.links')
  if (nav && links) {
    const btn = document.createElement('button')
    btn.className = 'burger'; btn.type = 'button'
    btn.setAttribute('aria-label', 'Meniu'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'quick')
    btn.innerHTML = '<span></span><span></span><span></span>'
    nav.querySelector('.w').appendChild(btn)
    const panel = document.createElement('div')
    panel.className = 'quick'; panel.id = 'quick'; panel.hidden = true
    panel.innerHTML = links.innerHTML + '<a href="tel:+40728247474">Sună: 0728 247 474</a>'
    nav.appendChild(panel)
    const set = (open) => { panel.hidden = !open; btn.setAttribute('aria-expanded', String(open)); btn.classList.toggle('on', open) }
    btn.addEventListener('click', () => set(panel.hidden))
    panel.addEventListener('click', (e) => { if (e.target.closest('a')) set(false) })
    document.addEventListener('click', (e) => { if (!panel.hidden && !nav.contains(e.target)) set(false) })
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { set(false); btn.focus() } })
    matchMedia('(min-width:761px)').addEventListener('change', () => set(false))
  }
  const top = document.createElement('button')
  top.className = 'totop'; top.type = 'button'; top.setAttribute('aria-label', 'Înapoi sus')
  top.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>'
  document.body.appendChild(top)
  top.addEventListener('click', () => window.scrollTo({ top: 0 }))
  const onScroll = () => top.classList.toggle('show', window.scrollY > 600)
  addEventListener('scroll', onScroll, { passive: true }); onScroll()
  // Intrare ascunsă în admin: 4 atingeri rapide pe numele pubului (sus sau în subsol).
  const names = [document.querySelector('nav .w > b'), ...[...document.querySelectorAll('footer div')].filter((d) => /PUBlic House/.test(d.textContent) && !d.querySelector('div'))]
  let taps = 0, last = 0
  names.filter(Boolean).forEach((el) => {
    el.style.touchAction = 'manipulation'; el.style.userSelect = 'none'; el.style.webkitUserSelect = 'none'
    el.addEventListener('click', () => {
      const now = Date.now(); taps = now - last < 600 ? taps + 1 : 1; last = now
      if (taps >= 4) { taps = 0; location.href = '/admin/' }
    })
  })
})()
