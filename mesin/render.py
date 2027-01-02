#!/usr/bin/env python3
"""Pakai:
  python3 render.py cek   reels.json lembar.png    lihat dua frame per adegan dulu
  python3 render.py video reels.json hasil.mp4     render penuh, sekaligus thumbnail hasil.png
  python3 render.py thumb reels.json hasil.png     thumbnail saja (--lebar menambah versi 16:9)
Pilihan: --suara vo.mp3  --kata kata.json  --backsound lagu.mp3  --library library.json  --bisu (tanpa musik dan efek)
File dengan nama sama di folder JSON dipakai otomatis: reels.mp3 (voiceover), reels.kata.json, reels.backsound.mp3.
Tanpa file voiceover, subtitle tidak ditampilkan."""
import base64, glob, json, mimetypes, os, shutil, subprocess, sys, tempfile
SINI = os.path.dirname(os.path.abspath(__file__))
FPS = 30

def opsi(n):
    return sys.argv[sys.argv.index(n) + 1] if n in sys.argv else None

def detik(p):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], capture_output=True, text=True, check=True).stdout)

def baca(jsonf):
    """Gabungkan reels.json dengan suara, waktu kata, logo, dan gambar milik user."""
    data = json.load(open(jsonf, encoding='utf8')); dasar = os.path.splitext(jsonf)[0]; folder = os.path.dirname(os.path.abspath(jsonf))
    lib = opsi('--library') or next((p for p in (os.path.join(folder, 'library.json'), os.path.join(SINI, 'library.json')) if os.path.exists(p)), None)
    if lib:  # hewan, benda, latar, dan gambar yang sudah pernah dibuat, plus logo dan warna per akun
        L = json.load(open(lib, encoding='utf8')); pangkal = os.path.dirname(os.path.abspath(lib)); mutlak = lambda q: q if os.path.isabs(q) else os.path.join(pangkal, q)
        for n in ('hewan', 'benda', 'latar', 'bunyi'): data[n] = {**L.get(n, {}), **data.get(n, {})}
        data['bunyi'] = {k: mutlak(v) if k in L.get('bunyi', {}) and v == L['bunyi'][k] else v for k, v in data['bunyi'].items()}
        data['gambar'] = {**{k: mutlak(v) for k, v in L.get('gambar', {}).items()}, **data.get('gambar', {})}
        A = dict(L.get('akun', {}).get(data.get('akun'), {}))
        for n in ('logo', 'backsound'):
            if A.get(n): A[n] = mutlak(A[n])
        data = {**A, **data}
    if data.get('mode') == 'tanpa-naskah':
        for a in data.get('adegan', []): a.pop('vo', None)
    ada_vo = any(a.get('vo') for a in data.get('adegan', []))
    suara = ada_vo and (opsi('--suara') or next((dasar + e for e in ('.mp3', '.wav', '.m4a') if os.path.exists(dasar + e)), None)) or None
    kata = opsi('--kata') or (dasar + '.kata.json' if os.path.exists(dasar + '.kata.json') else None)
    if kata:
        k = json.load(open(kata, encoding='utf8'))
        if isinstance(k, dict):
            k = k.get('kata') or k.get('words') or [w for s in k.get('segments', []) for w in s.get('words', [])]
        data['kata'] = [w for w in k if w.get('type', 'word') == 'word']
    if suara:
        data['durasiSuara'] = detik(suara)
        if not data.get('kata'):
            try:  # dipakai di GitHub: mendengarkan suara untuk mendapat waktu tiap kata
                from faster_whisper import WhisperModel
                seg, _ = WhisperModel('small', compute_type='int8').transcribe(suara, language=data.get('bahasa', 'id'), word_timestamps=True)
                data['kata'] = [{'word': w.word, 'start': w.start, 'end': w.end} for s in seg for w in s.words]
            except ImportError:
                print('CATATAN: tidak ada waktu per kata, jadi gerakan dan subtitle disesuaikan dengan panjang suara (perkiraan).', file=sys.stderr)
    elif ada_vo:
        data.setdefault('subtitle', False)
        print('CATATAN: ada naskah tapi belum ada file voiceover, jadi video dibuat tanpa subtitle.', file=sys.stderr)
    b = opsi('--backsound') or opsi('--musik') or next((dasar + '.backsound' + e for e in ('.mp3', '.wav', '.m4a') if os.path.exists(dasar + '.backsound' + e)), None)
    if b: data['backsound'] = os.path.abspath(b)
    elif data.get('backsound') and not os.path.isabs(data['backsound']): data['backsound'] = os.path.join(folder, data['backsound'])
    if data.get('backsound') and not os.path.exists(data['backsound']): sys.exit('JSON perlu diperbaiki:\n- file backsound tidak ada: ' + data['backsound'])
    def uri(p):
        p = p if os.path.isabs(p) else os.path.join(folder, p)
        return f"data:{mimetypes.guess_type(p)[0] or 'image/png'};base64," + base64.b64encode(open(p, 'rb').read()).decode()
    data['bunyi'] = {n: p if os.path.isabs(p) else os.path.join(folder, p) for n, p in data.get('bunyi', {}).items()}
    for n, p in data['bunyi'].items():
        if not os.path.exists(p): sys.exit(f'JSON perlu diperbaiki:\n- file bunyi "{n}" tidak ada: {p}')
    bahan = {'gambar': {n: uri(p) for n, p in data.get('gambar', {}).items()}, 'logo': uri(data['logo']) if data.get('logo') else None}
    if any(a.get('globe') for a in data.get('adegan', [])):
        d = os.path.join(SINI, 'dunia.json')
        if os.path.exists(d): bahan['dunia'] = json.load(open(d))
        else: print('CATATAN: mesin/dunia.json tidak ada, globe tampil tanpa benua. Lihat video-hangat.md.', file=sys.stderr)
    return data, bahan, suara

