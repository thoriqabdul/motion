// Untuk aplikasi Remotion. Salin file ini, neon.js, cerita.js, dan duasisi.js ke src/, Montserrat.ttf ke public/.
// Voiceover, musik, dan subtitle: pakai <Audio> dari aplikasimu. Isi reels.kata (waktu per kata) supaya gerakan ikut suara,
// dan "subtitle": false di JSON kalau subtitle sudah dibuat aplikasi.
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import './neon.js';
import './cerita.js';
import './duasisi.js';

type Data = Record<string, unknown> & {gaya?: string; logo?: string; gambar?: Record<string, string>};
type Mesin = {gambar: (g: CanvasRenderingContext2D, t: number, d: Data, b: Record<string, unknown>) => void; periksa: (d: Data) => string[]; total: (d: Data) => number};
const G = globalThis as unknown as {Neon: Mesin; Cerita: Mesin; DuaSisi: Mesin};
const pilih = (d: Data) => (d.gaya === 'dua-sisi' ? G.DuaSisi : !d.gaya || d.gaya === 'hangat' ? G.Cerita : G.Neon);
const muat = (u: string) => new Promise<HTMLImageElement>((ya, no) => { const i = new Image(); i.onload = () => ya(i); i.onerror = no; i.src = staticFile(u); });

/** Untuk calculateMetadata: durationInFrames = Math.round(reelsDetik(reels) * fps) */
export const reelsDetik = (reels: Data) => pilih(reels).total(reels);

export const ReelsMesin: React.FC<{reels: Data; dunia?: string}> = ({reels, dunia}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const [bahan, setBahan] = useState<Record<string, unknown> | null>(null);
  const [tunggu] = useState(() => delayRender('Memuat bahan reels'));
  useEffect(() => {
    (async () => {
      const salah = pilih(reels).periksa(reels);
      if (salah.length) throw new Error(salah.join('\n'));
      for (const n of ['MesinNeon', 'M2']) document.fonts.add(await new FontFace(n, `url(${staticFile('Montserrat.ttf')})`, {weight: '100 900'}).load());
      const b: Record<string, unknown> = {};
      if (reels.logo) b.logo = await muat(reels.logo);
      for (const [n, p] of Object.entries(reels.gambar ?? {})) b[n] = await muat(p);
      if (dunia) b.dunia = await (await fetch(staticFile(dunia))).json();
      if (b.logo) Object.defineProperty(reels, '_logo', {value: b.logo, enumerable: false, configurable: true});
      setBahan(b);
    })().catch((e) => cancelRender(e));
  }, [reels, dunia]);
  useLayoutEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g || !bahan) return;
    pilih(reels).gambar(g, frame / fps, reels, bahan);
    continueRender(tunggu);
  }, [frame, fps, reels, bahan, tunggu]);
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <canvas ref={ref} width={1080} height={1920} style={{width: '100%', height: '100%'}} />
    </AbsoluteFill>
  );
};
