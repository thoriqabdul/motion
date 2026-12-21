import { geoArea, geoBounds, geoCentroid, geoDistance } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import kodeIso from "i18n-iso-countries/codes.json";
import world50 from "world-atlas/countries-50m.json";
import world10 from "world-atlas/countries-10m.json";

// Data 10m punya beberapa pulau mungil yang rusak (misalnya di Maladewa): d3 membacanya
// sebagai "seluruh bumi kecuali pulau ini" dan menutup semua laut. Buang poligon seperti itu.
const utuh = (coordinates: number[][][]) =>
  geoArea({ type: "Polygon", coordinates }) < 2 * Math.PI;

const fitur = (w: unknown) => {
  const t = w as Topology<{ countries: GeometryCollection }>;
  return feature(t, t.objects.countries).features.map((f) => {
    const g = f.geometry;
    if (g.type !== "MultiPolygon") return f;
    return {
      ...f,
      geometry: { ...g, coordinates: g.coordinates.filter(utuh) },
    };
  });
};

export const PETA_50 = fitur(world50);

/** Data 10m beserta pusat dan radius sudutnya, supaya bisa disaring saat zoom dekat. */
export const PETA_10 = fitur(world10).map((f) => {
  const pusat = geoCentroid(f);
  const [[a, b], [c, d]] = geoBounds(f);
  const radius = Math.max(
    ...[
      [a, b],
      [a, d],
      [c, b],
      [c, d],
    ].map((p) => geoDistance(pusat, p as [number, number])),
  );
  return { f, pusat, radius };
});

/** "IDN" -> "360" (id di world-atlas). Kode yang salah langsung error supaya ketahuan. */
export const idNegara = (iso3: string) => {
  const baris = (kodeIso as string[][]).find((k) => k[1] === iso3);
  if (!baris) throw new Error(`Kode negara ISO 3 tidak dikenal: ${iso3}`);
  return baris[2];
};
