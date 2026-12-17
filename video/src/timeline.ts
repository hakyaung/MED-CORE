import { useCurrentFrame } from "remotion";
import NAR from "./narration.json";

// 장면 구간 (30fps 기준 프레임)
//
// 아래 S, CUTS 와 narration.json 의 from/until 은 "장면 시간표" 프레임입니다.
// 실제 영상은 narration.json 의 timeScale 배율만큼 빨리 재생되도록 렌더링합니다
// (1.3 → 장면 시간표 2970프레임이 영상 2285프레임, 약 76초).
export const FPS = 30;
export const SPEED: number = (NAR as { timeScale?: number }).timeScale ?? 1;
export const W = 1920;
export const H = 1080;

export const S = {
  title: [0, 150],
  problem: [150, 390],
  s1: [390, 960],
  s2: [960, 1590],
  s3: [1590, 2190],
  diff: [2190, 2520],
  market: [2520, 2790],
  outro: [2790, 2970],
} as const;

export type SceneKey = keyof typeof S;
/** 장면 시간표 길이 */
export const STORY_DURATION = 2970;
/** 출력 영상 길이 (프레임) */
export const DURATION = Math.ceil(STORY_DURATION / SPEED);

/** 지금 출력 프레임에 해당하는 장면 시간표 프레임 (소수) */
export const useStoryFrame = () => useCurrentFrame() * SPEED;
/** 장면 시간표 프레임 → 출력 프레임 */
export const toOutput = (storyFrame: number) => Math.round(storyFrame / SPEED);

export const sceneAt = (f: number): SceneKey => {
  for (const k of Object.keys(S) as SceneKey[]) {
    if (f >= S[k][0] && f < S[k][1]) return k;
  }
  return "outro";
};

/** 장면 전환(크림색 와이프)이 들어가는 경계 */
export const CUTS = [150, 390, 960, 1590, 2190, 2520];

// 색 (사이트 styles.css 와 동일 팔레트)
export const C = {
  bg: "#f3e9dc",
  cream: "#faf5ee",
  surface: "#fffdf9",
  line: "#ebe0d2",
  ink: "#2f2721",
  muted: "#6c6058",
  dim: "#8f8379",
  accent: "#e2804d",
  accentInk: "#a94e24",
  accentSoft: "#fbe8d9",
  ok: "#5e7f45",
  okSoft: "#e9f0e0",
  watch: "#a8701a",
  watchSoft: "#fbf0d9",
  warn: "#c0562a",
  warnSoft: "#fbe2d3",
  danger: "#a8342a",
  dangerSoft: "#f6d7d2",
};

export const FONT = '"Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
