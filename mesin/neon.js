// Mesin gambar reels. Gaya dipilih lewat data.gaya: neon, noir, terang, kartun, pixel.
// Neon.gambar(ctx, detik, data) melukis satu frame 1080x1920.
// Semua dihitung dari waktu, jadi aman untuk render paralel (Chrome maupun Remotion).
(function (akar) {
  const W = 1080, H = 1920, F = 1370, TAU = Math.PI * 2;
  const cl = (x) => Math.max(0, Math.min(1, x));
  const S = (t, a, b) => { const x = cl((t - a) / Math.max(1e-6, b - a)); return x * x * x * (x * (6 * x - 15) + 10); };
  const mix = (a, b, k) => a + (b - a) * k;
  const rnd = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const simpan = {};
  const kanvas = (n, w = W, h = H) => { if (!simpan[n]) { const k = document.createElement('canvas'); k.width = w; k.height = h; simpan[n] = k; } return simpan[n]; };
  // ---------- gaya: cahaya, kamera, dan gerakannya sama, yang beda warna dan cara menggambar orang ----------
  const NEON = {
    warna: { merah: ['255,18,54', '#ff2440', '#ff8b98'], putih: ['255,240,220', '#ffffff', '#ffffff'], biru: ['40,130,255', '#3a8bff', '#a9ceff'], mati: ['0,0,0', '#3b3640', '#4a4450'] },
    nada: [[255, 38, 62], [255, 236, 214]], dinding: ['#0b0a10', '#24202b', '#17141c'], lis: '#121016', lantai: ['#1d1820', '#100d13', '#050406'], langit: ['#07060b', '#2a1420'], gedung: ['#120c14', '#09070c'], panggung: ['#1d1820', '#060508'],
    badan: '#070608', isi: [9, 74], tepi: 0.88, bintik: 0.1, pantul: 1, pijar: 1, bayang: 'rgba(2,1,3,.93)',
  };
  const GAYA = {
    neon: NEON,
    noir: { ...NEON, warna: { ...NEON.warna, merah: ['215,222,235', '#dfe3ea', '#ffffff'], biru: ['215,222,235', '#dfe3ea', '#ffffff'] }, nada: [[206, 212, 222], [255, 240, 218]], dinding: ['#121316', '#33353a', '#222327'], lis: '#17181b', lantai: ['#2c2e33', '#17181b', '#060607'], langit: ['#0a0b0d', '#2b2d33'], gedung: ['#17181c', '#0b0c0e'], panggung: ['#26272c', '#08080a'], pijar: 0.45, bintik: 0.14 },
    terang: { ...NEON, warna: { merah: ['255,92,72', '#e8452f', '#ffb3a3'], putih: ['255,250,235', '#ffffff', '#ffffff'], biru: ['60,130,230', '#2f73d8', '#b8d4ff'], mati: ['0,0,0', '#8c8794', '#a7a2ae'] }, nada: [[226, 214, 236], [255, 246, 214]], dinding: ['#b9a9cf', '#e6c9bd', '#d9b3a4'], lis: '#b98f86', lantai: ['#c79f8c', '#a37a72', '#6c4c57'], langit: ['#8fb4e6', '#ffd9b8'], gedung: ['#b597b8', '#8d7399'], panggung: ['#f3d9c4', '#b592a6'], badan: '#1b1824', isi: [34, 120], tepi: 0.34, bintik: 0.05, pantul: 0.45, pijar: 0.5, bayang: 'rgba(44,28,58,.82)' },
    kartun: { ...NEON, wajah: 1, warna: { ...NEON.warna, merah: ['255,150,110', '#ff8f6b', '#ffd0b8'] }, nada: [[255, 170, 130], [255, 236, 196]], dinding: ['#2b2f6b', '#5a4f96', '#4a3f7c'], lis: '#3a3468', lantai: ['#6b5788', '#45396b', '#1e1a3c'], langit: ['#23265c', '#8a6db4'], gedung: ['#3b3974', '#2a2a5c'], panggung: ['#5a4f96', '#1c1a40'], isi: [58, 150], tepi: 0.6, bintik: 0.05, pantul: 0.6, pijar: 0.4, bayang: 'rgba(18,14,44,.88)' },
  };
  GAYA.pixel = { ...NEON, kotak: 6, bintik: 0 };
  let M = NEON, WARNA = NEON.warna;

  // ---------- pose: tangan relatif ke leher, kaki relatif ke x di lantai ----------
  const D = { lean: 0.03, low: 0, nx: 0, ny: 0, h1: [-44, 164], h2: [52, 165], f1: [-32, 0], f2: [34, 0], kx: 0, ky: 0, getar: 0, lompat: 0 };
  const POSE = {
    diam: {},
    takut: { lean: -0.38, low: 64, h1: [26, -132], h2: [84, -104], getar: 1 },
    kaget: { lean: -0.22, h1: [-104, -34], h2: [112, -52] },
    pikir: { lean: 0.02, h1: [62, 72], h2: [44, -26], kx: 8 },
    tunjuk: { lean: 0.08, h2: [168, 6] },
    angkat: { h2: [104, -136] },
    senang: { h1: [-98, -128], h2: [98, -128], lompat: 1 },
    sedih: { lean: 0.22, low: 6, h1: [6, 170], h2: [36, 170], kx: 34, ky: 20 },
    duduk: { lean: -0.05, low: 122, f1: [118, 0], f2: [146, 0], h1: [96, 92], h2: [120, 100] },
    meringkuk: { lean: 0.12, low: 122, f1: [92, 0], f2: [118, 0], h1: [86, 78], h2: [104, 92], kx: 36, ky: 26, getar: 0.4 },
    roboh: { low: 150, nx: 165, ny: 147, f1: [-172, 0], f2: [-150, 0], h1: [60, 28], h2: [96, 26], kx: 70, ky: 60 },
    pegang: { lean: 0.02, h1: [104, 62], h2: [122, 40] },
    ulur: { lean: 0.16, h2: [158, 46] },
    tarik: { lean: -0.34, low: 16, h1: [128, 40], h2: [146, 58], f1: [-40, 0], f2: [70, 0] },
    dorong: { lean: 0.5, low: 14, h1: [118, 20], h2: [130, 52], f1: [-92, 0], f2: [6, 0] },
    silang: { h1: [48, 74], h2: [-22, 78] },
    bahu: { h1: [-104, 54], h2: [104, 54] },
    jongkok: { lean: 0.42, low: 96, f1: [-34, 0], f2: [62, 0], h2: [106, 120] },
    memikul: { lean: 0.3, low: 22, h1: [-20, 6], h2: [6, 10], kx: 18, ky: 8 },
  };
  const pose = (n) => ({ ...D, ...(POSE[n] || {}) });
  const campur = (a, b, k) => { const o = {}; for (const n in D) o[n] = Array.isArray(D[n]) ? D[n].map((_, i) => mix(a[n][i], b[n][i], k)) : mix(a[n], b[n], k); return o; };

  // ---------- benda bawaan: titik 0,0 ada di tengah bawah, y ke atas negatif ----------
  const BENDA = {
    mantel: { d: 'M-6 -450L6 -450L6 -376Q30 -374 34 -338L76 -330Q40 -318 34 -300Q84 -286 100 -184Q104 -100 58 -100L52 -50L10 -46L10 -10L48 -10L48 0L-48 0L-48 -10L-10 -10L-10 -46L-52 -50L-58 -100Q-104 -100 -100 -184Q-84 -286 -34 -300Q-40 -318 -76 -330L-34 -338Q-30 -374 -6 -376Z', garis: 'M-26 -290L0 -230L26 -290M0 -230L0 -60M16 -190l1 0M16 -150l1 0M16 -110l1 0' },
    monster: { d: 'M0 -626Q100 -626 110 -530Q112 -446 170 -444Q262 -440 304 -560L300 -742L346 -610L404 -716Q420 -500 300 -350Q200 -220 176 0L-176 0Q-200 -220 -300 -350Q-420 -500 -404 -716L-346 -610L-300 -742L-304 -560Q-262 -440 -170 -444Q-112 -446 -110 -530Q-100 -626 0 -626Z', mata: [[-46, -556], [46, -556]], mulut: 'M-56 -494L-42 -478L-28 -494L-14 -476L0 -494L14 -476L28 -494L42 -478L56 -494' },
    baterai: { d: 'M-58 0L-58 -200Q-58 -216 -42 -216L-22 -216L-22 -240L22 -240L22 -216L42 -216Q58 -216 58 -200L58 0Z', isi: [-214, 0] },
    gelas: { d: 'M-60 -180L-46 0L46 0L60 -180Z', isi: [-170, 0] },
    pintu: { d: 'M-110 0L-110 -430L110 -430L110 0Z', garis: 'M-76 -390L76 -390L76 -230L-76 -230ZM-76 -190L76 -190L76 -30L-76 -30ZM84 -210l1 0' },
    kursi: { d: 'M-70 0L-70 -330L-50 -330L-50 -170L70 -170L70 0L52 0L52 -146L-50 -146L-50 0Z' },
    meja: { d: 'M-190 -190L190 -190L190 -166L160 -166L160 0L138 0L138 -166L-138 -166L-138 0L-160 0L-160 -166L-190 -166Z' },
    ponsel: { d: 'M-58 0Q-74 0 -74 -16L-74 -254Q-74 -270 -58 -270L58 -270Q74 -270 74 -254L74 -16Q74 0 58 0Z', garis: 'M-56 -240L56 -240L56 -36L-56 -36ZM-10 -18L10 -18' },
    jam: { d: 'M0 0A100 100 0 1 1 0.1 0Z', garis: 'M0 -100L0 -164M0 -100L44 -76M0 -186l0 6M0 -20l0 6M86 -100l-6 0M-86 -100l6 0' },
    cermin: { d: 'M-90 -60L-90 -400Q-90 -480 0 -480Q90 -480 90 -400L90 -60L30 -60L50 0L-50 0L-30 -60Z', garis: 'M-66 -84L-66 -392Q-62 -454 0 -454Q62 -454 66 -392L66 -84ZM-34 -330L20 -400M-34 -270L36 -360' },
    gembok: { d: 'M-70 0L-70 -120L-46 -120L-46 -160Q-46 -216 0 -216Q46 -216 46 -160L46 -120L70 -120L70 0ZM-22 -120L22 -120L22 -158Q22 -190 0 -190Q-22 -190 -22 -158Z', garis: 'M0 -72L0 -40' },
    kunci: { d: 'M-90 -30A40 40 0 1 1 -56 -14L-18 -26L70 -26L70 0L52 0L52 -8L40 -8L40 0L22 0L22 -8L-24 -8Z' },
    batu: { d: 'M-90 0L-104 -56L-58 -116L22 -128L86 -84L98 -20L74 0Z', garis: 'M-40 -92L-10 -60L-30 -26' },
    kotak: { d: 'M-90 0L-90 -150L90 -150L90 0Z', garis: 'M-90 -108L90 -108M0 -150L0 -108' },
    lilin: { d: 'M-24 0L-24 -120L24 -120L24 0Z', garis: 'M0 -120L0 -138', api: [0, -166] },
    payung: { d: 'M-190 -250Q-170 -400 0 -404Q170 -400 190 -250Q160 -284 126 -250Q94 -284 62 -250Q32 -284 6 -254L6 0L-6 0L-6 -254Q-32 -284 -62 -250Q-94 -284 -126 -250Q-160 -284 -190 -250Z' },
    tangga: { d: 'M-60 0L-60 -560L-46 -560L-46 -500L46 -500L46 -560L60 -560L60 0L46 0L46 -60L-46 -60L-46 0ZM-46 -74L46 -74L46 -160L-46 -160ZM-46 -174L46 -174L46 -260L-46 -260ZM-46 -274L46 -274L46 -360L-46 -360ZM-46 -374L46 -374L46 -486L-46 -486Z' },
    layangan: { d: 'M0 0L-74 -110L0 -210L74 -110Z', garis: 'M0 0L0 -210M-74 -110L74 -110' },
    ransel: { d: 'M-66 0Q-80 0 -80 -20L-80 -120Q-80 -190 0 -190Q80 -190 80 -120L80 -20Q80 0 66 0Z', garis: 'M-46 -20L-46 -76L46 -76L46 -20ZM-30 -186Q0 -226 30 -186' },
    tembok: { d: 'M-160 0L-160 -420L160 -420L160 0Z', garis: 'M-160 -84L160 -84M-160 -168L160 -168M-160 -252L160 -252M-160 -336L160 -336M-60 0L-60 -84M60 -84L60 -168M-60 -168L-60 -252M60 -252L60 -336M-60 -336L-60 -420' },
  };

  // ---------- urutan adegan: tiap adegan cukup menulis yang berubah ----------
  const ANGKA = { x: 540, y: F, ukuran: 1, putar: 0, hadap: 1, isi: 1, senter: 0, tampak: 1, persen: -1 };
  let ingat = null;
  const susun = (data) => {
    if (ingat && ingat.data === data) return ingat;
    const hasil = []; let lalu = {}, mulai = 0, lama = { cahaya: 1, suasana: 0, sorot: 0, sorotX: 540, latar: 'kamar' };
    data.adegan.forEach((a) => {
      const kini = {}; for (const id in lalu) kini[id] = { ...lalu[id], baru: null };
      (a.el || []).forEach((e) => {
        const awal = lalu[e.id], isi = { ...ANGKA, ...(awal || {}), ...e, tampak: e.hapus ? 0 : e.tampak ?? 1, baru: { tunda: e.tunda || 0, lama: e.lama } };
        if (awal && e.x !== undefined && e.hadap === undefined && isi.orang && Math.abs(e.x - awal.x) > 20) isi.hadap = Math.sign(e.x - awal.x);
        delete isi.hapus; kini[e.id] = isi;
      });
      const s = { ...lama }; for (const n of ['cahaya', 'suasana', 'sorot', 'sorotX', 'latar']) if (a[n] !== undefined) s[n] = a[n];
      hasil.push({ a, mulai, kini, lalu, s, s0: hasil.length ? lama : s });
      mulai += a.detik; lama = s; lalu = {}; for (const id in kini) if (kini[id].tampak > 0) lalu[id] = kini[id];
    });
    ingat = { data, hasil, total: mulai }; return ingat;
  };
  const nilai = (h, id, lt) => {
    const b = h.kini[id], a = h.lalu[id], w = b.baru;
    if (!w) return { ...b, p0: b.orang, k: 1, jalan: 0 };
    const mula = a || { ...b, tampak: 0, ukuran: b.orang ? b.ukuran : b.ukuran * 0.86, senter: 0 };
    const jauh = b.orang && a ? Math.abs(b.x - a.x) : 0;
    const lama = Math.min(w.lama || (jauh > 20 ? Math.max(0.7, jauh / 300) : 0.75), Math.max(0.3, h.a.detik - w.tunda));
    const k = S(lt, w.tunda, w.tunda + lama), o = { ...b, p0: mula.orang || b.orang, k };
    for (const n in ANGKA) o[n] = mix(mula[n], b[n], k);
    if (jauh > 20) { const kk = mix(cl((lt - w.tunda) / lama), k, 0.45); o.x = mix(a.x, b.x, kk); const u = cl((lt - w.tunda) / lama); o.jalan = Math.min(1, Math.min(u, 1 - u) * 6); o.hadap = mix(a.hadap, b.hadap, S(lt, w.tunda, w.tunda + 0.3)); o.k = jauh > 200 ? S(lt, w.tunda + lama - 0.5, w.tunda + lama) : k; if (jauh > 200) o.p0 = 'diam'; }
    else o.jalan = 0;
    if ((b.senter || 0) > 0 && !(mula.senter > 0)) { const q = lt - w.tunda - (w.lama ? 0 : jauh > 20 ? lama * 0.8 : 0.1); o.senter = q < 0 ? 0 : q < 0.09 ? 1 : q < 0.17 ? 0.25 : 1; }
    return o;
  };

  // ---------- alat lukis ----------
  // Cahaya buram dilukis di kanvas seperempat ukuran lalu dibesarkan: hasilnya sama lembut, jauh lebih cepat.
  const buram = (c, lukis, kabur, op = 'screen', alfa = 1) => {
    const a = kanvas('kecilA', 270, 480), b = kanvas('kecilB', 270, 480), g = a.getContext('2d'), k = b.getContext('2d'), m = c.getTransform();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, 270, 480); g.setTransform(m.a / 4, 0, 0, m.d / 4, m.e / 4, m.f / 4); lukis(g);
    k.clearRect(0, 0, 270, 480); k.filter = `blur(${kabur}px)`; k.drawImage(a, 0, 0); k.filter = 'none';
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = op; c.globalAlpha = alfa; c.imageSmoothingEnabled = true; c.drawImage(b, 0, 0, W, H); c.restore();
  };
  const cahaya = (c, x, y, r, w, a) => { if (a <= 0.003) return; const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${w},${a})`); q.addColorStop(0.4, `rgba(${w},${a * 0.36})`); q.addColorStop(1, `rgba(${w},0)`); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const ik = (a, b, l, d) => { const dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, q = Math.min(n, 2 * l - 0.1), h = Math.sqrt(l * l - q * q / 4); return [(a[0] + b[0]) / 2 - dy / n * h * d, (a[1] + b[1]) / 2 + dx / n * h * d]; };
  const jalur = {}; const P2 = (d) => jalur[d] || (jalur[d] = new Path2D(d));

  function orang(c, o, t, mode) {
    const p = campur(pose(o.p0), pose(o.orang), o.k), h = o.hadap, u = o.ukuran, w = o.jalan, [gl, g1, g2] = WARNA[o.warna] || WARNA.merah;
    const sd = (o.id || '').length * 1.7 + (o.id || 'a').charCodeAt(0), nafas = Math.sin(t * 2.1 + sd) * 2.4, j = Math.sin(t * 47 + sd) * 3.2 * p.getar, ph = o.x * 0.0335;
    const naik = -Math.abs(Math.sin(ph)) * 9 * w - p.lompat * Math.abs(Math.sin(t * 5.4)) * 34;
    const hip = [p.lean * 20 * h, -178 + p.low + naik], leher = [hip[0] + (p.lean * 58 + p.nx) * h, hip[1] - 167 + p.low * 0.25 + p.ny + nafas * 0.5];
    const kp = [leher[0] + (p.lean * 26 + p.kx) * h, leher[1] - 72 + p.ky + nafas * 0.4];
    const kaki = (f, q) => { const lf = Math.max(0, Math.sin(ph + q)) * 36 * w; return [mix(f[0] * h, Math.cos(ph + q) * 64 * Math.sign(h || 1), w), -9 + f[1] - lf + p.lompat * naik]; };
    const ayun = (v, q) => [mix(v[0] * h, Math.cos(ph + q) * 58, w * (o.senter > 0 && q ? 0 : 0.85)) + leher[0] + j, mix(v[1], 150, w * (o.senter > 0 && q ? 0 : 0.85)) + leher[1] + nafas * 0.6];
    const bahu = [leher[0], leher[1] + 26], f1 = kaki(p.f1, 0), f2 = kaki(p.f2, Math.PI), h1 = ayun(p.h1, Math.PI), h2 = ayun(p.h2, 0.001), sg = h >= 0 ? 1 : -1;
    const T = [[[hip, ik(hip, f1, 98, -sg), f1], 23], [[hip, ik(hip, f2, 98, -sg), f2], 23], [[bahu, ik(bahu, h1, 86, sg), h1], 21], [[bahu, ik(bahu, h2, 86, sg), h2], 21], [[leher, hip], 33]];
    if (mode === 'hitung') return { tangan: [o.x + h2[0] * o.ukuran, o.y + h2[1] * o.ukuran], sg };
    const ayunMantel = Math.sin(ph) * 13 * w + Math.sin(t * 1.4 + sd) * 2.5;
    c.save(); c.translate(o.x, o.y); c.scale(u, u); c.globalAlpha *= cl(o.tampak);
    if (M.wajah && mode !== 'cahaya') { if (o.bentuk === 'chibi') c.scale(1, 0.66); kartun(c, o, t, { hip, leher, kp, T, f1, f2, h1, h2, sg, ayunMantel, low: p.low, sd }); c.restore(); return { tangan: [o.x + h2[0] * u, o.y + h2[1] * u], kepala: [o.x + kp[0] * u, o.y + (o.bentuk === 'chibi' ? kp[1] * 0.66 - 215 : kp[1] - 60) * u], sg }; }
    for (const [k, e] of mode === 'cahaya' ? [[g1, 9]] : [[g1, 5], [g2, 2.1], [M.badan, 0]]) {
      c.lineCap = c.lineJoin = 'round'; c.fillStyle = c.strokeStyle = k;
      const cat = () => { c.fill(); if (e) { c.lineWidth = e * 2; c.stroke(); } };
      for (const [q, tb] of T) { c.lineWidth = tb + e * 2; c.beginPath(); c.moveTo(...q[0]); q.slice(1).forEach((v) => c.lineTo(...v)); c.stroke(); }
      c.beginPath(); c.arc(kp[0], kp[1], 59, 0, TAU); cat();
      if (o.mantel) { c.beginPath(); c.moveTo(leher[0] - 30, leher[1] - 6); c.lineTo(leher[0] + 30, leher[1] - 6); c.quadraticCurveTo(hip[0] + 60, hip[1] - 20, hip[0] + 68 + ayunMantel, hip[1] + 92 - p.low * 0.6); c.lineTo(hip[0] - 62 + ayunMantel, hip[1] + 92 - p.low * 0.6); c.quadraticCurveTo(hip[0] - 54, hip[1] - 20, leher[0] - 30, leher[1] - 6); c.closePath(); cat(); }
      if (o.topi) { c.save(); c.translate(kp[0], kp[1] - 33); c.rotate(-0.06 * sg); c.beginPath(); c.ellipse(0, 0, 102, 15, 0, 0, TAU); cat(); c.beginPath(); c.moveTo(-57, 0); c.quadraticCurveTo(-60, -74, -26, -76); c.quadraticCurveTo(0, -60, 26, -76); c.quadraticCurveTo(60, -74, 57, 0); cat(); c.restore(); }
    }
    if (mode === 'cahaya') { c.restore(); return; }
    if (o.topi) { c.save(); c.translate(kp[0], kp[1] - 33); c.rotate(-0.06 * sg); c.fillStyle = g1; c.fillRect(-56, -22, 112, 12); c.restore(); }
    if (o.senter > 0) { c.save(); c.translate(h2[0], h2[1]); c.fillStyle = '#0c0b0e'; c.strokeStyle = '#e8e4e0'; c.lineWidth = 4; c.beginPath(); c.roundRect(sg > 0 ? -20 : -40, -13, 60, 26, 6); c.fill(); c.stroke(); c.restore(); }
    c.restore();
    return { tangan: [o.x + h2[0] * u, o.y + h2[1] * u], kepala: [o.x + kp[0] * u, o.y + kp[1] * u], sg };
  }

  // orang gaya kartun: rangka dan pose sama, tapi berwajah dan berbaju
  const RAUT = { marah: ['marah', 'geram'], takut: ['lebar', 'gelombang'], kaget: ['lebar', 'o'], senang: ['senyum', 'buka'], angkat: ['biasa', 'buka'], sedih: ['tutup', 'murung'], meringkuk: ['tutup', 'murung'], duduk: ['biasa', 'murung'], roboh: ['tutup', 'murung'], pikir: ['biasa', 'datar'], tarik: ['biasa', 'gelombang'], dorong: ['biasa', 'gelombang'], memikul: ['biasa', 'gelombang'], silang: ['biasa', 'datar'], ulur: ['senyum', 'senyum'] };
  function kartun(c, o, t, q) {
    const G = '#17162a', KULIT = '#fbd9b3', baju = o.baju || { merah: '#d1495b', putih: '#efe6d2', biru: '#4f7bd0', mati: '#77738c' }[o.warna] || (o.mantel ? '#3fa37a' : '#d1495b'), KL = o.kulit || KULIT, md = o.model || 'pendek', ch = o.bentuk === 'chibi', dw = o.bentuk === 'dewasa', rambut = o.rambut || ['#5b3a34', '#2f2b45', '#8a5a34'][Math.floor(q.sd) % 3];
    const garis = (P, w, k) => { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(...P[0]); P.slice(1).forEach((v) => c.lineTo(...v)); c.stroke(); }, isi = (k) => { c.lineWidth = 11; c.strokeStyle = G; c.stroke(); c.fillStyle = k; c.fill(); };
    c.lineCap = c.lineJoin = 'round';
    for (const n of [0, 1]) { garis(q.T[n][0], 47, G); garis(q.T[n][0], 36, '#39406b'); const f = n ? q.f2 : q.f1; c.beginPath(); c.ellipse(f[0] + 9 * q.sg, f[1] - 6, 33, 19, 0, 0, TAU); isi('#5a4636'); }
    garis([[q.leher[0], q.leher[1] + 28], q.hip], 97, G); garis([[q.leher[0], q.leher[1] + 28], q.hip], 86, baju);
    if (o.mantel) { c.beginPath(); c.moveTo(q.leher[0] - 42, q.leher[1] + 6); c.lineTo(q.leher[0] + 42, q.leher[1] + 6); c.quadraticCurveTo(q.hip[0] + 66, q.hip[1] - 20, q.hip[0] + 78 + q.ayunMantel, q.hip[1] + 92 - q.low * 0.6); c.lineTo(q.hip[0] - 72 + q.ayunMantel, q.hip[1] + 92 - q.low * 0.6); c.quadraticCurveTo(q.hip[0] - 60, q.hip[1] - 20, q.leher[0] - 42, q.leher[1] + 6); c.closePath(); isi(baju); }
    if (o.bentuk === 'chibi') for (const [n, h, d] of [[2, q.h1, -1], [3, q.h2, 1]]) if (h[1] < q.leher[1] + 40) { // kepala chibi besar: tangan yang terangkat digeser ke samping supaya wajah terlihat
      const s = h[0] - q.leher[0] > 0 && d < 0 ? 1 : h[0] < q.leher[0] ? -1 : d * (h[0] >= q.leher[0] ? 1 : -1), x = q.leher[0] + s * (n === 2 && (q.h2[0] - q.leher[0]) * s > 0 ? -1 : 1) * 168; h[1] = Math.max(h[1], q.leher[1] - 120); h[0] = x; q.T[n][0][1] = [q.leher[0] + (x - q.leher[0]) * 0.62, q.leher[1] + 34]; q.T[n][0][2] = h; }
    const lengan = (n) => { garis(q.T[n][0], 44, G); garis(q.T[n][0], 33, baju); const h = n === 2 ? q.h1 : q.h2; c.beginPath(); c.arc(h[0], h[1], 18, 0, TAU); isi(KL); };
    lengan(2);
    c.save(); c.translate(q.kp[0], q.kp[1] - (ch ? 116 : dw ? 4 : 22)); if (ch) c.scale(1.36, 1.36 / 0.66); if (dw) c.scale(0.76, 0.76);
    const ay = Math.sin(t * 1.8 + q.sd) * 5; // belakang kepala menurut model rambut
    if (md === 'panjang') { c.beginPath(); c.moveTo(-104, -10); c.quadraticCurveTo(-124 + ay, 90, -98 + ay, 150); c.quadraticCurveTo(0, 176, 98 + ay, 150); c.quadraticCurveTo(124 + ay, 90, 104, -10); c.closePath(); isi(rambut); }
    if (md === 'kuncir') { c.save(); c.translate(-q.sg * 84, -36); c.rotate(q.sg * (0.5 + ay * 0.012)); c.beginPath(); c.ellipse(0, 62, 32, 84, 0, 0, TAU); isi(rambut); c.restore(); }
    if (md === 'keriting') { c.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, r = 122 + Math.abs(Math.sin(i * 0.785)) * 15; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, -18 + Math.sin(a) * r * 0.95); } c.closePath(); isi(rambut); }
    if (md === 'hijab') { c.beginPath(); c.moveTo(-108, -6); c.bezierCurveTo(-112, -150, 112, -150, 108, -6); c.quadraticCurveTo(122, 96, 78, 136); c.quadraticCurveTo(0, 160, -78, 136); c.quadraticCurveTo(-122, 96, -108, -6); c.closePath(); isi(rambut); }
    else if (md !== 'botak') { c.beginPath(); c.arc(0, -4, 103, 0, TAU); isi(rambut); }
    if (md === 'botak') for (const d of [-1, 1]) { c.beginPath(); c.ellipse(d * 92, 12, 16, 22, 0, 0, TAU); isi(KL); }
    c.beginPath(); c.ellipse(q.sg * 6, md === 'botak' ? 0 : 10, md === 'hijab' ? 80 : 90, md === 'botak' ? 96 : md === 'hijab' ? 78 : 84, 0, 0, TAU); isi(KL);
    if (md !== 'botak' && md !== 'hijab') { c.beginPath(); c.moveTo(-100, 10); c.quadraticCurveTo(-112, -106, 0, -108); c.quadraticCurveTo(112, -106, 100, 10); c.quadraticCurveTo(84, -20, 64, -40); c.quadraticCurveTo(40, -14, 14, -46); c.quadraticCurveTo(-14, -12, -44, -38); c.quadraticCurveTo(-74, -20, -100, 10); c.closePath(); isi(rambut); }
    const [mt, ml] = RAUT[o.wajah] || RAUT[o.k < 0.5 ? o.p0 : o.orang] || ['biasa', 'senyum'], lx = q.sg * 16, kd = !akar._foto && (t * 0.31 + q.sd) % 1 < 0.035; c.strokeStyle = c.fillStyle = G; c.lineWidth = 7;
    for (const s of [-1, 1]) { const x = s * 33 + lx; c.beginPath(); if (mt === 'senyum') { c.arc(x, 22, 14, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); } else if (mt === 'tutup' || kd) { c.arc(x, 10, 14, Math.PI * 0.12, Math.PI * 0.88); c.stroke(); } else { const z = mt === 'lebar' ? 1.22 : 1; c.ellipse(x, 16, 11.5 * z, 17 * z, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 4, 9, 5, 0, TAU); c.fill(); c.fillStyle = G; } c.save(); c.fillStyle = 'rgba(240,100,90,.4)'; c.beginPath(); c.ellipse(s * 56 + lx * 0.7, 40, 14, 9, 0, 0, TAU); c.fill(); c.restore(); if (mt === 'marah') { c.save(); c.lineWidth = 10; c.beginPath(); c.moveTo(x - s * 17, -2); c.lineTo(x + s * 19, -19); c.stroke(); c.restore(); } if (mt === 'lebar' || ml === 'murung' || ml === 'gelombang') { c.beginPath(); c.moveTo(x - s * 13, -20); c.lineTo(x + s * 13, -11); c.stroke(); } }
    c.beginPath(); if (ml === 'senyum') { c.arc(lx, 40, 14, 0.5, Math.PI - 0.5); c.stroke(); } else if (ml === 'buka') { c.moveTo(lx - 18, 42); c.quadraticCurveTo(lx, 80, lx + 18, 42); c.closePath(); c.fillStyle = '#a63a44'; c.fill(); c.stroke(); } else if (ml === 'o') { c.ellipse(lx, 54, 8, 11, 0, 0, TAU); c.fillStyle = '#a63a44'; c.fill(); c.stroke(); } else if (ml === 'geram') { c.roundRect(lx - 21, 46, 42, 20, 7); c.fillStyle = '#fff'; c.fill(); c.stroke(); c.beginPath(); c.moveTo(lx - 7, 46); c.lineTo(lx - 7, 66); c.moveTo(lx + 7, 46); c.lineTo(lx + 7, 66); c.stroke(); } else if (ml === 'murung') { c.arc(lx, 64, 13, Math.PI * 1.18, Math.PI * 1.82); c.stroke(); } else if (ml === 'gelombang') { c.moveTo(lx - 16, 54); c.quadraticCurveTo(lx - 8, 44, lx, 54); c.quadraticCurveTo(lx + 8, 62, lx + 16, 52); c.stroke(); } else { c.moveTo(lx - 11, 52); c.lineTo(lx + 11, 52); c.stroke(); }
    if (o.topi) { c.translate(0, -58); c.beginPath(); c.ellipse(0, 0, 132, 18, 0, 0, TAU); isi('#4b4c74'); c.beginPath(); c.moveTo(-78, -2); c.quadraticCurveTo(-80, -88, -34, -90); c.quadraticCurveTo(0, -74, 34, -90); c.quadraticCurveTo(80, -88, 78, -2); c.closePath(); isi('#4b4c74'); c.fillStyle = '#f0b545'; c.fillRect(-74, -26, 148, 14); }
    c.restore(); lengan(3);
    if (o.senter > 0) { c.save(); c.translate(q.h2[0], q.h2[1]); c.fillStyle = '#2b2d44'; c.strokeStyle = G; c.lineWidth = 5; c.beginPath(); c.roundRect(q.sg > 0 ? -20 : -40, -13, 60, 26, 6); c.fill(); c.stroke(); c.restore(); }
  }

  function benda(c, o, t, data, terang, mode) {
    const b = (data.benda && data.benda[o.benda]) || BENDA[o.benda] || { d: 'M-100 0L-100 -120L100 -120L100 0Z', hilang: 1 };
    const kena = o.warna === 'putih' ? 1 : terang; const [gl, g1, g2] = WARNA[kena > 0.5 ? 'putih' : o.warna || 'merah'];
    let { x, y } = o, r = o.putar * Math.PI / 180, s = o.ukuran; const g = o.gerak, sd = (o.id || 'a').length * 2.3;
    if (g === 'melayang') y += Math.sin(t * 1.7 + sd) * 14; if (g === 'goyang') r += Math.sin(t * 2.2 + sd) * 0.05; if (g === 'getar') x += Math.sin(t * 45) * 3.5; if (g === 'denyut') s *= 1 + Math.sin(t * 4) * 0.025; if (g === 'putar') r += t * 1.3;
    c.save(); c.translate(x, y); c.rotate(r); c.scale(s, s); c.globalAlpha *= cl(o.tampak); c.lineJoin = c.lineCap = 'round';
    const d = P2(b.d), dinding = o.lapis === 'dinding';
    if (mode === 'cahaya') { if (o.warna !== 'mati' || kena > 0.5) { c.strokeStyle = g1; c.lineWidth = 17 / Math.max(0.5, s); c.stroke(d); } c.restore(); return; }
    c.strokeStyle = g1; c.lineWidth = 9 / Math.max(0.5, s); c.stroke(d);
    c.fillStyle = dinding ? M.bayang : `rgb(${mix(M.isi[0], M.isi[1], kena) | 0},${mix(M.isi[0] - 1, M.isi[1], kena) | 0},${mix(M.isi[0] + 2, M.isi[1] + 6, kena) | 0})`; c.fill(d, 'evenodd');
    if (b.isi) { c.save(); c.clip(d); const [a, z] = b.isi, yy = mix(z, a, cl(o.isi)); const q = c.createLinearGradient(0, yy, 0, z); q.addColorStop(0, `rgba(${gl},.95)`); q.addColorStop(1, `rgba(${gl},.45)`); c.fillStyle = q; c.beginPath(); c.moveTo(-400, z + 20); c.lineTo(-400, yy); for (let i = -400; i <= 400; i += 20) c.lineTo(i, yy + (o.isi > 0.02 && o.isi < 0.99 ? Math.sin(i * 0.05 + t * 3) * 3 : 0)); c.lineTo(400, z + 20); c.fill(); c.restore(); }
    c.strokeStyle = g2; c.lineWidth = 3.4 / Math.max(0.5, s); c.stroke(d);
    if (b.garis) { c.globalAlpha *= 0.8; c.strokeStyle = g1; c.lineWidth = 4; c.stroke(P2(b.garis)); c.globalAlpha /= 0.8; }
    if (b.mata) { const e = cl((o.tampak - 0.4) / 0.6), kd = (t * 0.7) % 1 < 0.04 ? 0.12 : 1; b.mata.forEach(([mx, my], i) => { c.save(); c.globalCompositeOperation = 'screen'; cahaya(c, mx, my, 110, '255,18,54', 0.9 * e); c.restore(); c.save(); c.translate(mx, my); c.rotate(i ? 0.45 : -0.45); c.fillStyle = `rgba(255,238,234,${e})`; c.beginPath(); c.ellipse(0, 0, 25, 11 * kd, 0, 0, TAU); c.fill(); c.restore(); }); if (b.mulut) { c.strokeStyle = `rgba(255,40,70,${e * 0.5})`; c.lineWidth = 14; c.stroke(P2(b.mulut)); c.strokeStyle = `rgba(255,232,228,${e})`; c.lineWidth = 6; c.stroke(P2(b.mulut)); } }
    if (b.api && o.isi > 0.02) { const [ax, ay] = b.api, q = 1 + Math.sin(t * 13) * 0.08; c.save(); c.globalCompositeOperation = 'screen'; cahaya(c, ax, ay, 260 * o.isi, '255,226,180', 0.75 * o.isi); c.restore(); c.fillStyle = '#fff6dd'; c.beginPath(); c.moveTo(ax, ay - 30 * q); c.quadraticCurveTo(ax + 18, ay + 4, ax, ay + 26); c.quadraticCurveTo(ax - 18, ay + 4, ax, ay - 30 * q); c.fill(); }
    if (b.hilang) { c.fillStyle = '#fff'; c.font = '700 26px MesinNeon'; c.textAlign = 'center'; c.fillText('? ' + o.benda, 0, -52, 190); }
    c.restore();
  }

  // ---------- latar ----------
  const nada = (s) => M.nada[0].map((v, i) => mix(v, M.nada[1][i], s) | 0).join(',');
  let LB = {};
  function latar(c, nama, t, L, su) {
    const b = LB[nama]; if (b) { // latar buatan user: siluet di atas latar dasar
      latar(c, b.dasar || 'panggung', t, L, su);
      for (const l of b.lapis || []) { const d = P2(l.d); c.save(); c.translate(l.x ?? 540, l.y ?? F); c.lineJoin = 'round'; c.fillStyle = l.isi || M.gedung[l.jauh ? 0 : 1]; c.fill(d, 'evenodd'); if (l.garis) { c.strokeStyle = `rgba(${nada(su)},${0.6 * L})`; c.lineWidth = 4; c.stroke(d); } if (l.nyala) { c.fillStyle = `rgba(${nada(su)},${0.75 * L})`; c.fill(P2(l.nyala)); } c.restore(); }
      return;
    }
    const w = nada(su); let q;
    if (nama === 'kota') {
      q = c.createLinearGradient(0, 0, 0, F); q.addColorStop(0, M.langit[0]); q.addColorStop(1, M.langit[1]); c.fillStyle = q; c.fillRect(-300, -300, 1700, F + 300);
      cahaya(c, 540, 1150, 900, w, 0.34 * L);
      for (let l = 0; l < 2; l++) for (let i = 0; i < 9; i++) { const x = -220 + i * 170 + l * 74 + rnd(i + l * 20) * 40, b = 120 + rnd(i + 5 + l * 9) * 70, h = (l ? 330 : 560) + rnd(i + 31 + l * 7) * (l ? 260 : 330); c.fillStyle = M.gedung[l]; c.fillRect(x, F - h, b, h); for (let r = 0; r < h / 44 - 1; r++) for (let k = 0; k < 3; k++) { const z = rnd(i * 91 + r * 13 + k * 7 + l * 301); if (z > 0.72) { c.fillStyle = `rgba(${w},${(l ? 0.5 : 0.28) * L * (z > 0.97 && Math.sin(t * 9 + i) > 0 ? 0.2 : 1)})`; c.fillRect(x + 18 + k * (b - 36) / 3, F - h + 24 + r * 44, 17, 22); } } }
    } else if (nama === 'panggung') {
      q = c.createRadialGradient(540, 1000, 100, 540, 1000, 1100); q.addColorStop(0, M.panggung[0]); q.addColorStop(1, M.panggung[1]); c.fillStyle = q; c.fillRect(-300, -300, 1700, F + 300);
      cahaya(c, 540, 1040, 760, w, 0.2 * L);
    } else {
      q = c.createLinearGradient(0, 0, 0, F); M.dinding.forEach((w1, i) => q.addColorStop([0, 0.55, 1][i], w1)); c.fillStyle = q; c.fillRect(-300, -300, 1700, F + 300);
      buram(c, (c) => { c.transform(1, -0.17, 0.16, 1, -60 + Math.sin(t * 0.3) * 46, 120);
      for (let i = 0; i < 13; i++) { const f = (0.46 - 0.02 * Math.abs(i - 6)) * L; const q = c.createLinearGradient(80, 0, 1010, 0); q.addColorStop(0, `rgba(${w},0)`); q.addColorStop(0.2, `rgba(${w},${f})`); q.addColorStop(0.75, `rgba(${w},${f * 0.85})`); q.addColorStop(1, `rgba(${w},0)`); c.fillStyle = q; c.fillRect(80, 470 + i * 56, 930, 31); }
      c.fillStyle = 'rgba(22,19,27,.75)'; c.fillRect(530, 440, 20, 790); }, 1.3, 'source-over');
      c.fillStyle = M.lis; c.fillRect(-300, F - 66, 1700, 66); c.fillStyle = `rgba(${w},${0.45 * L})`; c.fillRect(-300, F - 68, 1700, 3);
    }
    q = c.createLinearGradient(0, F, 0, H); M.lantai.forEach((w1, i) => q.addColorStop([0, 0.35, 1][i], w1)); c.fillStyle = q; c.fillRect(-300, F, 1700, H);
    if (nama === 'kamar') { c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 3; for (let i = -9; i <= 9; i++) { c.beginPath(); c.moveTo(540 + i * 92, F); c.lineTo(540 + i * 230, H + 100); c.stroke(); } }
  }

  // ---------- teks: "|" ganti baris, *kata* = merah menyala ----------
  function teks(c, a, lt, awal, su) {
    if (!a.teks) return; const B = a.teks.split('|').map((s) => s.trim()), o = 1 - S(lt, a.detik - 0.42, a.detik - 0.08), t0 = a.tundaTeks ?? 0.45;
    const pecah = (s) => s.split(/(\*[^*]+\*)/).filter(Boolean).map((x) => (x[0] === '*' ? [x.slice(1, -1), 1] : [x, 0]));
    const y0 = B.length > 1 ? 296 : 350; c.textBaseline = 'middle'; c.lineJoin = 'round';
    B.forEach((s, i) => {
      const P = pecah(s), pj = P.map((x) => x[0]).join(''); let z = P.some((x) => x[1]) ? 124 : 104; c.font = `800 ${z}px MesinNeon`; z = Math.min(z, z * 930 / c.measureText(pj).width); c.font = `800 ${z}px MesinNeon`;
      const k = awal ? 1 : S(lt, t0 + i * 0.32, t0 + i * 0.32 + 0.4); if (k <= 0 || o <= 0) return;
      const kunci = `teks:${s}:${Math.round(su * 8)}`;
      if (!simpan[kunci]) {
        const g = kanvas(kunci, W, 240).getContext('2d'), sq = Math.round(su * 8) / 8; g.font = `800 ${z}px MesinNeon`; g.textBaseline = 'middle'; g.lineJoin = 'round'; let x = 540 - g.measureText(pj).width / 2;
        for (const [kt, m] of P) { g.shadowBlur = 0; g.lineWidth = 16; g.strokeStyle = 'rgba(0,0,0,.78)'; g.strokeText(kt, x, 120); if (m) { g.shadowColor = '#ff1236'; g.shadowBlur = 44; g.fillStyle = '#ff2440'; g.fillText(kt, x, 120); g.fillText(kt, x, 120); g.shadowBlur = 0; g.fillStyle = '#ff5468'; } else { g.shadowColor = `rgba(${nada(sq)},.7)`; g.shadowBlur = 20 * sq; g.fillStyle = '#fff'; } g.fillText(kt, x, 120); x += g.measureText(kt).width; }
      }
      c.save(); c.globalAlpha = k * o; c.translate(540, y0 + i * 122 + (1 - k) * 18); const q = mix(1.07, 1, k); c.scale(q, q); c.drawImage(simpan[kunci], -540, -120);
      c.restore();
    });
  }

  const bintik = (n) => { const id = 'b' + n; if (!simpan[id]) { const k = kanvas(id, 270, 480), g = k.getContext('2d'), d = g.createImageData(270, 480); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = rnd(i * 0.37 + n * 991) * 255; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); } return simpan[id]; };
  const kamera = (h, k) => { const a = h.a.kamera; if (a) return [a.x ?? 540, a.y ?? 1000, (a.zoom ?? 1.06) * mix(1, 1.035, k)]; return [540, 1000, mix(1.03, 1.075, k)]; };

  // ---------- satu frame ----------
  // gaya ini selalu tanpa voiceover: label pendek boleh, dan teksLayar false membuang semua tulisan
  function tanpaTeks(d) { if (d && d.teksLayar === false) (d.adegan || []).forEach((a) => { delete a.teks; (a.el || []).forEach((e) => { delete e.persen; delete e.tanda; }); }); return d; }
  function gambar(c, t, data) {
    tanpaTeks(data);
    LB = data.latarBaru || {};
    const ds = GAYA[data.gaya] || NEON; M = data.tema ? { ...ds, ...data.tema, warna: { ...ds.warna, ...(data.tema.warna || {}) } } : ds; WARNA = M.warna; const gy = JSON.stringify([data.gaya, data.tema]); if (simpan.gaya !== gy) { for (const n in simpan) if (n.startsWith('teks:')) delete simpan[n]; simpan.gaya = gy; }
    const { hasil } = susun(data); let i = hasil.length - 1; while (i > 0 && t < hasil[i].mulai - 1e-6) i--;
    const h = hasil[i], a = h.a, lt = t - h.mulai, ks = S(lt, a.tundaCahaya || 0, (a.tundaCahaya || 0) + 1.1);
    const n = (x) => mix(h.s0[x], h.s[x], ks), su = n('suasana'); let L = n('cahaya'); if (h.s.cahaya < h.s0.cahaya - 0.3 && ks > 0 && ks < 1) L *= Math.sin(t * 59) > 0.1 ? 1 : 0.35;
    const cam1 = kamera(h, cl(lt / a.detik)), cam0 = i ? kamera(hasil[i - 1], 1) : cam1, kc = S(lt, 0, 1.2), cam = cam1.map((v, q) => mix(cam0[q], v, kc));
    const gu = a.guncang ? Math.exp(-Math.max(0, lt - (a.tundaTeks ?? 0.45)) * 3) * (lt > (a.tundaTeks ?? 0.45) ? 1 : 0) * 12 : 0;
    const E = Object.keys(h.kini).map((id) => ({ ...nilai(h, id, lt), id })).filter((e) => e.tampak > 0.004);
    const pasang = (g) => { g.translate(540 + Math.sin(t * 71) * gu, 1000 + Math.cos(t * 63) * gu); g.scale(cam[2], cam[2]); g.translate(-cam[0], -cam[1]); };
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.shadowBlur = 0; c.filter = 'none'; c.save(); pasang(c);
    latar(c, h.s.latar, t, L, su);
    if (h.s0.latar !== h.s.latar && lt < 0.8) { const k = kanvas('silang'), g = k.getContext('2d'); g.save(); pasang(g); latar(g, h.s0.latar, t, L, su); g.restore(); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1 - S(lt, 0, 0.8); c.drawImage(k, 0, 0); c.restore(); }
    const so = n('sorot'), sx = n('sorotX');
    if (so > 0.01) { buram(c, (c) => { const q = c.createLinearGradient(0, 100, 0, F); q.addColorStop(0, `rgba(255,244,228,${0.34 * so})`); q.addColorStop(1, `rgba(255,244,228,${0.07 * so})`); c.fillStyle = q; c.beginPath(); c.moveTo(sx - 30, -100); c.lineTo(sx + 30, -100); c.lineTo(sx + 250, F + 14); c.lineTo(sx - 250, F + 14); c.fill(); c.fillStyle = `rgba(255,244,228,${0.3 * so})`; c.beginPath(); c.ellipse(sx, F + 16, 262, 36, 0, 0, TAU); c.fill(); }, 3.5); }
    // senter: posisi tangan dihitung dulu supaya cahaya jatuh di belakang orang
    const lampu = E.filter((e) => e.orang && e.senter > 0).map((e) => ({ e, ...orang(null, e, t, 'hitung') }));
    const kena = (e) => Math.max(so * cl(1 - Math.abs(e.x - sx) / 260), ...lampu.map((l) => { const d = (e.x - l.tangan[0]) * l.sg; return d > 0 && d < 640 ? l.e.senter : 0; }), 0);
    const dd = E.filter((e) => e.benda && e.lapis === 'dinding'), dt = E.filter((e) => e.benda && e.lapis !== 'dinding' && e.lapis !== 'depan'), og = E.filter((e) => e.orang), dp = E.filter((e) => e.benda && e.lapis === 'depan');
    const pijar = (L1, L2 = []) => { if (L1.length + L2.length) buram(c, (g) => { L1.forEach((e) => benda(g, e, t, data, e.lapis === 'dinding' ? 0 : kena(e), 'cahaya')); L2.forEach((e) => orang(g, e, t, 'cahaya')); }, 4.6, 'screen', M.pijar); };
    pijar(dd); dd.forEach((e) => benda(c, e, t, data, 0));
    lampu.forEach((l) => { const [x, y] = l.tangan, s = l.sg, k = l.e.senter; buram(c, (c) => { const q = c.createLinearGradient(x, y, x + s * 600, y); q.addColorStop(0, `rgba(255,250,235,${0.8 * k})`); q.addColorStop(0.55, `rgba(255,250,235,${0.26 * k})`); q.addColorStop(1, 'rgba(255,250,235,0)'); c.fillStyle = q; c.beginPath(); c.moveTo(x + s * 34, y - 10); c.lineTo(x + s * 600, y - 330); c.lineTo(x + s * 600, y + 340); c.lineTo(x + s * 34, y + 10); c.fill(); }, 2); });
    E.filter((e) => e.lapis !== 'dinding').forEach((e) => { if (e.y <= F - 60) return; c.save(); c.translate(e.x, F + 8); c.scale(1, 0.17); const q = c.createRadialGradient(0, 0, 30, 0, 0, 130 * e.ukuran); q.addColorStop(0, `rgba(0,0,0,${0.6 * e.tampak})`); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(-140 * e.ukuran, -140 * e.ukuran, 280 * e.ukuran, 280 * e.ukuran); c.restore(); });
    pijar(dt, og); dt.forEach((e) => benda(c, e, t, data, kena(e)));
    const label = []; og.forEach((e) => { const p = orang(c, e, t); if (e.tanda && e.tampak > 0.5) label.push([String(e.tanda), p.kepala[0], p.kepala[1] - 130 * e.ukuran - 20, e.warnaTanda]); if (e.persen >= 0) { const v = Math.round(e.persen); c.save(); c.font = '800 66px MesinNeon'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 12; c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,.8)'; const y = p.kepala[1] - 150; c.strokeText(v + '%', p.kepala[0], y); if (v <= 30) { c.shadowColor = '#ff1236'; c.shadowBlur = 30; } c.fillStyle = v <= 30 ? '#ff4a60' : '#fff'; c.fillText(v + '%', p.kepala[0], y); c.restore(); } });
    pijar(dp); dp.forEach((e) => benda(c, e, t, data, kena(e)));
    c.globalCompositeOperation = 'screen';
    lampu.forEach((l) => { const [x, y] = l.tangan, s = l.sg; cahaya(c, x + s * 40, y, 100, '255,250,235', l.e.senter); for (let q = 0; q < 34; q++) { const u = rnd(q); c.fillStyle = `rgba(255,252,240,${0.5 * l.e.senter * rnd(q + 4) * (1 - u * 0.6)})`; c.beginPath(); c.arc(x + s * mix(60, 520, u), y + (rnd(q + 9) - 0.5) * mix(30, 460, u) + Math.sin(t * 0.8 + q) * 14, 1.5 + rnd(q + 2) * 2.4, 0, TAU); c.fill(); } });
    if (so > 0.01) for (let q = 0; q < 30; q++) { c.fillStyle = `rgba(255,248,235,${0.4 * so * rnd(q + 4)})`; c.beginPath(); c.arc(sx + (rnd(q) - 0.5) * 380 + Math.sin(t * 0.5 + q) * 16, 500 + ((rnd(q + 8) * 860 - t * 16) % 860 + 860) % 860, 1.4 + rnd(q + 2) * 2.4, 0, TAU); c.fill(); }
    c.globalCompositeOperation = 'source-over';
    if (LB[h.s.latar] ? LB[h.s.latar].hujan : h.s.latar === 'kota') { c.strokeStyle = `rgba(${nada(su)},.26)`; c.lineWidth = 2; for (let q = 0; q < 110; q++) { const v = 1500 + rnd(q) * 700, y = ((rnd(q + 5) * 1700 + t * v) % 1700) - 160, x = rnd(q + 9) * 1300 - 100 - y * 0.08; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 5, y + 58); c.stroke(); } }
    c.restore();
    // lantai basah
    const fy = 1000 + (F - cam[1]) * cam[2] + 4; if (fy < H - 20) { const p = kanvas('pantul', 270, 480), pg = p.getContext('2d'), a4 = kanvas('potret', 270, 480), ag = a4.getContext('2d'); ag.drawImage(c.canvas, 0, 0, 270, 480); pg.clearRect(0, 0, 270, 480); pg.filter = 'blur(1.6px)'; for (let q = 0; q < 24; q++) { pg.globalAlpha = 0.6 * (1 - q / 24); pg.drawImage(a4, 0, (fy - (q + 1) * 20) / 4, 270, 5, Math.sin(q * 1.3 + t * 2.2) * (2 + q * 0.45) / 4, q * 5, 270, 5.2); } pg.globalAlpha = 1; pg.filter = 'none'; c.save(); c.beginPath(); c.rect(0, fy, W, H - fy); c.clip(); c.globalCompositeOperation = 'screen'; c.globalAlpha = M.pantul; c.drawImage(p, 0, fy, W, H); c.restore(); }
    let v = c.createRadialGradient(540, 1000, 480, 540, 1000, 1180); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${M.tepi})`); c.fillStyle = v; c.fillRect(0, 0, W, H);
    if (M.tepi < 0.7) { v = c.createLinearGradient(0, 120, 0, 640); v.addColorStop(0, 'rgba(20,14,40,.5)'); v.addColorStop(1, 'rgba(20,14,40,0)'); c.fillStyle = v; c.fillRect(0, 0, W, 640); }
    if (M.bintik) { c.save(); c.globalAlpha = M.bintik; c.globalCompositeOperation = 'overlay'; c.imageSmoothingEnabled = false; c.drawImage(bintik(Math.floor(t * 15) % 4), 0, 0, W, H); c.restore(); }
    teks(c, a, lt, i === 0 && !a.tundaTeks, su);
    label.forEach(([s, x, y, w]) => { c.save(); c.font = '900 54px MesinNeon'; const l = c.measureText(s).width + 56, X = Math.max(32 + l / 2, Math.min(W - 32 - l / 2, 540 + (x - cam[0]) * cam[2])); c.translate(X, 1000 + (y - cam[1]) * cam[2]); c.fillStyle = w || 'rgba(8,8,14,.85)'; c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.roundRect(-l / 2, -42, l, 84, 42); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, 4); c.restore(); });
    if (M.kotak) { // perkecil, kurangi jumlah warna, lalu besarkan tanpa dihaluskan
      const w = W / M.kotak, hh = H / M.kotak, p = kanvas('pixel', w, hh), g = p.getContext('2d', { willReadFrequently: true }); g.drawImage(c.canvas, 0, 0, w, hh);
      const d = g.getImageData(0, 0, w, hh), x = d.data; for (let k = 0; k < x.length; k += 4) { const px = (k / 4) % w, py = Math.floor(k / 4 / w), b = ((px + py) % 2 ? 7 : -7); for (let n1 = 0; n1 < 3; n1++) x[k + n1] = Math.round((x[k + n1] + b) / 36) * 36; } g.putImageData(d, 0, 0);
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false; c.drawImage(p, 0, 0, W, H); c.restore();
    }
  }

  const periksa = (data) => {
    tanpaTeks(data);
    const s = [], LT = ['kamar', 'kota', 'panggung', ...Object.keys(data.latarBaru || {})];
    if (!Array.isArray(data.adegan) || !data.adegan.length) return ['tidak ada adegan'];
    if (data.gaya && !GAYA[data.gaya]) s.push(`gaya "${data.gaya}" tidak ada, pilih: ${Object.keys(GAYA).join(', ')}`);
    const kenal = {};
    data.adegan.forEach((a, i) => {
      const n = `adegan ${i + 1}: `; if (!(a.detik >= 1.5 && a.detik <= 8)) s.push(n + 'detik harus 1.5 sampai 8');
      if (a.latar && !LT.includes(a.latar)) s.push(n + `latar "${a.latar}" tidak ada`);
      if (a.teks && a.teks.split('|').length > 2) s.push(n + 'teks maksimal 2 baris');
      (a.el || []).forEach((e) => {
        if (!e.id) return s.push(n + 'ada el tanpa id'); if (!kenal[e.id]) { if (!e.orang && !e.benda) return s.push(n + `"${e.id}" baru muncul, isi orang atau benda`); if (e.x === undefined) s.push(n + `"${e.id}" baru muncul, isi x`); }
        kenal[e.id] = 1; if (e.orang && !POSE[e.orang]) s.push(n + `pose "${e.orang}" tidak ada`); if (e.benda && !BENDA[e.benda] && !(data.benda && data.benda[e.benda])) s.push(n + `benda "${e.benda}" belum digambar`); if (e.warna && !WARNA[e.warna]) s.push(n + `warna "${e.warna}" tidak ada`);
      });
    });
    return s;
  };
  // dipakai cerita.js: orang kartun dan bentuk benda
  const orangKartun = (c, o, t) => { const lama = M; M = o.bentuk === 'stikman' ? (o.warna ? GAYA.neon : GAYA.noir) : GAYA.kartun; WARNA = M.warna; const r = orang(c, { warna: o.warna || 'merah', senter: 0, jalan: 0, k: 1, p0: o.orang, tampak: 1, hadap: 1, ukuran: 1, ...o }, t, 'badan'); M = lama; WARNA = M.warna; return r; };
  akar.Neon = { orangKartun, BENTUK: BENDA, GAYA: Object.keys(GAYA), gambar, periksa, total: (d) => susun(tanpaTeks(d)).total, POSE: Object.keys(POSE), BENDA: Object.keys(BENDA), W, H };
})(globalThis);