def buka(p):
    kandidat = [shutil.which(n) for n in ('google-chrome', 'chromium', 'chromium-browser')] + glob.glob('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
    jalur = next((k for k in kandidat if k), None)
    b = p.chromium.launch(**({'executable_path': jalur} if jalur else {}), args=['--allow-file-access-from-files', '--no-sandbox'])
    g = b.new_page(viewport={'width': 1080, 'height': 1920})
    g.on('pageerror', lambda e: print('ERROR', str(e)[:400], file=sys.stderr))
    g.goto('file://' + SINI + '/halaman.html')
    return b, g

def siapkan(g, data, bahan):
    r = g.evaluate('([d, b]) => siap(d, b)', [data, bahan])
    if r['salah']:
        sys.exit('JSON perlu diperbaiki:\n- ' + '\n- '.join(r['salah']))
    return r

def potong(jsonf, a, z, keluar):
    from playwright.sync_api import sync_playwright
    data, bahan = json.load(open(jsonf, encoding='utf8'))
    with sync_playwright() as p:
        b, g = buka(p); siapkan(g, data, bahan)
        f = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', str(FPS), '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-crf', '19', '-preset', 'veryfast', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', keluar], stdin=subprocess.PIPE)
        for i in range(a, z):
            f.stdin.write(base64.b64decode(g.evaluate(f'shot({i / FPS})')))
        f.stdin.close(); assert f.wait() == 0; b.close()

