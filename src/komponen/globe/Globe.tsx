import React, { useId } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import {
  geoCircle,
  geoDistance,
  geoGraticule10,
  geoOrthographic,
  geoPath,
  type GeoPermissibleObjects,
} from "d3-geo";
import { kamera } from "./kamera";
import { idNegara, PETA_10, PETA_50 } from "./peta";
import { pilihTema } from "./tema";
import type { GlobeSpec } from "./tipe";

const R = 430;
const ease = Easing.inOut(Easing.cubic);

type Props = {
  spec: GlobeSpec;
  palet: Record<string, string>;
  font: string;
  gayaVisual?: string;
  /** Tinggi titik tengah globe di kanvas 1080 x 1920. */
  tengahY?: number;
};

export const Globe: React.FC<Props> = ({
  spec,
  palet,
  font,
  gayaVisual,
  tengahY: CY = 860,
}) => {
  const frame = useCurrentFrame();
  const id = "globe" + useId().replace(/:/g, "");
  const tema = pilihTema(palet, gayaVisual, spec.tema);
  const { lat, lon, zoom, kunci: lock } = kamera(spec, frame);
  const radius = R * zoom;
  const projection = geoOrthographic()
    .scale(radius)
    .translate([540, CY])
    .rotate([-lon, -lat])
    .clipAngle(90)
    .clipExtent([
      [-200, -200],
      [1280, 2120],
    ])
    .precision(0.5);
  const path = geoPath(projection);
  const d = (o: GeoPermissibleObjects) => path(o) ?? "";
  const front = (lo: number, la: number) => {
    const rad = Math.PI / 180;
    return (
      Math.sin(la * rad) * Math.sin(lat * rad) +
        Math.cos(la * rad) * Math.cos(lat * rad) * Math.cos((lo - lon) * rad) >
      0
    );
  };

  // Zoom dekat memakai data 10m (negara kecil seperti Samoa), hanya untuk wilayah yang kelihatan.
  const dekat = zoom > 5;
  const jangkauan = Math.asin(Math.min(1, 1400 / radius));
  const sumber = dekat
    ? PETA_10.filter(
        (n) => geoDistance(n.pusat, [lon, lat]) < jangkauan + n.radius,
      ).map((n) => n.f)
    : PETA_50;
  const cahaya = (w: string) =>
    tema.bersinar ? { filter: `drop-shadow(0 0 10px ${w})` } : undefined;

  const line = spec.garisTanggal;
  let linePts: [number, number][] | null = null;
  if (line) {
    const p = interpolate(
      frame,
      [line.mulaiFrame, line.mulaiFrame + line.durasi],
      [0, 1],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
        easing: ease,
      },
    );
    linePts = line.dari.map(([a, b], i) => [
      a + (line.ke[i][0] - a) * p,
      b + (line.ke[i][1] - b) * p,
    ]);
  }

  return (
    <AbsoluteFill>
      {tema.latar && <AbsoluteFill style={{ background: tema.latar }} />}
      <svg
        style={{ position: "absolute" }}
        width={1080}
        height={1920}
        viewBox="0 0 1080 1920"
      >
        <defs>
          <radialGradient id={id} cx="0.4" cy="0.35" r="0.75">
            <stop offset="0%" stopColor={tema.laut[0]} />
            <stop offset="100%" stopColor={tema.laut[1]} />
          </radialGradient>
        </defs>
        {tema.halo &&
          [36, 22, 10].map((g, i) => (
            <circle
              key={g}
              cx={540}
              cy={CY}
              r={radius + g}
              fill={tema.halo}
              opacity={0.1 + i * 0.08}
            />
          ))}
        <path
          d={d({ type: "Sphere" })}
          fill={`url(#${id})`}
          stroke={tema.tepi}
          strokeWidth={8}
          style={cahaya(tema.tepi)}
        />
        <path
          d={d(geoGraticule10())}
          fill="none"
          stroke={tema.grid}
          strokeOpacity={tema.gridTerang}
          strokeWidth={2}
        />
        <g style={cahaya(tema.garisDarat)}>
          {sumber.map((f, i) => (
            <path
              key={i}
              d={d(f)}
              fill={tema.darat[Number(f.id ?? i) % tema.darat.length]}
              stroke={tema.garisDarat}
              strokeWidth={dekat ? tema.lebarDarat * 1.6 : tema.lebarDarat}
              strokeLinejoin="round"
            />
          ))}
        </g>
        {spec.sorot.map((s) => {
          const o = interpolate(
            frame,
            [s.mulaiFrame, s.mulaiFrame + 10],
            [0, 1],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
          );
          const fill = s.isi === "bendera" ? tema.aksen : s.isi;
          const kode = idNegara(s.kode);
          return sumber
            .filter((f) => String(f.id) === kode)
            .map((f, i) => (
              <path
                key={s.kode + i}
                d={d(f)}
                fill={fill}
                opacity={o}
                stroke={tema.sorot}
                strokeWidth={2.5}
                strokeLinejoin="round"
              />
            ));
        })}
        {linePts && (
          <g>
            <path
              d={d({ type: "LineString", coordinates: linePts })}
              fill="none"
              stroke={tema.bayang}
              strokeWidth={20}
              strokeLinecap="round"
            />
            <path
              d={d({ type: "LineString", coordinates: linePts })}
              fill="none"
              stroke={tema.aksen}
              strokeWidth={11}
              strokeDasharray={tema.garisPutus ?? "30 22"}
              strokeDashoffset={-frame * 2}
              strokeLinecap="round"
            />
          </g>
        )}
        {lock &&
          front(lock.lon, lock.lat) &&
          (() => {
            const [x, y] = projection([lock.lon, lock.lat])!;
            const p = interpolate(frame - lock.frame, [0, 10], [0, 1], {
              extrapolateRight: "clamp",
            });
            const r = 160 - 90 * p;
            return (
              <g stroke={tema.aksen} strokeWidth={7} fill="none" opacity={p}>
                <circle cx={x} cy={y} r={r} />
                <path
                  d={`M${x} ${y - r - 50}V${y - r + 25} M${x} ${y + r - 25}V${y + r + 50} M${x - r - 50} ${y}H${x - r + 25} M${x + r - 25} ${y}H${x + r + 50}`}
                />
                <path
                  d={d(geoCircle().center([lock.lon, lock.lat]).radius(1)())}
                  strokeWidth={0}
                />
              </g>
            );
          })()}
        {spec.pin.map((p, i) => {
          if (frame < p.mulaiFrame || !front(p.lon, p.lat)) return null;
          const [x, y] = projection([p.lon, p.lat])!;
          const t = frame - p.mulaiFrame;
          const s = interpolate(t, [0, 6, 10], [0, 1.25, 1], {
            extrapolateRight: "clamp",
          });
          const pulse = (t % 30) / 30;
          return (
            <g key={i} transform={`translate(${x} ${y})`}>
              <circle
                r={20 + pulse * 60}
                fill="none"
                stroke={tema.aksen}
                strokeWidth={6}
                opacity={1 - pulse}
              />
              <g transform={`scale(${s})`}>
                <path
                  d="M0 0 C-14 -30 -38 -46 -38 -74 A38 38 0 1 1 38 -74 C38 -46 14 -30 0 0 Z"
                  fill={tema.aksen}
                  stroke={tema.bayang}
                  strokeWidth={8}
                />
                <circle cy={-74} r={14} fill={tema.bayang} />
                <text
                  y={-132}
                  textAnchor="middle"
                  fontFamily={font}
                  fontSize={58}
                  fill={tema.teks}
                  stroke={tema.bayang}
                  strokeWidth={12}
                  paintOrder="stroke"
                >
                  {p.label}
                </text>
              </g>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
