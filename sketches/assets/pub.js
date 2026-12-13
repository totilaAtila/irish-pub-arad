// Irish Pub Arad — date live pentru site-ul public (orice design).
// Încarcă meniul, programul și zilele închise din Supabase și trimite rezervările la /api/reserve.
// Se bazează doar pe id-urile din pagină: #tabs, #evs, #grid, #hours, #dot, #openTxt, #f (fd, ft, fp, fz, fn, fph, fe, fm, ok).
(() => {
  const C = window.PUB_CONFIG
  if (!C) return
  const $ = (id) => document.getElementById(id)
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const pad = (n) => String(n).padStart(2, '0')
  const toMin = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0) }
  const hhmm = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`
  const show = (t) => (t === '24:00' ? '00:00' : t)
  const AL = { gluten: 'Gluten', crustacee: 'Crustacee', oua: 'Ou', peste: 'Pește', arahide: 'Arahide', soia: 'Soia', lactoza: 'Lactoză', nuci: 'Nuci', telina: 'Țelină', mustar: 'Muștar', susan: 'Susan', sulfiti: 'Sulfiți', lupin: 'Lupin', moluste: 'Moluște' }
  const DAYS = ['Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă', 'Duminică'] // index 0 = luni

  // Ora din Arad, indiferent de fusul orar al vizitatorului
  function nowLocal() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(new Date()).map((x) => [x.type, x.value]))
    return { date: `${p.year}-${p.month}-${p.day}`, min: (Number(p.hour) % 24) * 60 + Number(p.minute) }
  }
  const wd = (date) => new Date(date + 'T12:00:00Z').getUTCDay()
  const addDays = (date, n) => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }

  async function get(path) {
    const r = await fetch(`${C.supabaseUrl}/rest/v1/${path}`, { headers: { apikey: C.supabaseKey } })
    if (!r.ok) throw new Error(path + ' ' + r.status)
    return r.json()
  }

  let S = null, CLOSED = []

  // ── Meniu ──────────────────────────────────────────────────────────────
  function renderMenu(cats, items) {
    let tabs = $('tabs'), grid = $('grid')
    if (!tabs || !grid || !cats.length) return
    const fresh = tabs.cloneNode(false) // fără handler-ele vechi ale schiței
    tabs.replaceWith(fresh); tabs = fresh
    const today = nowLocal().date
    const byCat = cats.map((c) => ({ ...c, items: items.filter((i) => i.category_id === c.id) })).filter((c) => c.items.length)
    let cur = byCat[0]?.id
    tabs.innerHTML = byCat.map((c) => `<button class="tab" role="tab" aria-selected="${c.id === cur}" data-c="${c.id}">${esc(c.name)}</button>`).join('')
    // Format UE (Reg. 1169/2011): la 100 g/ml (obligatoriu) + pe porție (permis în plus), dacă gramajul e de forma „530 g” / „500 ml” / „1 L”.
    const nut = (n, grams) => {
      if (!n) return ''
      const num = (x, d = 1) => Number(x).toLocaleString('ro-RO', { maximumFractionDigits: d })
      const has = (k) => n[k] !== undefined && n[k] !== null && n[k] !== ''
      const m = /^\s*(\d+(?:[.,]\d+)?)\s*(g|gr|ml|l)\b/i.exec(grams || '')
      const u = m && /l/i.test(m[2]) ? 'ml' : 'g'
      const por = m ? Number(m[1].replace(',', '.')) * (m[2].toLowerCase() === 'l' ? 1000 : 1) : 0
      const rows = [
        ['kcal', 'Energie', (x) => `${num(x * 4.184, 0)} kJ`], ['kcal', '', (x) => `${num(x, 0)} kcal`],
        ['fat', 'Grăsimi'], ['sat_fat', 'din care acizi grași saturați', null, 1],
        ['carbs', 'Glucide'], ['sugar', 'din care zaharuri', null, 1],
        ['protein', 'Proteine'], ['salt', 'Sare'],
      ].filter(([k]) => has(k))
      if (!rows.length) return ''
      const cell = (x, f) => (f ? f(x) : `${num(x)} g`)
      const td = 'padding:4px 0 4px 10px;text-align:right;white-space:nowrap'
      const head = por ? `<tr style="font-size:12px;opacity:.8"><td></td><td style="${td}">la 100 ${u}</td><td style="${td}">porția (${num(por, 0)} ${u})</td></tr>` : ''
      const sum = por && has('kcal') ? `Valori nutriționale estimative · porția ≈ ${num(Math.round(n.kcal * por / 1000) * 10, 0)} kcal` : `Valori nutriționale estimative / 100 ${u}`
      return `<details><summary>${sum}</summary>
   <table style="width:100%;border-collapse:collapse;margin-top:6px;font-size:14px">${head}${rows.map(([k, l, f, sub]) => `<tr${l ? ' style="border-top:1px solid rgba(127,127,127,.25)"' : ''}><td style="padding:4px 0${sub ? ';padding-left:14px;opacity:.8' : ''}">${l}</td><td style="${td}">${por ? cell(n[k], f) : `<b>${cell(n[k], f)}</b>`}</td>${por ? `<td style="${td}"><b>${cell(n[k] * por / 100, f)}</b></td>` : ''}</tr>`).join('')}</table>
   <p style="margin:6px 0 0;font-size:12px;opacity:.75">Valori estimative, calculate din rețeta și gramajele obișnuite ale preparatului. Pot varia de la o porție la alta.</p></details>`
    }
    const img = (i) => !i.image ? '' : (i.image.includes('/') ? i.image : `img/${i.image}.jpg`)
    function draw() {
      const c = byCat.find((x) => x.id === cur)
      grid.innerHTML = c.items.map((i) => {
        const off = i.unavailable_on === today
        const price = Number(i.price).toLocaleString('ro-RO', { maximumFractionDigits: 2 })
        return `<article class="item${off ? ' off' : ''}"${off ? ' style="opacity:.55"' : ''}>
   ${img(i) ? `<span class="mph" role="button" tabindex="0" title="Apasă ca să mărești"><img src="${esc(img(i))}" alt="${esc(i.name)}" loading="lazy"></span>` : '<div class="ph">foto în curând</div>'}
   <div><h3>${esc(i.name)}<span>${price} lei</span></h3><p>${esc(i.description)}</p>
   <div class="meta">${i.grams ? `<i>${esc(i.grams)}</i>` : ''}${off ? '<i class="al" style="font-weight:700">Indisponibil azi</i>' : ''}${(i.allergens || []).map((a) => `<i class="al">${esc(AL[a] || a)}</i>`).join('')}</div></div>
   ${nut(i.nutrition, i.grams)}</article>`
      }).join('')
    }
    // poza produsului: întreagă în chenar (fundal estompat din aceeași poză); la apăsare se mărește
    eventCss()
    const zoomItem = (e) => { const m = e.target.closest('.mph'); if (!m) return; if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); const im = m.querySelector('img'); zoom(im.src, im.alt) }
    grid.addEventListener('click', zoomItem); grid.addEventListener('keydown', zoomItem)
    tabs.addEventListener('click', (e) => {
      const b = e.target.closest('.tab'); if (!b) return
      cur = Number(b.dataset.c)
      tabs.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', t === b))
      draw()
    })
    draw()
    const note = grid.parentElement.querySelector('.note')
    if (note && /exemple|preluate/i.test(note.textContent)) note.textContent = 'Alergenii sunt marcați la fiecare produs. Pentru alergii severe, întreabă ospătarul.'
  }

  // ── Evenimente ─────────────────────────────────────────────────────────
  // Doar cele active care nu au trecut (filtrate deja în cerere), în ordinea datei.
  // Linkuri din descriere: devin clicabile; primul (max. 2) primește previzualizare ca în WhatsApp,
  // iar linkurile YouTube devin video pe pagină (playerul se încarcă doar după ce apeși ▶).
  const URL_RE = /https?:\/\/[^\s<>"']+/g
  const cleanUrl = (u) => u.replace(/[.,;:!?)\]]+$/, '')
  function ytId(u) {
    try {
      const x = new URL(u), h = x.hostname.replace(/^(www\.|m\.|music\.)/, '')
      let id = null
      if (h === 'youtu.be') id = x.pathname.slice(1).split('/')[0]
      else if (h === 'youtube.com' || h === 'youtube-nocookie.com') id = x.pathname === '/watch' ? x.searchParams.get('v') : (x.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/) || [])[1]
      return id && /^[\w-]{11}$/.test(id) ? id : null
    } catch { return null }
  }
  function igPost(u) {
    try { const x = new URL(u); if (!/(^|\.)instagram\.com$/.test(x.hostname)) return null; const m = x.pathname.match(/^\/(?:[\w.]+\/)?(p|reel|tv)\/([\w-]+)/); return m ? { k: m[1], id: m[2] } : null } catch { return null }
  }
  const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return u } }
  const shortUrl = (u) => { try { const x = new URL(u); return x.hostname.replace(/^www\./, '') + (x.pathname.length > 1 || x.search ? '/…' : '') } catch { return u } }
  const pv = (u, img) => `/api/preview?url=${encodeURIComponent(u)}${img ? '&img=1' : ''}`
  function descHtml(d) {
    let out = '', last = 0
    for (const m of d.matchAll(URL_RE)) {
      const u = cleanUrl(m[0])
      out += esc(d.slice(last, m.index)) + `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(shortUrl(u))}</a>`
      last = m.index + u.length
    }
    return (out + esc(d.slice(last))).replace(/\n/g, '<br>')
  }
  function mediaHtml(d) {
    const urls = [...new Set([...(d || '').matchAll(URL_RE)].map((m) => cleanUrl(m[0])))].slice(0, 2)
    return urls.map((u) => {
      const id = ytId(u)
      const ig = igPost(u)
      if (ig) return `<div class="evig" data-u="${esc(u)}" data-k="${ig.k}" data-id="${esc(ig.id)}"><button type="button" aria-label="Arată postarea de pe Instagram"><span class="evig-ph"></span><span class="evig-l"><b>Instagram</b>${ig.k === 'p' ? 'Postare' : 'Clip'} · apasă ca să vezi aici</span></button></div>`
      if (id) return `<div class="evyt" data-u="${esc(u)}" data-id="${id}"><button type="button" aria-label="Pornește videoclipul"><img src="${esc(pv(u, 1))}" alt="" loading="lazy"><span class="play" aria-hidden="true"></span></button><div class="evyt-t"></div></div>`
      return `<a class="evlp" href="${esc(u)}" target="_blank" rel="noopener" data-u="${esc(u)}"><div class="evlp-b"><b class="evlp-t">${esc(hostOf(u))}</b><span class="evlp-d"></span><small>${esc(hostOf(u))}</small></div></a>`
    }).join('')
  }
  function hydrateMedia(box) {
    box.querySelectorAll('.evlp[data-u]').forEach(async (a) => {
      try {
        const j = await (await fetch(pv(a.dataset.u))).json()
        if (j.title) a.querySelector('.evlp-t').textContent = j.title
        if (j.description) a.querySelector('.evlp-d').textContent = j.description
        if (j.site) a.querySelector('small').textContent = `${j.site} · ${j.host}`
        if (j.image) a.insertAdjacentHTML('afterbegin', `<img src="${esc(pv(a.dataset.u, 1))}" alt="" loading="lazy" onerror="this.remove()">`)
      } catch {}
    })
    box.querySelectorAll('.evyt[data-u]').forEach(async (v) => {
      v.querySelector('button').onclick = () => {
        v.querySelector('button').outerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${v.dataset.id}?autoplay=1&rel=0&playsinline=1" title="Video YouTube" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`
      }
      try { const j = await (await fetch(pv(v.dataset.u))).json(); if (j.title) v.querySelector('.evyt-t').textContent = '▶ ' + j.title } catch {}
    })
    box.querySelectorAll('.evig[data-u]').forEach(async (v) => {
      v.querySelector('button').onclick = () => {
        v.classList.add('on')
        v.querySelector('button').outerHTML = `<iframe src="https://www.instagram.com/${v.dataset.k}/${encodeURIComponent(v.dataset.id)}/embed/captioned/" title="Postare Instagram" loading="lazy" allowtransparency="true" allow="encrypted-media; fullscreen"></iframe><a class="evig-open" href="${esc(v.dataset.u)}" target="_blank" rel="noopener">Deschide în Instagram ↗</a>`
      }
      try {
        const j = await (await fetch(pv(v.dataset.u))).json()
        if (j.image && v.querySelector('.evig-ph')) v.querySelector('button').classList.add('big'), v.querySelector('.evig-ph').outerHTML = `<img src="${esc(pv(v.dataset.u, 1))}" alt="" loading="lazy" onerror="this.remove()">`
      } catch {}
    })
    box.querySelectorAll('.evimg').forEach((im) => {
      im.tabIndex = 0; im.setAttribute('role', 'button'); im.title = 'Apasă ca să mărești'
      const go = () => zoom(im.src, im.alt)
      im.onclick = go; im.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go() } }
    })
  }
  // poza mărită: pe tot ecranul, întreagă (object-fit: contain), fără deformare
  function zoom(src, alt) {
    const lb = document.createElement('div'); lb.className = 'evzoom'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', alt || 'Poză mărită')
    lb.innerHTML = `<img src="${esc(src)}" alt="${esc(alt || '')}"><button type="button" aria-label="Închide">✕</button>`
    const prev = document.activeElement
    const close = () => { lb.remove(); document.documentElement.style.overflow = ''; removeEventListener('keydown', key); prev?.focus?.() }
    const key = (e) => { if (e.key === 'Escape') close() }
    lb.addEventListener('click', (e) => { if (e.target !== lb.querySelector('img')) close() })
    addEventListener('keydown', key)
    document.body.appendChild(lb); document.documentElement.style.overflow = 'hidden'
    lb.querySelector('button').focus()
  }
  let evCss = false
  function eventCss() {
    if (evCss) return; evCss = true
    const st = document.createElement('style')
    st.textContent = `
.evc .evimg{cursor:zoom-in;object-fit:contain!important;max-height:340px;background:rgba(0,0,0,.18)}
.evc p a{color:inherit;text-decoration:underline;text-underline-offset:2px;overflow-wrap:anywhere}
.evlp{grid-column:1/-1;display:flex;gap:0;margin-top:12px;border-radius:12px;overflow:hidden;text-decoration:none;color:inherit;background:rgba(127,127,127,.14);border:1px solid rgba(127,127,127,.25);max-width:520px}
.evlp img{width:110px;flex:none;object-fit:cover;align-self:stretch;min-height:96px}
.evlp-b{display:grid;gap:3px;padding:10px 12px;min-width:0;align-content:center}
.evlp-t{font-size:15px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.evlp-d{font-size:13px;opacity:.8;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.evlp-d:empty{display:none}
.evlp small{font-size:12px;opacity:.7;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.evc{container-type:inline-size}
.mph{display:flex;align-items:flex-start;justify-content:center;cursor:zoom-in;flex:none;height:auto!important;background:none!important;border-radius:0!important}
.mph img{display:block;width:auto!important;height:auto!important;max-width:100%!important;max-height:var(--mph-h,130px)!important;object-fit:contain!important;border-radius:var(--mph-r,10px)!important;margin:0!important}
@container (max-width:300px){.evlp{flex-direction:column}.evlp img{width:100%;min-height:0;aspect-ratio:1.91/1}}
.evyt{grid-column:1/-1;margin-top:12px;max-width:520px;width:100%}
.evyt button,.evyt iframe{display:block;position:relative;width:100%;aspect-ratio:16/9;border:0;padding:0;border-radius:12px;overflow:hidden;background:#000;cursor:pointer}
.evyt button img{width:100%;height:100%;object-fit:cover;display:block}
.evyt .play{position:absolute;left:50%;top:50%;width:68px;height:48px;margin:-24px 0 0 -34px;border-radius:14px;background:#e00}
.evyt .play::after{content:"";position:absolute;left:27px;top:14px;border-style:solid;border-width:10px 0 10px 18px;border-color:transparent transparent transparent #fff}
.evig{grid-column:1/-1;margin-top:12px;max-width:400px;width:100%}
.evig button{position:relative;display:block;width:100%;min-height:110px;border:0;padding:0;border-radius:12px;overflow:hidden;cursor:pointer;background:linear-gradient(135deg,#feda75,#fa7e1e 30%,#d62976 60%,#962fbf 80%,#4f5bd5)}
.evig button.big{aspect-ratio:4/5;max-height:420px}
.evig button img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.evig-l{position:absolute;left:0;right:0;bottom:0;padding:28px 14px 12px;background:linear-gradient(transparent,rgba(0,0,0,.7));color:#fff;font-size:14px;text-align:left;display:grid;gap:2px}
.evig-l b{font-size:16px}
.evig iframe{display:block;width:100%;height:640px;border:0;border-radius:12px;background:#fff}
.evig-open{display:inline-block;margin-top:6px;font-size:13px;color:inherit}
.evyt-t{font-size:13px;opacity:.8;margin-top:6px}
.evyt-t:empty{display:none}
.evzoom{position:fixed;inset:0;z-index:100;background:rgba(0,0,0,.92);display:grid;place-items:center;padding:16px;cursor:zoom-out}
.evzoom img{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;border-radius:6px;cursor:default}
.evzoom button{position:absolute;top:calc(12px + env(safe-area-inset-top));right:12px;width:44px;height:44px;border-radius:50%;border:0;background:#fff;color:#111;font-size:20px;cursor:pointer}`
    document.head.appendChild(st)
  }

  function renderEvents(evs) {
    const box = $('evs'); if (!box) return
    const sec = box.closest('section')
    const note = sec?.querySelector('.note')
    if (note && /exemplu/i.test(note.textContent)) note.remove()
    const dm = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('ro-RO', { timeZone: 'UTC', day: 'numeric', month: 'short' }).replace('.', '')
    const wdName = (d) => DAYS[(wd(d) + 6) % 7]
    if (!evs.length) {
      box.innerHTML = '<p class="evnone" style="margin:0;grid-column:1/-1;opacity:.8">Momentan nu avem evenimente anunțate. Urmărește-ne pe Facebook și Instagram.</p>'
      return
    }
    eventCss()
    box.innerHTML = evs.map((e) => {
      const multi = e.ends_on && e.ends_on !== e.starts_on
      const sameMonth = multi && e.starts_on.slice(0, 7) === e.ends_on.slice(0, 7)
      const big = multi ? `<span style="display:inline-block">${esc(sameMonth ? Number(e.starts_on.slice(8)) : dm(e.starts_on))} –</span> <span style="display:inline-block">${esc(dm(e.ends_on))}</span>` : esc(dm(e.starts_on))
      const small = multi ? (e.time_text || 'în fiecare zi') : `${wdName(e.starts_on)}${e.time_text ? ' · ' + e.time_text : ''}`
      return `<div class="evc${e.image ? ' hasimg' : ''}">${e.tag ? `<span class="tag">${esc(e.tag)}</span>` : ''}<div class="d${multi ? ' rng' : ''}">${big}</div><div class="t">${esc(small)}</div><h3>${esc(e.title)}</h3>${e.description ? `<p>${descHtml(e.description)}</p>` : ''}${mediaHtml(e.description)}${e.image ? `<img class="evimg" src="${esc(e.image)}" alt="${esc(e.title)}" loading="lazy">` : ''}</div>`
    }).join('')
    hydrateMedia(box)
  }

  // ── Program & stare ────────────────────────────────────────────────────
  function sessionOf(date) {
    if (CLOSED.some((c) => c.day === date)) return null
    const h = S.hours?.[String(wd(date))]
    if (!h) return null
    const o = toMin(h.open); let c = toMin(h.close); if (c <= o) c += 1440
    return { o, c, h }
  }
  function renderHours() {
    const t = $('hours')
    const now = nowLocal()
    const tdIdx = (wd(now.date) + 6) % 7
    if (t) {
      t.innerHTML = DAYS.map((d, i) => {
        const h = S.hours?.[String((i + 1) % 7)]
        return `<tr class="${i === tdIdx ? 'today' : ''}"><td>${d}${i === tdIdx ? ' (azi)' : ''}</td><td>${h ? `${show(h.open)} – ${show(h.close)}` : 'Închis'}</td></tr>`
      }).join('')
      const up = CLOSED.filter((c) => c.day >= now.date && c.day <= addDays(now.date, 30))
      if (up.length) t.insertAdjacentHTML('beforeend', up.map((c) => `<tr><td>${new Date(c.day + 'T12:00:00Z').toLocaleDateString('ro-RO', { day: 'numeric', month: 'long' })}</td><td>Închis${c.reason ? ' · ' + esc(c.reason) : ''}</td></tr>`).join(''))
    }
    // deschis acum? (ține cont și de programul de ieri care trece de miezul nopții)
    const todayS = sessionOf(now.date), yS = sessionOf(addDays(now.date, -1))
    let open = false, txt = ''
    if (yS && yS.c > 1440 && now.min < yS.c - 1440) { open = true; txt = `Deschis acum · până la ${hhmm(yS.c)}` }
    else if (todayS && now.min >= todayS.o && now.min < todayS.c) { open = true; txt = `Deschis acum · până la ${hhmm(todayS.c)}` }
    else if (todayS && now.min < todayS.o) txt = `Închis acum · deschidem azi la ${hhmm(todayS.o)}`
    else {
      for (let i = 1; i <= 7; i++) {
        const d = addDays(now.date, i), s = sessionOf(d)
        if (s) { txt = `Închis acum · deschidem ${i === 1 ? 'mâine' : DAYS[(wd(d) + 6) % 7].toLowerCase()} la ${hhmm(s.o)}`; break }
      }
    }
    $('dot')?.classList.toggle('off', !open)
    if ($('openTxt') && txt) $('openTxt').textContent = txt
    if (S.notice) {
      const f = $('f')
      if (f && !$('pubNotice')) f.insertAdjacentHTML('beforebegin', `<p id="pubNotice" class="note" style="grid-column:1/-1;font-weight:600">${esc(S.notice)}</p>`)
    }
  }

  // ── Formular rezervare ─────────────────────────────────────────────────
  function slotsFor(date) {
    const now = nowLocal()
    const step = S.slot_minutes || 30, last = S.last_booking_minutes
    const out = []
    const ok = (m) => !(date === now.date && m < now.min + S.min_notice_minutes)
    // întâi orele de după miezul nopții din programul zilei anterioare (ex. vineri până la 02:00 → sâmbătă 00:00–01:00)
    const p = sessionOf(addDays(date, -1))
    if (p && p.c > 1440) for (let m = p.o; m <= p.c - last; m += step) if (m >= 1440 && ok(m - 1440)) out.push(hhmm(m - 1440))
    const s = sessionOf(date)
    if (s) for (let m = s.o; m <= s.c - last && m < 1440; m += step) if (ok(m)) out.push(hhmm(m))
    return out
  }
  function setupForm() {
    const old = $('f'); if (!old) return
    const f = old.cloneNode(true) // fără handler-ul de demo al schiței
    old.replaceWith(f)
    const fd = $('fd'), ft = $('ft'), fp = $('fp'), ok = $('ok')
    const btn = f.querySelector('button[type=submit]')
    f.insertAdjacentHTML('beforeend', '<input name="website" id="fweb" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">')
    const now = nowLocal()
    fd.min = now.date
    fd.max = addDays(now.date, S.max_days_ahead)
    // prima zi cu ore libere
    let first = now.date
    for (let i = 0; i < 14 && !slotsFor(first).length; i++) first = addDays(first, 1)
    fd.value = first
    fp.innerHTML = Array.from({ length: S.max_persons }, (_, i) => `<option value="${i + 1}"${i === 1 ? ' selected' : ''}>${i + 1}</option>`).join('')
    function fillTimes() {
      const prev = ft.value
      const sl = slotsFor(fd.value)
      if (!sl.length) {
        ft.innerHTML = '<option value="">Închis în ziua aleasă</option>'
        ft.disabled = true
      } else {
        ft.disabled = false
        const pick = sl.includes(prev) ? prev : (sl.includes('19:00') ? '19:00' : sl[0])
        ft.innerHTML = sl.map((t) => `<option${t === pick ? ' selected' : ''}>${t}</option>`).join('')
      }
    }
    fd.addEventListener('change', fillTimes)
    fillTimes()
    if (!S.reservations_enabled) {
      btn.disabled = true
      ok.style.display = 'block'
      ok.textContent = `Rezervările online sunt oprite momentan. Sună-ne la ${C.phone}.`
    }
    f.addEventListener('submit', async (e) => {
      e.preventDefault()
      ok.style.display = 'block'
      const data = {
        date: fd.value, time: ft.value, persons: fp.value, zone: $('fz')?.value,
        name: $('fn').value.trim(), phone: $('fph').value.trim(), email: $('fe')?.value.trim(), note: $('fm')?.value.trim(),
        website: $('fweb').value, agree: !!$('fa')?.checked,
      }
      if (!data.name || !data.phone) { ok.textContent = 'Completează numele și telefonul.'; return }
      if ($('fa') && !data.agree) { ok.textContent = 'Bifează acordul pentru folosirea datelor (vezi termenii și politica de confidențialitate).'; $('fa').focus(); return }
      if (!data.time) { ok.textContent = 'În ziua aleasă suntem închiși. Alege altă zi.'; return }
      btn.disabled = true
      const label = btn.textContent
      btn.textContent = 'Se trimite…'
      try {
        const r = await fetch('/api/reserve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
        const j = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(j.error || 'Nu am putut trimite cererea.')
        const d = new Date(data.date + 'T12:00:00Z').toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long' })
        ok.textContent = `Mulțumim, ${data.name}! Am primit cererea pentru ${data.persons} ${data.persons === '1' ? 'persoană' : 'persoane'}, ${d}, ora ${data.time}. ` +
          (data.email ? 'Îți trimitem confirmarea pe email.' : 'Te sunăm sau îți scriem pe telefon pentru confirmare.')
        f.querySelectorAll('#fn,#fph,#fe,#fm').forEach((x) => { x.value = '' }); if ($('fa')) $('fa').checked = false
      } catch (err) {
        ok.textContent = `${err.message} Dacă problema persistă, sună-ne la ${C.phone}.`
      } finally {
        btn.disabled = false
        btn.textContent = label
      }
    })
  }

  async function init() {
    try {
      const today = nowLocal().date
      const [settings, closed, cats, items] = await Promise.all([
        get('settings?id=eq.1&select=*'),
        get(`closed_days?day=gte.${addDays(today, -1)}&select=day,reason&order=day`),
        get('menu_categories?active=eq.true&select=id,name,sort&order=sort,id'),
        get('menu_items?active=eq.true&select=id,category_id,name,description,price,grams,allergens,nutrition,image,unavailable_on,sort&order=sort,id'),
      ])
      S = settings[0]; CLOSED = closed
      // evenimentele separat: dacă tabela lipsește încă, restul site-ului merge oricum
      get(`events?active=eq.true&or=(ends_on.gte.${today},and(ends_on.is.null,starts_on.gte.${today}))&select=id,title,starts_on,ends_on,time_text,tag,description,image&order=starts_on,id`)
        .then(renderEvents).catch((e) => { console.warn('Evenimente indisponibile.', e); renderEvents([]) })
      renderMenu(cats, items)
      renderHours()
      setupForm()
    } catch (e) {
      console.warn('Date live indisponibile, rămâne conținutul static.', e)
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
  else init()
})()
