/* Equry Fit · 1.440
   figure.js: bir sporcunun gövdesi. Noktalar kemiklere bağlıdır, kemikler koşu döngüsünden gelir. */
(function () {
  'use strict';
  var EF = window.EF = window.EF || {};
  var PI = Math.PI, TAU = PI * 2, GA = PI * (3 - Math.sqrt(5));

  /* ---------- kemikler (dik duruşta eklem yerleri, metre) ---------- */
  var B = { PEL: 0, THO: 1, HEAD: 2, RTH: 3, RSH: 4, RFT: 5, LTH: 6, LSH: 7, LFT: 8, RUA: 9, RFA: 10, RHA: 11, LUA: 12, LFA: 13, LHA: 14 };
  var HIPZ = 0.085, SHZ = 0.166;
  var O = [
    [0, 0.885, 0], [0, 1.05, 0], [0, 1.4, 0],
    [0, 0.885, HIPZ], [0, 0.475, HIPZ], [0, 0.07, HIPZ],
    [0, 0.885, -HIPZ], [0, 0.475, -HIPZ], [0, 0.07, -HIPZ],
    [0, 1.305, SHZ], [0, 1.04, SHZ + 0.01], [0, 0.815, SHZ + 0.014],
    [0, 1.305, -SHZ], [0, 1.04, -SHZ - 0.01], [0, 0.815, -SHZ - 0.014]
  ];
  EF.BONES = B; EF.ORIGINS = O;

  /* ---------- yüzey örnekleyici: halkalardan geçen bir kabuk ---------- */
  function cr(p0, p1, p2, p3, t) {
    var t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }
  function ringAt(rings, u, o) {
    var n = rings.length, i = 0;
    while (i < n - 2 && u > rings[i + 1][0]) i++;
    var a = rings[i], b = rings[i + 1], t = (u - a[0]) / (b[0] - a[0]);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var z = rings[i > 0 ? i - 1 : i], c = rings[i + 2 < n ? i + 2 : i + 1];
    for (var k = 1; k < 5; k++) o[k] = cr(z[k] || 0, a[k] || 0, b[k] || 0, c[k] || 0, t);
    if (o[1] < 0.002) o[1] = 0.002; if (o[2] < 0.002) o[2] = 0.002;
    return o;
  }
  /* rings: [u, rA, rB, cA, cB]; axis 'y': A=x, B=z. axis 'x': A=y, B=z */
  function loft(list, rings, axis, n, spec) {
    var S = 160, u0 = rings[0][0], u1 = rings[rings.length - 1][0], acc = [0], o = [0, 0, 0, 0, 0], p = [0, 0, 0, 0, 0];
    ringAt(rings, u0, p);
    for (var s = 1; s <= S; s++) {
      var u = u0 + (u1 - u0) * s / S; ringAt(rings, u, o);
      var rm = (Math.sqrt((o[1] * o[1] + o[2] * o[2]) / 2) + Math.sqrt((p[1] * p[1] + p[2] * p[2]) / 2)) / 2;
      var dr = Math.sqrt((o[1] * o[1] + o[2] * o[2]) / 2) - Math.sqrt((p[1] * p[1] + p[2] * p[2]) / 2), du = (u1 - u0) / S;
      acc.push(acc[s - 1] + TAU * rm * Math.sqrt(du * du + dr * dr));
      p[1] = o[1]; p[2] = o[2];
    }
    if (n === undefined) return acc[S];
    var j = 0, ph = spec.phase || 0, e = [0, 0, 0, 0, 0];
    for (var k = 0; k < n; k++) {
      var target = acc[S] * (k + 0.5) / n;
      while (j < S - 1 && acc[j + 1] < target) j++;
      var f = (target - acc[j]) / (acc[j + 1] - acc[j] || 1), uu = u0 + (u1 - u0) * (j + f) / S;
      ringAt(rings, uu, o); ringAt(rings, uu + (u1 - u0) * 0.01, e);
      var an = ph + k * GA, ca = Math.cos(an), sa = Math.sin(an);
      var A = o[3] + o[1] * ca, Bv = o[4] + o[2] * sa;
      var nA = ca / o[1], nB = sa / o[2], nl = Math.sqrt(nA * nA + nB * nB); nA /= nl; nB /= nl;
      var r0 = Math.sqrt(o[1] * o[1] * ca * ca + o[2] * o[2] * sa * sa), r1 = Math.sqrt(e[1] * e[1] * ca * ca + e[2] * e[2] * sa * sa);
      var slope = -(r1 - r0) / ((u1 - u0) * 0.01), ll = Math.sqrt(1 + slope * slope);
      nA /= ll; nB /= ll; slope /= ll;
      var q = { tone: spec.tone, sz: spec.sz, bone: spec.bone, bone2: spec.bone, w: 0, part: spec.part, ao: 1, sig: spec.sig || 0, cl: 0 };
      if (axis === 'y') { q.x = A; q.y = uu; q.z = Bv + (spec.z || 0); q.nx = nA; q.ny = slope; q.nz = nB; }
      else { q.x = uu; q.y = A; q.z = Bv + (spec.z || 0); q.nx = slope; q.ny = nA; q.nz = nB; }
      if (spec.fn) spec.fn(q);
      list.push(q);
    }
  }

  /* ---------- krampon: 45 nokta, elle yerleştirilir ----------
     taban kenarı, yan duvar, bağcık sırtı, bilek ağzı ve dil, altta altı diş. s: +1 sağ, -1 sol; iç kenar daha düz */
  function tab(xs, ys, x) { var i = 0; while (i < xs.length - 2 && x > xs[i + 1]) i++; var t = (x - xs[i]) / (xs[i + 1] - xs[i]); t = t < 0 ? 0 : t > 1 ? 1 : t; return ys[i] + (ys[i + 1] - ys[i]) * t; }
  var BX = [-0.082, -0.065, -0.03, 0.01, 0.055, 0.1, 0.145, 0.19, 0.218];
  var BOUT = [0, 0.024, 0.033, 0.036, 0.038, 0.045, 0.046, 0.034, 0], BIN = [0, 0.024, 0.031, 0.03, 0.024, 0.032, 0.04, 0.032, 0];
  function boot(s, FT, zc) {
    var L = [];
    function put(x, y, zl, nx, ny, nzl, sz) {
      var l = Math.sqrt(nx * nx + ny * ny + nzl * nzl) || 1;
      L.push({ x: x, y: y, z: zc + s * zl, nx: nx / l, ny: ny / l, nz: s * nzl / l, tone: 1, sz: sz, bone: FT, bone2: FT, w: 0, part: 8, ao: 1, sig: 1, cl: 0 });
    }
    function soleY(x) { var t = (x - 0.14) / 0.078; t = t < 0 ? 0 : t > 1 ? 1 : t; return 0.016 + 0.014 * t * t; }
    var k, x, a;
    put(-0.082, 0.018, 0, -1, -0.3, 0, 1.0); put(0.218, soleY(0.218), 0, 1, -0.15, 0, 0.95);
    for (k = 1; k < 8; k++) { x = BX[k]; put(x, soleY(x), BOUT[k], 0, -0.35, 1, 1.2); put(x, soleY(x), -BIN[k], 0, -0.35, -1, 1.2); }           // taban: 16
    put(-0.087, 0.058, 0, -1, 0.1, 0, 1.05);
    var MX = [-0.055, -0.015, 0.035, 0.085, 0.135], MY = [0.056, 0.05, 0.048, 0.04, 0.034];
    for (k = 0; k < 5; k++) { x = MX[k]; put(x, MY[k], tab(BX, BOUT, x) * 0.97, 0, 0.25, 1, 1.35); put(x, MY[k], -tab(BX, BIN, x) * 0.97, 0, 0.25, -1, 1.35); }   // yan duvar: 11
    put(0.072, 0.075, 0, 0.35, 1, 0, 1.35); put(0.112, 0.061, 0, 0.35, 1, 0, 1.35); put(0.152, 0.048, 0, 0.35, 1, 0, 1.3); put(0.19, 0.037, 0, 0.6, 1, 0, 1.2);   // bağcık sırtı: 4
    var CA = [PI, 2.18, -2.18, 1.22, -1.22, 0.44, -0.44], CY = [0.104, 0.092, 0.092, 0.081, 0.081, 0.083, 0.083];
    for (k = 0; k < 7; k++) { a = CA[k]; put(-0.014 + 0.044 * Math.cos(a), CY[k], 0.03 * Math.sin(a), Math.cos(a), 0.7, Math.sin(a), 1.1); }             // bilek ağzı: 7
    put(0.05, 0.098, 0, 0.5, 1, 0, 1.0);                                                                                                                 // dil
    put(-0.05, 0.004, 0.015, 0, -1, 0.2, 0.72); put(-0.05, 0.004, -0.015, 0, -1, -0.2, 0.72);
    put(0.095, 0.004, 0.028, 0, -1, 0.2, 0.72); put(0.095, 0.004, -0.019, 0, -1, -0.2, 0.72);
    put(0.16, 0.005, 0.022, 0, -1, 0.2, 0.72); put(0.16, 0.005, -0.02, 0, -1, -0.2, 0.72);                                                               // dişler: 6
    return L;
  }

  /* ---------- gövdenin parçaları ----------
     sz: nokta iriliği (gövdenin ortası iri, yüz, el ve uçlar ince); cl: kumaşın serbestliği (etek ve kol ağzı savrulur) */
  function parts() {
    var P = [];
    function add(rings, axis, spec, dens) { P.push({ rings: rings, axis: axis, spec: spec, area: loft(null, rings, axis) * (dens || 1) }); }
    var T_SKIN = 0.8, T_SHIRT = 1.0, T_SHORT = 0.47, T_HAIR = 0.4, T_SOCK = 0.94;
    function c01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
    // baş: çene dar ve önde, kafatası arkaya doğru dolgun; saç tepede ve ensede bir kütle, alında perçem
    add([[1.447, 0.022, 0.02, 0.05], [1.465, 0.05, 0.042, 0.034], [1.495, 0.074, 0.057, 0.02], [1.535, 0.088, 0.067, 0.008], [1.58, 0.095, 0.072, 0.0], [1.625, 0.091, 0.069, -0.006], [1.662, 0.072, 0.056, -0.01], [1.685, 0.042, 0.034, -0.012], [1.693, 0.012, 0.01, -0.012]],
      'y', { bone: B.HEAD, tone: T_SKIN, sz: 0.7, part: 0, phase: 0.4, fn: function (q) {
        var hair = q.y > 1.635 || (q.x < 0.0 && q.y > 1.578) || (q.x < -0.05 && q.y > 1.52) || (q.x > 0.0 && q.y > 1.618);
        if (hair) {
          var k = 0.007 + 0.017 * c01((q.y - 1.56) / 0.1) + 0.008 * c01(-q.x / 0.06); if (q.x > 0.02) { k += 0.006; q.x += 0.012; }
          q.tone = T_HAIR; q.sz = 0.98; q.x += q.nx * k; q.y += q.ny * k; q.z += q.nz * k;
        } else if (q.x > 0.07 && q.y > 1.515 && q.y < 1.56 && Math.abs(q.z) < 0.022) q.x += 0.016;   // burun
        if (q.y < 1.47 && q.x < 0.04) q.ao = 0.75;
      } }, 1.5);
    add([[1.375, 0.05, 0.052, -0.012], [1.425, 0.044, 0.045, -0.002], [1.475, 0.042, 0.043, 0.008]], 'y', { bone: B.HEAD, tone: T_SKIN, sz: 0.76, part: 1, phase: 1.1, fn: function (q) { q.ao = 0.82; } }, 1.2);
    // forma: bol; omuz boyundan aşağı eğimle iner, etek kalçanın üstünde açılır
    add([[0.81, 0.122, 0.166, 0.0], [0.89, 0.114, 0.156, 0.004], [1.0, 0.1, 0.142, 0.0], [1.11, 0.102, 0.146, 0.006], [1.22, 0.106, 0.156, 0.01], [1.295, 0.098, 0.166, 0.004], [1.335, 0.084, 0.148, -0.004], [1.368, 0.07, 0.108, -0.008], [1.395, 0.058, 0.072, -0.008], [1.416, 0.05, 0.054, -0.006]],
      'y', { bone: B.PEL, tone: T_SHIRT, sz: 1.22, part: 2, phase: 0.2, fn: function (q) {
        var t = (q.y - 0.95) / 0.24; t = t < 0 ? 0 : t > 1 ? 1 : t; q.bone2 = B.THO; q.w = t * t * (3 - 2 * t);
        if (q.x < 0) q.x *= 0.9;
        q.cl = Math.pow(c01((1.03 - q.y) / 0.22), 1.4) * (q.x < 0 ? 1 : 0.6);
        if (q.y > 1.3) q.sz = 1.0;
      } }, 0.92);
    add([[0.745, 0.1, 0.154, 0.0], [0.82, 0.108, 0.162, 0.002]], 'y', { bone: B.PEL, tone: T_SHORT, sz: 1.15, part: 3, phase: 2.0 }, 1.0);
    [1, -1].forEach(function (s) {
      var TH = s > 0 ? B.RTH : B.LTH, SH = s > 0 ? B.RSH : B.LSH, FT = s > 0 ? B.RFT : B.LFT, z = s * HIPZ;
      var UA = s > 0 ? B.RUA : B.LUA, FA = s > 0 ? B.RFA : B.LFA, HA = s > 0 ? B.RHA : B.LHA, sz = s * SHZ;
      function inner(k) { return function (q) { var d = -s * q.nz; if (d > 0) q.ao = 1 - k * d; }; }
      // şort bol ve dizin bir karış üstünde; diz açık; çorap dize kadar, baldırda dolgun
      add([[0.605, 0.1, 0.094, 0.004], [0.7, 0.098, 0.092, 0.002], [0.815, 0.093, 0.087, 0.0]], 'y', { bone: TH, tone: T_SHORT, sz: 1.12, part: 4, z: z, phase: 0.7 + s, fn: function (q) { var d = -s * q.nz; if (d > 0) q.ao = 1 - 0.45 * d; q.cl = c01((0.72 - q.y) / 0.115) * 0.8; } }, 1.05);
      add([[0.475, 0.05, 0.047, 0.004], [0.54, 0.056, 0.051, 0.002], [0.61, 0.064, 0.058, 0.0]], 'y', { bone: TH, tone: T_SKIN, sz: 0.96, part: 5, z: z, phase: 1.7 + s, fn: inner(0.4) });
      add([[0.415, 0.05, 0.047, -0.008], [0.445, 0.049, 0.047, 0.0], [0.475, 0.05, 0.047, 0.004]], 'y', { bone: SH, tone: T_SKIN, sz: 0.92, part: 6, z: z, phase: 2.2 + s, fn: inner(0.3) }, 1.1);
      add([[0.088, 0.034, 0.032, -0.002], [0.145, 0.033, 0.031, -0.002], [0.21, 0.037, 0.035, -0.004], [0.285, 0.048, 0.043, -0.01], [0.355, 0.057, 0.05, -0.014], [0.415, 0.053, 0.049, -0.008]], 'y', { bone: SH, tone: T_SOCK, sz: 0.88, part: 7, z: z, phase: 0.3 + s, fn: function (q) { var d = -s * q.nz; if (d > 0) q.ao = 1 - 0.3 * d; if (q.y > 0.395) { q.x += q.nx * 0.004; q.z += q.nz * 0.004; } } }, 1.12);
      P.push({ fixed: true, pts: boot(s, FT, z) });
      // kol: bol kısa kol omzu yuvarlar, pazı, incelen önkol, el
      add([[1.165, 0.064, 0.06, 0.0], [1.24, 0.058, 0.054, 0.0], [1.3, 0.05, 0.047, 0.0], [1.336, 0.026, 0.03, 0.0]], 'y', { bone: UA, tone: T_SHIRT, sz: 1.0, part: 9, z: sz, phase: 1.3 + s, fn: function (q) { var d = -s * q.nz; if (d > 0.2) q.ao = 0.6; q.cl = c01((1.27 - q.y) / 0.1) * 0.7; } }, 1.0);
      add([[1.04, 0.031, 0.03, 0.0], [1.11, 0.035, 0.033, 0.0], [1.17, 0.037, 0.035, 0.0]], 'y', { bone: UA, tone: T_SKIN, sz: 0.8, part: 10, z: sz, phase: 2.6 + s, fn: inner(0.3) }, 1.15);
      add([[0.82, 0.021, 0.02, 0.0], [0.89, 0.026, 0.024, 0.0], [0.975, 0.034, 0.031, 0.0], [1.04, 0.032, 0.031, 0.0]], 'y', { bone: FA, tone: T_SKIN, sz: 0.7, part: 11, z: sz + s * 0.012, phase: 0.5 + s }, 1.3);
      add([[0.705, 0.012, 0.011, 0.012], [0.735, 0.034, 0.02, 0.008], [0.78, 0.038, 0.021, 0.004], [0.82, 0.023, 0.02, 0.0]], 'y', { bone: HA, tone: T_SKIN, sz: 0.56, part: 12, z: sz + s * 0.014, phase: 1.9 + s }, 1.9);
    });
    return P;
  }

  /* n nokta: ayakkabı başına shoe nokta; kalan yüzey alanına göre paylaşılır */
  EF.makeBody = function (n, shoe, plain) {
    var P = parts(), list = [], total = 0, i, rest = n - 2 * shoe;
    if (plain) P.forEach(function (q) { if (q.fixed) q.pts.forEach(function (o) { o.sig = 0; o.tone = 0.9; }); });
    for (i = 0; i < P.length; i++) if (!P[i].fixed) total += P[i].area;
    var cnt = [], frac = [], sum = 0;
    for (i = 0; i < P.length; i++) {
      if (P[i].fixed) { cnt.push(shoe); frac.push(-1); continue; }
      var c = rest * P[i].area / total; cnt.push(Math.floor(c)); frac.push(c - Math.floor(c)); sum += Math.floor(c);
    }
    while (sum < rest) { var bi = 0; for (i = 1; i < P.length; i++) if (frac[i] > frac[bi]) bi = i; cnt[bi]++; frac[bi] = -1; sum++; }
    var body = [], shoes = [];
    for (i = 0; i < P.length; i++) {
      var tmp = []; if (P[i].fixed) tmp = P[i].pts; else if (cnt[i] > 0) loft(tmp, P[i].rings, P[i].axis, cnt[i], P[i].spec);
      for (var k = 0; k < tmp.length; k++) (P[i].fixed ? shoes : body).push(tmp[k]);
    }
    body.sort(function (a, b) { return b.y - a.y || a.x - b.x; });
    list = body.concat(shoes);
    var N = list.length, o = {
      n: N, nBody: body.length,
      p: new Float32Array(N * 3), nr: new Float32Array(N * 3), bone: new Uint8Array(N), bone2: new Uint8Array(N), w: new Float32Array(N),
      tone: new Float32Array(N), sz: new Float32Array(N), ao: new Float32Array(N), cl: new Float32Array(N), part: new Uint8Array(N), sig: new Uint8Array(N)
    };
    for (i = 0; i < N; i++) {
      var q = list[i];
      o.p[i * 3] = q.x; o.p[i * 3 + 1] = q.y; o.p[i * 3 + 2] = q.z; o.nr[i * 3] = q.nx; o.nr[i * 3 + 1] = q.ny; o.nr[i * 3 + 2] = q.nz;
      o.bone[i] = q.bone; o.bone2[i] = q.bone2; o.w[i] = q.w; o.tone[i] = q.tone; o.sz[i] = q.sz; o.ao[i] = q.ao; o.cl[i] = q.cl; o.part[i] = q.part; o.sig[i] = q.sig;
    }
    return o;
  };

  /* ---------- 3x3 matris, ayırma yapmadan ---------- */
  var S1 = new Float32Array(9), S2 = new Float32Array(9), S3 = new Float32Array(9);
  function rz(o, a) { var c = Math.cos(a), s = Math.sin(a); o[0] = c; o[1] = -s; o[2] = 0; o[3] = s; o[4] = c; o[5] = 0; o[6] = 0; o[7] = 0; o[8] = 1; return o; }
  function rx(o, a) { var c = Math.cos(a), s = Math.sin(a); o[0] = 1; o[1] = 0; o[2] = 0; o[3] = 0; o[4] = c; o[5] = -s; o[6] = 0; o[7] = s; o[8] = c; return o; }
  function ry(o, a) { var c = Math.cos(a), s = Math.sin(a); o[0] = c; o[1] = 0; o[2] = s; o[3] = 0; o[4] = 1; o[5] = 0; o[6] = -s; o[7] = 0; o[8] = c; return o; }
  var MT = new Float32Array(9);
  function mul(out, oo, A, ao, Bm, bo) {
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++)
      MT[r * 3 + c] = A[ao + r * 3] * Bm[bo + c] + A[ao + r * 3 + 1] * Bm[bo + 3 + c] + A[ao + r * 3 + 2] * Bm[bo + 6 + c];
    for (var k = 0; k < 9; k++) out[oo + k] = MT[k];
  }
  function joint(T, R, child, parent) {
    var dx = O[child][0] - O[parent][0], dy = O[child][1] - O[parent][1], dz = O[child][2] - O[parent][2], p = parent * 9;
    T[child * 3] = T[parent * 3] + R[p] * dx + R[p + 1] * dy + R[p + 2] * dz;
    T[child * 3 + 1] = T[parent * 3 + 1] + R[p + 3] * dx + R[p + 4] * dy + R[p + 5] * dz;
    T[child * 3 + 2] = T[parent * 3 + 2] + R[p + 6] * dx + R[p + 7] * dy + R[p + 8] * dz;
  }

  EF.newPose = function () {
    return { R: new Float32Array(15 * 9), T: new Float32Array(15 * 3),
      px: 0, py: 0.86, pz: 0, pyaw: 0, plist: 0, ptilt: 0, tyaw: 0, troll: 0, tlean: 0, hyaw: 0, hpitch: 0, hroll: 0,
      hipR: 0, kneeR: 0, ankR: 0, abdR: 0, rotR: 0, hipL: 0, kneeL: 0, ankL: 0, abdL: 0, rotL: 0,
      shR: 0, elR: 0, abR: 0, roR: 0, shL: 0, elL: 0, abL: 0, roL: 0 };
  };
  /* ileri kinematik */
  EF.solve = function (a) {
    var R = a.R, T = a.T;
    ry(S1, a.pyaw); rx(S2, a.plist); mul(S3, 0, S1, 0, S2, 0); rz(S1, a.ptilt); mul(R, 0, S3, 0, S1, 0);
    T[0] = a.px; T[1] = a.py; T[2] = a.pz;
    ry(S1, a.tyaw); rx(S2, a.troll); mul(S3, 0, S1, 0, S2, 0); rz(S1, a.tlean); mul(S3, 0, S3, 0, S1, 0); mul(R, 9, R, 0, S3, 0); joint(T, R, 1, 0);
    ry(S1, a.hyaw); rz(S2, a.hpitch); mul(S3, 0, S1, 0, S2, 0); rx(S1, a.hroll); mul(S3, 0, S3, 0, S1, 0); mul(R, 18, R, 9, S3, 0); joint(T, R, 2, 1);
    leg(a, 3, a.hipR, a.kneeR, a.ankR, a.abdR, a.rotR); leg(a, 6, a.hipL, a.kneeL, a.ankL, a.abdL, a.rotL);
    arm(a, 9, a.shR, a.elR, a.abR, a.roR); arm(a, 12, a.shL, a.elL, a.abL, a.roL);
  };
  function leg(a, b, hip, knee, ank, abd, rot) {
    var R = a.R, T = a.T;
    rx(S1, abd); rz(S2, hip); mul(S3, 0, S1, 0, S2, 0); if (rot) { ry(S1, rot); mul(S3, 0, S3, 0, S1, 0); } mul(R, b * 9, R, 0, S3, 0); joint(T, R, b, 0);
    rz(S1, -knee); mul(R, (b + 1) * 9, R, b * 9, S1, 0); joint(T, R, b + 1, b);
    rz(S1, ank); mul(R, (b + 2) * 9, R, (b + 1) * 9, S1, 0); joint(T, R, b + 2, b + 1);
  }
  function arm(a, b, sh, el, abd, rot) {
    var R = a.R, T = a.T;
    rx(S1, abd); rz(S2, sh); mul(S3, 0, S1, 0, S2, 0); ry(S1, rot); mul(S3, 0, S3, 0, S1, 0); mul(R, b * 9, R, 9, S3, 0); joint(T, R, b, 1);
    rz(S1, el); mul(R, (b + 1) * 9, R, b * 9, S1, 0); joint(T, R, b + 1, b);
    for (var k = 0; k < 9; k++) R[(b + 2) * 9 + k] = R[(b + 1) * 9 + k]; joint(T, R, b + 2, b + 1);
  }

  /* ---------- koşu döngüsü: anahtar açılar (derece), sağ ayak yere değdiği an 0 ---------- */
  var KEY = [
    // faz, kalça, diz, bilek
    [0.00, 33, 22, 4], [0.09, 20, 40, 14], [0.19, 2, 36, 20], [0.29, -16, 22, 6], [0.375, -28, 12, -32],
    [0.47, -17, 68, -20], [0.57, 8, 118, -8], [0.67, 36, 122, 0], [0.77, 56, 98, 4], [0.87, 59, 64, 6], [0.95, 47, 32, 5]
  ];
  function key(ph, col) {
    var n = KEY.length, i = 0; ph -= Math.floor(ph);
    while (i < n - 1 && ph >= KEY[i + 1][0]) i++;
    var a = KEY[i], b = KEY[(i + 1) % n], z = KEY[(i + n - 1) % n], c = KEY[(i + 2) % n];
    var b0 = b[0] + (i + 1 >= n ? 1 : 0), t = (ph - a[0]) / (b0 - a[0]);
    return cr(z[col], a[col], b[col], c[col], t) * PI / 180;
  }
  var GROUND = null;
  var probe = [[-0.062, -0.066], [0.02, -0.066], [0.13, -0.066], [0.2, -0.05]];
  function lowFoot(a, b) {
    var lo = 1e9;
    for (var k = 0; k < probe.length; k++) { var y = a.T[b * 3 + 1] + a.R[b * 9 + 3] * probe[k][0] + a.R[b * 9 + 4] * probe[k][1]; if (y < lo) lo = y; }
    return lo;
  }
  function lowest(a) { return Math.min(lowFoot(a, 5), lowFoot(a, 8)); }
  function runAngles(a, ph) {
    var c = Math.cos(TAU * (ph - 0.86)), s = Math.sin(TAU * (ph - 0.86));
    a.hipR = key(ph, 1); a.kneeR = key(ph, 2); a.ankR = key(ph, 3);
    a.hipL = key(ph + 0.5, 1); a.kneeL = key(ph + 0.5, 2); a.ankL = key(ph + 0.5, 3);
    a.abdR = 0.03; a.abdL = -0.03; a.rotR = 0; a.rotL = 0;
    a.pyaw = 0.12 * c; a.plist = 0.045 * Math.sin(TAU * (ph - 0.07)); a.ptilt = -0.15;
    a.tyaw = -0.12 * c - 0.24 * c; a.troll = -a.plist * 1.3; a.tlean = -0.17 + 0.025 * Math.cos(2 * TAU * (ph - 0.1));
    a.hyaw = 0.24 * c * 0.85; a.hpitch = 0.27; a.hroll = 0;
    a.shR = -0.1 - 0.86 * c; a.elR = 1.55 - 0.4 * c; a.abR = -0.13; a.roR = 0.42 + 0.1 * s;
    a.shL = -0.1 + 0.86 * c; a.elL = 1.55 + 0.4 * c; a.abL = 0.13; a.roL = -0.42 + 0.1 * s;
  }
  EF.runPose = function (a, ph) {
    ph -= Math.floor(ph);
    if (!GROUND) {
      // destek ayağı yerde kalsın: kalça yüksekliğini ayaktan geri hesapla, uçuş evresini üstüne ekle
      var M = 96, raw = new Float32Array(M), t = EF.newPose(), i;
      for (i = 0; i < M; i++) { runAngles(t, i / M); t.px = 0; t.py = 0; EF.solve(t); raw[i] = -lowest(t); }
      GROUND = new Float32Array(M);
      for (i = 0; i < M; i++) {
        var H = M / 2, f = (i % H) / H, v;        // yarım döngü: 0..0.72 destek, sonrası uçuş
        if (f < 0.72) v = raw[i];
        else {                                   // uçuş: iki destek arasını yumuşak bir yay ile bağla
          var base = Math.floor(i / H) * H, i0 = base + Math.round(0.72 * H) - 1, i1 = (base + H) % M, u = (f - 0.72) / 0.28;
          v = raw[i0] + (raw[i1] - raw[i0]) * u * u * (3 - 2 * u) + 0.075 * Math.sin(PI * u);
        }
        GROUND[i] = v;
      }
      for (var pass = 0; pass < 3; pass++) { var g2 = new Float32Array(M); for (i = 0; i < M; i++) g2[i] = (GROUND[(i + M - 1) % M] + 2 * GROUND[i] + GROUND[(i + 1) % M]) / 4; GROUND = g2; }
      EF._raw = raw;
    }
    runAngles(a, ph);
    var x = ph * GROUND.length, i0 = Math.floor(x) % GROUND.length, fr = x - Math.floor(x);
    a.px = 0.012 * Math.cos(2 * TAU * (ph - 0.3)); a.py = GROUND[i0] + (GROUND[(i0 + 1) % GROUND.length] - GROUND[i0]) * fr; a.pz = 0;
    EF.solve(a);
  };

  /* ayakta duruş: ağırlık tek bacakta; kalça ve omuz çizgisi ters yöne eğilir, boştaki diz kırık.
     kind 0: akşam, evde. Bir el belde, öbür kol serbest. kind 1: sabah, ufka dönük. Bir el alnında, gözünü ışıktan koruyor.
     Açılar ağırlık sağ bacaktayken yazılır; mir aynadan çevirir, yaw bütün gövdeyi döndürür. */
  var STAND = [
    { pz: 0.03, plist: -0.085, ptilt: -0.02, tyaw: 0.1, troll: 0.15, tlean: -0.02, hyaw: -0.14, hpitch: 0.04, hroll: -0.06,
      hipR: -0.03, kneeR: 0.02, abdR: 0.155, rotR: -0.12, hipL: 0.24, kneeL: 0.45, abdL: 0.235, rotL: 0.42,
      shR: 0.06, elR: 0.22, abR: -0.125, roR: 0.25, shL: -0.281, elL: 1.563, abL: 0.63, roL: -1.168 },
    { pz: 0.03, plist: -0.075, ptilt: -0.03, tyaw: 0.06, troll: 0.13, tlean: 0.035, hyaw: 0.14, hpitch: 0.14, hroll: -0.04,
      hipR: -0.04, kneeR: 0.02, abdR: 0.145, rotR: -0.1, hipL: 0.3, kneeL: 0.34, abdL: 0.15, rotL: 0.3,
      shR: -0.04, elR: 0.16, abR: -0.11, roR: 0.2, shL: 2.446, elL: 1.798, abL: -0.595, roL: -1.427 }
  ];
  var LAT = ['pz', 'plist', 'tyaw', 'troll', 'hyaw', 'hroll'], SIDE = ['hip', 'knee', 'ank', 'sh', 'el'], SIDEN = ['abd', 'rot', 'ab', 'ro'];
  EF.STAND = STAND;
  EF.standPose = function (a, breath, kind, mir, yaw) {
    var q = STAND[kind || 0], k, t; breath = breath || 0;
    a.px = 0; a.py = 0.885; a.pyaw = yaw || 0; a.ankR = 0; a.ankL = 0;
    for (k in q) a[k] = q[k];
    a.tlean += 0.006 * breath; a.abR -= 0.012 * breath; if (!kind) a.abL += 0.01 * breath;
    a.ankR = a.kneeR - a.hipR - a.ptilt; a.ankL = a.kneeL - a.hipL - a.ptilt + (q.toe || 0);   // tabanlar yere paralel
    if (mir) {                                                                          // ayna: ağırlık sol bacağa geçer
      for (k = 0; k < LAT.length; k++) a[LAT[k]] = -a[LAT[k]];
      for (k = 0; k < SIDE.length; k++) { t = a[SIDE[k] + 'R']; a[SIDE[k] + 'R'] = a[SIDE[k] + 'L']; a[SIDE[k] + 'L'] = t; }
      for (k = 0; k < SIDEN.length; k++) { t = a[SIDEN[k] + 'R']; a[SIDEN[k] + 'R'] = -a[SIDEN[k] + 'L']; a[SIDEN[k] + 'L'] = -t; }
    }
    EF.solve(a); a.py -= lowFoot(a, mir ? 8 : 5) - 0.004; EF.solve(a);
  };
  /* çıkarılmış bir çift krampon, yerde. Ayaktaki krampon bir hacimdir; çıkarılmış olan kırk beş noktayla çizilir.
     Yandan: çevre çizgisi (topuk, bilek ağzı, dil, burun, taban), içi dolu, altında dişler.
     Alttan: taban izi, içinde iri dişler. Böylece biri dik durur, öbürü devrilmiş ve tabanını göstermiş olur. */
  function loopPts(pts, n) {                                // kapalı eğriyi eşit aralıklı n noktaya böler
    var m = pts.length, S = 20, acc = [0], all = [], i, k, c;
    for (i = 0; i < m; i++) for (k = 0; k < S; k++) { var o = [0, 0], a = pts[(i + m - 1) % m], b = pts[i], d = pts[(i + 1) % m], e = pts[(i + 2) % m]; for (c = 0; c < 2; c++) o[c] = cr(a[c], b[c], d[c], e[c], k / S); all.push(o); }
    all.push(all[0]);
    for (i = 1; i < all.length; i++) acc.push(acc[i - 1] + Math.sqrt(Math.pow(all[i][0] - all[i - 1][0], 2) + Math.pow(all[i][1] - all[i - 1][1], 2)));
    var out = [], L = acc[acc.length - 1], j = 0;
    for (k = 0; k < n; k++) { var tg = L * k / n; while (j < acc.length - 2 && acc[j + 1] < tg) j++; var f = (tg - acc[j]) / (acc[j + 1] - acc[j] || 1); out.push([all[j][0] + (all[j + 1][0] - all[j][0]) * f, all[j][1] + (all[j + 1][1] - all[j][1]) * f]); }
    out.poly = all; return out;
  }
  function inside(poly, x, y) { var c = false; for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > y) !== (poly[j][1] > y) && x < (poly[j][0] - poly[i][0]) * (y - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c; return c; }
  function fillPts(edge, n, skip) {                         // çevrenin içine n nokta: altıgen ızgara, kenardan en uzak olanlar
    var best = [], g, i;
    for (g = 0.04; g > 0.012; g -= 0.0004) {
      var c = [], r = 0;
      for (var y = -0.02; y < 0.16; y += g * 0.866, r++) for (var x = -0.12 + (r % 2) * g * 0.5; x < 0.26; x += g) {
        if (!inside(edge.poly, x, y)) continue;
        var dm = 1e9; for (i = 0; i < edge.length; i++) dm = Math.min(dm, Math.sqrt(Math.pow(edge[i][0] - x, 2) + Math.pow(edge[i][1] - y, 2)));
        if (skip) for (i = 0; i < skip.length; i++) dm = Math.min(dm, Math.sqrt(Math.pow(skip[i][0] - x, 2) + Math.pow(skip[i][1] - y, 2)) * 1.15);
        if (dm > g * 0.78) c.push([x, y, dm]);
      }
      if (c.length >= n) { c.sort(function (a, b) { return b[2] - a[2]; }); best = c.slice(0, n); break; }
    }
    return best;
  }
  var OX = [-0.086, -0.07, -0.03, 0.02, 0.07, 0.115, 0.16, 0.2, 0.222], OO = [0, 0.027, 0.036, 0.038, 0.041, 0.049, 0.048, 0.031, 0], OI = [0, 0.027, 0.033, 0.029, 0.022, 0.035, 0.043, 0.029, 0];
  function bootSide() {                                     // [x, y, z, nx, ny, nz, irilik, parlaklık] × 45
    var L = [], k, P = [[-0.084, 0.022], [-0.095, 0.06], [-0.09, 0.108], [-0.068, 0.118], [-0.022, 0.086], [0.018, 0.09], [0.05, 0.126], [0.07, 0.108], [0.1, 0.083], [0.15, 0.06], [0.195, 0.047], [0.223, 0.037], [0.218, 0.024], [0.16, 0.02], [0.08, 0.02], [0.0, 0.02], [-0.06, 0.02]];
    var e = loopPts(P, 28), f = fillPts(e, 11), x, y, w, sd;
    for (k = 0; k < 28; k++) { x = e[k][0]; y = e[k][1]; sd = y < 0.03 ? (k % 2 ? 1 : -1) * 0.55 : (x > -0.06 && x < 0.035 && y > 0.07) ? (k % 2 ? 1 : -1) * 0.8 : 0; w = tab(OX, OO, x); L.push([x, y, sd * w * 0.6, 0, y < 0.03 ? -0.4 : 0.6, sd || 0.001, 0.86, 1]); }
    for (k = 0; k < 11; k++) { x = f[k][0]; y = f[k][1]; sd = k % 2 ? 1 : -1; w = tab(OX, OO, x) * 0.6; L.push([x, y, sd * w, 0, 0.2, sd, 0.92, 0.94]); }
    var ST = [[-0.058, 1], [-0.05, -1], [0.092, 1], [0.1, -1], [0.168, 1], [0.16, -1]];
    for (k = 0; k < 6; k++) L.push([ST[k][0], 0.002, ST[k][1] * 0.02, 0, -1, ST[k][1] * 0.3, 0.74, 0.9]);
    return L;
  }
  function bootSole() {                                     // taban düzlemi: x boy, z en; dişler y'de aşağı doğru çıkar
    var L = [], k, P = [], ST = [[-0.058, 0.017], [-0.058, -0.016], [-0.022, 0.02], [-0.022, -0.016], [0.088, 0.034], [0.094, -0.018], [0.13, 0.01], [0.156, 0.033], [0.162, -0.026], [0.196, 0.004]];
    for (k = 0; k < 9; k++) P.push([OX[k], OO[k]]); for (k = 7; k > 0; k--) P.push([OX[k], -OI[k]]);
    var e = loopPts(P, 22), f = fillPts(e, 13, ST);
    for (k = 0; k < 22; k++) L.push([e[k][0], 0.02, e[k][1], 0, -1, 0, 0.82, 0.8]);
    for (k = 0; k < 13; k++) L.push([f[k][0], 0.018, f[k][1], 0, -1, 0, 0.6, 0.5]);
    for (k = 0; k < 10; k++) L.push([ST[k][0], 0.004, ST[k][1], 0, -1, 0, 1.12, 1.15]);
    return L;
  }
  /* çiftin yerleşimi. Her tek: [biçim (0 yandan, 1 alttan), yatış, dönüş, x, z, kalınlık çarpanı]. Gece kamerası yukarıdan baktığı için o çift ince ve bakışa dönük durur
     0: az önce çıkarılmış; biri dik durur, öbürü yanına devrilmiş. 1: kapının yanında, yan yana */
  var PAIRS = [
    [[0, 0, 0.5, -0.2, -0.03], [1, -1.22, 0.22, 0.23, 0.08]],
    [[0, -0.3, 0.06, -0.185, 0.0, 0.2], [0, -0.3, 0.14, 0.185, 0.02, 0.2]]
  ];
  EF.PAIRS = PAIRS;
  EF.bootPair = function (kind, out, nout, szo, lmo, at, sc) {   // out, nout: at*3'ten başlayarak 90 nokta; szo, lmo: irilik ve parlaklık
    var k; sc = sc || 1;
    for (var b = 0; b < 2; b++) {
      var q = PAIRS[kind][b], B = q[0] ? bootSole() : bootSide(), cr2 = Math.cos(q[1]), sr = Math.sin(q[1]), cy = Math.cos(q[2]), sy = Math.sin(q[2]), mz = b ? -1 : 1, lo = 1e9, y, z;
      for (k = 0; k < 45; k++) { y = B[k][1] * cr2 - B[k][2] * mz * (q[5] === undefined ? 1 : q[5]) * sr; if (y < lo) lo = y; }
      for (k = 0; k < 45; k++) {
        var p = B[k], i3 = (at + b * 45 + k) * 3, x = p[0] - 0.07, z0 = p[2] * mz * (q[5] === undefined ? 1 : q[5]), nz0 = p[5] * mz, nl = Math.sqrt(p[3] * p[3] + p[4] * p[4] + p[5] * p[5]);
        y = p[1] * cr2 - z0 * sr - lo; z = p[1] * sr + z0 * cr2; var ny = (p[4] * cr2 - nz0 * sr) / nl, nz = (p[4] * sr + nz0 * cr2) / nl, nx = p[3] / nl;
        out[i3] = (x * cy + z * sy + q[3]) * sc; out[i3 + 1] = (y + 0.004) * sc; out[i3 + 2] = (-x * sy + z * cy + q[4]) * sc;
        nout[i3] = nx * cy + nz * sy; nout[i3 + 1] = ny; nout[i3 + 2] = -nx * sy + nz * cy;
        szo[at + b * 45 + k] = p[6]; if (lmo) lmo[at + b * 45 + k] = p[7];
      }
    }
  };
  /* kemikleri noktalara uygula. out: xyz, nout: dünya normali */
  EF.skin = function (body, a, out, nout, from, to) {
    var R = a.R, T = a.T, p = body.p, nr = body.nr;
    for (var i = from || 0, e = to === undefined ? body.n : to; i < e; i++) {
      var b = body.bone[i], o = O[b], r = b * 9, i3 = i * 3;
      var lx = p[i3] - o[0], ly = p[i3 + 1] - o[1], lz = p[i3 + 2] - o[2];
      var x = R[r] * lx + R[r + 1] * ly + R[r + 2] * lz + T[b * 3], y = R[r + 3] * lx + R[r + 4] * ly + R[r + 5] * lz + T[b * 3 + 1], z = R[r + 6] * lx + R[r + 7] * ly + R[r + 8] * lz + T[b * 3 + 2];
      var nx = R[r] * nr[i3] + R[r + 1] * nr[i3 + 1] + R[r + 2] * nr[i3 + 2], ny = R[r + 3] * nr[i3] + R[r + 4] * nr[i3 + 1] + R[r + 5] * nr[i3 + 2], nz = R[r + 6] * nr[i3] + R[r + 7] * nr[i3 + 1] + R[r + 8] * nr[i3 + 2];
      var w = body.w[i];
      if (w > 0) {
        b = body.bone2[i]; o = O[b]; r = b * 9; lx = p[i3] - o[0]; ly = p[i3 + 1] - o[1]; lz = p[i3 + 2] - o[2];
        x += (R[r] * lx + R[r + 1] * ly + R[r + 2] * lz + T[b * 3] - x) * w; y += (R[r + 3] * lx + R[r + 4] * ly + R[r + 5] * lz + T[b * 3 + 1] - y) * w; z += (R[r + 6] * lx + R[r + 7] * ly + R[r + 8] * lz + T[b * 3 + 2] - z) * w;
        nx += (R[r] * nr[i3] + R[r + 1] * nr[i3 + 1] + R[r + 2] * nr[i3 + 2] - nx) * w; ny += (R[r + 3] * nr[i3] + R[r + 4] * nr[i3 + 1] + R[r + 5] * nr[i3 + 2] - ny) * w; nz += (R[r + 6] * nr[i3] + R[r + 7] * nr[i3 + 1] + R[r + 8] * nr[i3 + 2] - nz) * w;
      }
      out[i3] = x; out[i3 + 1] = y; out[i3 + 2] = z; nout[i3] = nx; nout[i3 + 1] = ny; nout[i3 + 2] = nz;
    }
  };
})();
