export type GlobeSpec = {
  urutan: {
    aksi: string;
    frame: number;
    durasi: number;
    kecepatan?: number;
    lat?: number;
    lon?: number;
    zoom?: number;
  }[];
  /** `kode` = kode negara ISO 3 huruf. `isi` = warna hex atau "bendera" (memakai warna aksen). */
  sorot: { kode: string; isi: string; mulaiFrame: number }[];
  pin: { lat: number; lon: number; label: string; mulaiFrame: number }[];
  /** Garis (misalnya garis tanggal) yang bergeser dari `dari` ke `ke`, berupa titik [lon, lat]. */
  garisTanggal?: {
    dari: [number, number][];
    ke: [number, number][];
    mulaiFrame: number;
    durasi: number;
  } | null;
  /** Keadaan awal kamera, supaya adegan bersambung mulus. */
  awal?: { lat: number; lon: number; zoom: number };
  /** Paksa tema tertentu untuk adegan ini. Kalau kosong, dipilih dari gaya visual. */
  tema?: string;
};
