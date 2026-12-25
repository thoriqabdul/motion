"""Membuat musik dan efek dari susunan adegan (dipanggil render.py)."""
import json, subprocess, sys, wave
import numpy as np
data = json.load(open(sys.argv[1], encoding='utf8')); A = data['adegan']
sr = 44100; mulai = np.cumsum([0] + [a['detik'] for a in A]); D = float(mulai[-1]); N = int(sr * D); T = np.arange(N) / sr
rng = np.random.default_rng(4); dry = np.zeros((N, 2)); wet = np.zeros((N, 2))
f = lambda m: 440 * 2 ** ((m - 69) / 12)
def add(x, t, g=1, pan=0, w=.5):
    i = int(max(0, t) * sr); x = x[:max(0, N - i)]
    s = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * 1.4 * g
    dry[i:i + len(x)] += s * (1 - w * .5); wet[i:i + len(x)] += s * w
def env(n, a, r):
    e = np.ones(n); p = min(int(a * sr), n); q = min(int(r * sr), n)
    if p: e[:p] = np.sin(np.linspace(0, np.pi / 2, p)) ** 2
    if q: e[n - q:] *= np.cos(np.linspace(0, np.pi / 2, q)) ** 2
    return e
def pad(ms, t, d, g, br=5):
    n = int(d * sr); tt = np.arange(n) / sr; e = env(n, min(1.4, d / 3), min(1.8, d / 2))
    for k, m in enumerate(ms):
        for det, p in ((-.06, -.6), (.07, .6)):
            x = sum(np.sin(2 * np.pi * f(m + det) * h * tt + rng.random() * 6.28) / h ** 1.7 for h in range(1, br + 1))
            add(x * e * (1 + .12 * np.sin(1.4 * tt + k)), t, g / len(ms), p, .7)
def bell(m, t, g=.1, pan=0):
    tt = np.arange(int(2.6 * sr)) / sr; x = np.sin(2 * np.pi * f(m) * tt) * np.exp(-tt * 2.3) + .35 * np.sin(4 * np.pi * f(m) * tt) * np.exp(-tt * 4); x[:90] *= np.linspace(0, 1, 90); add(x, t, g, pan, .75)
def noise(d, lo, hi):
    n = int(d * sr); X = np.fft.rfft(rng.standard_normal(n)); q = np.fft.rfftfreq(n, 1 / sr); X *= np.exp(-(np.log((q + 1) / np.sqrt(lo * hi)) / np.log(hi / lo) * 1.7) ** 2); x = np.fft.irfft(X, n); return x / np.abs(x).max()
def bass(m, t, g=.27):
    tt = np.arange(int(1.2 * sr)) / sr; add((np.sin(2 * np.pi * f(m) * tt) + .4 * np.sin(4 * np.pi * f(m) * tt)) * np.exp(-tt * 3.8), t, g, 0, .3)
def hit(t, g=.6):
    tt = np.arange(int(1.4 * sr)) / sr; add(np.sin(2 * np.pi * (38 * tt + 6.7 * (1 - np.exp(-tt * 9)))) * np.exp(-tt * 3.6), t, g, 0, .45)
def langkah(t, g, p): add(noise(.11, 140, 900) * np.exp(-np.arange(int(.11 * sr)) / sr * 45), t, g, p, .4)
def klik(t): 
    for d in (0, .05): add(noise(.03, 1800, 7000) * np.exp(-np.arange(int(.03 * sr)) / sr * 160), t + d, .3, .2, .3)
