# Komponen pakai ulang

## Globe (`globe/`)

Dipakai lewat `adegan[].globe` di `remotion-props.json`. Tema dipilih dari `meta.gayaVisual`,
atau dipaksa per adegan dengan `globe.tema`.

| Tema | Gaya visual |
|---|---|
| `kartun` | Kartun sejarah × globe |
| `petaKuno` | Peta kuno × rute animasi, Arsip sejarah |
| `neon` | Neon noir, Neon outline × objek |
| `cetakBiru` | Blueprint / sketsa |
| `noir` | Noir, Noir × meja detektif |
| `datar` | gaya lain (warna ikut palet video) |

Preview semua tema: `npm run dev`, folder `Komponen`.

## Kalau gaya baru belum cocok

- Cuma beda warna/garis: tambah satu tema di `globe/tema.ts`, daftarkan di `TEMA_GAYA`.
- Butuh bentuk atau gerak yang beda: buat folder komponen baru di `komponen/`,
  buat contoh `Katalog...tsx`, daftarkan di folder `Komponen` di `Root.tsx`, dan catat di file ini.
