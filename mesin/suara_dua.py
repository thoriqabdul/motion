"""Musik dan bunyi untuk gaya dua-sisi (dipanggil render.py): detak pelan, nada naik di sisi yang menang, nada turun di sisi yang kalah."""
import json, sys, wave
import numpy as np
d = json.load(open(sys.argv[1], encoding='utf8')); sr = 44100; D = float(d['detik']); N = int(D * sr); o = np.zeros((N + 5 * sr, 2)); rg = np.random.default_rng(5); P = np.pi; M = float(d['menang']); musik = d.get('musik') != 'tanpa'; V = float(d.get('efek', 1))
T = lambda s: np.arange(int(s * sr)) / sr
f = lambda m: 440 * 2 ** ((m - 69) / 12)
def add(y, t, g, p=0):
    i = max(0, int(t * sr)); y = y[:max(0, len(o) - i)]; o[i:i + len(y), 0] += y * g * (1 - max(p, 0) * .6); o[i:i + len(y), 1] += y * g * (1 + min(p, 0) * .6)
def pad(ns, t, s, g):
    x = T(s); e = np.minimum(1, x / .9) * np.minimum(1, (s - x) / 1.1)
    for n in ns:
        for dt, p in ((-.12, -.6), (.12, .6)): add(sum(np.sin(2 * P * f(n + dt) * k * x + k) / k ** 1.7 for k in range(1, 7)) * e, t, g, p)
def pno(m, t, g, p=0):
    x = T(2.2); w = f(m); add(sum(np.sin(2 * P * w * k * x) * np.exp(-x * (1.8 + k * 1.1)) / k ** 1.3 for k in range(1, 6)) * np.minimum(1, x / .004) * np.minimum(1, (2.2 - x) / .1), t, g, p)
def thud(t, g, p=0):
    x = T(.35); add(np.sin(2 * P * (52 * x + 7 * (1 - np.exp(-x * 30)))) * np.exp(-x * 13), t, g, p); n = rg.standard_normal(int(.05 * sr)); add(n * np.exp(-np.arange(len(n)) / sr * 90), t, g * .18, p)
def desis(t, s, g, p=0, k=6, a=1.5):
    n = rg.standard_normal(max(8, int(s * sr))); n = np.convolve(n, np.ones(k) / k, 'same'); x = np.arange(len(n)) / len(n); add(n * np.sin(P * x) ** a, t, g, p)
def geser(a, b, s, t, g, p=0):
    x = T(s); add(np.sin(2 * P * np.cumsum(a * (b / a) ** (x / s)) / sr) * np.minimum(1, x / .02) * np.minimum(1, (s - x) / .08), t, g, p)
if musik:
    AK = ([45, 52, 57, 60], [41, 53, 57, 60], [43, 55, 59, 62]); n = max(1, round(M / 3.3)); L = M / n
    for i in range(n): pad(AK[i % 3], i * L, L + .7, .028)
    pad([48, 55, 60, 64, 67], M - .7, D - M + 1.5, .045)
    for i in range(int(D * 2)): thud(i * .5, .15 if i % 2 == 0 else .08)
    x = T(1.2); n = np.convolve(rg.standard_normal(len(x)), np.ones(9) / 9, 'same'); add(n * (x / 1.2) ** 3, M - 1.2, .13)
    thud(M, .75)
    for i, m in enumerate((72, 76, 79, 84, 88, 91)): pno(m, M + i * .1, .14, (-1) ** i * .4)
    for t, m in ((1.3, 79), (1.8, 76), (2.3, 84)):
        if M + t < D - .4: pno(m, M + t, .1)
NAIK = (57, 60, 62, 64, 67, 69, 72, 74, 76, 79); TURUN = (64, 64, 62, 60, 57, 55, 53); a = b = 0; akhir = -9
for e in d['kejadian']:
    t, nm, p, l = e['t'], e['nama'], float(np.clip(e.get('pan', 0), -.6, .6)), e.get('lama') or .6; g = V * (.8 if e['sisi'] == 0 else 1)
    if t > M + .3 and nm not in ('gagal',): continue
    if nm == 'pasang' or (nm == 'ting'):
        if t - akhir > .12: pno(NAIK[min(a, 9)], t, .17 * g, .2); a += 1; akhir = t
        if nm == 'pasang': thud(t, .45 * g, p)
    elif nm == 'lompat': m = TURUN[min(b, 6)]; b += 1; pno(m, t, .07 * g, -.4); pno(m - 5, t + .4, .06 * g, -.4)
    elif nm == 'gagal': m = TURUN[min(b + 2, 6)]; b += 1; pno(m, t, .1 * g, -.3); pno(m - 1, t + .3, .08 * g, -.3)
    elif nm in ('mendarat', 'dentum'): thud(t, (.5 if nm == 'dentum' else .18) * g, p)
    elif nm in ('gali', 'tanah'):
        for q in np.arange(t, t + l, .21): desis(q, .16, .13 * g, p)
    elif nm == 'tetes':
        for i, q in enumerate(np.arange(t, t + l, .11)): x = T(.09); add(np.sin(2 * P * ((900 + 260 * (i * 7 % 5)) * x + 2500 * x * x)) * np.exp(-x * 42), q, .05 * g, p)
    elif nm == 'jalan':
        for q in np.arange(t + .1, t + l, .24): thud(q, .07 * g, p)
    elif nm == 'angin': desis(t, max(.6, l), .1 * g, p, 9)
    elif nm == 'koin': pno(83, t, .08 * g, p); pno(88, t + .07, .09 * g, p)
    elif nm == 'retak':
        for i in range(5): x = T(.04); add(np.diff(rg.standard_normal(len(x) + 1)) * np.exp(-x * 120), t + i * .05, .2 * g, p)
        thud(t, .4 * g, p)
    elif nm == 'pop': geser(320, 900, .1, t, .12 * g, p)
    elif nm == 'naik': geser(220, 880, .8, t, .07 * g, p)
    elif nm == 'petir': desis(t, 1.6, .5 * g, p, 60, .5); thud(t, .5 * g)
o = o[:N]; k = int(.4 * sr); o[-k:] *= np.linspace(1, 0, k)[:, None]; o = np.tanh(o / (np.abs(o).max() + 1e-9) * 1.6) * .82
w = wave.open(sys.argv[2], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes((o * 32767).astype('<i2').tobytes()); w.close()
