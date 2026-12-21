import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AbsoluteFill,
  Img,
  Easing,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Audio } from "@remotion/media";
import type { CSSProperties } from "react";
import { loadFont } from "@remotion/google-fonts/Nunito";
import { loadFont as loadAnton } from "@remotion/google-fonts/Anton";
import { Globe, type GlobeSpec } from "./komponen/globe";

const { fontFamily: ANTON } = loadAnton("normal", { weights: ["400"], subsets: ["latin"] });
const { fontFamily: SOFT_FONT } = loadFont("normal", { weights: ["600", "700", "800"], subsets: ["latin"] });

/* ---------- Types (mengikuti props/remotion-props.json) ---------- */
type Anim = { animasi: string; frame: number; durasi: number } | null;
type Gerak = { animasi: string; bagian: string | null; kecepatan: number; kekuatan: number };
type Elemen = {
  id: string; aset: string; x: number; y: number; skala: number; rotasi: number;
  lapisan: number; cermin: boolean; masuk: Anim; gerak: Gerak[];
  pindah: { frame: number; x: number; y: number }[] | null; keluar: Anim;
};
type Teks = {
  teks: string; mulaiFrame: number; durasiFrame: number;
  posisi: string | { x: number; y: number }; gaya: string; animasi: string;
};
type Adegan = {
  id: string; mulaiFrame: number; durasiFrame: number; latar: string;
  elemen: Elemen[]; teksLayar: Teks[];
  transisi: { jenis: string; durasiFrame: number };
  globe?: GlobeSpec | null;
};
type Subtitle = { teks: string; mulaiFrame: number; selesaiFrame: number; kataKunci: string[] };
type Aset = { id: string; file: string };
export type VideoProps = {
  meta: { lebar: number; tinggi: number; tema?: string; gayaVisual?: string; fps?: number; durasiFrame?: number; asetUrl?: string };
  palet: Record<string, string>;
  audio: { voiceover: string | null; musik: string | null; volumeMusik: number };
  aset: Aset[];
  adegan: Adegan[];
  subtitle: Subtitle[];
  /** Logo akun sebagai watermark transparan di pojok kanan atas sepanjang video. */
  logo?: string | null;
};

const Ctx = React.createContext<VideoProps | null>(null);
const useProps = () => React.useContext(Ctx)!;
const useSoft = () => React.useContext(Ctx)!.meta.tema === "lembut";

/**
 * Alamat file paket. Studio dan render memakai folder public (staticFile);
 * pratinjau di aplikasi content-factory mengirim meta.asetUrl sebagai alamat dasar.
 */
const asetSrc = (asetUrl: string | undefined, file: string) => (asetUrl ? `${asetUrl}${file}` : staticFile(file));
const useAsetSrc = () => {
  const asetUrl = React.useContext(Ctx)?.meta.asetUrl;
  return (file: string) => asetSrc(asetUrl, file);
};
const ease = Easing.bezier(0.22, 1, 0.36, 1);

/* ---------- SVG inline, bagian-bagian bisa dianimasikan ---------- */
const svgCache = new Map<string, string>();

const useSvg = (file: string) => {
  const src = useAsetSrc()(file);
  const [svg, setSvg] = useState<string | null>(svgCache.get(src) ?? null);
  useEffect(() => {
    if (svgCache.has(src)) {
      setSvg(svgCache.get(src)!);
      return;
    }
    const h = delayRender(`svg ${file}`);
    fetch(src)
      .then((r) => r.text())
      .then((t) => {
        svgCache.set(src, t);
        setSvg(t);
        continueRender(h);
      })
      .catch((e) => {
        console.error(e);
        continueRender(h);
      });
  }, [file, src]);
  return svg;
};

