(() => {
  const $ = (s, k = document) => k.querySelector(s), $$ = (s, k = document) => [...k.querySelectorAll(s)]
  const hareket = document.documentElement.classList.contains('h')
  const darMi = () => innerHeight > innerWidth || innerWidth < 560 // dik telefon düzeni
  const sinir = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ara = (a, b, t) => a + (b - a) * t
  const yumusak = t => t * t * (3 - 2 * t), dilim = (p, a, b) => yumusak(sinir((p - a) / (b - a)))
  const yer = (el, kok) => { let x = 0, y = 0; for (let e = el; e && e !== kok; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop } return { x, y, g: el.offsetWidth, b: el.offsetHeight } }

  /* ---- Telefon gövdesi: kalınlık, yan duvar, arka kapak ---- */
  if (hareket) $$('.tel').forEach(tel => {
    if (tel.closest('.cerceve') && innerWidth < 768 && darMi()) return
    const kalin = tel.offsetWidth * .07 || 20, n = tel.classList.contains('donen') ? 12 : 7, f = document.createDocumentFragment()
    tel.style.setProperty('--d', kalin + 'px')
    for (let i = n; i >= 1; i--) { const k = document.createElement('div'); k.className = 'kat'; k.style.transform = `translateZ(${-kalin * i / n + .5}px)`; f.append(k) }
    if (tel.classList.contains('donen')) {
      for (const y of ['sol', 'sag']) { const d = document.createElement('div'); d.className = 'duvar ' + y; f.append(d) }
      const a = document.createElement('div'); a.className = 'arka'; a.style.transform = `translateZ(${-kalin - .5}px) rotateY(180deg)`
      a.innerHTML = '<svg viewBox="0 0 64 64"><path d="M45 15H21v34h24M21 32h20" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/></svg>'
      f.append(a)
    } else { const g = document.createElement('div'); g.className = 'golge'; f.prepend(g) }
    tel.prepend(f)
  })

  /* ---- Film ---- */
  const film = $('#film'), kare = $('#film-kare'), durdur = $('#durdur'), filmIc = $('.film-ic'), filmEl = $('.film'), sahne = $('.acilis .sahne'), kutu = $('.film-kutu')
  let elle = false, filmGorunur = true
  const oynat = () => { if (hareket && !elle && filmGorunur && !document.hidden) film.play().catch(() => {}); else film.pause() }
  if (hareket) {
    durdur.hidden = false
    // Döngü dikişi: son yarım saniyede ilk karenin fotoğrafı üste gelir, başa dönünce çekilir
    const dikis = () => { kare.style.opacity = film.currentTime < .15 || film.currentTime > film.duration - .6 ? 1 : 0 }
    film.addEventListener('timeupdate', dikis)
    film.addEventListener('ended', () => { film.currentTime = 0; oynat() })
    durdur.onclick = () => { elle = !elle; durdur.classList.toggle('dur', elle); durdur.setAttribute('aria-label', elle ? 'Filmi oynat' : 'Filmi durdur'); oynat() }
    document.addEventListener('visibilitychange', oynat)
  }
  const oran = 1344 / 768, sporcu = .69

  /* ---- Ölçüler ---- */
  const poz = $('#acilis-poz'), telDene = $('#tel-dene'), dene = $('#dene'), yazi = $('.acilis-yazi'), ust = $('#ust')
  const tur = $('#tur'), turPoz = $('#tur-poz'), turTel = $('#tur-poz .tel'), adimlar = $$('.adim'), turYazi = $('.tur-yazi')
  const gece = $('#gece'), geceFoto = $('.gece-foto'), geceYazi = $('.gece-yazi')
  const araYazi = $('.ara-yazi'), denYaziKok = $('.dene-yazi')
  let O = {}
  const zeminler = hareket ? ['#fbf5ea', '#efc596', '#0d4759'].map((c, i) => { const z = document.createElement('div'); z.className = 'tur-zemin'; z.style.background = c; z.style.transform = i ? 'translateX(-101%)' : ''; $('.sahne', tur).insertBefore(z, turYazi); return z }) : []

  function olc() {
    const W = kutu.offsetWidth, H = kutu.offsetHeight
    O = { W, H, dar: darMi() }
    // Filmin başlangıç kutusu: kadrajı kapla, sporcuyu görünür tut
    let vh = Math.max(H, W / oran), vw = vh * oran
    O.v0 = { x: O.dar ? sinir(W * .5 - vw * sporcu, W - vw, 0) : W - vw, y: 0, g: vw, b: vh }
    filmIc.style.width = vw + 'px'; filmIc.style.height = vh + 'px'
    if (!hareket) { filmIc.style.transform = `translate(${O.v0.x}px,0)`; return }
    const t = yer(telDene, sahne), k = t.g * .022
    O.ek = { x: t.x + k, y: t.y + k, g: t.g - 2 * k, b: t.b - 2 * k, r: t.g * .135 }
    O.tel = t
    O.k0 = O.dar ? Math.max(W / O.ek.g, H / O.ek.b) * 1.04 : H * 1.1 / O.ek.b
    const olcSec = s => { const r = s.getBoundingClientRect(); return { ust: r.top + scrollY, yol: s.offsetHeight - $('.sahne', s).offsetHeight } }
    O.ac = olcSec($('.acilis')); O.tu = olcSec(tur); O.ge = olcSec(gece)
    const alan = $('.tur-alan'); O.alan = { g: alan.offsetWidth, b: alan.offsetHeight, w: turTel.offsetWidth, h: turTel.offsetHeight }
    O.yaziAlt = O.dar ? turYazi.offsetTop + Math.max(...adimlar.map(a => a.firstElementChild.offsetTop + a.firstElementChild.offsetHeight)) : 0
  }

  /* ---- Açılış: film küçülür, telefon belirir ---- */
  function acilis(p) {
    const e = dilim(p, .02, .46), { W, H, ek } = O
    const k = ara(O.k0, 1, e)
    const mx = ara(W / 2, ek.x + ek.g / 2, e), my = ara(H / 2, ek.y + ek.b / 2, e)
    const R = { x: mx - ek.g * k / 2, y: my - ek.b * k / 2, g: ek.g * k, b: ek.b * k }
    const q = sinir(e * 1.5), c = { x: ara(0, R.x, q), y: ara(0, R.y, q), s: ara(W, R.x + R.g, q), a: ara(H, R.y + R.b, q) }
    filmEl.style.clipPath = `inset(${c.y}px ${W - c.s}px ${H - c.a}px ${c.x}px round ${ek.r * k * q}px)`
    const vb = ara(O.v0.b, R.b * 1.03, e), vg = vb * oran, o = vb / O.v0.b
    const vx = ara(O.v0.x, mx - vg * sporcu, e), vy = ara(0, R.y - vb * .01, e)
    filmIc.style.transform = `translate(${vx}px,${vy}px) scale(${o})`
    const cik = dilim(p, .5, .6)
    filmEl.style.opacity = 1 - cik; filmEl.style.visibility = cik === 1 ? 'hidden' : ''
    const y = 1 - dilim(p, .02, .13)
    yazi.style.opacity = y; yazi.style.transform = `translateY(${(1 - y) * -40}px)`; yazi.style.visibility = y ? '' : 'hidden'
    $('.film-golge').style.opacity = y; durdur.style.opacity = y; durdur.style.visibility = y ? '' : 'hidden'
    // Film oynarken ara cümle; "Yaptım!" daveti ancak gerçek ekran geldikten sonra
    const as = O.dar ? dilim(p, .26, .34) * (1 - dilim(p, .52, .58)) : dilim(p, .22, .32) * (1 - dilim(p, .52, .58)); araYazi.style.opacity = as; araYazi.style.visibility = as ? '' : 'hidden'
    const d = dilim(p, .6, .68); denYaziKok.style.setProperty('--d', d); denYaziKok.style.visibility = p > .2 ? '' : 'hidden'
    const eg = dilim(p, .64, .8)
    poz.style.transform = `translate(${mx - (ek.x + ek.g / 2)}px,${my - (ek.y + ek.b / 2)}px) scale(${k}) rotateX(${(O.dar ? 3 : 4) * eg}deg) rotateY(${(O.dar ? -5 : -15) * eg}deg)`
    dene.style.visibility = p > .015 ? '' : 'hidden'
    const g = cik < 1; if (g !== filmGorunur) { filmGorunur = g; oynat() }
    return p < .22
  }

  /* ---- Tur: kaydırma sahneyi seçer, dönüş kendi süresinde biter; ekranda yarım dönmüş telefon kalmaz ---- */
  let turP = 0, turT = 0, turHedef = 0, turKare = 0
  function turda(p) {
    turP = p
    const i = p > .67 ? 2 : p > .33 ? 1 : 0
    if (i !== turHedef) {
      const bas = turT, t0 = performance.now(), sure = 650 + 150 * Math.abs(i - turT); turHedef = i; cancelAnimationFrame(turKare)
      const adim = () => { const t = sinir((performance.now() - t0) / sure); turT = ara(bas, i, 1 - (1 - t) ** 3); turCiz(); if (t < 1) turKare = requestAnimationFrame(adim) }
      adim()
    } else turCiz()
  }
  const hedef = [{ y: 1412, z: 1.2, u: '#edf7ef' }, { y: 760, z: 1.1, u: '#eff7ef' }, { y: 540, z: 1.2, u: '#eff7ef' }]
  const kamera = i => {
    const { b, h } = O.alan, h0 = hedef[i], z = O.dar ? h0.z : h0.z * 1.16, ust0 = O.dar ? O.yaziAlt + 34 : 30, hz = h * z
    const oy = (h * .042 + h0.y / 1764 * h * .978) / h
    let ty = (ust0 + b) / 2 - b / 2 - (oy - .5) * hz
    ty = Math.min(ty, ust0 - b / 2 + hz / 2); ty = Math.max(ty, b - 28 - b / 2 - hz / 2)
    return { ty, z }
  }
  function turCiz() {
    const s = turP * 3, d1 = sinir(turT), d2 = sinir(turT - 1), aci = (d1 + d2) * 360
    const i = d2 >= .5 ? 2 : d1 >= .5 ? 1 : 0
    if (turTel.dataset.durum !== String(i)) { turTel.dataset.durum = i; turTel.style.setProperty('--ust', hedef[i].u) }
    const a = kamera(d2 > 0 ? 1 : 0), b = kamera(d2 > 0 ? 2 : 1), t = d2 > 0 ? d2 : d1
    const uzak = Math.sin(Math.PI * t) * .2, gir = dilim(s, 0, .45)
    const z = ara(a.z, b.z, t) * (1 - uzak) * ara(.9, 1, gir)
    turPoz.style.transform = `translateY(${ara(a.ty, b.ty, t)}px) scale(${z}) rotateY(${aci + ara(-20, O.dar ? -4 : -12, gir) + (O.dar ? 0 : 4 * Math.sin(s * 2))}deg) rotateX(${ara(8, 2, gir)}deg)`
    // Renk soldan girer; eski başlık çizginin sağında, yenisi solunda kalır. Her an okunan bir başlık var
    const W = O.W, g = turYazi.offsetWidth, x = [W, d1 * W, d2 * W]
    adimlar.forEach((el, n) => { const sag = Math.max(0, g - x[n]), sol = n < 2 ? Math.min(g, x[n + 1]) : 0; el.style.clipPath = `inset(0 ${sag}px 0 ${sol}px)`; el.style.color = n === 2 ? '#fff' : ''; el.style.visibility = sag + sol >= g ? 'hidden' : '' })
    zeminler.forEach((z, n) => { if (n) z.style.transform = `translateX(${x[n] - W}px)` })
    // Dar ekranda telefon yazının altına girince üst kenarı yumuşasın
    const m = O.dar ? `linear-gradient(transparent ${O.yaziAlt + 16}px,#000 ${O.yaziAlt + 44}px)` : ''
    const al = $('.tur-alan'); if (al.dataset.m !== m) { al.dataset.m = m; al.style.webkitMaskImage = al.style.maskImage = m }
  }

  /* ---- Gece: açılışın tersi, telefon boyundaki kare tam ekrana açılır ---- */
  const ozet = $('.ozet'), geceImg = $('img', geceFoto), rim = document.createElement('div'); rim.className = 'gece-rim'; if (hareket) $('.sahne', gece).prepend(rim)
  function geceye(p) {
    const e = dilim(p, .08, .66), { W } = O, H = $('.sahne', gece).offsetHeight, tel = O.dar, us = tel ? ozet.offsetHeight + 34 : 0, b = Math.min((H - us) * (tel ? .94 : .8), 720), g = Math.min(W * .74, b * .47); geceImg.style.transform = O.dar ? `translateY(${-(H < 640 ? .24 : .1) * H * e}px)` : ''
    const m = O.dar ? W / 2 : W * .22, sol = ara(m - g / 2, 0, e), sag = ara(W - m - g / 2, 0, e), y = ara(tel ? us : (H - b) / 2, 0, e), ya = ara(tel ? H - us - b : (H - b) / 2, 0, e), r = ara(g * .14, 0, e)
    geceFoto.style.clipPath = `inset(${y}px ${sag}px ${ya}px ${sol}px round ${r}px)`; rim.style.clipPath = `inset(${y - 9}px ${sag - 9}px ${ya - 9}px ${sol - 9}px round ${r + 9}px)`
    const z = 1 - dilim(p, .03, .15); ozet.style.opacity = z; ozet.style.visibility = z ? '' : 'hidden'
    const o = dilim(p, .5, .78); geceYazi.style.opacity = o; geceYazi.style.transform = `translateY(${(1 - o) * 30}px)`
  }

  /* ---- Kaydırma ---- */
  const egik = $$('[data-egim]')
  let sonY = scrollY, akan = {}, calisiyor = false, filmde = true
  function hesap() {
    const y = scrollY; let bitmedi = false
    const pay = (ad, s, f) => {
      if (!s) return; const h = sinir((y - s.ust) / s.yol)
      const eski = akan[ad] ?? h; let yeni = eski + (h - eski) * .28; if (Math.abs(h - yeni) < .0006) yeni = h
      if (yeni !== h) bitmedi = true
      if (akan[ad] === undefined || yeni !== eski || olculdu) { akan[ad] = yeni; f(yeni) }
    }
    if (hareket) {
      pay('ac', O.ac, p => { filmde = acilis(p) }); pay('tu', O.tu, turda); pay('ge', O.ge, geceye)
      egik.forEach(el => { const r = el.parentElement.getBoundingClientRect(); if (r.bottom < -100 || r.top > innerHeight + 100) return
        const t = sinir((r.top + r.height / 2 - innerHeight / 2) / innerHeight, -1, 1); el.style.transform = `rotateY(${+el.dataset.egim * (O.dar ? .45 + t * .9 : 1 + t)}deg) rotateX(${t * 9}deg)` })
      olculdu = false
    }
    const koyu = hareket ? filmde && y < O.ac.ust + O.ac.yol : y < O.H - 60
    ust.classList.toggle('acik', !koyu)
    // Telefonda sabit sahnelerin başlığı üst çubuğun altında kalmasın
    const icinde = (s, pay = -90) => y > s.ust + pay && y < s.ust + s.yol, sabit = hareket && O.dar && (icinde(O.ac, 60) || icinde(O.tu) || icinde(O.ge))
    if (sabit) { ust.classList.add('gizli'); sonY = y }
    else if (Math.abs(y - sonY) > 6) { ust.classList.toggle('gizli', y > 60 && y > sonY); sonY = y }
    if (bitmedi) requestAnimationFrame(hesap); else calisiyor = false
  }
  let olculdu = true
  const iste = () => { if (!calisiyor) { calisiyor = true; requestAnimationFrame(hesap) } }
  const yenile = () => { olc(); olculdu = true; iste() }
  olc(); hesap(); oynat()
  // Sayfa açıldıktan sonra kalan ekranlar arkadan iner: hızlı kaydıran boş telefon görmesin
  addEventListener('load', () => setTimeout(() => $$('img[loading=lazy]').forEach(i => { if (i.offsetParent) i.loading = 'eager' }), 100))
  addEventListener('scroll', iste, { passive: true }); addEventListener('resize', yenile); addEventListener('load', yenile)
  document.fonts?.ready.then(yenile)
  if ('ResizeObserver' in window) new ResizeObserver(yenile).observe(document.body)

  /* ---- Yaptım! ---- */
  const denYazi = $$('.dene-yazi [data-adim]'), tusY = $('.tus-yaptim'), tusS = $('.tus-super'), yildiz = $('.yildiz')
  const ustRenk = ['#edf7ef', '#535754', '#ecf7ef']
  function deneGec(n, odak) {
    telDene.dataset.durum = n; telDene.style.setProperty('--ust', ustRenk[n])
    denYazi.forEach((d, i) => { d.hidden = i !== n }); tusY.hidden = n !== 0; tusS.hidden = n !== 1
    if (odak) (n === 0 ? tusY : n === 1 ? tusS : $('#bastan')).focus({ preventScroll: true })
    if (!hareket) return
    if (n === 1) {
      telDene.animate([{ transform: 'none' }, { transform: 'translateZ(-50px) rotateX(5deg)', offset: .18 }, { transform: 'translateZ(30px) rotateY(9deg)', offset: .5 }, { transform: 'none' }], { duration: 850, easing: 'cubic-bezier(.3,.7,.3,1)' })
      yildiz.animate([{ opacity: 0, transform: 'translateZ(10px) scale(.2) rotate(-60deg)' }, { opacity: 1, transform: 'translateZ(120px) scale(1.5) rotate(8deg)', offset: .4 }, { opacity: 1, transform: 'translateZ(140px) scale(1.4) rotate(0)', offset: .62 }, { opacity: 0, transform: 'translateZ(20px) translate(-32%,-14%) scale(.28) rotate(0)' }], { duration: 1150, easing: 'cubic-bezier(.3,.8,.3,1)' })
    } else telDene.animate([{ transform: 'translateZ(-24px)' }, { transform: 'none' }], { duration: 350, easing: 'ease-out' })
  }
  const klavye = e => e.detail === 0
  tusY.onclick = e => deneGec(1, klavye(e)); tusS.onclick = e => deneGec(2, klavye(e)); $('#bastan').onclick = e => deneGec(0, klavye(e))

  /* ---- Anlat ---- */
  const telA = $('#tel-anlat'), tusG = $('.tus-goster'), tusB = $('.tus-basa'), ip = $('#anlat-ipucu')
  function anlatGec(n, odak) {
    telA.dataset.durum = n; telA.style.setProperty('--ust', n ? '#767b77' : '#777c78'); tusG.hidden = !!n; tusB.hidden = !n
    ip.textContent = n ? 'Tek cümleden iki kayıt: kahvaltı ve 30 dakika kitap. Son sözü sporcu söyler.' : '“Hazır, göster” tuşuna bas, cümle iki kayda ayrılsın.'
    if (odak) (n ? tusB : tusG).focus({ preventScroll: true })
    if (hareket) telA.animate([{ transform: 'none' }, { transform: 'translateZ(-40px) rotateX(4deg)', offset: .3 }, { transform: 'none' }], { duration: 520, easing: 'ease-out' })
  }
  tusG.onclick = e => anlatGec(1, klavye(e)); tusB.onclick = e => anlatGec(0, klavye(e))

  /* ---- Üç ekran ---- */
  const sekme = $$('[role=tab]'), goz = $$('.goz'), halka = $('#halka'); let secili = 0
  function sec(n, odak) {
    secili = (n + 3) % 3
    sekme.forEach((s, i) => { s.setAttribute('aria-selected', i === secili); s.tabIndex = i === secili ? 0 : -1 })
    if (odak) sekme[secili].focus({ preventScroll: true })
    $('.sekme-iz').style.transform = `translateX(${secili * 100}%)`
    const genis = !darMi(), w = $('.tel', halka).offsetWidth, ac = genis ? Math.min(innerWidth * .29, w * 1.22) : w * 1.06
    goz.forEach((g, i) => {
      const f = (i - secili + 3) % 3, y = f === 2 ? -1 : f
      g.classList.toggle('on-da', !f); g.style.zIndex = f ? 1 : 2
      $('.sar', g).style.transform = f ? `translateX(${y * ac}px) translateZ(${genis ? -220 : -260}px) rotateY(${-y * (genis ? 26 : 34)}deg)` : 'none'
      $('.sar', g).style.opacity = f && !genis ? .4 : ''
    })
  }
  sekme.forEach((s, i) => { s.onclick = () => sec(i); s.onkeydown = e => { const y = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (y) { e.preventDefault(); sec(i + y, true) } else if (e.key === 'Home') { e.preventDefault(); sec(0, true) } else if (e.key === 'End') { e.preventDefault(); sec(2, true) } } })
  goz.forEach((g, i) => $('.tel', g).addEventListener('click', () => { if (i !== secili && !kaydi) sec(i) }))
  let bas = null, kaydi = false
  halka.addEventListener('pointerdown', e => { bas = [e.clientX, e.clientY]; kaydi = false })
  halka.addEventListener('pointerup', e => { if (!bas) return; const dx = e.clientX - bas[0], dy = e.clientY - bas[1]; bas = null; if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) { kaydi = true; sec(secili + (dx < 0 ? 1 : -1)) } })
  halka.addEventListener('dragstart', e => e.preventDefault())
  sec(0); addEventListener('resize', () => sec(secili))

  /* ---- İzin: velinin satırı kapanınca hocanın hücresi gerçek "Paylaşılmadı" hâline döner ---- */
  // Ölçüler 320 piksel genişlikte çekilmiş gerçek ekranlardan
  const S = [
    ['Takvim, antrenman ve testler', 123, 61, [], 'takvimi ve testleri'],
    ['Uyku', 184, 48, [0], 'uykuyu'], ['Yorgunluk, enerji ve nabız', 232, 61, [1, 2], 'yorgunluğu ve nabzı'], ['Ağrı ve sakatlık', 293, 48, [5], 'ağrı ayrıntısını'],
    ['Hastalık bildirimi', 341, 48, [4], 'hastalık bildirimini'], ['Yemek kayıtları', 389, 48, [6], 'yediklerini'], ['Kitap okuma', 437, 48, [3], 'kitap okumayı']]
  const C = [[29, 482, 128], [163, 482, 128], [29, 541.25, 128], [163, 541.25, 128], [29, 600.5, 128], [163, 600.5, 128], [29, 659.75, 262]], CB = 53.25, KAY = -54
  const zemin = (el, x, y, g, b, boy) => { el.style.backgroundSize = 320 / g * 100 + '% auto'; el.style.backgroundPosition = `${x / (320 - g) * 100}% ${y / (boy - b) * 100}%` }
  const hKap = $('#hucreler'), sKap = $('#satirlar'), kopru = $('#kopru')
  const hucre = C.map(([x, y, g]) => { const h = document.createElement('div'); h.className = 'hucre'; const st = { left: x / 3.2 + '%', top: y / 12 + '%', width: g / 3.2 + '%', height: CB / 12 + '%' }
    Object.assign(h.style, st); zemin(h, x, y + KAY, g, CB, 1200); const iz = document.createElement('div'); iz.className = 'hucre-iz'; Object.assign(iz.style, st); hKap.append(h, iz); return { h, iz } })
  sKap.classList.add('ilk')
  const kutular = S.map(([ad, y, b, hc, i]) => {
    const l = document.createElement('label'); l.className = 'satir'; l.style.top = y / 7.6 + '%'; l.style.height = b / 7.6 + '%'
    const k = document.createElement('input'); k.type = 'checkbox'; k.checked = true; k.setAttribute('aria-label', ad + ': hoca görsün')
    const g = document.createElement('i'); zemin(g, 243.2, y + 2, 41.6, b - 4, 760); g.style.top = 2 / b * 100 + '%'; g.style.bottom = 2 / b * 100 + '%'
    l.append(k, g); sKap.append(l)
    k.onchange = () => {
      sKap.classList.remove('ilk')
      hc.forEach(n => { hucre[n].h.classList.toggle('kapali', !k.checked); hucre[n].iz.animate([{ opacity: 1 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: 1600 }) })
      const kapali = kutular.filter(x => !x.checked).length
      $('#tel-veli').classList.toggle('eksik', kapali > 0)
      kopru.textContent = kapali === 7 ? 'Hepsi kapalı. Hoca ayrıntı göremiyor; ağrı bildirilirse yalnız işareti görür.' : k.checked ? (kapali ? `Açtın. Hoca ${i} yine görüyor.` : 'Hepsi açık. Hoca hepsini görüyor.') : `Kapattın. Hoca ${i} artık göremiyor.`
    }
    return k
  })
})()
