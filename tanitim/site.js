(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
  const sakin = matchMedia('(prefers-reduced-motion:reduce)').matches

  /* Film: yalnız görünürken oynar; açılmazsa altındaki fotoğraf kalır */
  const film = $('#film'), durdur = $('#durdur')
  if (!sakin && 'IntersectionObserver' in window) {
    let elle = false, gorunur = false
    const oynat = () => { if (gorunur && !elle && !document.hidden) film.play().catch(() => {}); else film.pause() }
    film.addEventListener('playing', () => { film.classList.add('var'); durdur.hidden = false })
    new IntersectionObserver(g => { gorunur = g[0].isIntersecting; if (gorunur && !film.src) film.src = film.dataset.src; oynat() }, { rootMargin: '200px' }).observe(film)
    document.addEventListener('visibilitychange', oynat)
    durdur.onclick = () => { elle = !elle; durdur.classList.toggle('dur', elle); durdur.setAttribute('aria-label', elle ? 'Filmi oynat' : 'Filmi durdur'); oynat() }
  }

  /* Nesneler kaydırırken telefondan biraz farklı hızda yürür */
  const nesne = $$('[data-kay]')
  if (!sakin && nesne.length) {
    let bekle = false
    const ciz = () => { bekle = false; for (const n of nesne) { const r = n.parentElement.getBoundingClientRect(); if (r.bottom < -200 || r.top > innerHeight + 200) continue; n.style.setProperty('--y', ((r.top + r.height / 2 - innerHeight / 2) * -n.dataset.kay).toFixed(1)) } }
    addEventListener('scroll', () => { if (!bekle) { bekle = true; requestAnimationFrame(ciz) } }, { passive: true })
    addEventListener('resize', ciz); ciz()
  }

  /* Sayfa açılınca kalan görseller arkadan iner: hızlı kaydıran boş telefon görmesin */
  addEventListener('load', () => setTimeout(() => $$('img[loading=lazy]').forEach(i => { i.loading = 'eager' }), 300))

  /* Yaptım! */
  const dene = $('#dene'), yaptim = $('#yaptim'), bastan = $('#bastan')
  const gec = (n, klavye) => {
    dene.dataset.durum = n
    $$('#dene .k0').forEach(e => { e.hidden = !!n }); $$('#dene .k1').forEach(e => { e.hidden = !n })
    if (klavye) (n ? bastan : yaptim).focus({ preventScroll: true })
    if (!sakin) $(n ? '#dene .saat .k1' : '#dene .saat .k0').animate([{ transform: 'translateY(.35em)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' })
  }
  yaptim.onclick = e => gec(1, e.detail === 0); bastan.onclick = e => gec(0, e.detail === 0)

  /* İzin: velinin kapattığı satır hocada “Paylaşılmadı” olur */
  const kutu = $$('#satirlar input'), durum = $('#durum')
  const ne = { uyku: 'uykuyu', 'yorgun nabiz': 'yorgunluğu ve nabzı', agri: 'ağrı ayrıntısını', hasta: 'hastalık bildirimini', yemek: 'yediklerini', kitap: 'kitap okumayı' }
  kutu.forEach(k => {
    k.checked = true
    k.onchange = () => {
      k.dataset.h.split(' ').forEach(h => { const d = $(`[data-k="${h}"]`), dd = d.querySelector('dd'); dd.dataset.asil ??= dd.textContent; d.classList.toggle('kapali', !k.checked); dd.textContent = k.checked ? dd.dataset.asil : 'Paylaşılmadı' })
      const kapali = kutu.filter(x => !x.checked).length
      durum.textContent = kapali === kutu.length ? 'Hepsi kapalı. Ağrı bildirilirse hoca yalnız işareti görür.' : k.checked ? (kapali ? `Açtın. Hoca ${ne[k.dataset.h]} yine görüyor.` : 'Hepsi açık. Hoca hepsini görüyor.') : `Kapattın. Hoca ${ne[k.dataset.h]} artık göremiyor.`
    }
  })
})()