const partTransform = (g: Gerak, t: number): string => {
  const s = g.kecepatan * t; // t dalam detik
  switch (g.animasi) {
    case "goyang": return `rotate(${Math.sin(s * Math.PI * 2) * g.kekuatan}deg)`;
    case "getar": return `translate(${Math.sin(s * 40) * g.kekuatan * 0.4}px, ${Math.cos(s * 47) * g.kekuatan * 0.4}px)`;
    case "melayang": return `translateY(${Math.sin(s * Math.PI * 2) * g.kekuatan}px)`;
    case "putar": return `rotate(${s * 360}deg)`;
    case "kedip": {
      const ph = (s % 1);
      return `scaleY(${ph > 0.93 ? 1 - 0.9 * Math.sin(((ph - 0.93) / 0.07) * Math.PI) : 1})`;
    }
    case "napas": return `scale(${1 + Math.sin(s * Math.PI * 2) * 0.012 * g.kekuatan}) translateY(${Math.sin(s * Math.PI * 2) * 3 * g.kekuatan}px)`;
    case "denyut": return `scale(${1 + Math.sin(s * Math.PI * 2) * 0.05 * g.kekuatan})`;
    default: return "";
  }
};

const Character: React.FC<{ el: Elemen; file: string; t: number }> = ({ el, file, t }) => {
  const svg = useSvg(file);
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    for (const g of el.gerak) {
      const targets: Element[] = g.bagian
        ? Array.from(root.querySelectorAll(`#${CSS.escape(g.bagian)}`))
        : [root.querySelector("svg")!].filter(Boolean);
      for (const n of targets) {
        const node = n as SVGElement | HTMLElement;
        if (g.animasi === "bersinar") {
          node.style.opacity = String(0.65 + 0.35 * Math.sin(g.kecepatan * t * Math.PI * 2));
          continue;
        }
        const poros = node.getAttribute("data-poros");
        const [px, py] = poros ? poros.split(/\s+/).map(Number) : g.animasi === "kedip" ? [256, 215] : g.animasi === "napas" ? [256, 512] : [256, 256];
        node.style.transformBox = "view-box";
        node.style.transformOrigin = `${px}px ${py}px`;
        node.style.transform = partTransform(g, t);
      }
    }
  });

  return (
    <div
      ref={ref}
      style={{ width: 512, height: 512, transform: el.cermin ? "scaleX(-1)" : undefined }}
      dangerouslySetInnerHTML={{ __html: svg ?? "" }}
    />
  );
};