if data.get('gaya', 'hangat') == 'hangat':
    # musik ringan yang jalan terus, lalu efek mengikuti kejadian di layar
    vo = data.get('_adaVo'); mood = data.get('musik', 'ceria'); bpm = 104 if mood == 'ceria' else 76; q = 60 / bpm
    AK = {'ceria': [[48, 60, 64, 67], [45, 57, 60, 64], [41, 57, 60, 65], [43, 55, 59, 62]], 'misteri': [[45, 57, 60, 64], [41, 57, 60, 65], [38, 57, 62, 65], [40, 56, 59, 64]], 'haru': [[41, 57, 60, 64], [43, 55, 59, 62], [45, 57, 60, 64], [48, 55, 60, 64]]}.get(mood, [[48, 60, 64, 67]] * 4)
    def petik(m, t, g, p=0):
        tt = np.arange(int(.5 * sr)) / sr; add((np.sin(2 * np.pi * f(m) * tt) + .45 * np.sin(4 * np.pi * f(m) * tt) * np.exp(-tt * 9) + .2 * np.sin(8 * np.pi * f(m) * tt) * np.exp(-tt * 22)) * np.exp(-tt * 9) * np.minimum(1, tt * 500), t, g, p, .35)
    t = .05; k = 0
    while mood != 'tanpa' and t < D - .6:
        c = AK[(k // 8) % 4]; b = k % 8
        if b in (0, 4): bass(c[0] - (12 if c[0] > 44 else 0), t, .16)
        if mood == 'ceria':
            if b in (0, 2, 3, 5, 6): petik([c[1], c[2], c[3], c[2] + 12, c[1] + 12, c[3], c[2], c[3]][b] + 12, t, .075, [-.3, .3][b % 2])
            if b % 2: add(noise(.05, 5000, 12000) * np.exp(-np.arange(int(.05 * sr)) / sr * 90), t, .03, .2, .1)
        elif b in (0, 3, 6): bell(c[1 + b // 3] + 12, t, .05, [-.3, .3][b % 2])
        if b == 0: pad(c[1:], max(0, t - .1), q * 4 + .7, .06 if mood == 'ceria' else .11, 3)
        t += q / 2; k += 1
    def pop(t, g=.2, p=0):
        tt = np.arange(int(.1 * sr)) / sr; add(np.sin(2 * np.pi * (300 * tt + 1900 * tt * tt)) * np.exp(-tt * 34) * np.minimum(1, tt * 900), t, g, p, .15)
    def angin(t, g=.09):
        y = noise(.55, 300, 3200); add(y * env(len(y), .28, .26), t - .12, g, 0, .4)
    # ---- perpustakaan bunyi: dipanggil lewat "bunyi" di JSON, atau file milik user ----
    E = lambda n, k: np.exp(-np.arange(n) / sr * k)
    def nada(f0, f1, d, k=0, h=(1, .3)):
        n = int(d * sr); fr = np.linspace(f0, f1, n); ph = 2 * np.pi * np.cumsum(fr) / sr; return sum(a * np.sin(ph * (i + 1)) for i, a in enumerate(h)) * np.minimum(1, np.arange(n) / 200) * np.minimum(1, (n - np.arange(n)) / 400) * E(n, k)
    def urut(f_, n, jarak):
        return lambda t, p: [f_(t + i * jarak, p, i) for i in range(n)]
    def gema(d, lo, hi, a, r): y = noise(d, lo, hi); return y * env(len(y), a, r)
    BUNYI = {
        'pop': lambda t, p: pop(t, .26, p), 'dentum': lambda t, p: hit(t, .6), 'angin': lambda t, p: angin(t, .14), 'klik': lambda t, p: klik(t), 'ding': lambda t, p: [bell(88, t, .14, p), bell(95, t + .09, .1, p)],
        'benar': lambda t, p: [bell(m, t + i * .1, .13, p) for i, m in enumerate((79, 84, 88))], 'salah': lambda t, p: [add(nada(196 - i * 40, 185 - i * 40, .26, 2, (1, 0, .4, 0, .25)), t + i * .24, .16, p, .2) for i in (0, 1)],
        'retak': lambda t, p: [add(noise(.03, 1500, 7000) * E(int(.03 * sr), 150), t + i * .07, .24, p, .2) for i in range(4)], 'geram': lambda t, p: add(gema(1.1, 60, 420, .1, .7) * (1 + .6 * np.sin(2 * np.pi * 27 * np.arange(int(1.1 * sr)) / sr)), t, .3, p, .4),
        'langkah': urut(lambda t, p, i: langkah(t, .2, p), 4, .24), 'percik': lambda t, p: [add(gema(.5, 700, 6000, .01, .45) * E(int(.5 * sr), 6), t, .22, p, .5), add(nada(500, 1300, .09, 12), t + .12, .12, p, .4), add(nada(700, 1600, .07, 14), t + .24, .1, p, .4)],
        'gelembung': urut(lambda t, p, i: add(nada(330 + 90 * (i * 7 % 5), 900 + 120 * (i * 3 % 4), .08, 14), t, .13, p, .45), 6, .11), 'jantung': urut(lambda t, p, i: [add(nada(75, 42, .16, 14), t, .6, 0, .15), add(nada(62, 38, .16, 14), t + .2, .42, 0, .15)], 3, .82),
        'detak': urut(lambda t, p, i: add(noise(.02, 2200, 6000) * E(int(.02 * sr), 220), t, .2 - .05 * (i % 2), p, .2), 6, .5), 'kicau': urut(lambda t, p, i: add(nada(2500 + 300 * (i % 3), 3600 - 200 * (i % 2), .08, 5, (1,)), t, .06, p, .5), 5, .14),
        'petir': lambda t, p: [add(gema(.12, 1500, 9000, .001, .1), t, .3, p, .5), add(gema(2.2, 35, 260, .03, 1.9), t + .05, .5, 0, .6)], 'api': lambda t, p: [add(gema(1.8, 250, 2600, .3, .9), t, .07, p, .3)] + [add(noise(.012, 2500, 9000), t + rng.random() * 1.7, .12, p, .2) for _ in range(16)],
        'mesin': lambda t, p: add(nada(58, 92, 1.6, 0, (1, .7, .5, .35, .2)) * (1 + .4 * np.sin(2 * np.pi * 14 * np.arange(int(1.6 * sr)) / sr)), t, .13, p, .2), 'roket': lambda t, p: add(gema(2.4, 50, 900, .5, 1.2), t, .4, p, .4), 'laser': lambda t, p: add(nada(1900, 260, .22, 7, (1, .4, .2)), t, .15, p, .35),
        'naik': lambda t, p: add(nada(180, 900, 1.1, 0, (1, .4)) * np.linspace(.1, 1, int(1.1 * sr)), t, .1, p, .4), 'jatuh': lambda t, p: add(nada(1300, 260, .7, 1, (1, .1)), t, .11, p, .35), 'lucu': lambda t, p: add(nada(260, 520, .32, 5) * (1 + .5 * np.sin(2 * np.pi * 17 * np.arange(int(.32 * sr)) / sr)), t, .2, p, .2),
        'kamera': lambda t, p: [add(noise(.03, 2500, 8000) * E(int(.03 * sr), 110), t + i, .28, p, .2) for i in (0, .09)], 'koin': lambda t, p: [add(nada(1319, 1319, .08, 4), t, .12, p, .3), add(nada(1760, 1760, .4, 9), t + .08, .13, p, .35)],
    }
    berkas = {}
    def bunyikan(nm, t, p=0, g=1):
        for n in (nm if isinstance(nm, list) else [nm]):
            if n in data.get('bunyi', {}):
                if n not in berkas:
                    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', data['bunyi'][n], '-t', '8', '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; x = np.frombuffer(b, '<f4').astype(float); berkas[n] = x / (np.abs(x).max() + 1e-6)
                add(berkas[n], t, .42 * g, p, .1)
            elif n in BUNYI: BUNYI[n](t, p)
    dry0, wet0 = dry.copy(), wet.copy(); dry[:] = 0; wet[:] = 0
    ada = {}; lt = None
    for i, a in enumerate(A):
        t0 = float(mulai[i]); d = a['detik']; j = a.get('judul')
        if i and ((a.get('latar') and a['latar'] != lt) or a.get('globe')): angin(t0); ada = {}
        lt = a.get('latar') or lt
        if a.get('bunyi'):
            for z in (a['bunyi'] if isinstance(a['bunyi'], list) else [a['bunyi']]): bunyikan(z['nama'], t0 + z.get('tunda', 0)) if isinstance(z, dict) else bunyikan(z, t0 + .05)
        if a.get('cuaca') == 'hujan': add(gema(d + .5, 900, 9000, .4, .5), max(0, t0 - .1), .09, 0, .3)
        elif lt == 'laut' and not a.get('globe'):
            add(gema(d + .5, 90, 520, .4, .5), max(0, t0 - .1), .07, 0, .3); add(nada(400, 1000, .08, 14), t0 + d * .45, .06, .3, .5)
        elif lt in ('salju', 'gurun', 'gunung') and not a.get('globe'): add(gema(d + .5, 250, 1100, .5, .5), max(0, t0 - .1), .045, 0, .4)
        if j: tj = t0 + (j.get('tunda', .25) if isinstance(j, dict) else .25); (hit if a.get('guncang') else pop)(tj, .5 if a.get('guncang') else .24)
        for e in a.get('el', []):
            l = ada.get(e['id']); b = {**(l or {}), **e}; ada[e['id']] = b; te = t0 + e.get('tunda', 0); pn = float(np.clip((b.get('x', 540) - 540) / 700, -.8, .8)); x0 = (l or {}).get('x', e.get('dari', b.get('x', 540))); jauh = abs(b.get('x', 540) - x0)
            if not l and not e.get('bunyi') and e.get('dari') is None and i + e.get('tunda', 0) > 0: pop(te, .15, pn)
            if jauh > 20 and b.get('y', 1300) > 1200:
                la = min(e.get('lama') or max(.6, jauh / 330), max(.3, d - e.get('tunda', 0))); n = max(1, round(jauh / 75))
                for z in range(n): langkah(te + (z + .5) * la / n, .1, pn)
            if e.get('menetas'):
                for z in range(4): add(noise(.03, 1500, 7000) * np.exp(-np.arange(int(.03 * sr)) / sr * 150), te + .1 + z * .07, .2, pn, .2)
                pop(te + (e.get('lama') or .65) * .34, .28, pn)
            if e.get('aksi') in ('kaget', 'takut'): pop(te, .2, pn)
            if e.get('aksi') in ('marah', 'mengaum'): y = noise(.9, 70, 420); add(y * env(len(y), .1, .6), te, .22, pn, .4)
            if e.get('hapus') and e.get('hilang') == 'debu': angin(te + .2, .11)
            if e.get('tanda'): bell(88, te + .25, .06, pn)
            if e.get('bunyi'): bunyikan(e['bunyi'], te, pn)
    vol = float(data.get('efek', 1)); dry[:] = dry0 + dry * vol; wet[:] = wet0 + wet * vol
else:
    su = []; s = 0
    for a in A: s = a.get('suasana', s); su.append(s)
    tw = next((i for i, a in enumerate(A) if a['bagian'] == 'twist'), len(A) - 1); jeda = []
    la = A[0].get('latar', 'kamar'); GELAP = [[45, 57, 60, 64], [41, 57, 60, 65], [44, 56, 59, 62], [45, 57, 60, 63]]; TERANG = [[41, 57, 60, 64, 69], [43, 55, 59, 62, 67], [48, 55, 60, 64, 72]]
    x = noise(D, 1500, 9000) if la == 'kota' else noise(D, 200, 900); add(x * env(N, 1, 1), 0, .05 if la == 'kota' else .03, 0, .3)
    pos = {}; gelapDur = mulai[tw]
    tt = np.arange(int((gelapDur + .3) * sr)) / sr; add((np.sin(2 * np.pi * 43.65 * tt) + .6 * np.sin(2 * np.pi * 87.3 * tt) + .3 * np.sin(2 * np.pi * 92.5 * tt)) * np.interp(tt, [0, 1.5, gelapDur * .9, gelapDur, gelapDur + .25], [0, .3, 1, .9, 0]), 0, .2, 0, .4)
    c = 0; terang = 0
    for i, a in enumerate(A):
        t0 = float(mulai[i]); d = a['detik']; tk = t0 + a.get('tundaTeks', .45)
        if i < tw:
            pad(GELAP[c % 4], t0, d + 1.2, .11 + .05 * i / max(1, tw), 3 + min(3, i)); c += 1
            for q in np.arange(t0 + .1, t0 + d - .2, max(.62, 1.15 - .09 * i)): bass([33, 33, 36, 32][i % 4] + 12, float(q), .2)
            if i == 0:
                for q, m in enumerate((76, 72, 69)): bell(m, .2 + q * .8, .06, .2 - q * .2)
        else:
            if i == tw: 
                pad([53, 60, 64, 67], tk - .3, max(1, t0 + d - tk + .8), .16, 3)
                for q, m in enumerate((72, 79)): bell(m, tk + q * .32, .11)
            else:
                pad(TERANG[terang % 3], t0, d + (1 if i < len(A) - 1 else 0), .14 + .08 * su[i], 5); terang += 1
                for q, m in enumerate((72, 76, 79, 84) if i == len(A) - 1 else (69, 72, 76)): bell(m, tk + q * .33, .1, .2 - q * .15)
        if a.get('guncang'): hit(tk + .32 if '|' in a.get('teks', '') else tk)
        for e in a.get('el', []):
            l = pos.get(e['id']); b = {**(l or {}), **e}; pos[e['id']] = b; td = e.get('tunda', 0)
            if l and b.get('orang') and abs(b.get('x', 0) - l.get('x', 0)) > 20:
                jauh = abs(b['x'] - l['x']); lama = min(e.get('lama') or max(.7, jauh / 300), max(.3, d - td))
                for q in range(max(1, round(jauh / 94))): langkah(t0 + td + (q + .5) * lama / max(1, round(jauh / 94)), .22, float(np.clip((b['x'] - 540) / 700, -.8, .8)))
            if e.get('senter') and not (l or {}).get('senter'): klik(t0 + td + (0 if e.get('lama') else .1))
            if e.get('benda') == 'monster' or (l and b.get('benda') == 'monster' and e.get('ukuran', 0) > l.get('ukuran', 1)): y = noise(1.8, 90, 500); add(y * env(len(y), 1.2, .6), t0 + td, .1, 0, .6)
m = int(2.6 * sr); sz = 1
while sz < N + m: sz *= 2
out = np.zeros((N, 2)); K0 = 1 / (1 + (np.fft.rfftfreq(sz, 1 / sr) / 3200) ** 2)
for ch in range(2):
    ir = rng.standard_normal(m) * np.exp(-np.arange(m) / sr * 2.6); r = np.fft.irfft(np.fft.rfft(wet[:, ch], sz) * np.fft.rfft(ir, sz) * K0, sz)[:N]; out[:, ch] = dry[:, ch] + r * .032
out *= np.interp(T, [0, .04, D - .7, D], [0, 1, 1, 0])[:, None]; out = np.tanh(out / np.percentile(np.abs(out), 99.9) * .8) * .85
w = wave.open(sys.argv[2], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes((out * 32767).astype('<i2').tobytes()); w.close()