def main():
    mode, jsonf, keluar = sys.argv[1:4]
    if mode == '_potong':
        return potong(jsonf, int(sys.argv[4]), int(sys.argv[5]), keluar)
    from playwright.sync_api import sync_playwright
    data, bahan, suara = baca(jsonf); tmp = tempfile.mkdtemp()
    with sync_playwright() as p:
        b, g = buka(p); r = siapkan(g, data, bahan); total = r['total']; adegan = r['adegan']
        def thumb(dasar):
            for w, h, akhir in [(1080, 1920, '.png')] + ([(1280, 720, '-16x9.png')] if '--lebar' in sys.argv or data.get('thumbnailLebar') else []):
                open(dasar + akhir, 'wb').write(base64.b64decode(g.evaluate(f'foto({w},{h})'))); print('thumbnail:', dasar + akhir)
        if mode == 'thumb':
            thumb(os.path.splitext(keluar)[0]); b.close(); return
        if mode == 'video':
            thumb(os.path.splitext(keluar)[0])
        if mode == 'cek':
            W = []; m = 0
            for a in adegan:
                W += [m + a['detik'] * .35, m + a['detik'] * .85]; m += a['detik']
            W[0] = 0
            for i, t in enumerate(W):
                open(f'{tmp}/{i:03d}.jpg', 'wb').write(base64.b64decode(g.evaluate(f'shot({t})')))
            kol = 8 if len(W) > 14 else 6; bar = -(-len(W) // kol)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{tmp}/%03d.jpg', '-vf', f'scale=240:-1,tile={kol}x{bar}', '-frames:v', '1', keluar], check=True)
            print(f'durasi {total:.1f} detik; lama adegan:', ' '.join(f"{a['detik']:.1f}" for a in adegan), '->', keluar); b.close(); return
        b.close()
    paket = f'{tmp}/paket.json'; json.dump([data, bahan], open(paket, 'w'))
    n = round(total * FPS); inti = max(1, min(4, os.cpu_count() or 1)); batas = [round(n * i / inti) for i in range(inti + 1)]
    P = [subprocess.Popen([sys.executable, os.path.abspath(__file__), '_potong', paket, f'{tmp}/p{i}.mp4', str(batas[i]), str(batas[i + 1])]) for i in range(inti)]
    if any([q.wait() for q in P]):
        sys.exit('render gagal')
    open(f'{tmp}/l.txt', 'w').write(''.join(f"file '{tmp}/p{i}.mp4'\n" for i in range(inti)))
    dua = data.get('gaya') == 'dua-sisi'; hangat = data.get('gaya', 'hangat') == 'hangat'; bs = data.get('backsound'); bisu = '--bisu' in sys.argv; olah = None
    if bisu: bs = None
    if not bisu and dua:  # musik dan bunyi khusus dua sisi
        olah = f'{tmp}/a.wav'; json.dump({**r['bunyi'], 'musik': 'tanpa' if bs else data.get('musik', 'tegang'), 'efek': data.get('efek', 1)}, open(f'{tmp}/w.json', 'w'))
        subprocess.run([sys.executable, f'{SINI}/suara_dua.py', f'{tmp}/w.json', olah], check=True)
    elif not bisu and (hangat or not bs):  # musik bawaan dan efek; kalau ada backsound, yang dibuat hanya efeknya
        olah = f'{tmp}/a.wav'; json.dump({'gaya': data.get('gaya', 'hangat'), 'musik': 'tanpa' if bs else data.get('musik', 'ceria'), 'efek': data.get('efek', 1), 'bunyi': data.get('bunyi', {}), 'adegan': adegan}, open(f'{tmp}/w.json', 'w'))
        subprocess.run([sys.executable, f'{SINI}/suara.py', f'{tmp}/w.json', olah], check=True)
    pudar = f'afade=t=out:st={max(0, total - 0.6):.2f}:d=0.6'; masuk = ['-f', 'concat', '-safe', '0', '-i', f'{tmp}/l.txt']; F = []; campur = []; no = 1
    if suara:
        masuk += ['-i', suara]; F.append(f'[{no}:a]loudnorm=I=-15:TP=-1.5,aresample=44100,apad' + (',asplit=2[v][k]' if bs or olah else '[v]')); campur.append('[v]'); no += 1
    latar = []
    if bs:  # lagu pendek diulang, volumenya disamakan dulu
        vol = float(data.get('volumeBacksound', 1)); masuk += ['-stream_loop', '-1', '-i', bs]; F.append(f"[{no}:a]loudnorm=I={-23 if suara else -17}:TP=-2,aresample=44100,volume={vol}[bs]"); latar.append('[bs]'); no += 1
    if olah:
        masuk += ['-i', olah]; F.append(f"[{no}:a]" + (f"volume={0.42 if suara else 0.7}" if bs else f"loudnorm=I={-24 if suara else -15}:TP=-2") + ',aresample=44100[ef]'); latar.append('[ef]'); no += 1
    if latar:
        F.append(''.join(latar) + (f'amix=inputs={len(latar)}:duration=longest:normalize=0' if len(latar) > 1 else 'anull') + '[l0]')
        if suara: F.append('[l0][k]sidechaincompress=threshold=0.03:ratio=5:attack=30:release=350[l]')  # mengecil saat ada yang bicara
        else: F.append('[l0]anull[l]')
        campur.append('[l]')
    if campur:
        F.append(''.join(campur) + (f'amix=inputs={len(campur)}:duration=longest:normalize=0' if len(campur) > 1 else 'anull') + f',alimiter=limit=0.89,{pudar}[o]')
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + masuk + (['-filter_complex', ';'.join(F), '-map', '0:v', '-map', '[o]', '-c:a', 'aac', '-b:a', '192k'] if campur else []) + ['-t', f'{total:.3f}', '-c:v', 'copy', '-movflags', '+faststart', keluar], check=True)
    shutil.rmtree(tmp); print(f'selesai: {keluar} {total:.1f} detik')

main()
