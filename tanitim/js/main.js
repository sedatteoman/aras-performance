/* Equry Fit · 1.440
   main.js: kaydırma günün geçişidir. Sahneyi, ışığı ve yazıyı o yürütür. */
(function () {
  'use strict';
  var EF = window.EF, U = EF.util, clamp = U.clamp, sstep = U.sstep, doc = document, root = doc.documentElement, BLOCKS = EF.BLOCKS;
  function $(id) { return doc.getElementById(id); }
  function c01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function fmt(min) { min = ((Math.floor(min) % 1440) + 1440) % 1440; var h = Math.floor(min / 60), m = min % 60; return (h < 10 ? '0' : '') + h + '.' + (m < 10 ? '0' : '') + m; }

  var RM = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&]rm\b/.test(location.search);
  var canvas = $('stage'), stage;
  try { stage = new EF.Stage(canvas); } catch (e) { stage = null; if (window.console) console.warn(e); }
  if (!stage || !stage.ok) { return; }           // sahne kurulamazsa sayfa düz haliyle kalır: bütün yazı okunur
  root.classList.add('js'); if (RM) { root.classList.add('rm'); stage.still = true; }

  var HAND = 0.42;                               // geçiş, bölüm bitmeden 0.7 ekran önce başlar
  var vw = 1, vh = 1, y = 0, ys = 0, fixedT = null, snap = false, t0 = 0, lastTs = 0, raf = 0, time = 0;
  var secs = [].map.call(doc.querySelectorAll('.sc'), function (el) {
    var items = [].map.call(el.querySelectorAll('[data-at]'), function (it) { var a = it.getAttribute('data-at').split(' '); return { el: it, a: +a[0], b: +a[1], o: -1, ty: -1, f: it.hasAttribute('tabindex') || !!it.querySelector('button, a, [tabindex]') }; });
    return { el: el, k: +el.getAttribute('data-scene'), under: el.querySelector('.under'), frame: el.querySelector('.frame'), items: items, top: 0, h: 1, p: 0, T: 0, vis: 0, uy: null, uv: null };
  });
  var byScene = {}; secs.forEach(function (s) { byScene[s.k] = s; });
  var pr = [0, 0, 0], pr2 = [0, 0, 0];

  /* ---------- ölçü ---------- */
  function measure() {
    vw = root.clientWidth; vh = window.innerHeight;
    // Kısa ekran kararı adres çubuğu açıkkenki yüksekliğe göredir: çubuk gizlenince düzen değişip sayfa zıplamasın
    var fh = byScene[1].frame.offsetHeight || vh, phone = vw <= 760 && vw <= vh;
    root.classList.toggle('short', phone && fh <= 700); root.classList.toggle('tiny', phone && fh <= 600);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    stage.resize(canvas.clientWidth || vw, canvas.clientHeight || vh, dpr);
    stage.short = phone && fh <= 700;
    stage.tab = !!(window.matchMedia && window.matchMedia('(min-width: 761px) and (max-aspect-ratio: 4/5)').matches);   // dik tablet: css ile aynı koşul
    var sy = window.pageYOffset;
    secs.forEach(function (s) { var r = s.el.getBoundingClientRect(); s.top = r.top + sy; s.h = r.height; });
    var mob = phone, sh = phone && fh <= 820;     // telefonda bazı yazılar sırayla gelir: aynı yeri paylaşırlar
    secs.forEach(function (s) { s.items.forEach(function (it) { var v = ((sh && it.el.getAttribute('data-s')) || (mob && it.el.getAttribute('data-m')) || it.el.getAttribute('data-at')).split(' '); it.a = +v[0]; it.b = +v[1]; }); });
    measureTokens(); measureField();
  }

  /* ---------- kaydırmadan hikâyeye ---------- */
  function progress(yy) {
    for (var i = 0; i < secs.length; i++) {
      var s = secs[i]; s.p = c01((yy - s.top) / Math.max(1, s.h - vh));
      s.T = i < secs.length - 1 ? c01((yy - (s.top + s.h - vh - HAND * vh)) / ((HAND + 1) * vh)) : 0;
    }
  }
  var ST = { a: 1, b: 1, T: 0 };
  function story(yy) {
    var idx = -1, i;
    for (i = 0; i < secs.length - 1; i++) if (yy > secs[i].top + secs[i].h - vh - HAND * vh) idx = i;
    if (idx < 0) { ST.a = ST.b = secs[0].k; ST.T = 0; return ST; }
    var T = c01((yy - (secs[idx].top + secs[idx].h - vh - HAND * vh)) / ((HAND + 1) * vh));
    ST.a = secs[idx].k; ST.b = secs[idx + 1].k; ST.T = T;
    if (T >= 1) { ST.a = ST.b; ST.T = 0; }
    return ST;
  }

  /* yapışık çerçeve, sabitlenmeden önce ve sonra ekranda ne kadar kaymış durur */
  function fo(s) { return y < s.top ? s.top - y : (y > s.top + s.h - vh ? s.top + s.h - vh - y : 0); }

  /* ---------- yazı: kaydırmaya bağlı, geri alınabilir ---------- */
  function setO(it, o, ty) {
    o = Math.round(o * 200) / 200; ty = RM ? 0 : Math.round(ty);
    if (o !== it.o) { it.o = o; it.el.style.opacity = o; if (it.f) it.el.style.pointerEvents = o < 0.3 ? 'none' : ''; else it.el.style.visibility = o <= 0 ? 'hidden' : 'visible'; }
    if (ty !== it.ty) { it.ty = ty; it.el.style.transform = ty ? 'translate3d(0,' + ty + 'px,0)' : ''; }
  }
  function applyText(yy) {
    progress(yy);
    for (var i = 0; i < secs.length; i++) {
      var s = secs[i], near = yy > s.top - vh * 1.02 && yy < s.top + s.h + 2;
      var ein = i === 0 ? 1 : sstep(s.top - 0.42 * vh, s.top - 0.03 * vh, yy), vis = near ? ein * (1 - sstep(0.03, 0.36, s.T)) : 0;
      s.vis = vis;
      if (s.under) {
        var uy = yy < s.top ? s.top - yy : (yy > s.top + s.h - vh ? s.top + s.h - vh - yy : 0), uv = near && vis > 0;
        if (uv !== s.uv) { s.uv = uv; s.under.style.visibility = uv ? 'visible' : 'hidden'; }
        uy = Math.round(uy); if (uv && uy !== s.uy) { s.uy = uy; s.under.style.transform = uy ? 'translate3d(0,' + uy + 'px,0)' : ''; }
      }
      for (var j = 0; j < s.items.length; j++) {
        var it = s.items[j], win = (it.a > 0 ? sstep(it.a, it.a + 0.05, s.p) : 1) * (it.b < 1 ? 1 - sstep(it.b - 0.05, it.b, s.p) : 1);
        setO(it, vis * win, (1 - win) * (s.p < (it.a + it.b) / 2 ? 22 : -22));
      }
    }
  }

  /* ---------- 3 · gün bandı ---------- */
  var S3 = byScene[3], DAY = EF.DAY, D = { off: 0, offT: 0, now: 420, block: -1, base: 420, five: -1, drag: null };
  var elNowTime = $('nowTime'), elNowTitle = $('nowTitle'), elDial = $('dial'), elTick = elDial.querySelector('.tick'), elTickTime = $('tickTime'), elLabels = $('labels');
  var labels = BLOCKS.map(function (b, k) {
    if (k === 0) return { el: null };
    var sp = doc.createElement('span'); sp.textContent = b[0];
    var sm = doc.createElement('small'); sm.textContent = fmt(b[1]) + ' · ' + (k === 12 ? 540 : b[2]) + ' dk'; sp.appendChild(sm);
    if (k === 6) sp.className = 'sigb';
    elLabels.appendChild(sp); return { el: sp, o: -1, tr: '', cur: false, c0: DAY.cs[k], c1: DAY.cs[k] + b[2] / DAY.ROWS };
  });
  function blockAt(m) { return stage.blockOf[Math.floor(clamp(m, 0, 1439))]; }
  function updateDial(dt) {
    var q = c01(S3.p * 1.1); D.base = 420 + q * 345;
    D.off += (D.offT - D.off) * (snap || RM ? 1 : 1 - Math.exp(-dt * 6));
    if (S3.vis <= 0 && !D.drag && Math.abs(D.offT) > 0 && (y < S3.top - vh || y > S3.top + S3.h)) { D.offT = 0; }
    var now = clamp(D.base + D.off, 420, 1325); D.now = now; stage.dial.now = now;
    var f = c01((now - 380) / (1290 - 380)); stage.sun = [-1.35 + 2.7 * f, 0.2 + 0.95 * Math.pow(Math.sin(Math.PI * f), 0.9)];
    var k = blockAt(now);
    if (k !== D.block) { D.block = k; elNowTitle.textContent = BLOCKS[k][0]; elNowTime.textContent = fmt(BLOCKS[k][1]); }
    var five = Math.floor(now / 5);
    if (five !== D.five) { D.five = five; var tx = fmt(five * 5); elTickTime.textContent = tx; elDial.setAttribute('aria-valuenow', five * 5); elDial.setAttribute('aria-valuetext', tx + ', ' + BLOCKS[k][0]); }
  }
  function placeDial() {
    var vis = S3.vis; if (vis <= 0.001) { if (D.shown) { D.shown = false; elLabels.style.visibility = 'hidden'; elTick.style.visibility = 'hidden'; } return; }
    if (!D.shown) { D.shown = true; elLabels.style.visibility = 'visible'; elTick.style.visibility = 'visible'; }
    var R = DAY.R, top = elDial.offsetTop + fo(S3), nc = DAY.col(D.now), LIM = Math.asin(Math.min(1, 0.24933 * stage.aspect * stage.cam[3] / R)) * 1.12, k;
    stage.project(0, DAY.top + 0.075, R, pr); elTick.style.transform = 'translate3d(' + pr[0].toFixed(1) + 'px,' + (pr[1] - top).toFixed(1) + 'px,0)'; elTick.style.opacity = vis.toFixed(2);
    for (k = 1; k < labels.length; k++) {
      var L = labels[k], lo = Math.max((L.c0 - nc) * DAY.dth, -LIM), hi = Math.min((L.c1 - nc) * DAY.dth, LIM), w = hi - lo, th = (lo + hi) / 2, cur = k === D.block;
      var o = w <= 0 ? 0 : vis * sstep(0.015, 0.07, w) * (1 - sstep(0.62 * LIM, 0.9 * LIM, Math.abs(th))) * (th < -0.02 && !cur ? 0.6 : 1);
      o = Math.round(o * 50) / 50;
      if (o !== L.o) { L.o = o; L.el.style.opacity = o; L.el.style.visibility = o > 0 ? 'visible' : 'hidden'; }
      if (cur !== L.cur) { L.cur = cur; L.el.classList.toggle('cur', cur); }
      if (o > 0) { stage.project(Math.sin(th) * R, DAY.Y0 - 0.075, Math.cos(th) * R, pr); var tr = 'translate3d(' + pr[0].toFixed(1) + 'px,' + (pr[1] - top).toFixed(1) + 'px,0) translate(-50%,0)'; if (tr !== L.tr) { L.tr = tr; L.el.style.transform = tr; } }
    }
  }
  function goNext(hop) {
    var k = D.block, next = BLOCKS[k][1] + BLOCKS[k][2] + 0.5; if (k >= 12) next = 420.5;
    if (hop && !RM) { stage.dial.hop = time; stage.dial.hopBlock = k; setTimeout(function () { D.offT = next - D.base; kick(); }, 520); }
    else D.offT = next - D.base;
    kick();
  }
  $('btnDone').addEventListener('click', function () { goNext(true); });
  $('btnSkip').addEventListener('click', function () { goNext(false); });
  $('btnLater').addEventListener('click', function () { D.offT = clamp(D.now + 15, 420, 1325) - D.base; kick(); });
  elDial.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    stage.project(0, DAY.Y0, DAY.R, pr); stage.project(DAY.PITCH * 4, DAY.Y0, DAY.R, pr2);     // dört sütun: yirmi dakika
    D.drag = { x: e.clientX, off: D.off, k: 20 / Math.max(6, pr2[0] - pr[0]) }; try { elDial.setPointerCapture(e.pointerId); } catch (er) {}
  });
  elDial.addEventListener('pointermove', function (e) { if (!D.drag) return; var o = D.drag.off - (e.clientX - D.drag.x) * D.drag.k; o = clamp(D.base + o, 420, 1325) - D.base; D.off = D.offT = o; kick(); });
  function endDrag() { D.drag = null; }
  elDial.addEventListener('pointerup', endDrag); elDial.addEventListener('pointercancel', endDrag);
  elDial.addEventListener('keydown', function (e) {
    var d = { ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15, PageUp: 60, PageDown: -60 }[e.key], to = null;
    if (d) to = D.now + d; else if (e.key === 'Home') to = 420; else if (e.key === 'End') to = 1320; else return;
    e.preventDefault(); D.offT = clamp(to, 420, 1325) - D.base; kick();
  });

  /* ---------- 4 · anlat: noktalar cümlenin altından akar, kelimeleri kayıtlara taşır ---------- */
  var S4 = byScene[4], elSay = $('say'), elRecs = $('recs'), words = [].slice.call(elSay.querySelectorAll('.w'));
  var toks = words.filter(function (w) { return w.classList.contains('tok'); }).map(function (w, i) { return { el: w, to: $(w.getAttribute('data-to')), swap: w.hasAttribute('data-swap'), dx: 0, dy: 0, sc: 1, i: i }; });
  var recParts = [].slice.call(elRecs.querySelectorAll('.recs-h, .rec-t, .chk, .recs-b, .sep')), chks = [].slice.call(elRecs.querySelectorAll('.chk')), recEls = [].slice.call(elRecs.querySelectorAll('.rec'));
  toks.forEach(function (t) { t.to.style.opacity = 0; });
  var s4last = -1;
  function measureTokens() {
    if (!toks) return;
    toks.forEach(function (t) { t.el.style.transform = ''; });
        s4last = -1;
    // noktaların yeri: önce ilk satırın altında tek bir çizgi; söylenen her kelimenin altına sırayla dizilirler
    var q = stage.sy, fr = S4.frame.getBoundingClientRect(), n = words.length, N = 1440, i, j, m = 0, mi = 0, total = 0, ord = [];
    for (i = 0; i < N; i++) if (!stage.sig[i]) ord.push(i); for (i = 0; i < N; i++) if (stage.sig[i]) ord.push(i);   // kırmızı doksan cümlenin sonunda kalır
    var rc = words.map(function (w) { var r = w.getBoundingClientRect(); total += r.width; return r; });
    if (total < 10) { q.ok = false; return; }
    var fs = parseFloat(getComputedStyle(words[0]).fontSize) || 40, r = clamp(fs * 0.033, 1.5, 2.3), ROWS = 3, py = r * 2.05;
    var l0 = 1e9, l1 = -1e9; rc.forEach(function (c) { if (Math.abs(c.top - rc[0].top) < c.height * 0.5) { if (c.left < l0) l0 = c.left; if (c.right > l1) l1 = c.right; } });
    var restY = rc[0].bottom - rc[0].height * 0.13 + py - fr.top, cnt = [], used = 0, perChk = [[], []];
    for (i = 0; i < n; i++) { cnt[i] = i === n - 1 ? N - used : Math.round(N * rc[i].width / total); used += cnt[i]; }
    for (i = 0; i < n; i++) {
      var c = rc[i], ti = -1; for (j = 0; j < toks.length; j++) if (toks[j].el === words[i]) ti = j;
      var cols = Math.ceil(cnt[i] / ROWS);
      for (j = 0; j < cnt[i] && mi < N; j++, mi++) {
        m = ord[mi];
        q.ux[m] = c.left - fr.left + (Math.floor(j / ROWS) + 0.5) / cols * c.width; q.uy[m] = c.bottom - c.height * 0.13 + (j % ROWS) * py - fr.top;
        q.rx[m] = l0 - fr.left + (mi + 0.5) / N * (l1 - l0); q.ry[m] = restY; q.um[m] = (i + j / cnt[i]) / n; q.ti[m] = ti;
        if (ti >= 0) perChk[ti < 2 ? 0 : 1].push(m);
      }
    }
    perChk.forEach(function (list, ci) { // taşınan kelimelerin noktaları onay kutusunu doldurur
      var b = chks[ci].getBoundingClientRect(), g = Math.ceil(Math.sqrt(list.length)), pad = r * 0.8;
      list.forEach(function (mm, jj) { q.tx[mm] = b.left - fr.left + pad + ((jj % g) + 0.5) / g * (b.width - 2 * pad); q.ty[mm] = b.top - fr.top + pad + (Math.floor(jj / g) + 0.5) / g * (b.height - 2 * pad); });
    });
    q.r = r; q.ok = true;
  }
  function easeIO(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function updateSay() {
    var p = S4.p, vis = S4.vis, spoken = c01((p - 0.03) / 0.36), e = sstep(0.46, 0.74, p), n = words.length, i;
    stage.wave.spoken = spoken; stage.wave.e = e; stage.sy.off = fo(S4);
    var keyv = Math.round(p * 1500) + Math.round(vis * 100) * 2000; if (keyv === s4last) return; s4last = keyv;
    for (i = 0; i < n; i++) {
      var w = words[i], tok = w.classList.contains('tok'), wo = 0.16 + 0.84 * sstep(i / n - 0.02, i / n + 0.07, spoken * 1.08);
      if (!tok) w.style.opacity = (vis * wo).toFixed(3);
    }
    var card = sstep(0.3, 0.85, e);
    for (i = 0; i < toks.length; i++) {
      var t = toks[i], ei = easeIO(c01((e - t.i * 0.07) / 0.79)), sw = sstep(0.72, 1, ei), go = sstep(0.04, 0.42, ei), tw = toks[i].el;
      var wi = words.indexOf(tw), wo2 = 0.16 + 0.84 * sstep(wi / n - 0.02, wi / n + 0.07, spoken * 1.08);
      // kelime uçmaz: kendi çizgisine iner ve noktalarına karışır; noktalar kayda gider, kelime orada yeniden yazılır. Böylece okunan hiçbir satırın üstünden geçmez
      tw.style.transform = go > 0 && !RM ? 'translate3d(0,' + (go * 0.16).toFixed(3) + 'em,0) scale(1,' + (1 - 0.5 * go).toFixed(3) + ')' : '';
      tw.style.opacity = (vis * wo2 * (1 - go)).toFixed(3);
      t.to.style.opacity = (vis * sw).toFixed(3);
    }
    elSay.style.setProperty('--gap', (vis * sstep(0.12, 0.6, e)).toFixed(3));   // giden kelimenin yerinde ince bir çizgi kalır
    for (i = 0; i < recParts.length; i++) recParts[i].style.opacity = (vis * card).toFixed(3);
    var live = vis * card > 0.6; elRecs.style.pointerEvents = live ? 'auto' : 'none'; elRecs.style.opacity = (vis * card).toFixed(3); elSay.style.visibility = vis > 0 ? 'visible' : 'hidden';
    elRecs.style.setProperty('--card', (vis * card).toFixed(3));
  }
  var btnSave = $('btnSave'), saveT = 0;
  btnSave.addEventListener('click', function () { btnSave.textContent = 'Kaydettim!'; stage.wave.ripple = time; clearTimeout(saveT); saveT = setTimeout(function () { btnSave.textContent = 'Doğru, kaydet'; }, 2600); kick(); });
  $('btnRe').addEventListener('click', function () { window.scrollTo({ top: S4.top + 2, behavior: RM ? 'auto' : 'smooth' }); });

  /* ---------- 5 · takım: on beş halka ---------- */
  var S5 = byScene[5], TEAM = EF.TEAM, elField = $('field'), elFsum = $('fsum'), fieldR = null;
  function durTx(min) { return Math.floor(min / 60) + ' sa' + (min % 60 ? ' ' + (min % 60) + ' dk' : ''); }
  var SETS = [{}, {}, {}];
  TEAM.forEach(function (T, a) { if (!T.noform && T.min < 420) SETS[0][a] = durTx(T.min); if (T.pain) SETS[1][a] = T.pain; if (T.noform) SETS[2][a] = 'Yazmadı'; });
  var G = { user: -1, cur: -1, R: -1 }, fbtns = [].slice.call(doc.querySelectorAll('.filters button')), elTags = $('tags');
  var tags = TEAM.map(function (T) { var sp = doc.createElement('span'); sp.appendChild(doc.createTextNode(T.n)); var sm = doc.createElement('small'); sp.appendChild(sm); sp.style.visibility = 'hidden'; elTags.appendChild(sp); return { el: sp, sm: sm, o: 0, tr: '' }; });
  fbtns.forEach(function (b) { b.addEventListener('click', function () { G.user = +b.getAttribute('data-f'); kick(); }); });
  function measureField() { var fr = S5.frame.getBoundingClientRect(), r = elField.getBoundingClientRect(); fieldR = { x0: r.left - fr.left, y0: r.top - fr.top, x1: r.right - fr.left, y1: r.bottom - fr.top, off: 0 }; stage.grp = fieldR; }
  function updateGroup(dt) {
    if (S5.vis <= 0 && (y < S5.top - vh || y > S5.top + S5.h)) G.user = -1;
    var auto = S5.p < 0.56 ? 0 : S5.p < 0.78 ? 1 : 2, cur = G.user >= 0 ? G.user : auto, k = snap || RM ? 1 : 1 - Math.exp(-dt * 5), a;
    if (cur !== G.cur) {
      G.cur = cur; fbtns.forEach(function (b, i) { b.setAttribute('aria-pressed', i === cur ? 'true' : 'false'); });
      var list = []; for (a = 0; a < 15; a++) { tags[a].sm.textContent = SETS[cur][a] || ''; if (SETS[cur][a]) list.push(TEAM[a].n + ' ' + SETS[cur][a].toLowerCase()); }
      elFsum.textContent = list.join(' · ');
    }
    for (a = 0; a < 15; a++) stage.hl[a] += ((SETS[cur][a] ? 1 : 0) - stage.hl[a]) * k;
    if (fieldR) fieldR.off = fo(S5);
  }
  function placeTags() {
    var vis = S5.vis, off = fieldR ? fieldR.off : 0, Rp = Math.round(stage.gR);
    if (Rp !== G.R) { G.R = Rp; elTags.style.fontSize = clamp(Rp * 0.34, 11, 15).toFixed(1) + 'px'; elTags.classList.toggle('tiny', Rp < 27); }
    for (var a = 0; a < 15; a++) {
      var t = tags[a], o = Math.round(vis * (0.74 + 0.26 * sstep(0.3, 0.9, stage.hl[a])) * 50) / 50;
      if (o !== t.o) { t.o = o; t.el.style.opacity = o; t.el.style.visibility = o > 0 ? 'visible' : 'hidden'; }
      if (o > 0) { var tr = 'translate3d(' + stage.gC[a * 2].toFixed(1) + 'px,' + (stage.gC[a * 2 + 1] - off).toFixed(1) + 'px,0) translate(-50%,-50%)'; if (tr !== t.tr) { t.tr = tr; t.el.style.transform = tr; } }
    }
  }

  /* ---------- 6 · veli karar verir ---------- */
  var S6 = byScene[6], sws = [].slice.call(doc.querySelectorAll('.perm button')), elSeen = $('seen'), REGN = ['uyku', 'yemek', 'antrenman', 'ağrı', 'hastalık', 'kitap'], regT = [1, 0, 1, 1, 0, 0];
  var PARTS = [['Uyku', 1.6], ['Yemek', 1.06], ['Antrenman', 0.7], ['Ağrı', 0.47], ['Hastalık', 1.3], ['Kitap', 0.9]], elParts = $('parts'), partsOn = null;
  var parts = PARTS.map(function (P) { var sp = doc.createElement('span'); sp.appendChild(doc.createTextNode(P[0])); var sm = doc.createElement('small'); sp.appendChild(sm); elParts.appendChild(sp); return { el: sp, sm: sm, y: P[1], tr: '' }; });
  function seenText() {
    var on = sws.filter(function (b) { return b.getAttribute('aria-checked') === 'true'; }).map(function (b) { return REGN[+b.getAttribute('data-reg')]; });
    elSeen.textContent = on.length === 0 ? 'Antrenör şu an hiçbir bölümü görmüyor.' : on.length === 6 ? 'Antrenör şu an altı bölümün hepsini görüyor.' : 'Antrenör şu an ' + on.length + ' bölümü görüyor: ' + on.join(', ') + '.';
    parts.forEach(function (p, i) { p.sm.textContent = regT[i] ? 'antrenör görür' : 'antrenöre kapalı'; p.el.className = regT[i] ? '' : 'off'; });
  }
  sws.forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', v ? 'true' : 'false'); regT[+b.getAttribute('data-reg')] = v ? 1 : 0; seenText(); kick(); }); });
  function updateReg(dt) { var k = snap || RM ? 1 : 1 - Math.exp(-dt * 7); for (var i = 0; i < 6; i++) stage.reg[i] += (regT[i] - stage.reg[i]) * k; }
  function placeParts() {
    var vis = S6.vis, on = vis > 0.001; if (on !== partsOn) { partsOn = on; elParts.style.visibility = on ? 'visible' : 'hidden'; } if (!on) return;
    elParts.style.opacity = vis.toFixed(2);
    var off = fo(S6), rx = stage.right[0] * 0.4, rz = stage.right[2] * 0.4;
    for (var i = 0; i < 6; i++) { var p = parts[i]; stage.project(rx, p.y, rz, pr); var tr = 'translate3d(' + pr[0].toFixed(1) + 'px,' + (pr[1] - off).toFixed(1) + 'px,0) translate(0,-50%)'; if (tr !== p.tr) { p.tr = tr; p.el.style.transform = tr; } }
  }
  for (var ri = 0; ri < 6; ri++) stage.reg[ri] = regT[ri];
  seenText();

  /* ---------- saat ---------- */
  var elClock = $('clock'), clockTx = '', CLK = { 1: [320, 350], 2: [365, 410], 4: [785, 800], 5: [945, 1005], 6: [1215, 1245], 7: [1320, 1740], 8: [400, 420] };
  function updateClock() {
    var s = secs[0], i; for (i = 0; i < secs.length; i++) if (y >= secs[i].top - vh * 0.5) s = secs[i];
    var m = s.k === 3 ? D.now : CLK[s.k][0] + (CLK[s.k][1] - CLK[s.k][0]) * s.p, tx = fmt(m);
    if (tx !== clockTx) { clockTx = tx; elClock.textContent = tx; }
  }

  /* ---------- gök ve yazı rengi ---------- */
  var SKYK = ['top', 'mid', 'low', 'hor', 'gnd', 'bot'], skyTx = {}, isDay = null;
  function setVar(k, v) { if (skyTx[k] !== v) { skyTx[k] = v; root.style.setProperty('--' + k, v); } }
  function updateSky() {
    var sk = stage.sky, l = stage.look, i;
    for (i = 0; i < 6; i++) setVar(SKYK[i], EF.rgbCss(sk[SKYK[i]]));
    setVar('hy', (stage.hy * 100).toFixed(2) + '%'); setVar('my', (stage.my * 100).toFixed(2) + '%'); setVar('ly', (stage.ly * 100).toFixed(2) + '%');
    // ufuktaki ışık: güneşin olduğu yanda
    var L = stage.Lw, f = stage.fwd, r = stage.right, hl = Math.sqrt(L[0] * L[0] + L[2] * L[2]) || 1, df = (L[0] * f[0] + L[2] * f[2]) / hl, dr = (L[0] * r[0] + L[2] * r[2]) / hl;
    var gx = df > 0.25 ? clamp(((dr / df) / (0.24933 * stage.aspect) + stage.cam[6]) * 50 + 50, -10, 110) : (dr > 0 ? 108 : -8), g = sk.hor;
    setVar('gx', gx.toFixed(1) + '%');
    setVar('glow', 'rgba(' + Math.round(g[0] * 255) + ',' + Math.round(g[1] * 255) + ',' + Math.round(g[2] * 255) + ',' + (l.glow * 0.6).toFixed(3) + ')');
    var day = EF.lum(sk.top) > 0.19;             // 0.19: mürekkep ve tebeşirin eşit okunduğu parlaklık
    if (day !== isDay) { isDay = day; root.classList.toggle('day', day); }
  }

  /* ---------- kare ---------- */
  var perf = { n: 0, sum: 0, max: 0 }, rmScene = -1, introOn = false;
  function frame(ts) {
    raf = 0;
    var c0 = performance.now();
    if (!t0) { t0 = ts; lastTs = ts; }
    var dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000)); lastTs = ts;
    time = fixedT !== null ? fixedT : (ts - t0) / 1000;
    y = window.pageYOffset;
    if (snap || RM || Math.abs(y - ys) < 0.4) ys = y; else ys += (y - ys) * (1 - Math.exp(-dt * 11));
    applyText(y);
    updateDial(dt); updateSay(); updateGroup(dt); updateReg(dt);
    var st = story(ys), a = st.a, b = st.b, T = st.T;
    if (RM) {
      var sc = T > 0.5 ? b : a; a = b = sc; T = 0;
      if (rmScene !== sc && rmScene !== -1 && fixedT === null) { canvas.style.opacity = 0; rmScene = sc; setTimeout(function () { canvas.style.opacity = 1; kick(); }, 240); return; }
      rmScene = sc;
    }
    if (introOn) { stage.intro = Math.min(1, stage.intro + dt / 2.7); if (stage.intro >= 1) introOn = false; }
    stage.frame(time, a, b, T);
    updateSky(); placeDial(); placeTags(); placeParts(); updateClock();
    var c1 = performance.now() - c0; perf.n++; perf.sum += c1; if (c1 > perf.max) perf.max = c1;
    if (!RM && fixedT === null && !doc.hidden) raf = requestAnimationFrame(frame);
    else if (RM && (Math.abs(D.offT - D.off) > 0.01)) kick();
  }
  function kick() { if (!raf && !doc.hidden) raf = requestAnimationFrame(frame); }

  window.addEventListener('scroll', kick, { passive: true });
  var rz = 0; window.addEventListener('resize', function () { cancelAnimationFrame(rz); rz = requestAnimationFrame(function () { measure(); if (doc.hidden) return; cancelAnimationFrame(raf); frame(performance.now()); }); });
  doc.addEventListener('visibilitychange', function () { if (!doc.hidden) { lastTs = performance.now(); kick(); } });
  window.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { stage.pointer[0] = (e.clientX / vw - 0.5) * 2; stage.pointer[1] = (e.clientY / vh - 0.5) * 2; } }, { passive: true });
  stage.onRestore = function () { measure(); kick(); };
  // klavyeyle gelen odak, görünmeyen bir düğmede kalmasın
  // (parmak ya da fareyle dokunulan düğme zaten görünür; o an kaydırmak dokunuşu boşa düşürür)
  var byPointer = false;
  window.addEventListener('pointerdown', function () { byPointer = true; }, { capture: true, passive: true });
  window.addEventListener('keydown', function () { byPointer = false; }, true);
  doc.addEventListener('focusin', function (e) {
    if (byPointer) return;
    var sc = e.target.closest ? e.target.closest('.sc') : null; if (!sc) return;
    var s = byScene[+sc.getAttribute('data-scene')], a = 0.16, b = 0.97;
    if (e.target.closest('.recs')) { a = 0.76; b = 0.88; }
    else { var holder = e.target.closest('[data-at]'); for (var i = 0; holder && i < s.items.length; i++) if (s.items[i].el === holder) { a = Math.max(a, s.items[i].a + 0.07); b = Math.min(b, s.items[i].b - 0.07); } }
    var inView = y >= s.top - 2 && y <= s.top + s.h - vh + 2 && s.p >= a && s.p <= b;
    if (!inView) window.scrollTo(0, s.top + (a + b) / 2 * (s.h - vh));
  });

  measure();
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { measure(); kick(); });
  window.addEventListener('load', function () { measure(); kick(); });
  if (!RM && window.pageYOffset < 20 && !/[?&]nointro\b/.test(location.search)) { stage.intro = 0; introOn = true; }
  kick();

  /* denetim için: kaydırmayı ve zamanı elle ver, tek kare çiz */
  window.__ef = {
    stage: stage, secs: secs, perf: perf, dial: D,
    at: function (k, p) { var s = byScene[k]; return Math.round(s.top + p * (s.h - vh)); },
    set: function (yy, t, intro) {
      fixedT = t; snap = true; introOn = false; stage.intro = intro === undefined ? 1 : intro; cancelAnimationFrame(raf); raf = 0;
      window.scrollTo(0, yy); var n = performance.now(); frame(n); frame(n + 16);
      return { y: window.pageYOffset, a: ST.a, b: ST.b, T: +ST.T.toFixed(3), mode: stage.mode, day: isDay };
    },
    free: function () { fixedT = null; snap = false; kick(); }
  };
})();
