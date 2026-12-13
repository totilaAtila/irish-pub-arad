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
  // Comutator variantă: v1 (închisă, verde/auriu) ↔ v2 (deschisă, portocaliu). Alegerea se ține minte în localStorage.
  // v3 (schița după designul Stitch) are propriul comutator de temă deschisă/închisă.
  if (nav && !location.pathname.startsWith('/v3')) {
    const cur = location.pathname.startsWith('/v2') ? 'v2' : 'v1', other = cur === 'v1' ? 'v2' : 'v1'
    const sun = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
    const moon = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>'
    const vt = document.createElement('a')
    vt.className = 'vt'; vt.href = '/' + other + '/'
    const label = cur === 'v1' ? 'Varianta deschisă' : 'Varianta închisă'
    vt.setAttribute('aria-label', label); vt.title = label
    vt.innerHTML = (cur === 'v1' ? sun : moon) + '<span class="vtl">' + label + '</span>'
    const st = document.createElement('style')
    st.textContent = '.vt{flex:none;min-width:44px;height:44px;border-radius:10px;display:flex;align-items:center;justify-content:center;gap:8px;font-weight:600;font-size:15px;color:inherit;text-decoration:none;transition:background .2s}.vt:hover{background:color-mix(in srgb,currentColor 12%,transparent)}.vt:focus-visible{outline:3px solid currentColor;outline-offset:2px}.vt+.burger{margin-left:0!important}.vtl{display:none}@media(min-width:1000px){.vt{padding:0 12px 0 10px}.vtl{display:inline}}@media(max-width:760px){.vt{margin-left:auto}}.quick .vtq{display:flex;align-items:center;gap:10px}'
    document.head.appendChild(st)
    const w = nav.querySelector('.w'), burger = w.querySelector('.burger')
    w.insertBefore(vt, burger || null)
    // și în meniul rapid de pe telefon, cu text
    const panelQ = nav.querySelector('.quick')
    let vtq = null
    if (panelQ) {
      vtq = document.createElement('a'); vtq.className = 'vtq'; vtq.href = vt.href
      vtq.innerHTML = (cur === 'v1' ? sun : moon) + label
      panelQ.insertBefore(vtq, panelQ.lastElementChild)
    }
    try { localStorage.setItem('pubVariant', cur) } catch {}
    const go = (e) => {
      e.preventDefault()
      try { localStorage.setItem('pubVariant', other) } catch {}
      // rămâi la aceeași secțiune în varianta cealaltă
      let id = ''
      if (scrollY > 200) document.querySelectorAll('section[id]').forEach((s) => { if (s.getBoundingClientRect().top <= innerHeight * 0.35) id = s.id })
      location.href = vt.href + (id ? '#' + id : '')
    }
    vt.addEventListener('click', go)
    if (vtq) vtq.addEventListener('click', go)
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

  // Galeria „Pe masă la noi”: carusel (automat + glisare/săgeți) și mărire la atingere (lightbox).
  const gal = document.getElementById('gal')
  const imgs = gal ? [...gal.querySelectorAll('img')] : []
  if (imgs.length) {
    const css = document.createElement('style')
    css.textContent = `
.gal{scrollbar-width:none;scroll-behavior:smooth}.gal::-webkit-scrollbar{display:none}
.gal img{cursor:zoom-in}
.carousel{position:relative}
.cbtn{position:absolute;top:50%;transform:translateY(-60%);width:44px;height:44px;border-radius:50%;border:0;background:#fffffff0;color:#111;box-shadow:0 2px 10px #0003;display:grid;place-items:center;cursor:pointer;z-index:2}
.cbtn.prev{left:8px}.cbtn.next{right:8px}
.cdots{display:flex;justify-content:center;gap:0;margin-top:4px}
.cdots button{min-width:24px;height:24px;padding:0 4px;border:0;background:none;color:inherit;cursor:pointer;display:grid;place-items:center}
.cdots button::before{content:"";display:block;width:8px;height:8px;border-radius:99px;background:currentColor;opacity:.25;transition:width .25s,opacity .25s}
.cdots button[aria-current=true]::before{width:22px;opacity:.85}
.lb{position:fixed;inset:0;z-index:1000;background:#000;display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .25s}
.lb.on{opacity:1}
.lb img{max-width:100vw;max-height:100vh;max-height:100dvh;width:auto;height:auto;object-fit:contain;transform:scale(.92);transition:transform .3s cubic-bezier(.2,.8,.2,1);touch-action:pinch-zoom}
.lb.on img{transform:none}
.lb .cbtn{top:50%;transform:translateY(-50%);background:#ffffffd9}
.lb .lbx{position:absolute;top:max(12px,env(safe-area-inset-top));right:12px;width:44px;height:44px;border-radius:50%;border:0;background:#ffffffd9;color:#111;font-size:22px;cursor:pointer}
.lb .lbn{position:absolute;bottom:max(14px,env(safe-area-inset-bottom));left:0;right:0;text-align:center;color:#fff;font-size:14px;opacity:.8}
@media (prefers-reduced-motion:reduce){.gal{scroll-behavior:auto}.lb,.lb img{transition:none}}`
    document.head.appendChild(css)
    const arrow = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
    const L = arrow('M15 18l-6-6 6-6'), R = arrow('M9 18l6-6-6-6')
    imgs.forEach((im, k) => { if (!im.alt) im.alt = `Fotografie ${k + 1} din ${imgs.length}` })
    const wrap = document.createElement('div'); wrap.className = 'carousel'
    gal.parentNode.insertBefore(wrap, gal); wrap.appendChild(gal)
    gal.setAttribute('aria-roledescription', 'carusel'); gal.setAttribute('aria-label', 'Pe masă la noi')
    const mk = (cls, label, html) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'cbtn ' + cls; b.setAttribute('aria-label', label); b.innerHTML = html; return b }
    const prev = mk('prev', 'Poza anterioară', L), next = mk('next', 'Poza următoare', R)
    wrap.append(prev, next)
    const dots = document.createElement('div'); dots.className = 'cdots'
    dots.innerHTML = imgs.map((_, k) => `<button type="button" aria-label="Poza ${k + 1}"></button>`).join('')
    wrap.after(dots)
    const cur = () => { const x = gal.scrollLeft + 2; let n = 0; imgs.forEach((im, k) => { if (im.offsetLeft - gal.offsetLeft <= x) n = k }); return gal.scrollLeft + gal.clientWidth >= gal.scrollWidth - 4 ? imgs.length - 1 : n }
    const go = (n) => { n = (n + imgs.length) % imgs.length; gal.scrollTo({ left: imgs[n].offsetLeft - gal.offsetLeft }) }
    const mark = () => { const c = cur(); [...dots.children].forEach((b, k) => b.setAttribute('aria-current', String(k === c))) }
    let t; gal.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(mark, 80) }, { passive: true }); mark()
    prev.onclick = () => { go(cur() - 1); pause() }; next.onclick = () => { go(cur() + 1); pause() }
    ;[...dots.children].forEach((b, k) => b.onclick = () => { go(k); pause() })
    // derulare automată: la 4 s; se oprește 10 s după ce omul atinge caruselul și cât timp nu e pe ecran
    const still = matchMedia('(prefers-reduced-motion:reduce)').matches
    let visible = false, hold = 0, open = false
    const pause = () => { hold = Date.now() + 10000 }
    ;['pointerdown', 'wheel', 'touchstart', 'focusin'].forEach((e) => gal.addEventListener(e, pause, { passive: true }))
    wrap.addEventListener('mouseenter', () => { hold = Infinity }); wrap.addEventListener('mouseleave', () => { hold = 0 })
    new IntersectionObserver(([e]) => { visible = e.isIntersecting }, { threshold: 0.5 }).observe(gal)
    if (!still) setInterval(() => { if (visible && !open && !document.hidden && Date.now() > hold) go(cur() + 1) }, 4000)

    // mărire (lightbox)
    let lb = null, idx = 0
    const show = (n) => { idx = (n + imgs.length) % imgs.length; const im = lb.querySelector('img'); im.src = imgs[idx].currentSrc || imgs[idx].src; im.alt = imgs[idx].alt; lb.querySelector('.lbn').textContent = `${idx + 1} / ${imgs.length}` }
    const close = () => { if (!lb) return; const el = lb; lb = null; open = false; el.classList.remove('on'); document.documentElement.style.overflow = ''; setTimeout(() => el.remove(), 250); imgs[idx].focus?.() }
    const openAt = (n) => {
      open = true
      lb = document.createElement('div'); lb.className = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Fotografie mărită')
      lb.innerHTML = `<img alt=""><button type="button" class="lbx" aria-label="Închide">✕</button><div class="lbn"></div>`
      const p = mk('prev', 'Poza anterioară', L), q = mk('next', 'Poza următoare', R); lb.append(p, q)
      document.body.appendChild(lb); document.documentElement.style.overflow = 'hidden'
      show(n); requestAnimationFrame(() => lb && lb.classList.add('on'))
      p.onclick = (e) => { e.stopPropagation(); show(idx - 1) }; q.onclick = (e) => { e.stopPropagation(); show(idx + 1) }
      lb.querySelector('.lbx').onclick = close
      lb.addEventListener('click', (e) => { if (e.target === lb) close() })
      let sx = null
      lb.addEventListener('touchstart', (e) => { sx = e.touches.length === 1 ? e.touches[0].clientX : null }, { passive: true })
      lb.addEventListener('touchend', (e) => { if (sx == null || (window.visualViewport && visualViewport.scale > 1.01)) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1)); sx = null })
      lb.querySelector('.lbx').focus()
    }
    imgs.forEach((im, k) => { im.tabIndex = 0; im.setAttribute('role', 'button'); im.addEventListener('click', () => openAt(k)); im.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAt(k) } }) })
    document.addEventListener('keydown', (e) => { if (!lb) return; if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') show(idx + 1); else if (e.key === 'ArrowLeft') show(idx - 1) })
  }

  // Animații discrete la derulare: blocurile de sub ecran apar ușor (fade + 14px în sus). Doar CSS + IntersectionObserver.
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches && 'IntersectionObserver' in window) {
    const st = document.createElement('style')
    st.textContent = '.rv{opacity:0;transform:translateY(14px);transition:opacity .6s ease,transform .6s cubic-bezier(.2,.8,.2,1)}.rv.in{opacity:1;transform:none}'
    document.head.appendChild(st)
    const els = [...document.querySelectorAll('section > .w > *:not(.tabs):not(.grid):not(.cdots), .evs > *, footer > .w')]
      .filter((el) => el.getBoundingClientRect().top > innerHeight)
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }), { rootMargin: '0px 0px -8% 0px' })
    els.forEach((el, k) => { el.classList.add('rv'); el.style.transitionDelay = (k % 3) * 60 + 'ms'; io.observe(el) })
    // pub.js înlocuiește unele blocuri (ex. formularul de rezervare) cu clone: le urmărim și pe cele noi, altfel rămân invizibile.
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
      if (n.nodeType !== 1) return
      ;[n, ...n.querySelectorAll('.rv')].forEach((el) => { if (el.classList?.contains('rv') && !el.classList.contains('in')) io.observe(el) })
    }))).observe(document.body, { childList: true, subtree: true })
    // plasă de siguranță: nimic nu rămâne ascuns mai mult de 2,5 s după ce ajunge pe ecran
    addEventListener('scroll', () => { document.querySelectorAll('.rv:not(.in)').forEach((el) => { if (el.getBoundingClientRect().top < innerHeight) setTimeout(() => el.classList.add('in'), 2500) }) }, { passive: true })
  }
})()