/* ---------- Elemen dengan animasi masuk / pindah / keluar ---------- */
const Item: React.FC<{ el: Elemen; frame: number; fps: number }> = ({ el, frame, fps }) => {
  const { aset } = useProps();
  const soft = useSoft();
  const def = aset.find((a) => a.id === el.aset);
  if (!def) return null;
  const geser = soft ? 240 : 700;
  const geserV = soft ? 320 : 900;

  let x = el.x, y = el.y, scale = el.skala, opacity = 1;

  if (el.pindah && el.pindah.length > 1) {
    const fr = el.pindah.map((p) => p.frame);
    x = interpolate(frame, fr, el.pindah.map((p) => p.x), { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    y = interpolate(frame, fr, el.pindah.map((p) => p.y), { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  }

  const m = el.masuk;
  if (m) {
    if (frame < m.frame) return null;
    const p = interpolate(frame, [m.frame, m.frame + m.durasi], [0, 1], { extrapolateRight: "clamp", easing: ease });
    switch (m.animasi) {
      case "pop": {
        const s = spring({ frame: frame - m.frame, fps, durationInFrames: m.durasi + 6, config: { damping: soft ? 22 : 9 } });
        scale *= s; opacity = Math.min(1, p * 3); break;
      }
      case "tumbuh": scale *= 0.1 + 0.9 * p; opacity = Math.min(1, p * 4); break;
      case "zoom-in": scale *= 0.5 + 0.5 * p; opacity = p; break;
      case "muncul": opacity = p; break;
      case "geser-kiri": { x += (1 - p) * -geser; opacity = soft ? p : 1; } break;
      case "geser-kanan": { x += (1 - p) * geser; opacity = soft ? p : 1; } break;
      case "geser-atas": { y += (1 - p) * -geserV; opacity = soft ? p : 1; } break;
      case "geser-bawah": { y += (1 - p) * geserV; opacity = soft ? p : 1; } break;
    }
  }

  const k = el.keluar;
  if (k) {
    if (frame >= k.frame + k.durasi) return null;
    const p = interpolate(frame, [k.frame, k.frame + k.durasi], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    if (k.animasi === "zoom-out") scale *= 1 - 0.6 * p;
    opacity *= 1 - p;
  }

  if (soft) y += Math.sin((frame / fps) * 0.9 + el.x * 0.01) * 7;

  return (
    <div
      style={{
        position: "absolute", left: x, top: y, width: 512, height: 512, opacity,
        zIndex: el.lapisan,
        filter: soft ? "drop-shadow(0 22px 26px rgba(107,88,118,0.20))" : undefined,
        transform: `translate(-50%, -50%) rotate(${el.rotasi}deg) scale(${scale})`,
      }}
    >
      <Character el={el} file={def.file} t={frame / fps} />
    </div>
  );
};

/* ---------- Teks layar ---------- */
const TeksLayar: React.FC<{ tx: Teks; frame: number; fps: number }> = ({ tx, frame, fps }) => {
  const { palet } = useProps();
  const soft = useSoft();
  const kartun = useProps().meta.tema === "kartun";
  const local = frame - tx.mulaiFrame;
  if (local < 0 || local > tx.durasiFrame) return null;
  if (kartun) return <TeksKartun tx={tx} local={local} fps={fps} />;
  if (soft) {
    const inn = interpolate(local, [0, 22], [0, 1], { extrapolateRight: "clamp", easing: ease });
    const outn = interpolate(local, [tx.durasiFrame - 16, tx.durasiFrame], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const size = { judul: 76, label: 52, angka: 120 }[tx.gaya] ?? 70;
    const pos2: CSSProperties =
      typeof tx.posisi === "object" ? { left: tx.posisi.x, top: tx.posisi.y }
        : tx.posisi === "tengah" ? { left: 540, top: 960 } : { left: 540, top: 330 };
    return (
      <div
        style={{
          position: "absolute", ...pos2, zIndex: 50, width: "max-content", maxWidth: 900, textAlign: "center",
          transform: `translate(-50%, -50%) translateY(${(1 - inn) * 28}px) scale(${0.96 + 0.04 * inn})`,
          opacity: Math.min(inn, outn),
          fontFamily: SOFT_FONT, fontWeight: tx.gaya === "angka" ? 800 : 700, lineHeight: 1.18, fontSize: size,
          color: palet.gelap, background: "rgba(255,255,255,0.72)", padding: tx.gaya === "angka" ? "14px 52px" : "16px 44px",
          borderRadius: 56, boxShadow: "0 18px 50px rgba(107,88,118,0.16), inset 0 0 0 2px rgba(255,255,255,0.8)",
          letterSpacing: 0.3,
        }}
      >
        {tx.teks}
      </div>
    );
  }
  const s = spring({ frame: local, fps, durationInFrames: 14, config: { damping: 10 } });
  const out = interpolate(local, [tx.durasiFrame - 6, tx.durasiFrame], [1, 0], { extrapolateLeft: "clamp" });

  const base: Record<string, CSSProperties> = {
    judul: { fontSize: 112, color: palet.terang, background: palet.utama, padding: "12px 36px" },
    label: { fontSize: 66, color: palet.gelap, background: palet.aksen, padding: "10px 30px" },
    angka: { fontSize: 190, color: palet.aksen, background: palet.gelap, padding: "8px 44px" },
  };
  const pos: CSSProperties =
    typeof tx.posisi === "object"
      ? { left: tx.posisi.x, top: tx.posisi.y }
      : tx.posisi === "tengah"
        ? { left: 540, top: 960 }
        : { left: 540, top: 300 };

  return (
    <div
      style={{
        position: "absolute", ...pos, zIndex: 50, maxWidth: 980, textAlign: "center",
        transform: `translate(-50%, -50%) scale(${s})`, opacity: out,
        fontFamily: "Impact, 'Arial Black', sans-serif", fontWeight: 900, lineHeight: 1.05,
        borderRadius: 24, border: `8px solid ${palet.gelap}`, boxShadow: `0 10px 0 ${palet.gelap}`,
        textTransform: "uppercase", ...base[tx.gaya],
      }}
    >
      {tx.teks}
    </div>
  );
};

/* ---------- Teks gaya kartun: kuning per kata, kotak lokasi diketik ---------- */
const TeksKartun: React.FC<{ tx: Teks; local: number; fps: number }> = ({ tx, local, fps }) => {
  const { palet } = useProps();
  const out = interpolate(local, [tx.durasiFrame - 6, tx.durasiFrame], [1, 0], { extrapolateLeft: "clamp" });
  if (tx.gaya === "lokasi") {
    const n = tx.animasi === "ketik" ? Math.floor(local * 0.8) : tx.teks.length;
    return (
      <div style={{ position: "absolute", left: 50, top: 260, zIndex: 50, opacity: out, fontFamily: "Menlo, 'Courier New', monospace",
        fontWeight: 700, fontSize: 40, color: "#fff", background: "rgba(20,18,40,0.82)", borderLeft: `12px solid ${palet.aksen}`, padding: "16px 28px" }}>
        {tx.teks.slice(0, n)}
      </div>
    );
  }
  const pos: CSSProperties =
    typeof tx.posisi === "object" ? { left: tx.posisi.x, top: tx.posisi.y }
      : tx.posisi === "tengah" ? { left: 540, top: 960 }
        : tx.posisi === "bawah" ? { left: 540, top: 1360 } : { left: 540, top: 470 };
  const size = { judul: 120, label: 72, angka: 200 }[tx.gaya] ?? 100;
  return (
    <div style={{ position: "absolute", ...pos, zIndex: 50, width: "max-content", maxWidth: 1000, textAlign: "center", opacity: out,
      transform: "translate(-50%, -50%)", fontFamily: ANTON, fontSize: size, lineHeight: 1.15, textTransform: "uppercase",
      color: tx.gaya === "label" ? "#ffffff" : palet.aksen, WebkitTextStroke: `${tx.gaya === "label" ? 14 : 20}px ${palet.gelap}`, paintOrder: "stroke fill" }}>
      {tx.teks.split(" ").map((w, i) => {
        const s = spring({ frame: local - i * 4, fps, durationInFrames: 12, config: { damping: 11 } });
        return <span key={i} style={{ display: "inline-block", margin: "0 0.14em", transform: `scale(${s})`, opacity: Math.min(1, s * 2) }}>{w}</span>;
      })}
    </div>
  );
};

/* ---------- Adegan + transisi ---------- */
const SceneView: React.FC<{ scene: Adegan }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const { aset, palet, meta } = useProps();
  const soft = useSoft();
  const bg = aset.find((a) => a.id === scene.latar);
  const cssBg = !bg && (scene.latar.startsWith("#") || scene.latar.startsWith("linear-gradient")) ? scene.latar : undefined;
  const total = scene.durasiFrame;

  const { jenis, durasiFrame: d } = scene.transisi;
  let style: CSSProperties = {};
  if (d > 0 && frame < d) {
    const p = interpolate(frame, [0, d], [0, 1], { easing: ease });
    if (jenis === "fade") style = soft ? { opacity: p, transform: `scale(${1.03 - 0.03 * p})` } : { opacity: p };
    if (jenis === "geser") style = { transform: `translateX(${(1 - p) * width}px)` };
    if (jenis === "zoom") style = { opacity: p, transform: `scale(${1.3 - 0.3 * p})` };
  }

  return (
    <AbsoluteFill style={style}>
      {cssBg && <AbsoluteFill style={{ background: cssBg }} />}
      {bg && <BgImage file={bg.file} w={width} h={height} />}
      {soft && <Ambient frame={frame} total={total} />}
      {scene.globe && <Globe spec={scene.globe} palet={palet} font={ANTON} gayaVisual={meta.gayaVisual} />}
      {scene.elemen.map((el) => (
        <Item key={el.id} el={el} frame={frame} fps={fps} />
      ))}
      {scene.teksLayar.map((tx, i) => (
        <TeksLayar key={i} tx={tx} frame={frame} fps={fps} />
      ))}
    </AbsoluteFill>
  );
};

const BgImage: React.FC<{ file: string; w: number; h: number }> = ({ file, w, h }) => (
  <Img src={useAsetSrc()(file)} width={w} height={h} style={{ position: "absolute", inset: 0 }} />
);

/* ---------- Suasana lembut: bokeh melayang + vinyet ---------- */
const Ambient: React.FC<{ frame: number; total: number }> = ({ frame }) => {
  const dots = Array.from({ length: 14 }, (_, i) => {
    const r = (n: number) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
    const size = 60 + r(1) * 170;
    const x = r(2) * 1080;
    const speed = 10 + r(3) * 16;
    const y = 2100 - (((frame / 30) * speed + r(4) * 2100) % 2400);
    const o = 0.16 + r(5) * 0.2;
    return { size, x: x + Math.sin(frame / 60 + i) * 24, y, o, i };
  });
  return (
    <AbsoluteFill style={{ zIndex: 0, pointerEvents: "none" }}>
      {dots.map((d) => (
        <div key={d.i} style={{ position: "absolute", left: d.x - d.size / 2, top: d.y, width: d.size, height: d.size, borderRadius: "50%",
          background: "radial-gradient(circle, rgba(255,255,255,0.95), rgba(255,255,255,0))", opacity: d.o }} />
      ))}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(255,255,255,0) 55%, rgba(122,101,133,0.16) 100%)", zIndex: 60 }} />
    </AbsoluteFill>
  );
};

/* ---------- Subtitle ---------- */
const Subtitles: React.FC = () => {
  const frame = useCurrentFrame();
  const { subtitle, palet } = useProps();
  const soft = useSoft();
  const sub = subtitle.find((s) => frame >= s.mulaiFrame && frame < s.selesaiFrame);
  if (!sub) return null;
  const words = sub.teks.split(" ");
  const keys = sub.kataKunci.map((k) => k.toLowerCase());
  if (soft) {
    const local = frame - sub.mulaiFrame;
    const dur = sub.selesaiFrame - sub.mulaiFrame;
    const fade = Math.max(1, Math.min(8, Math.floor(dur / 3)));
    const a = interpolate(local, [0, fade, dur - fade, dur], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    return (
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 230, display: "flex", justifyContent: "center", zIndex: 100, opacity: a, transform: `translateY(${(1 - a) * 10}px)` }}>
        <div style={{
          fontFamily: SOFT_FONT, fontWeight: 700, fontSize: 60, lineHeight: 1.25, textAlign: "center", color: palet.gelap,
          background: "rgba(255,255,255,0.78)", padding: "14px 40px", borderRadius: 48, maxWidth: 940,
          boxShadow: "0 14px 40px rgba(107,88,118,0.16)",
        }}>
          {words.map((w, i) => (
            <span key={i} style={{ color: keys.includes(w.toLowerCase().replace(/[.,?!]/g, "")) ? "#d9776a" : palet.gelap }}>{w}{" "}</span>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div
      style={{
        position: "absolute", left: 60, right: 60, bottom: 220, textAlign: "center", zIndex: 100,
        fontFamily: "'Arial Black', Impact, sans-serif", fontWeight: 900, fontSize: 68, lineHeight: 1.2,
        color: palet.terang, WebkitTextStroke: `10px ${palet.gelap}`, paintOrder: "stroke fill",
      }}
    >
      {words.map((w, i) => (
        <span key={i} style={{ color: keys.includes(w.toLowerCase().replace(/[.,?!]/g, "")) ? palet.aksen : palet.terang }}>
          {w}{" "}
        </span>
      ))}
    </div>
  );
};

/* ---------- Logo akun ---------- */
const Logo: React.FC<{ file: string }> = ({ file }) => (
  <Img
    src={useAsetSrc()(file)}
    style={{
      position: "absolute", top: 70, right: 60, maxWidth: 280, maxHeight: 150, objectFit: "contain", zIndex: 110,
      opacity: 0.6, filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.25))",
    }}
  />
);

/* ---------- Komposisi utama ---------- */
export const Video: React.FC<VideoProps> = (props) => {
  return (
    <Ctx.Provider value={props}>
      <AbsoluteFill style={{ backgroundColor: props.palet.latar }}>
        {props.adegan.map((s) => (
          <Sequence key={s.id} from={s.mulaiFrame} durationInFrames={s.durasiFrame} name={s.id}>
            <SceneView scene={s} />
          </Sequence>
        ))}
        <Subtitles />
        {props.logo && <Logo file={props.logo} />}
        {props.audio.voiceover && <Audio src={asetSrc(props.meta.asetUrl, props.audio.voiceover)} />}
        {props.audio.musik && <Audio src={asetSrc(props.meta.asetUrl, props.audio.musik)} volume={props.audio.volumeMusik} loop />}
      </AbsoluteFill>
    </Ctx.Provider>
  );
};
