/* Equry Fit · 1.440
   stage.js: 1.440 nokta, tek sahne. Noktalar sayfadan hiç çıkmaz; yalnızca yeniden dizilir. */
(function () {
  'use strict';
  var EF = window.EF, N = 1440, PI = Math.PI, TAU = PI * 2;
  var SIG0 = 1020, SIGN = 90;

  /* maç günü: [ad, başlangıç dakikası, süre]. Toplam 1.440. Kırmızı doksan dakika maçtır. */
  var BLOCKS = EF.BLOCKS = [
    ['Uyku', 0, 420], ['Kahvaltı', 420, 45], ['Yol', 465, 45], ['Okul', 510, 420], ['Ara öğün', 930, 30], ['Yol ve ısınma', 960, 60],
    ['Maç', 1020, 90], ['Duş ve yol', 1110, 45], ['Akşam yemeği', 1155, 45], ['Ders', 1200, 60], ['Kitap', 1260, 30],
    ['Yatış hazırlığı', 1290, 30], ['Uyku', 1320, 120]
  ];
  /* takım: yatış ve kalkış saati (dakika). Halkada bir nokta 15 dakikadır; yaylar bu saatlerden çizilir. */
  var TEAM = EF.TEAM = [
    { n: 'Deniz', bed: 1320, wake: 420 }, { n: 'Ege', bed: 30, wake: 405 }, { n: 'Mert', bed: 1335, wake: 420 }, { n: 'Elif', bed: 1305, wake: 405 },
    { n: 'Zeynep', bed: 1320, wake: 405, noform: 1 }, { n: 'Can', bed: 1350, wake: 435 }, { n: 'Duru', bed: 1320, wake: 420 }, { n: 'Kerem', bed: 1335, wake: 435 },
    { n: 'Ada', bed: 60, wake: 405 }, { n: 'Poyraz', bed: 1320, wake: 405, pain: 'Sağ diz' }, { n: 'Defne', bed: 1305, wake: 420 }, { n: 'Emir', bed: 1350, wake: 420, noform: 1 },
    { n: 'Nil', bed: 1320, wake: 435 }, { n: 'Bora', bed: 15, wake: 405 }, { n: 'İpek', bed: 1335, wake: 420 }
  ];
  TEAM.forEach(function (T) { T.min = (T.wake - T.bed + 1440) % 1440; T.bq = T.bed / 15; T.dur = T.noform ? 0 : T.min / 15; });

  function rng(seed) { return function () { seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function sstep(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function ease(t) { // ağırlığı olan hareket: önce hafif geri çekilir, sonunda hafif taşar ve oturur
    var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    return e - 0.035 * Math.sin(TAU * t);
  }

  /* ---------- renk: OKLab içinde karıştır, arada çamur olmasın ---------- */
  function hex(h) { return [parseInt(h.substr(1, 2), 16) / 255, parseInt(h.substr(3, 2), 16) / 255, parseInt(h.substr(5, 2), 16) / 255]; }
  function lin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function gam(c) { c = clamp(c, 0, 1); return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }
  function toLab(h) {
    var c = hex(h), r = lin(c[0]), g = lin(c[1]), b = lin(c[2]);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function fromLab(L, o) {
    var l = L[0] + 0.3963377774 * L[1] + 0.2158037573 * L[2], m = L[0] - 0.1055613458 * L[1] - 0.0638541728 * L[2], s = L[0] - 0.0894841775 * L[1] - 1.291485548 * L[2];
    l = l * l * l; m = m * m * m; s = s * s * s;
    o[0] = gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s); o[1] = gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s); o[2] = gam(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
    return o;
  }
  EF.rgbCss = function (c) { return 'rgb(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ')'; };
  EF.lum = function (c) { return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]); };


  /* ---------- günün ışığı: sahne başına gök, ufuk, ışık, gölge ----------
     top, mid, low, hor: gök (yukarıdan ufka); gnd, bot: yer (ufuktan öne); hz: ufuk çizgisi var mı
     lit, shd: tebeşir noktaların aydınlık ve gölge rengi; amb: dolgu ışığı; rim: kenar ışığı; glow: ufuktaki ışığın gücü */
  var LOOKS = [
    { top: '#0A1120', mid: '#14213A', low: '#22324E', hor: '#C27C5C', gnd: '#1C2235', bot: '#0B101D', hz: 1, lit: '#FFE0C6', shd: '#141D33', day: 0, az: 3.4, el: 0.1, amb: 0.28, rim: 1.15, glow: 0.2, sh: 0.55, shs: 0.9, dof: 0.5, warm: 0 },  // 0 çizgi
    { top: '#0A1120', mid: '#14213A', low: '#22324E', hor: '#C27C5C', gnd: '#1C2235', bot: '#0B101D', hz: 1, lit: '#FFE0C6', shd: '#141D33', day: 0, az: 3.4, el: 0.1, amb: 0.28, rim: 1.15, glow: 0.2, sh: 0.55, shs: 0.9, dof: 0.5, warm: 0 },  // 1 şafaktan önce
    { top: '#07111E', mid: '#0F2640', low: '#1F3A54', hor: '#7FA0B4', gnd: '#101D2D', bot: '#060C17', hz: 1, lit: '#DDEAF6', shd: '#0B1524', day: 0, az: 2.6, el: 0.12, amb: 0.14, rim: 0.5, glow: 0.0, sh: 0.4, shs: 0.6, dof: 1.5, warm: 0 },   // 2 kalan 1.350: soğuk, boş
    { top: '#B3CDE1', mid: '#CEDFEA', low: '#E9F0F3', hor: '#E9F0F3', gnd: '#E9F0F3', bot: '#E9F0F3', hz: 0, lit: '#F6F7F5', shd: '#42526F', day: 1, az: -0.9, el: 0.6, amb: 0.3, rim: 0, glow: 0, sh: 0.5, shs: 1.3, dof: 0.12, warm: 0 },       // 3 sabah
    { top: '#F6F7F5', mid: '#F6F7F5', low: '#ECEFEE', hor: '#ECEFEE', gnd: '#ECEFEE', bot: '#ECEFEE', hz: 0, lit: '#F6F7F5', shd: '#42526F', day: 1, az: 0.3, el: 1.2, amb: 0.3, rim: 0, glow: 0, sh: 0.0, shs: 0, dof: 0.0, warm: 0 },          // 4 öğle
    { top: '#F3E2D3', mid: '#EFD6C3', low: '#E7C3A8', hor: '#E7C3A8', gnd: '#E7C3A8', bot: '#E7C3A8', hz: 0, lit: '#F6F7F5', shd: '#42526F', day: 1, az: 0.4, el: 1.0, amb: 0.3, rim: 0, glow: 0, sh: 0.0, shs: 0, dof: 0.0, warm: 1 },          // 5 ikindi
    { top: '#0E1626', mid: '#223150', low: '#3E4D69', hor: '#8A4A30', gnd: '#261D1B', bot: '#120E0E', hz: 1, lit: '#FFD3A3', shd: '#141B2C', day: 0, az: 0.5, el: 0.5, amb: 0.16, rim: 0.35, glow: 0.25, sh: 0.6, shs: 0.5, dof: 0.3, warm: 0 },  // 6 akşam, evde
    { top: '#04070E', mid: '#070C18', low: '#0B1322', hor: '#0B1322', gnd: '#0B1322', bot: '#0B1322', hz: 0, lit: '#C6D3E8', shd: '#0C1424', day: 0, az: -0.6, el: 0.7, amb: 0.25, rim: 0, glow: 0, sh: 0.0, shs: 0, dof: 0.0, warm: 0 },         // 7 gece
    { top: '#1B3558', mid: '#3E648F', low: '#7892B0', hor: '#F6C59B', gnd: '#33415A', bot: '#18243A', hz: 1, lit: '#FFF2E0', shd: '#2B3C5B', day: 0, az: 1.95, el: 0.2, amb: 0.34, rim: 0.6, glow: 1.0, sh: 0.5, shs: 1.3, dof: 0.4, warm: 0 }   // 8 gün doğuyor
  ];
  var CK = ['top', 'mid', 'low', 'hor', 'gnd', 'bot', 'lit', 'shd'], SK = ['day', 'az', 'el', 'sh', 'shs', 'dof', 'warm', 'fall', 'blob', 'hz', 'amb', 'rim', 'glow', 'band'];
  LOOKS.forEach(function (l, i) { l.fall = i === 2 ? 40 : i === 3 ? 3 : 7; l.blob = i === 3 ? 1.6 : 2.2; l.band = i < 2 ? 0.045 : i === 2 ? 0.075 : 0.1; l.lab = {}; CK.forEach(function (k) { l.lab[k] = toLab(l[k]); }); });

  /* gün bandı: 1.440 dakika, beşer beşer üst üste; bölümler arasında boşluk */
  var DAY = EF.DAY = { ROWS: 5, PITCH: 0.056, GAP: 1.3, Y0: 0.1, cs: [] };
  (function () { var c = 0; BLOCKS.forEach(function (b, k) { DAY.cs.push(c); c += b[2] / DAY.ROWS + (k < 12 ? DAY.GAP : 0); }); DAY.CT = c; DAY.dth = TAU / c; DAY.R = c * DAY.PITCH / TAU; DAY.top = DAY.Y0 + (DAY.ROWS - 1) * DAY.PITCH; })();
  DAY.col = function (min) { min = clamp(min, 0, N - 0.001); var k = 0; while (k < 12 && min >= BLOCKS[k + 1][1]) k++; return DAY.cs[k] + (min - BLOCKS[k][1]) / DAY.ROWS; };

  /* ---------- kamera: [hedef x,y,z, uzaklık, yaw, pitch, kayma x, kayma y]; par: işaretçi sahneyi çevirsin mi ----------
     L yatay ekran, P telefon, T dik tablet, H kısa telefon (yoksa P). Yatayla telefon arasında oran kaydıkça karışır; tablet kendi kadrajını kullanır. */
  var CAMS = [
    { L: [0, 0.86, 0, 5.5, 0.52, -0.134, 0.4, 0.185], P: [0, 0.9, 0, 6.2, 0.5, -0.13, 0.1, -0.27], T: [0, 0.86, 0, 6.5, 0.52, -0.116, 0.12, -0.119], H: [0, 0.9, 0, 6.7, 0.5, -0.13, 0.1, -0.313], par: 1 },
    { L: [0, 0.86, 0, 5.5, 0.52, -0.134, 0.4, 0.185], P: [0, 0.9, 0, 6.2, 0.5, -0.13, 0.1, -0.27], T: [0, 0.86, 0, 6.5, 0.52, -0.116, 0.12, -0.119], H: [0, 0.9, 0, 6.7, 0.5, -0.13, 0.1, -0.313], par: 1 },
    { L: [0, 0.22, 0, 2.5, 0.4, 0.05, 0.1, -0.52], P: [0, 0.22, 0, 5.9, 0.4, 0.05, 0.14, -0.6], T: [0, 0.22, 0, 3.3, 0.4, 0.05, 0.0, -0.4], par: 1 },
    { L: [0, 0.2, DAY.R, 3.0, 0, 0.1, 0, -0.3], P: [0, 0.2, DAY.R, 4.6, 0, 0.1, 0, -0.42], T: [0, 0.2, DAY.R, 3.7, 0, 0.1, 0, -0.26], par: 0.4 },
    { L: [0, 0, 0, 6.3, 0, 0, 0, 0], P: [0, 0, 0, 6.3, 0, 0, 0, 0], par: 0 },
    { L: [0, 0, 0, 6.3, 0, 0, 0, 0], P: [0, 0, 0, 6.3, 0, 0, 0, 0], par: 0 },
    { L: [0, 0.88, 0, 4.25, 1.22, -0.08, 0.0, 0.0], P: [0, 0.86, 0, 6.77, 1.0, -0.1, 0.635, -0.386], T: [0, 0.86, 0, 5.5, 1.22, -0.08, 0.5, -0.25], nx: 0.14, par: 1 },
    { L: [0, 0, -1.0, 9.5, 0, 0.3, 0, -0.43], P: [0, 0, -1.0, 14, 0, 0.3, 0, -0.42], T: [0, 0, -1.0, 10.5, 0, 0.3, 0, -0.3], par: 0.5 },
    { L: [0, 0.9, 0, 4.4, 0.75, -0.16, -0.4, 0.1], P: [0, 0.86, 0, 7.28, 0.75, -0.05, -0.46, -0.398], T: [0, 0.86, 0, 5.7, 0.75, -0.08, -0.47, -0.3], H: [0, 0.86, 0, 8.0, 0.75, -0.05, -0.52, -0.398], par: 1 }
  ];
  /* geçişler: [gecikme sırası, yayılma, savrulma, yukarı, girdap] */
  var TRANS = [
    null,
    { key: 'h', sp: 0.62, amp: 0.5, up: 0.25, sw: 0.1 },     // 1→2 baştan aşağı dağılır
    { key: 'm', sp: 0.55, amp: 0.7, up: 0.5, sw: 0.22 },     // 2→3 sabahtan geceye dizilir
    { key: 'm', sp: 0.5, amp: 0.3, up: 0.3, sw: -0.12 },     // 3→4 bant açılır
    { key: 'a', sp: 0.6, amp: 0.4, up: 0.5, sw: 0.1 },       // 4→5 sporcu sporcu toplanır
    { key: 'r', sp: 0.5, amp: 0.5, up: 0.4, sw: 0.18 },      // 5→6
    { key: 'h', sp: 0.55, amp: 0.4, up: 0.2, sw: 0.1 },      // 6→7 baştan başlayıp sıraya
    { key: 'r', sp: 0.5, amp: 0.5, up: 0.3, sw: -0.15 }      // 7→8 hepsi döner
  ];

  function Stage(canvas) {
    var S = this, R = rng(1440), i, m;
    S.canvas = canvas; S.ok = false; S.mode = 'none';
    S.w = 1; S.h = 1; S.dpr = 1; S.aspect = 1;
    S.pointer = [0, 0]; S.ptr = [0, 0];
    S.intro = 1; S.still = false; S.tab = false; S.short = false;
    S.dial = { now: 420, hop: -1, hopBlock: -1 };
    S.wave = { spoken: 0, e: 0, ripple: -9 };
    S.hl = new Float32Array(15); for (i = 0; i < 15; i++) S.hl[i] = 1;
    S.reg = new Float32Array(6); for (i = 0; i < 6; i++) S.reg[i] = 1;

    /* --- her nokta bir dakikadır; kimliği sayfa boyunca değişmez --- */
    S.rnd = new Float32Array(N * 4); for (i = 0; i < N * 4; i++) S.rnd[i] = R();
    S.body = EF.makeBody(N, 45);
    S.bodyIdx = new Uint16Array(N); S.sig = new Uint8Array(N);
    var nb = 0;
    for (m = 0; m < N; m++) {
      if (m >= SIG0 && m < SIG0 + SIGN) { S.sig[m] = 1; S.bodyIdx[m] = S.body.nBody + (m - SIG0); }
      else S.bodyIdx[m] = nb++;
    }
    S.blockOf = new Uint8Array(N); S.dCol = new Float32Array(N); S.dRow = new Uint8Array(N);
    BLOCKS.forEach(function (b, k) { for (var j = 0; j < b[2]; j++) { S.blockOf[b[1] + j] = k; S.dCol[b[1] + j] = DAY.cs[k] + Math.floor(j / DAY.ROWS) + 0.5; S.dRow[b[1] + j] = j % DAY.ROWS; } });

    // takım: 15 sporcu, her biri 96 nokta. Kırmızı altı nokta halkada 17.00–18.30 yayına oturur.
    S.ath = new Uint8Array(N); S.slot = new Uint8Array(N);
    var ns = 0, ng = 0;
    for (m = 0; m < N; m++) {
      if (S.sig[m]) { S.ath[m] = ng % 15; S.slot[m] = 68 + Math.floor(ng / 15); ng++; }
      else { var q = Math.floor(ns / 15); S.ath[m] = ns % 15; S.slot[m] = q < 68 ? q : q + 6; ns++; }
    }
    S.gC = new Float32Array(30); S.gR = 40; S.grp = null;
    // gece: 540 uyku dakikası, saat saat dokuz sıra; 22.00'den başlar
    S.nightIdx = new Int16Array(N);
    for (m = 0; m < N; m++) S.nightIdx[m] = m >= 1320 ? m - 1320 : m < 420 ? 120 + m : -1;
    S.star = new Float32Array(N * 3);
    for (m = 0; m < N; m++) { S.star[m * 3] = (R() - 0.5) * 22; S.star[m * 3 + 1] = 0.6 + R() * 8.5; S.star[m * 3 + 2] = -9 - R() * 4; }
    // cümle: main.js ölçer, buraya piksel olarak yazar
    S.sy = { ok: false, off: 0, r: 2, ux: new Float32Array(N), uy: new Float32Array(N), rx: new Float32Array(N), ry: new Float32Array(N), tx: new Float32Array(N), ty: new Float32Array(N), um: new Float32Array(N), ti: new Int8Array(N) };

    // gecikme sıraları
    S.keyH = new Float32Array(N); S.keyM = new Float32Array(N); S.keyA = new Float32Array(N); S.keyR = new Float32Array(N);
    for (m = 0; m < N; m++) {
      var bi = S.bodyIdx[m];
      S.keyH[m] = S.sig[m] ? 1 : clamp((1.66 - S.body.p[bi * 3 + 1]) / 1.66 * 0.86 + S.rnd[m * 4] * 0.14, 0, 1);
      S.keyM[m] = m / N * 0.85 + S.rnd[m * 4 + 1] * 0.15;
      S.keyA[m] = S.ath[m] / 15 * 0.6 + S.slot[m] / 96 * 0.25 + S.rnd[m * 4 + 2] * 0.15;
      S.keyR[m] = S.rnd[m * 4 + 3];
    }

    function buf() { return { p: new Float32Array(N * 3), s: new Float32Array(N), t: new Float32Array(N), h: new Float32Array(N), v: new Float32Array(N) }; }
    S.A = buf(); S.B = buf(); S.F = buf();
    S.tp = new Float32Array(N * 3); S.tn = new Float32Array(N * 3);
    S.pose = EF.newPose();
    S.cam = new Float32Array(8); S.eye = [0, 0, 5]; S.fwd = [0, 0, -1]; S.right = [1, 0, 0]; S.upv = [0, 1, 0];
    S.VP = new Float32Array(16); S.Lw = [0, 1, 0]; S.Lv = new Float32Array(3);
    S.look = { lab: {} }; S.sky = {}; CK.forEach(function (k) { S.look.lab[k] = [0, 0, 0]; S.sky[k] = [0, 0, 0]; }); SK.forEach(function (k) { S.look[k] = 0; });
    S.hy = 1; S.my = 0.55; S.ly = 1; S.af = new Float32Array(6); S.wpp = 0.001; S.par = 1; S.pv = [0, 0, 0];
    S.vbuf = new Float32Array(N * 9); S.order = new Uint16Array(N); S.depth = new Float32Array(N);
    S.cnt = new Uint16Array(257);
    for (m = 0; m < N; m++) { S.vbuf[m * 9 + 7] = S.sig[m]; S.vbuf[m * 9 + 8] = S.rnd[m * 4 + 3]; }

    S.buildShoes();
    S.fills = [S.fillLine, S.fillRun, S.fillDust, S.fillDay, S.fillSay, S.fillGroup, S.fillParent, S.fillNight, S.fillEnd];
    S.initGL();
  }
  var SP = Stage.prototype;

  /* çıkarılmış kramponlar: 0 az önce çıkarılmış (biri devrik), 1 kapının yanında yan yana */
  SP.buildShoes = function () {
    var S = this; S.shoe = [];
    for (var k = 0; k < 2; k++) { var o = { p: new Float32Array(270), n: new Float32Array(270), s: new Float32Array(90), l: new Float32Array(90) }; EF.bootPair(k, o.p, o.n, o.s, o.l, 0, 1); S.shoe.push(o); }
  };
  SP.fillShoes = function (d, kind, sc, ox, oz, size) {
    var S = this, o = S.shoe[kind], L = S.Lw, f = S.fwd;
    for (var k = 0; k < 90; k++) {
      var m = SIG0 + k, m3 = m * 3, k3 = k * 3, nx = o.n[k3], ny = o.n[k3 + 1], nz = o.n[k3 + 2];
      var lam = (nx * L[0] + ny * L[1] + nz * L[2]) * 0.5 + 0.5, near = clamp(0.5 - (nx * f[0] + ny * f[1] + nz * f[2]) * 0.8, 0, 1);
      d.p[m3] = o.p[k3] * sc + ox; d.p[m3 + 1] = o.p[k3 + 1] * sc; d.p[m3 + 2] = o.p[k3 + 2] * sc + oz;
      d.h[m] = Math.min(1.2, o.l[k] * (0.66 + 0.2 * lam + 0.2 * near)); d.t[m] = 1; d.v[m] = 1; d.s[m] = size * o.s[k];
    }
  };

  /* ---------- sahneler: her biri 1.440 dakikanın yerini yazar ---------- */
  SP.figure = function (d, body, from, to) { // skin sonuçlarından ton, gölge, görünürlük
    var S = this, L = S.Lw, f = S.fwd, tn = S.tn, tp = S.tp, amb = S.look.amb, rk = S.look.rim, r = S.rnd;
    for (var m = 0; m < N; m++) {
      var i = S.bodyIdx[m]; if (i < from || i >= to) continue;
      var i3 = i * 3, nx = tn[i3], ny = tn[i3 + 1], nz = tn[i3 + 2];
      var face = -(nx * f[0] + ny * f[1] + nz * f[2]), v = clamp((face + 0.28) / 0.56, 0, 1);
      var ndl = nx * L[0] + ny * L[1] + nz * L[2], lam = clamp(ndl * 0.8 + 0.2, 0, 1), fr = 1 - clamp(Math.abs(face) * 2.1, 0, 1);
      var rim = rk * fr * clamp(ndl + 0.9, 0, 1), vr = Math.max(v, Math.min(1, rim * 1.4));      // kenar ışığı: ışığa dönük kıyılar parlar
      d.p[m * 3] = tp[i3]; d.p[m * 3 + 1] = tp[i3 + 1]; d.p[m * 3 + 2] = tp[i3 + 2];
      d.h[m] = Math.min(1.25, body.ao[i] * (amb + (1 - amb) * lam * lam) + rim); if (body.sig[i]) d.h[m] = 0.6 + 0.4 * d.h[m];   // doksan her ışıkta işaret rengidir
      d.t[m] = body.tone[i] + (1 - body.tone[i]) * Math.min(1, rim); d.v[m] = 0.06 + 0.94 * vr; d.s[m] = 0.0128 * body.sz[i] * (0.5 + 0.5 * vr) * (0.88 + 0.24 * r[m * 4 + 3]);
    }
  };
  var HERO = 0.3, END_YAW = 0.1;                               // açılış karesi: iki ayak da havada, bacaklar açık
  SP.runPhase = function (t) { return this.still ? HERO : t * 0.62 + HERO; };
  SP.fillRun = function (d, t) {
    var S = this, b = S.body, ph = S.runPhase(t), tt = S.still ? 1 : t, tp = S.tp, r = S.rnd, i, m;
    EF.runPose(S.pose, ph); EF.skin(b, S.pose, tp, S.tn);
    for (i = 0; i < b.nBody; i++) { // kumaş: etek ve kol ağzı geride kalır, dalgalanır
      var cl = b.cl[i]; if (cl <= 0) continue;
      var i3 = i * 3, y = tp[i3 + 1], z = tp[i3 + 2];
      tp[i3] -= cl * (0.03 + 0.024 * Math.sin(ph * TAU * 2 + y * 16 + z * 8)); tp[i3 + 2] += cl * 0.013 * Math.sin(ph * TAU * 2 + y * 11 + 1.3);
    }
    S.figure(d, b, 0, N);
    for (m = 0; m < N; m++) { // iz: gövdenin kendi dakikaları arkasında açılır, sonra yerine döner
      if (S.sig[m] || r[m * 4 + 2] >= 0.2) continue;
      var w = tt * 0.21 + r[m * 4 + 3]; w -= Math.floor(w); if (w >= 0.62) continue;
      var u = w / 0.62, bk = Math.pow(Math.sin(PI * u), 1.25), m3 = m * 3;
      d.p[m3] -= bk * (0.35 + 2.1 * r[m * 4 + 1]); d.p[m3 + 1] += bk * 0.025 * Math.sin(u * 5 + r[m * 4 + 2] * 90); d.p[m3 + 2] += bk * (r[m * 4] - 0.5) * 0.07;
      d.s[m] *= 1 - 0.5 * bk; d.v[m] = Math.max(d.v[m], 0.85 * Math.min(1, bk * 3)); d.h[m] += (0.9 - d.h[m]) * Math.min(1, bk * 2);
    }
  };
  SP.fillLine = function (d, t) { // açılış: gün, ufukta tek bir çizgi. Doksanı kırmızı.
    var S = this, c = S.cam, half = c[3] * 0.2493 * S.aspect * 1.9, rx = S.right[0], rz = S.right[2];
    for (var m = 0; m < N; m++) {
      var u = (m / (N - 1) - 0.5) * 2 * half;
      d.p[m * 3] = c[0] + rx * u; d.p[m * 3 + 1] = 0.012; d.p[m * 3 + 2] = c[2] + rz * u;
      d.s[m] = 0.009; d.t[m] = 0.8; d.h[m] = 0.85; d.v[m] = 1;
    }
  };
  SP.fillDust = function (d, t) { // 1.350 dakika havada asılı; geriye bir çift ayakkabı kalır
    var S = this, r = S.rnd, W = 9, tt = S.still ? 0 : t;
    S.fillShoes(d, 0, 1.45, 0, 0, 0.0172);
    for (var m = 0; m < N; m++) {
      if (S.sig[m]) continue;
      var a = r[m * 4], b = r[m * 4 + 1], c = r[m * 4 + 2], k = r[m * 4 + 3];
      var x = ((a * W - tt * (0.04 + 0.08 * c)) % W + W) % W - W * 0.5;
      d.p[m * 3] = x; d.p[m * 3 + 1] = 0.25 + Math.pow(b, 1.15) * 3.6 + 0.04 * Math.sin(tt * 0.5 + k * 40); d.p[m * 3 + 2] = (c - 0.5) * 6.4 - 1.0;
      var edge = Math.min(1, (W * 0.5 - Math.abs(x)) * 1.6);
      d.s[m] = 0.0095 * (0.6 + 0.6 * k); d.t[m] = 0.5 + 0.4 * k; d.h[m] = 0.7; d.v[m] = edge;
    }
  };
  SP.fillDay = function (d, t) { // gün, önümüzden geçen kalın bir bant. Ortadaki sütun şimdi.
    var S = this, now = S.dial.now, nc = DAY.col(now), cur = S.blockOf[Math.floor(clamp(now, 0, N - 1))], hop = S.dial.hop, hb = S.dial.hopBlock, L = S.Lw, R = DAY.R, CT = DAY.CT;
    for (var m = 0; m < N; m++) {
      var dc = S.dCol[m] - nc; dc -= Math.round(dc / CT) * CT;
      var th = dc * DAY.dth, k = S.blockOf[m], sn = Math.sin(th), cs = Math.cos(th), y = DAY.Y0 + (DAY.ROWS - 1 - S.dRow[m]) * DAY.PITCH, sz = 0.0205, tone = 0.8;
      if (k === cur && Math.abs(dc) < 120) { if (m < now) { sz = 0.0125; tone = 0.6; } else { sz = 0.0228; tone = 1; } }
      else if (dc < 0) { sz = 0.0125; tone = 0.42; }
      var cr2 = Math.exp(-dc * dc / 1.1); y += 0.045 * cr2; sz *= 1 + 0.22 * cr2; if (cr2 > 0.5) tone = 1;   // şimdi: sütun yerinden kalkar
      if (k === hb && hop >= 0) { var ht = (t - hop) * 1.9 - Math.abs(dc) * 0.045; if (ht > 0 && ht < 1) { y += 0.3 * Math.sin(PI * ht) * (1 - 0.3 * ht); sz *= 1 + 0.3 * Math.sin(PI * ht); } }
      var a = Math.abs(th); tone *= 1 - 0.9 * sstep(0.7, 1.45, a);
      d.p[m * 3] = sn * R; d.p[m * 3 + 1] = y; d.p[m * 3 + 2] = cs * R;
      d.s[m] = sz; d.t[m] = tone; d.h[m] = 0.5 + 0.5 * clamp((sn * L[0] + cs * L[2]) * 0.5 + 0.5 + L[1] * 0.3, 0, 1); d.v[m] = 1 - sstep(1.45, 2.1, a);
    }
  };
  function easeIO(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  SP.fillSay = function (d, t) { // söz: noktalar cümlenin altından akar, kelimeleri kayıtlara taşır
    var S = this, q = S.sy, af = S.af, w = S.wave, tt = S.still ? 0 : t, s = w.spoken, e = w.e, live = s > 0.004 && s < 0.996 ? 1 : 0, m, px, py;
    for (m = 0; m < N; m++) {
      if (!q.ok) { px = (m + 0.5) / N * S.w; py = S.h * 0.7; }
      else {
        var um = q.um[m], a = sstep(um - 0.015, um + 0.05, s * 1.07), ab = a + 0.14 * Math.sin(PI * a) * (1 - a);
        px = q.rx[m] + (q.ux[m] - q.rx[m]) * a; py = q.ry[m] + (q.uy[m] - q.ry[m]) * ab;
        if (live) { var nr = (um - s) / 0.03; py += Math.exp(-nr * nr) * q.r * 6 * Math.sin(tt * 17 + m * 2.4); }
        if (q.ti[m] >= 0) { var ei = easeIO(clamp((e - q.ti[m] * 0.07) / 0.79, 0, 1)); var ex = sstep(0, 0.62, ei), ey = sstep(0.38, 1, ei);   // önce satır arasındaki boşluktan yana, sonra kutunun hizasından aşağı: yazının üstünden geçmez
          px += (q.tx[m] - px) * ex; py += (q.ty[m] - py) * ey + Math.sin(PI * ei) * q.r * 5 * (S.rnd[m * 4] - 0.5); }
                var rp = (t - w.ripple) * 1.4 - Math.abs(um - 0.5) * 1.2; if (rp > 0 && rp < 1) py -= Math.sin(PI * rp) * (1 - rp) * 14;
        py += q.off;
      }
      d.p[m * 3] = af[0] + af[2] * px + af[4] * py; d.p[m * 3 + 1] = af[1] + af[3] * px + af[5] * py; d.p[m * 3 + 2] = 0;
      d.s[m] = q.r * S.wpp; d.t[m] = 0.95; d.h[m] = 0.8; d.v[m] = 1;
    }
  };
  SP.fillGroup = function (d, t) { // antrenörün ekranı: her sporcu 24 saatlik bir halka; bir nokta 15 dakika
    var S = this, g = S.grp || { x0: S.w * 0.4, y0: S.h * 0.16, x1: S.w * 0.95, y1: S.h * 0.86, off: 0 }, af = S.af;
    var W = g.x1 - g.x0, H = g.y1 - g.y0, wide = Math.min(W / 5, H / 3) >= Math.min(W / 3, H / 5), cols = wide ? 5 : 3, /* hangi dizilişte halka daha büyükse o */ rows = 15 / cols, stag = wide && W > 330 ? 0.5 : 0;   // dar ekranda kaydırma yok: halkalar büyür, adlar sığar
    var cell = Math.min(W / (cols + stag), H / rows), Rp = cell * (stag ? 0.44 : 0.455), px0 = Math.min(W / (cols + stag), cell * 1.3), py0 = Math.min(H / rows, cell * 1.2);
    var ox = g.x0 + (W - (cols - 1 + stag) * px0) / 2, oy = g.y0 + (H - (rows - 1) * py0) / 2 + (g.off || 0), a, m;
    for (a = 0; a < 15; a++) { var rw = Math.floor(a / cols); S.gC[a * 2] = ox + (a % cols + (rw % 2 ? stag : 0)) * px0; S.gC[a * 2 + 1] = oy + rw * py0; }
    S.gR = Rp;
    for (m = 0; m < N; m++) {
      a = S.ath[m]; var q = S.slot[m], T = TEAM[a], ang = (q + 0.5) / 96 * TAU, px = S.gC[a * 2] + Math.sin(ang) * Rp, py = S.gC[a * 2 + 1] - Math.cos(ang) * Rp, sz, tone = 1, h = 0.9;
      if (S.sig[m]) sz = Rp * 0.036;
      else if (T.pain && q >= 74 && q <= 81) { var a2 = (q - 74) / 8 * TAU, ca = 78 / 96 * TAU; px = S.gC[a * 2] + Math.sin(ca) * Rp + Math.sin(a2) * Rp * 0.2; py = S.gC[a * 2 + 1] - Math.cos(ca) * Rp - Math.cos(a2) * Rp * 0.2; sz = Rp * 0.024; }
      else if (T.noform) { sz = Rp * 0.031; h = -0.9; tone = 0.9; }
      else if ((q - T.bq + 96) % 96 < T.dur) sz = Rp * 0.05;
      else { sz = Rp * 0.019; tone = 0.6; }
      d.p[m * 3] = af[0] + af[2] * px + af[4] * py; d.p[m * 3 + 1] = af[1] + af[3] * px + af[5] * py; d.p[m * 3 + 2] = 0;
      d.s[m] = sz * S.wpp; d.t[m] = tone * (0.55 + 0.45 * S.hl[a]); d.h[m] = h; d.v[m] = 1;
    }
  };
  /* velinin açıp kapattığı bölümler gövdede bir yere karşılık gelir */
  var REG_OF_PART = [0, 4, 4, 1, 2, 2, 2, 2, 2, 5, 5, 5, 5]; // 0 uyku: baş; 1 beslenme: karın; 2 antrenman: bacaklar; 3 ağrı: eklemler; 4 hastalık: göğüs; 5 kitap: kollar
  SP.regOf = function (i) {
    var b = this.body, p = b.part[i], y = b.p[i * 3 + 1], r = REG_OF_PART[p];
    if (p === 2) r = y < 1.08 ? 1 : 4;
    if ((p === 5 || p === 6) && y > 0.38 && y < 0.58) r = 3;      // dizler
    if ((p === 6 || p === 7) && y < 0.2) r = 3;                    // bilekler
    return r;
  };
  SP.fillParent = function (d, t) { // açık bölüm ışıkta durur; kapalı bölüm içi boş, sönük bir siluet olur
    var S = this, b = S.body; EF.standPose(S.pose, S.still ? 0 : Math.sin(t * 1.1), 0, true, 0); EF.skin(b, S.pose, S.tp, S.tn); S.figure(d, b, 0, N);
    if (!S.regMap) { S.regMap = new Uint8Array(N); for (var i = 0; i < N; i++) S.regMap[i] = S.regOf(i); }
    for (var m = 0; m < N; m++) {
      var on = S.reg[S.regMap[S.bodyIdx[m]]], k = Math.abs(2 * on - 1);
      if (on < 0.5) { d.h[m] = -0.42; d.t[m] = 0.8; d.v[m] = Math.max(d.v[m], 0.5); d.s[m] = 0.0105 * (0.5 + 0.5 * k); } else d.s[m] *= 0.5 + 0.5 * k;
    }
  };
  SP.fillNight = function (d, t) { // 540 dakika: dokuz saat, dokuz sıra. Nefes hızında kabarır.
    var S = this, L = S.Lw, tt = S.still ? 0 : t, wide = S.aspect >= 0.8, r = S.rnd, w0 = tt * TAU / 5.2, x, y, z;
    S.fillShoes(d, 1, 2.9, 0, wide ? 1.6 : 1.9, 0.033);
    for (var m = 0; m < N; m++) {
      var i = S.nightIdx[m], m3 = m * 3;
      if (i >= 0) {
        var row = Math.floor(i / 60), col = i % 60;
        x = (col - 29.5) * (wide ? 0.086 : 0.041); z = 0.6 - row * 0.5;
        var phs = w0 - z * 0.62 + x * 0.14;
        d.p[m3] = x; d.p[m3 + 1] = 0.06 + 0.05 * Math.sin(phs); d.p[m3 + 2] = z;
        d.h[m] = 0.42 + 0.5 * (0.5 + 0.5 * Math.cos(phs)); d.t[m] = 1 - 0.4 * clamp((0.6 - z) / 5, 0, 1); d.v[m] = 1; d.s[m] = 0.0205;
      } else if (S.sig[m]) {
        continue;
      } else {
        var tw = 0.6 + 0.4 * Math.sin(tt * (0.3 + 0.5 * r[m * 4]) + r[m * 4 + 1] * 40);
        d.p[m3] = S.star[m3]; d.p[m3 + 1] = S.star[m3 + 1]; d.p[m3 + 2] = S.star[m3 + 2];
        d.h[m] = 0.9; d.t[m] = 1; d.v[m] = (0.1 + 0.4 * r[m * 4 + 2] * r[m * 4 + 2]) * tw; d.s[m] = 0.012 + 0.02 * r[m * 4 + 3] * r[m * 4 + 3];
      }
    }
  };
  SP.fillEnd = function (d, t) {
    var S = this; EF.standPose(S.pose, S.still ? 0 : Math.sin(t * 1.1), 1, false, END_YAW);   // ufka dönük: sırtı bize yakın, yüzü ışığa
    EF.skin(S.body, S.pose, S.tp, S.tn); S.figure(d, S.body, 0, N);
  };

  /* ---------- kamera ve ışık ---------- */
  SP.setView = function (a, b, T) {
    var S = this, e = T * T * (3 - 2 * T), pw = sstep(0.72, 1.05, S.aspect), c = S.cam, k, j, A = CAMS[a], Bc = CAMS[b];
    var At = (S.tab && A.T) || (S.short && A.H), Bt = (S.tab && Bc.T) || (S.short && Bc.H);
    for (k = 0; k < 8; k++) { var va = At ? At[k] : A.P[k] + (A.L[k] - A.P[k]) * pw, vb = Bt ? Bt[k] : Bc.P[k] + (Bc.L[k] - Bc.P[k]) * pw; c[k] = va + (vb - va) * e; }
    if (S.h <= 480 && S.aspect >= 1) c[6] += ((a === 6 ? 1 - e : 0) + (b === 6 ? e : 0)) * 0.58;   // yatay telefon: veli sahnesinde figür düğmelerin sağına geçer
    else if (!S.tab && pw >= 1) c[6] += ((A.nx || 0) + ((Bc.nx || 0) - (A.nx || 0)) * e) * (1 - sstep(1.3, 1.7, S.aspect));   // dar yatay ekran (4:3): figür düğmelerden uzaklaşır
    S.par = A.par + (Bc.par - A.par) * e;
    var la = LOOKS[a], lb = LOOKS[b], l = S.look;
    for (j = 0; j < CK.length; j++) { var ck = CK[j], x = la.lab[ck], y = lb.lab[ck], o = l.lab[ck]; o[0] = x[0] + (y[0] - x[0]) * e; o[1] = x[1] + (y[1] - x[1]) * e; o[2] = x[2] + (y[2] - x[2]) * e; fromLab(o, S.sky[ck]); }
    for (j = 0; j < SK.length; j++) { var sk = SK[j]; l[sk] = la[sk] + (lb[sk] - la[sk]) * e; }
    if (S.sun !== undefined && (a === 3 || b === 3)) { var wgt = a === 3 && b === 3 ? 1 : a === 3 ? 1 - e : e; l.az += (S.sun[0] - LOOKS[3].az) * wgt; l.el += (S.sun[1] - LOOKS[3].el) * wgt; }
    S.Lw[0] = Math.cos(l.el) * Math.sin(l.az); S.Lw[1] = Math.sin(l.el); S.Lw[2] = Math.cos(l.el) * Math.cos(l.az);
    // işaretçi sahneyi hafifçe çevirir
    var yaw = c[4] + S.ptr[0] * 0.16 * S.par, pitch = c[5] - S.ptr[1] * 0.05 * S.par, d = c[3];
    var cp = Math.cos(pitch), ex = c[0] + d * Math.sin(yaw) * cp, ey = c[1] + d * Math.sin(pitch), ez = c[2] + d * Math.cos(yaw) * cp;
    S.eye[0] = ex; S.eye[1] = ey; S.eye[2] = ez;
    var fx = c[0] - ex, fy = c[1] - ey, fz = c[2] - ez, fl = Math.sqrt(fx * fx + fy * fy + fz * fz); fx /= fl; fy /= fl; fz /= fl;
    var rx = -fz, rz = fx, rl = Math.sqrt(rx * rx + rz * rz); rx /= rl; rz /= rl;      // right = f × up
    var ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;                              // up = r × f
    S.fwd[0] = fx; S.fwd[1] = fy; S.fwd[2] = fz; S.right[0] = rx; S.right[1] = 0; S.right[2] = rz; S.upv[0] = ux; S.upv[1] = uy; S.upv[2] = uz;
    var f = 1 / 0.24933, n = 0.1, far = 80, A2 = f / S.aspect, C = (far + n) / (n - far), D = 2 * far * n / (n - far), sx = c[6], sy = c[7], M = S.VP;
    var tx = -(rx * ex + rz * ez), ty = -(ux * ex + uy * ey + uz * ez), tz = (fx * ex + fy * ey + fz * ez);
    // görüş uzayı: xv = r·p + tx, yv = u·p + ty, zv = -f·p + tz ; clip: x = A2 xv - sx zv, y = f yv - sy zv, z = C zv + D, w = -zv
    M[0] = A2 * rx + sx * fx; M[4] = sx * fy; M[8] = A2 * rz + sx * fz; M[12] = A2 * tx - sx * tz;
    M[1] = f * ux + sy * fx; M[5] = f * uy + sy * fy; M[9] = f * uz + sy * fz; M[13] = f * ty - sy * tz;
    M[2] = -C * fx; M[6] = -C * fy; M[10] = -C * fz; M[14] = C * tz + D;
    M[3] = fx; M[7] = fy; M[11] = fz; M[15] = -tz;
    S.px = S.h * S.dpr * 0.5 * f;
    var L = S.Lw; S.Lv[0] = rx * L[0] + rz * L[2]; S.Lv[1] = ux * L[0] + uy * L[1] + uz * L[2]; S.Lv[2] = -(fx * L[0] + fy * L[1] + fz * L[2]);
    // ufuk: göz hizasında, çok uzakta bir nokta ekranda nereye düşer
    var hl = Math.sqrt(fx * fx + fz * fz), hyc = 1;
    if (hl > 0.2) { S.project(ex + fx / hl * 900, ey, ez + fz / hl * 900, S.pv); hyc = clamp(S.pv[1] / S.h, 0.3, 1); }
    S.hy = 1 + (hyc - 1) * l.hz; S.my = 0.55 + (S.hy * 0.5 - 0.55) * l.hz; S.ly = 1 + (S.hy - l.band - 1) * l.hz;
    // z = 0 düzlemi için piksel → dünya (cümle ve takım sahneleri ekrana göre dizilir)
    var o0 = S.unproject(0, 0, S.pv), ox = o0[0], oy = o0[1], o1 = S.unproject(1000, 0, S.pv), x1 = o1[0], y1 = o1[1], o2 = S.unproject(0, 1000, S.pv);
    S.af[0] = ox; S.af[1] = oy; S.af[2] = (x1 - ox) / 1000; S.af[3] = (y1 - oy) / 1000; S.af[4] = (o2[0] - ox) / 1000; S.af[5] = (o2[1] - oy) / 1000;
    S.wpp = Math.sqrt(S.af[2] * S.af[2] + S.af[3] * S.af[3]);
  };
  SP.unproject = function (px, py, o) {
    var S = this, c = S.cam, f = 1 / 0.24933, A2 = f / S.aspect, nx = (px / S.w * 2 - 1 - c[6]) / A2, ny = (1 - py / S.h * 2 - c[7]) / f;
    var dx = S.fwd[0] + S.right[0] * nx + S.upv[0] * ny, dy = S.fwd[1] + S.upv[1] * ny, dz = S.fwd[2] + S.right[2] * nx + S.upv[2] * ny;
    var s = Math.abs(dz) > 1e-5 ? -S.eye[2] / dz : 0;
    o[0] = S.eye[0] + dx * s; o[1] = S.eye[1] + dy * s; o[2] = 0; return o;
  };
  /* dünya noktasını ekrana düşür (CSS pikseli) */
  SP.project = function (x, y, z, o) {
    var M = this.VP, w = M[3] * x + M[7] * y + M[11] * z + M[15];
    o[0] = ((M[0] * x + M[4] * y + M[8] * z + M[12]) / w * 0.5 + 0.5) * this.w; o[1] = (0.5 - (M[1] * x + M[5] * y + M[9] * z + M[13]) / w * 0.5) * this.h; o[2] = w; return o;
  };

  /* ---------- bir kare ---------- */
  SP.frame = function (t, a, b, T) {
    var S = this, F = S.F, m, k;
    if (S.still) { S.ptr[0] = 0; S.ptr[1] = 0; } else { S.ptr[0] += (S.pointer[0] - S.ptr[0]) * 0.06; S.ptr[1] += (S.pointer[1] - S.ptr[1]) * 0.06; }
    S.setView(a, b, T);
    if (T <= 0.0005 || a === b) S.fills[a].call(S, F, t);
    else if (T >= 0.9995) S.fills[b].call(S, F, t);
    else {
      var A = S.A, Bf = S.B, tr = TRANS[a] || TRANS[1], key = tr.key === 'h' ? S.keyH : tr.key === 'm' ? S.keyM : tr.key === 'a' ? S.keyA : S.keyR, sp = tr.sp, r = S.rnd;
      S.fills[a].call(S, A, t); S.fills[b].call(S, Bf, t);
      for (m = 0; m < N; m++) {
        var u = clamp((T - key[m] * sp) / (1 - sp), 0, 1), e = ease(u), arc = Math.sin(PI * u), m3 = m * 3;
        var ax = A.p[m3], ay = A.p[m3 + 1], az = A.p[m3 + 2], dx = Bf.p[m3] - ax, dy = Bf.p[m3 + 1] - ay, dz = Bf.p[m3 + 2] - az;
        var len = Math.sqrt(dx * dx + dy * dy + dz * dz), am = arc * Math.min(1, len * 1.5);
        F.p[m3] = ax + dx * e + am * (tr.amp * (r[m * 4] - 0.5) - tr.sw * dz);
        F.p[m3 + 1] = ay + dy * e + am * (tr.up * (0.3 + r[m * 4 + 1]) * 0.6 + Math.abs(tr.sw) * len * 0.25);
        F.p[m3 + 2] = az + dz * e + am * (tr.amp * (r[m * 4 + 2] - 0.5) + tr.sw * dx);
        var e1 = clamp(e, 0, 1);
        F.s[m] = A.s[m] + (Bf.s[m] - A.s[m]) * e1; F.t[m] = A.t[m] + (Bf.t[m] - A.t[m]) * e1; F.h[m] = A.h[m] + (Bf.h[m] - A.h[m]) * e1; F.v[m] = A.v[m] + (Bf.v[m] - A.v[m]) * e1;
        if (F.v[m] < 0.35) F.v[m] += (0.6 - F.v[m]) * arc * 0.8; // yoldayken her nokta görünür
      }
    }
    if (S.intro < 1) { // açılış: çizgi ayağa kalkar
      var A0 = S.A, it = S.intro; S.fillLine(A0, t);
      for (m = 0; m < N; m++) {
        var ui = clamp((it - (m / N * 0.35 + S.rnd[m * 4] * 0.2)) / 0.45, 0, 1), ei = ease(ui), ar = Math.sin(PI * ui), q3 = m * 3;
        F.p[q3] = A0.p[q3] + (F.p[q3] - A0.p[q3]) * ei; F.p[q3 + 1] = A0.p[q3 + 1] + (F.p[q3 + 1] - A0.p[q3 + 1]) * ei + ar * 0.22 * S.rnd[m * 4 + 1]; F.p[q3 + 2] = A0.p[q3 + 2] + (F.p[q3 + 2] - A0.p[q3 + 2]) * ei + ar * (S.rnd[m * 4 + 2] - 0.5) * 0.5;
        var ec = clamp(ei, 0, 1); F.s[m] = A0.s[m] + (F.s[m] - A0.s[m]) * ec; F.t[m] = A0.t[m] + (F.t[m] - A0.t[m]) * ec; F.h[m] = A0.h[m] + (F.h[m] - A0.h[m]) * ec; F.v[m] = A0.v[m] + (F.v[m] - A0.v[m]) * ec;
      }
    }
    // derinliğe göre sırala (uzaktan yakına), ayırma yapmadan
    var f = S.fwd, e0 = S.eye, dep = S.depth, cnt = S.cnt, lo = 1e9, hi = -1e9, vb = S.vbuf;
    for (m = 0; m < N; m++) {
      k = m * 3; var dd = (F.p[k] - e0[0]) * f[0] + (F.p[k + 1] - e0[1]) * f[1] + (F.p[k + 2] - e0[2]) * f[2]; dep[m] = dd; if (dd < lo) lo = dd; if (dd > hi) hi = dd;
      var o = m * 9; vb[o] = F.p[k]; vb[o + 1] = F.p[k + 1]; vb[o + 2] = F.p[k + 2]; vb[o + 3] = F.s[m]; vb[o + 4] = F.t[m]; vb[o + 5] = F.h[m]; vb[o + 6] = F.v[m];
    }
    for (k = 0; k < 257; k++) cnt[k] = 0;
    var sc = 255.999 / (hi - lo || 1);
    for (m = 0; m < N; m++) cnt[256 - ((dep[m] - lo) * sc | 0)]++;
    for (k = 1; k < 257; k++) cnt[k] += cnt[k - 1];
    for (m = 0; m < N; m++) { var bk = 255 - ((dep[m] - lo) * sc | 0); S.order[cnt[bk]++] = m; }
    if (S.mode === 'gl') S.drawGL(); else if (S.mode === '2d') S.draw2D();
  };

  /* ---------- WebGL ---------- */
  var VS = 'attribute vec3 aP;attribute vec4 aA;attribute vec2 aC;uniform mat4 uVP;uniform vec4 uV;uniform vec2 uD;uniform vec2 uG;uniform vec3 uTop;uniform vec3 uMid;uniform vec3 uLow;uniform vec3 uBot;uniform vec3 uNl;uniform vec3 uNs;' +
    'varying vec3 vLit;varying vec3 vShd;varying vec3 vGnd;varying vec4 vB;varying vec2 vS;' +
    'void main(){vec4 c=uVP*vec4(aP,1.0);gl_Position=c;float w=max(c.w,0.05);float d=aA.x*2.0*uV.x/w;' +
    'float coc=uV.z*abs(w-uV.y)/w*uV.x*0.011;float D=max(d+coc,1.7*uV.w);float al=mix(1.0,min(1.0,d*d/(D*D)),0.8)*aA.w;' +
    'gl_PointSize=D;vS=vec2(clamp((coc+1.6*uV.w)/D,0.0,1.0),step(aA.z,-0.001));vB=vec4(aA.y,abs(aA.z),al,aC.x);' +
    'float f=smoothstep(0.0,1.0,uD.x*1.6-aC.y*0.6);' +
    'vec3 dl=mix(vec3(0.27,0.33,0.45),vec3(0.42,0.30,0.30),uD.y);vec3 ds=vec3(0.074,0.102,0.169);' +
    'vLit=mix(uNl,dl,f);vShd=mix(uNs,ds,f);' +
    'if(aC.x>0.5){vLit=vec3(0.941,0.318,0.176);vShd=mix(vec3(0.42,0.10,0.07),vec3(0.62,0.17,0.08),f);}' +
    'float gy=c.y/w*0.5+0.5;vGnd=gy<uG.x?uBot:(gy<uG.y?mix(uLow,uMid,(gy-uG.x)/max(uG.y-uG.x,0.001)):mix(uMid,uTop,(gy-uG.y)/max(1.0-uG.y,0.001)));}';
  var FS = 'precision mediump float;uniform vec3 uL;varying vec3 vLit;varying vec3 vShd;varying vec3 vGnd;varying vec4 vB;varying vec2 vS;' +
    'void main(){vec2 p=gl_PointCoord*2.0-1.0;float r2=dot(p,p);if(r2>1.0)discard;float r=sqrt(r2);vec3 n=vec3(p.x,-p.y,sqrt(1.0-r2));' +
    'float dif=max(dot(n,uL),0.0);float lit=vB.y*(0.64+0.36*dif);vec3 col=mix(vShd,vLit,lit);' +
    'col+=vLit*pow(max(dot(n,normalize(uL+vec3(0.0,0.0,1.0))),0.0),20.0)*0.16*vB.y;' +
    'col=mix(vGnd,col,vB.x);float a=(1.0-smoothstep(1.0-vS.x,1.0,r))*vB.z;a*=mix(1.0,smoothstep(0.44,0.64,r),vS.y);gl_FragColor=vec4(col*a,a);}';
  /* yere düşen gölge: her nokta ışığın tersine, yüksekliği kadar kayar; yükseldikçe yayılır ve solar */
  var VS2 = 'attribute vec3 aP;attribute vec4 aA;uniform mat4 uVP;uniform vec4 uV;uniform vec2 uLs;uniform vec3 uSh;varying float vA;' +
    'void main(){float y=max(aP.y,0.0);vec3 g=vec3(aP.x-uLs.x*y,0.0,aP.z-uLs.y*y);vec4 c=uVP*vec4(g,1.0);gl_Position=c;float w=max(c.w,0.05);' +
    'float D=aA.x*2.0*uV.x/w*(uSh.z+y*uSh.z*1.2);gl_PointSize=max(D,2.0);vA=uSh.x*aA.w*aA.y*0.2*exp(-y*uSh.y);}';
  var FS2 = 'precision mediump float;uniform vec3 uCol;varying float vA;void main(){vec2 p=gl_PointCoord*2.0-1.0;float r=1.0-min(dot(p,p),1.0);float a=r*r*vA;gl_FragColor=vec4(uCol*a,a);}';

  SP.initGL = function () {
    var S = this, gl = null, o = { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' };
    if (!/[?&]nogl\b/.test(location.search)) { try { gl = S.canvas.getContext('webgl2', o) || S.canvas.getContext('webgl', o) || S.canvas.getContext('experimental-webgl', o); } catch (e) { gl = null; } }
    if (!gl) { try { S.g2 = S.canvas.getContext('2d'); } catch (e2) { S.g2 = null; } S.mode = S.g2 ? '2d' : 'none'; S.ok = !!S.g2; return; }
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
    function prog(v, f) { var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.bindAttribLocation(p, 0, 'aP'); gl.bindAttribLocation(p, 1, 'aA'); gl.bindAttribLocation(p, 2, 'aC'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; }
    function uni(p, names) { var u = {}; names.forEach(function (n) { u[n] = gl.getUniformLocation(p, n); }); return u; }
    try {
      S.p1 = prog(VS, FS); S.u1 = uni(S.p1, ['uVP', 'uV', 'uD', 'uG', 'uTop', 'uMid', 'uLow', 'uBot', 'uNl', 'uNs', 'uL']);
      S.p2 = prog(VS2, FS2); S.u2 = uni(S.p2, ['uVP', 'uV', 'uLs', 'uSh', 'uCol']);
    } catch (e3) { if (window.console) console.warn('WebGL kurulamadı', e3); S.mode = 'none'; return; }
    S.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, S.vb); gl.bufferData(gl.ARRAY_BUFFER, S.vbuf, gl.DYNAMIC_DRAW);
    S.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, S.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, S.order, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 36, 28);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
    S.gl = gl; S.mode = 'gl'; S.ok = true;
    if (S.c2) { if (S.c2.parentNode) S.c2.parentNode.removeChild(S.c2); S.c2 = null; S.g2 = null; S.canvas.style.visibility = ''; }
    if (S.heard) return; S.heard = true;
    /* bağlam kaybolursa sayfa boş kalmaz: aynı noktalar geçici bir 2B tuvale çizilir, bağlam dönünce WebGL'e geri geçilir */
    S.canvas.addEventListener('webglcontextlost', function (ev) {
      ev.preventDefault(); S.mode = 'none';
      try {
        var c = document.createElement('canvas'); c.className = 'stage2'; c.setAttribute('aria-hidden', 'true'); c.width = S.canvas.width; c.height = S.canvas.height;
        var g = c.getContext('2d');
        if (g && S.canvas.parentNode) { S.canvas.parentNode.insertBefore(c, S.canvas.nextSibling); S.canvas.style.visibility = 'hidden'; S.c2 = c; S.g2 = g; S.mode = '2d'; }
      } catch (e) { S.mode = 'none'; }
      if (S.onRestore) S.onRestore();
    });
    S.canvas.addEventListener('webglcontextrestored', function () { S.initGL(); if (S.onRestore) S.onRestore(); });
  };
  SP.resize = function (w, h, dpr) {
    var S = this; S.w = w; S.h = h; S.dpr = dpr; S.aspect = w / h;
    var cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    if (S.canvas.width !== cw || S.canvas.height !== ch) { S.canvas.width = cw; S.canvas.height = ch; }
    if (S.c2 && (S.c2.width !== cw || S.c2.height !== ch)) { S.c2.width = cw; S.c2.height = ch; }
    if (S.gl && S.mode === 'gl') S.gl.viewport(0, 0, cw, ch);
  };
  SP.drawGL = function () {
    var S = this, gl = S.gl, l = S.look, sk = S.sky, c = S.cam;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindBuffer(gl.ARRAY_BUFFER, S.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, S.vbuf);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, S.ib); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, S.order);
    if (l.sh > 0.01) {
      var lx = S.Lw[0], lz = S.Lw[2], ll = Math.sqrt(lx * lx + lz * lz) || 1, st = Math.min(l.shs, ll / Math.max(S.Lw[1], 0.05));
      gl.useProgram(S.p2); gl.uniformMatrix4fv(S.u2.uVP, false, S.VP); gl.uniform4f(S.u2.uV, S.px, c[3], 0, 0);
      gl.uniform2f(S.u2.uLs, lx / ll * st, lz / ll * st); gl.uniform3f(S.u2.uSh, l.sh, l.fall, l.blob);
      var d = l.day; gl.uniform3f(S.u2.uCol, 0.01 + 0.07 * d + 0.1 * l.warm * d, 0.015 + 0.085 * d, 0.035 + 0.145 * d);
      gl.drawElements(gl.POINTS, N, gl.UNSIGNED_SHORT, 0);
    }
    gl.useProgram(S.p1); gl.uniformMatrix4fv(S.u1.uVP, false, S.VP); gl.uniform4f(S.u1.uV, S.px, c[3], l.dof, S.dpr);
    gl.uniform2f(S.u1.uD, l.day, l.warm); gl.uniform2f(S.u1.uG, 1 - S.hy, 1 - S.my);
    gl.uniform3f(S.u1.uTop, sk.top[0], sk.top[1], sk.top[2]); gl.uniform3f(S.u1.uMid, sk.mid[0], sk.mid[1], sk.mid[2]); gl.uniform3f(S.u1.uLow, sk.low[0], sk.low[1], sk.low[2]); gl.uniform3f(S.u1.uBot, sk.gnd[0], sk.gnd[1], sk.gnd[2]);
    gl.uniform3f(S.u1.uNl, sk.lit[0], sk.lit[1], sk.lit[2]); gl.uniform3f(S.u1.uNs, sk.shd[0], sk.shd[1], sk.shd[2]);
    gl.uniform3f(S.u1.uL, S.Lv[0], S.Lv[1], S.Lv[2]);
    gl.drawElements(gl.POINTS, N, gl.UNSIGNED_SHORT, 0);
  };
  /* WebGL yoksa: aynı noktalar, düz daireler */
  SP.draw2D = function () {
    var S = this, g = S.g2, F = S.F, M = S.VP, l = S.look, day = l.day > 0.5, W = (S.c2 || S.canvas).width, H = (S.c2 || S.canvas).height, sk = S.sky, nl = sk.lit, ns = sk.shd;
    g.clearRect(0, 0, W, H);
    for (var q = 0; q < N; q++) {
      var m = S.order[q], k = m * 3, x = F.p[k], y = F.p[k + 1], z = F.p[k + 2], w = M[3] * x + M[7] * y + M[11] * z + M[15]; if (w < 0.1) continue;
      var sx = ((M[0] * x + M[4] * y + M[8] * z + M[12]) / w * 0.5 + 0.5) * W, sy = (0.5 - (M[1] * x + M[5] * y + M[9] * z + M[13]) / w * 0.5) * H, r = Math.max(F.s[m] * S.px / w, 0.9 * S.dpr);
      if (sx < -r || sx > W + r || sy < -r || sy > H + r) continue;
      var gy = sy / H, gnd = gy > S.hy ? sk.gnd : gy > S.my ? sk.low : sk.top, hol = F.h[m] < 0, sh = Math.min(1, 0.3 + 0.7 * Math.abs(F.h[m])), tn = F.t[m], cr, cg, cb;
      if (S.sig[m]) { cr = 0.94 * (0.5 + 0.5 * sh); cg = 0.32 * (0.45 + 0.55 * sh); cb = 0.18 * (0.45 + 0.55 * sh); }
      else if (day) { cr = 0.074 + 0.2 * sh; cg = 0.1 + 0.23 * sh; cb = 0.17 + 0.28 * sh; }
      else { cr = ns[0] + (nl[0] - ns[0]) * sh; cg = ns[1] + (nl[1] - ns[1]) * sh; cb = ns[2] + (nl[2] - ns[2]) * sh; }
      cr = gnd[0] + (cr - gnd[0]) * tn; cg = gnd[1] + (cg - gnd[1]) * tn; cb = gnd[2] + (cb - gnd[2]) * tn;
      var col = 'rgb(' + (cr * 255 | 0) + ',' + (cg * 255 | 0) + ',' + (cb * 255 | 0) + ')';
      g.globalAlpha = clamp(F.v[m], 0, 1); g.beginPath();
      if (hol) { g.strokeStyle = col; g.lineWidth = Math.max(1, r * 0.4); g.arc(sx, sy, r * 0.8, 0, TAU); g.stroke(); } else { g.fillStyle = col; g.arc(sx, sy, r, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  };

  EF.Stage = Stage; EF.LOOKS = LOOKS; EF.CAMS = CAMS; EF.util = { clamp: clamp, sstep: sstep, ease: ease };
})();
