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
    const nut = (n) => {
      if (!n) return ''
      const f = [['kcal', 'kcal', ''], ['fat', 'grăsimi', ' g'], ['carbs', 'carbo', ' g'], ['sugar', 'zahăr', ' g'], ['protein', 'proteine', ' g'], ['salt', 'sare', ' g']]
        .filter(([k]) => n[k] !== undefined && n[k] !== null && n[k] !== '')
      if (!f.length) return ''
      return `<details><summary>Valori nutriționale / 100 g</summary><div class="nut">${f.map(([k, l, u]) => `<div><b>${esc(n[k])}${u}</b>${l}</div>`).join('')}</div></details>`
    }
    const img = (i) => !i.image ? '' : (i.image.includes('/') ? i.image : `img/${i.image}.jpg`)
    function draw() {
      const c = byCat.find((x) => x.id === cur)
      grid.innerHTML = c.items.map((i) => {
        const off = i.unavailable_on === today
        const price = Number(i.price).toLocaleString('ro-RO', { maximumFractionDigits: 2 })
        return `<article class="item${off ? ' off' : ''}"${off ? ' style="opacity:.55"' : ''}>
   ${img(i) ? `<img src="${esc(img(i))}" alt="${esc(i.name)}" loading="lazy">` : '<div class="ph">foto în curând</div>'}
   <div><h3>${esc(i.name)}<span>${price} lei</span></h3><p>${esc(i.description)}</p>
   <div class="meta">${i.grams ? `<i>${esc(i.grams)}</i>` : ''}${off ? '<i class="al" style="font-weight:700">Indisponibil azi</i>' : ''}${(i.allergens || []).map((a) => `<i class="al">${esc(AL[a] || a)}</i>`).join('')}</div></div>
   ${nut(i.nutrition)}</article>`
      }).join('')
    }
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
    box.innerHTML = evs.map((e) => {
      const multi = e.ends_on && e.ends_on !== e.starts_on
      const sameMonth = multi && e.starts_on.slice(0, 7) === e.ends_on.slice(0, 7)
      const big = multi ? `<span style="display:inline-block">${esc(sameMonth ? Number(e.starts_on.slice(8)) : dm(e.starts_on))} –</span> <span style="display:inline-block">${esc(dm(e.ends_on))}</span>` : esc(dm(e.starts_on))
      const small = multi ? (e.time_text || 'în fiecare zi') : `${wdName(e.starts_on)}${e.time_text ? ' · ' + e.time_text : ''}`
      return `<div class="evc${e.image ? ' hasimg' : ''}">${e.tag ? `<span class="tag">${esc(e.tag)}</span>` : ''}<div class="d${multi ? ' rng' : ''}">${big}</div><div class="t">${esc(small)}</div><h3>${esc(e.title)}</h3>${e.description ? `<p>${esc(e.description).replace(/\n/g, '<br>')}</p>` : ''}${e.image ? `<img class="evimg" src="${esc(e.image)}" alt="${esc(e.title)}" loading="lazy">` : ''}</div>`
    }).join('')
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
