import { Easing } from "remotion";
import type { GlobeSpec } from "./tipe";

const ease = Easing.inOut(Easing.cubic);

/** Posisi kamera globe pada satu frame, dihitung dari daftar aksi. */
export const kamera = (spec: GlobeSpec, frame: number) => {
  let { lat, lon, zoom } = spec.awal ?? { lat: 0, lon: 100, zoom: 1 };
  let kunci: { lat: number; lon: number; frame: number } | null = null;
  let target = { lat, lon };
  for (const a of spec.urutan) {
    if (frame < a.frame) break;
    const p = ease(Math.min(1, (frame - a.frame) / Math.max(1, a.durasi)));
    if (a.aksi === "putar") {
      lon +=
        (Math.min(frame - a.frame, a.durasi) / 30) * (a.kecepatan ?? 0.1) * 360;
    } else if (a.aksi === "ke-lokasi") {
      const d = ((((a.lon! - lon) % 360) + 540) % 360) - 180; // jalur terpendek
      lon += d * p;
      lat += (a.lat! - lat) * p;
      target = { lat: a.lat!, lon: a.lon! };
    } else if (a.aksi === "kunci") {
      kunci = { ...target, frame: a.frame };
    } else if (a.aksi === "zoom-in" || a.aksi === "zoom-out") {
      const ke = a.aksi === "zoom-out" ? 1 : a.zoom!;
      zoom = zoom * Math.pow(ke / zoom, p); // eksponensial supaya terasa rata
      kunci = null;
    }
  }
  return { lat, lon, zoom, kunci };
};
