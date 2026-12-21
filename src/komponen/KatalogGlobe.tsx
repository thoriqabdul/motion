import React from "react";
import { AbsoluteFill } from "remotion";
import { Globe, type GlobeSpec, type NamaTema } from "./globe";

const PALET = {
  latar: "#201c45",
  utama: "#2f8fd6",
  aksen: "#ffd93b",
  gelap: "#23203a",
  terang: "#ffffff",
};

/** Contoh pemakaian: globe berputar ke Indonesia, lalu zoom dan menyorotnya. */
const spec = (tema: NamaTema): GlobeSpec => ({
  tema,
  urutan: [
    { aksi: "putar", frame: 0, durasi: 30, kecepatan: 0.3 },
    { aksi: "ke-lokasi", lat: -2, lon: 118, frame: 30, durasi: 30 },
    { aksi: "kunci", frame: 60, durasi: 12 },
    { aksi: "zoom-in", frame: 72, durasi: 36, zoom: 2.6 },
  ],
  sorot: [{ kode: "IDN", isi: "bendera", mulaiFrame: 96 }],
  pin: [{ lat: -6.2, lon: 106.8, label: "JAKARTA", mulaiFrame: 108 }],
});

export const KatalogGlobe: React.FC<{ tema: NamaTema }> = ({ tema }) => (
  <AbsoluteFill style={{ background: PALET.latar }}>
    <Globe spec={spec(tema)} palet={PALET} font="Impact, sans-serif" />
  </AbsoluteFill>
);
