import NAR from "./narration.json";
import VO from "./vo.json";

export type VoiceLine = {
  id: string;
  from: number;
  until: number;
  sub: boolean;
  text: string;
  note?: string;
  say: string;
};

const clips = (VO as { clips: Record<string, { frames: number }> }).clips;

/** 자막에 쓰는 대사 목록 (narration.json 그대로) */
export const LINES: VoiceLine[] = (NAR as { lines: VoiceLine[] }).lines;

/** 음성이 생성된 줄만, 실제 길이(frames) 포함 */
export const VOICE = LINES.filter((l) => clips[l.id]).map((l) => ({ ...l, frames: clips[l.id].frames }));
