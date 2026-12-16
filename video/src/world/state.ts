// 프레임 → 장면 상태 (병사 위치, 주요 오브젝트 위치). 카메라와 3D 월드가 같이 씁니다.
import { clamp, easeInOut, easeOut, lerp, prog } from "../lib/anim";
import { S } from "../timeline";
import { heightAt, routeAt, routeNormal, routeYaw } from "./terrain";
import { FOCUS, SOLDIERS } from "../data";

export const V = (x: number, y: number, z: number): [number, number, number] => [x, y, z];
export const add = (a: number[], b: number[]): [number, number, number] => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// 부대 시설
export const CORE = V(-15, 7.2, 0.6); // 개인별 AI 에이전트 (온프레미스)
export const HQ = V(-19.5, 0, -10); // 지통실
export const MED = V(-10.8, 0, -10.5); // 의무대
export const SERVER = V(-21.6, 0, -3.2); // 온프레미스 AI 서버

// 연병장 대형 (2열 4명, +z 를 바라봄)
export const formation = (i: number): [number, number, number] => {
  const row = Math.floor(i / 4);
  const col = i % 4;
  const x = -17.9 + col * 1.95;
  const z = 2.3 - row * 2.0;
  return V(x, heightAt(x, z), z);
};
export const LEADER_FORM = V(-20.4, 0, 1.3);

const GAP = 0.03;
export const STOP_LEAD = 0.85;
export const FOCUS_S = STOP_LEAD - (FOCUS + 1) * GAP; // A-03 의 정지 위치 (≈0.76)

/** 분대장(선두)의 행군로 위치 */
export function sLead(f: number) {
  if (f < S.problem[1]) return lerp(0.8, STOP_LEAD, clamp((f - S.problem[0]) / (S.problem[1] - S.problem[0])));
  if (f < S.s2[0]) return STOP_LEAD;
  return lerp(0.6, STOP_LEAD, prog(f, S.s2[0], 300, easeOut));
}

export const isMarchScene = (f: number) => (f >= S.problem[0] && f < S.problem[1]) || f >= S.s2[0];

// A-03 이 그늘로 이동하는 지점
const fn = routeNormal(FOCUS_S);
const fp = routeAt(FOCUS_S);
export const SHADE_SPOT = V(fp[0] + fn[0] * 2.3, heightAt(fp[0] + fn[0] * 2.3, fp[2] + fn[1] * 2.3), fp[2] + fn[1] * 2.3);
export const SHADE_TREE = V(fp[0] + fn[0] * 3.7, 0, fp[2] + fn[1] * 3.7);
export const FOCUS_ROUTE_POS = fp;
export const FOCUS_YAW = routeYaw(FOCUS_S);

export type SoldierState = {
  pos: [number, number, number];
  yaw: number;
  walking: boolean;
  phase: number;
};

/** i: -1 = 분대장, 0..7 = A-01..A-08 */
export function soldierState(f: number, i: number): SoldierState {
  const phase = f * 0.32 + i * 1.7;
  if (!isMarchScene(f)) {
    if (i < 0) return { pos: [LEADER_FORM[0], heightAt(LEADER_FORM[0], LEADER_FORM[2]), LEADER_FORM[2]], yaw: Math.PI / 2, walking: false, phase };
    return { pos: formation(i), yaw: 0, walking: false, phase };
  }
  const lead = sLead(f);
  const s = lead - (i + 1) * GAP;
  const moving = f < S.s2[0] ? true : f < S.s2[0] + 300;
  let pos = routeAt(s);
  let yaw = routeYaw(s);
  // A-03: 경고 후 그늘로 이동
  if (i === FOCUS && f >= 1420) {
    const t = prog(f, 1420, 80, easeInOut);
    pos = [lerp(pos[0], SHADE_SPOT[0], t), 0, lerp(pos[2], SHADE_SPOT[2], t)];
    pos[1] = heightAt(pos[0], pos[2]);
    const toShade = Math.atan2(SHADE_SPOT[0] - fp[0], SHADE_SPOT[2] - fp[2]);
    yaw = t < 1 ? toShade : toShade + Math.PI; // 도착 후 길 쪽을 바라봄
    return { pos, yaw, walking: t > 0 && t < 1, phase };
  }
  return { pos, yaw, walking: moving, phase };
}

export const focusPos = (f: number) => soldierState(f, FOCUS).pos;

export const ids = SOLDIERS.map((s) => s.id);
