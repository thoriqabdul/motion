import React from "react";
import { Composition, Folder } from "remotion";
import { KatalogGlobe } from "./komponen/KatalogGlobe";
import { TEMA, type NamaTema } from "./komponen/globe";
import { Video, type VideoProps } from "./Video";

/** Props kosong untuk Studio; aplikasi content-factory mengirim props paket saat render. */
const propsKosong: VideoProps = {
  meta: { lebar: 1080, tinggi: 1920, fps: 30, durasiFrame: 30 },
  palet: {},
  audio: { voiceover: null, musik: null, volumeMusik: 0 },
  aset: [],
  adegan: [],
  subtitle: [],
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* Dipakai aplikasi content-factory: props dan folder public dikirim saat render. */}
      <Composition
        id="Paket"
        component={Video}
        durationInFrames={30}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={propsKosong}
        calculateMetadata={({ props }) => ({
          durationInFrames: props.meta.durasiFrame ?? 1,
          fps: props.meta.fps ?? 30,
          width: props.meta.lebar,
          height: props.meta.tinggi,
        })}
      />
      <Folder name="Komponen">
        {(Object.keys(TEMA) as NamaTema[]).map((tema) => (
          <Composition
            key={tema}
            id={`Globe-${tema}`}
            component={KatalogGlobe}
            durationInFrames={150}
            fps={30}
            width={1080}
            height={1920}
            defaultProps={{ tema }}
          />
        ))}
      </Folder>
    </>
  );
};
