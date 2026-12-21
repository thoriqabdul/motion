/** Tampilan globe. Tambah gaya baru = tambah satu fungsi di TEMA, lalu daftarkan di TEMA_GAYA. */
export type TemaGlobe = {
  /** Warna luar angkasa. Kosong = pakai latar adegan. */
  latar?: string;
  laut: [string, string]; // [tengah, tepi]
  darat: string[]; // diputar per negara; "none" = hanya garis
  garisDarat: string;
  lebarDarat: number;
  grid: string;
  gridTerang: number;
  halo?: string;
  tepi: string;
  aksen: string; // crosshair, pin, garis
  bayang: string; // garis tepi teks, pin, dan alas garis
  teks: string;
  sorot: string; // garis tepi wilayah yang disorot
  bersinar?: boolean; // efek cahaya neon
  garisPutus?: string; // pola garis putus untuk garis tambahan
};

type Palet = Record<string, string>;

export const TEMA = {
  /** Cadangan: semua warna ikut palet video. */
  datar: (p: Palet): TemaGlobe => ({
    laut: [p.utama, p.utama],
    darat: [p.terang],
    garisDarat: p.gelap,
    lebarDarat: 2.5,
    grid: p.terang,
    gridTerang: 0.2,
    tepi: p.gelap,
    aksen: p.aksen,
    bayang: p.gelap,
    teks: p.terang,
    sorot: p.terang,
  }),
  kartun: (p: Palet): TemaGlobe => ({
    laut: ["#5cbcf0", p.utama],
    darat: ["#f4d58d", "#5bbd72", "#5bbd72"],
    garisDarat: p.gelap,
    lebarDarat: 2.5,
    grid: "#ffffff",
    gridTerang: 0.18,
    halo: "#8fd3ff",
    tepi: p.gelap,
    aksen: p.aksen,
    bayang: p.gelap,
    teks: "#ffffff",
    sorot: "#ffffff",
  }),
  petaKuno: (): TemaGlobe => ({
    latar: "#3a2a1c",
    laut: ["#ead9ae", "#c9ad76"],
    darat: ["#b98d55", "#a67c48", "#c49a62"],
    garisDarat: "#4a3320",
    lebarDarat: 2,
    grid: "#4a3320",
    gridTerang: 0.3,
    tepi: "#4a3320",
    aksen: "#a32b1f",
    bayang: "#3a2a1c",
    teks: "#f6ead0",
    sorot: "#3a2a1c",
    garisPutus: "22 16",
  }),
  neon: (): TemaGlobe => ({
    latar: "#120a2e",
    laut: ["#24134f", "#140a30"],
    darat: ["none"],
    garisDarat: "#35e7ff",
    lebarDarat: 2.5,
    grid: "#ff3fd0",
    gridTerang: 0.3,
    halo: "#ff3fd0",
    tepi: "#ff3fd0",
    aksen: "#fff35c",
    bayang: "#120a2e",
    teks: "#ffffff",
    sorot: "#ffffff",
    bersinar: true,
  }),
  cetakBiru: (): TemaGlobe => ({
    latar: "#0f3f73",
    laut: ["#1a5796", "#134a83"],
    darat: ["none"],
    garisDarat: "#eaf4ff",
    lebarDarat: 2,
    grid: "#eaf4ff",
    gridTerang: 0.35,
    tepi: "#eaf4ff",
    aksen: "#ffd23f",
    bayang: "#0f3f73",
    teks: "#ffffff",
    sorot: "#ffffff",
    garisPutus: "14 12",
  }),
  noir: (): TemaGlobe => ({
    latar: "#0a0a0a",
    laut: ["#4a4a4a", "#151515"],
    darat: ["#9a9a9a", "#7d7d7d"],
    garisDarat: "#0a0a0a",
    lebarDarat: 2.5,
    grid: "#ffffff",
    gridTerang: 0.12,
    halo: "#bbbbbb",
    tepi: "#000000",
    aksen: "#d92b2b",
    bayang: "#000000",
    teks: "#ffffff",
    sorot: "#ffffff",
  }),
} satisfies Record<string, (p: Palet) => TemaGlobe>;

export type NamaTema = keyof typeof TEMA;

/** meta.gayaVisual -> tema globe. Gaya yang belum terdaftar memakai "datar". */
const TEMA_GAYA: Record<string, NamaTema> = {
  "Kartun sejarah × globe": "kartun",
  "Peta kuno × rute animasi": "petaKuno",
  "Arsip sejarah": "petaKuno",
  "Neon noir": "neon",
  "Neon outline × objek": "neon",
  "Blueprint / sketsa": "cetakBiru",
  Noir: "noir",
  "Noir × meja detektif": "noir",
};

export const pilihTema = (
  palet: Palet,
  gayaVisual?: string,
  paksa?: string,
): TemaGlobe => {
  if (paksa && !(paksa in TEMA))
    throw new Error(`Tema globe tidak dikenal: ${paksa}`);
  const nama =
    (paksa as NamaTema | undefined) ?? TEMA_GAYA[gayaVisual ?? ""] ?? "datar";
  return TEMA[nama](palet);
};
