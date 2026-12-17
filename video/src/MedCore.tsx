import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, getStaticFiles } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { World } from "./world/World";
import { Overlay } from "./overlay/Overlay";
import { C, H, W, toOutput } from "./timeline";
import { VOICE } from "./voice";
import { useWorldAssets } from "./world/assets";

const BGM_VOLUME = 0.8;
/** 내레이션이 나오는 동안 배경음을 얼마나 줄일지 (0.6 → 원래의 40%) */
const DUCK = 0.6;
const VO_VOLUME = 1.0;

const hasFile = (name: string) => getStaticFiles().some((f) => f.name === name);

/** 내레이션 시작 프레임 (출력 기준) */
const startOf = (c: { from: number }) => toOutput(c.from);

/** 내레이션 구간에서 0→1 로 올라가는 덕킹 곡선 (f: 출력 프레임) */
const duckAt = (f: number) => {
  let d = 0;
  for (const c of VOICE) {
    const s = startOf(c);
    const a = s - 8;
    const b = s + c.frames + 6;
    let v = 0;
    if (f >= a && f < s) v = (f - a) / 8;
    else if (f >= s && f <= b) v = 1;
    else if (f > b && f < b + 14) v = 1 - (f - b) / 14;
    d = Math.max(d, v);
  }
  return d;
};

export const MedCore: React.FC = () => {
  const voice = VOICE.filter((c) => hasFile(`vo/${c.id}.wav`));
  const ready = useWorldAssets();
  return (
    <AbsoluteFill style={{ backgroundColor: C.bg }}>
      {ready && (
        <ThreeCanvas width={W} height={H} shadows gl={{ antialias: true, preserveDrawingBuffer: true }} camera={{ fov: 34, position: [0, 30, 50], near: 0.5, far: 900 }}>
          <World />
        </ThreeCanvas>
      )}
      <Overlay />
      {hasFile("bgm.wav") && (
        <Audio src={staticFile("bgm.wav")} volume={(f) => BGM_VOLUME * (1 - (voice.length ? DUCK * duckAt(f) : 0))} />
      )}
      {voice.map((c) => (
        <Sequence key={c.id} from={startOf(c)} durationInFrames={c.frames + 2} layout="none">
          <Audio src={staticFile(`vo/${c.id}.wav`)} volume={VO_VOLUME} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
