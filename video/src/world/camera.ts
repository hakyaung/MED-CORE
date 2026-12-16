// 카메라 동선: 샷(shot) 안에서는 키프레임 사이를 부드럽게, 샷 경계에서는 컷.
import { easeInOutSine, lerp, lerp3 } from "../lib/anim";
import { S } from "../timeline";
import { routeAt } from "./terrain";
import { CORE, FOCUS_ROUTE_POS, FOCUS_YAW, SHADE_SPOT, add, formation, sLead } from "./state";
import { FOCUS } from "../data";

type Key = { f: number; t: number[]; yaw: number; pitch: number; dist: number; fov?: number };
const deg = (d: number) => (d * Math.PI) / 180;

/** 카메라 기준 오른쪽 방향 (수평) */
export const rightOf = (yaw: number): [number, number, number] => [Math.cos(yaw), 0, -Math.sin(yaw)];

const SIDE = FOCUS_YAW + deg(72); // A-03 을 옆-앞에서 보는 각도
const FRONT = FOCUS_YAW + deg(38); // 앞쪽 사선
export const S3A_YAW = SIDE + deg(18); // 3단계 SBAR 장면
const colCenter = (f: number) => routeAt(sLead(f) - 0.14);
const up = (p: number[], y: number) => add(p, [0, y, 0]);
/** p 를 위로 y, 카메라 오른쪽으로 x 만큼 */
const side = (p: number[], y: number, yaw: number, x: number) => {
  const r = rightOf(yaw);
  return add(p, [r[0] * x, y, r[2] * x]);
};

const RISK_BOARD = [-2, 6.2, -2.2];

const SHOTS: Key[][] = [
  // 타이틀: 섬 전체를 내려다보며 천천히 접근
  [
    { f: S.title[0], t: [0, 0, 0], yaw: deg(18), pitch: deg(40), dist: 66, fov: 32 },
    { f: S.title[1], t: [-2, 0.5, 0], yaw: deg(28), pitch: deg(33), dist: 54, fov: 32 },
  ],
  // 문제 제기: A-03 근접
  [
    { f: S.problem[0], t: side(routeAt(0.71), 1.6, FRONT - deg(6), 1.0), yaw: FRONT - deg(6), pitch: deg(9), dist: 10, fov: 34 },
    { f: 300, t: side(routeAt(0.745), 1.7, FRONT + deg(4), 1.0), yaw: FRONT + deg(4), pitch: deg(10), dist: 8.8, fov: 34 },
    { f: S.problem[1], t: side(routeAt(0.76), 1.8, FRONT + deg(10), 1.0), yaw: FRONT + deg(10), pitch: deg(13), dist: 9.6, fov: 34 },
  ],
  // 1단계
  [
    { f: S.s1[0], t: up(CORE, -0.6), yaw: deg(34), pitch: deg(10), dist: 21, fov: 34 },
    { f: 540, t: up(CORE, -0.8), yaw: deg(26), pitch: deg(12), dist: 18, fov: 34 },
    { f: 620, t: [-15, 3.6, 1.2], yaw: deg(18), pitch: deg(20), dist: 21, fov: 34 },
    { f: 700, t: [-15, 3.2, 1.2], yaw: deg(10), pitch: deg(19), dist: 19, fov: 34 },
    { f: 750, t: add(formation(FOCUS), [1.6, 1.7, 0]), yaw: deg(6), pitch: deg(16), dist: 11.5, fov: 34 },
    { f: 825, t: add(formation(FOCUS), [1.8, 1.8, 0]), yaw: deg(-4), pitch: deg(17), dist: 11, fov: 34 },
    { f: 870, t: [-1, 1, -0.5], yaw: deg(10), pitch: deg(40), dist: 46, fov: 34 },
    { f: S.s1[1], t: [1, 1.2, -1], yaw: deg(18), pitch: deg(38), dist: 43, fov: 34 },
  ],
  // 2단계
  [
    { f: S.s2[0], t: up(colCenter(S.s2[0]), 1.2), yaw: deg(26), pitch: deg(27), dist: 19, fov: 34 },
    { f: 1060, t: up(colCenter(1060), 1.2), yaw: deg(36), pitch: deg(25), dist: 17.5, fov: 34 },
    { f: 1150, t: up(FOCUS_ROUTE_POS, 1.6), yaw: SIDE - deg(8), pitch: deg(12), dist: 15.5, fov: 34 },
    { f: 1300, t: up(FOCUS_ROUTE_POS, 1.6), yaw: SIDE, pitch: deg(12), dist: 14.5, fov: 34 },
    { f: S.s2[1], t: up(FOCUS_ROUTE_POS, 1.7), yaw: SIDE + deg(3), pitch: deg(13), dist: 14.5, fov: 34 },
  ],
  // 3단계
  [
    { f: S.s3[0], t: side(SHADE_SPOT, 2.3, S3A_YAW, 1.6), yaw: S3A_YAW - deg(3), pitch: deg(13), dist: 15.5, fov: 34 },
    { f: 1715, t: side(SHADE_SPOT, 2.3, S3A_YAW, 1.6), yaw: S3A_YAW + deg(3), pitch: deg(13), dist: 15, fov: 34 },
    { f: 1765, t: [-6.5, 0, -8.5], yaw: deg(10), pitch: deg(60), dist: 50, fov: 34 },
    { f: 1880, t: [-7.5, 0, -9], yaw: deg(5), pitch: deg(61), dist: 48, fov: 34 },
    { f: 1930, t: add(RISK_BOARD, [0, 0.4, 0.6]), yaw: deg(6), pitch: deg(30), dist: 22, fov: 34 },
    { f: 2050, t: add(RISK_BOARD, [-0.5, 0.4, 0.8]), yaw: deg(2), pitch: deg(28), dist: 21, fov: 34 },
    { f: 2105, t: [-6, 5.4, -1.2], yaw: deg(4), pitch: deg(27), dist: 33, fov: 34 },
    { f: S.s3[1], t: [-3, 4.4, -1.6], yaw: deg(8), pitch: deg(29), dist: 41, fov: 34 },
  ],
  // 차별점: 섬을 천천히 공전
  [
    { f: S.diff[0], t: [0, 1, 0], yaw: deg(-30), pitch: deg(30), dist: 60, fov: 32 },
    { f: S.diff[1], t: [0, 1, 0], yaw: deg(10), pitch: deg(32), dist: 58, fov: 32 },
  ],
  // 확장 + 마무리
  [
    { f: S.market[0], t: [16, -2, 4], yaw: deg(0), pitch: deg(50), dist: 96, fov: 32 },
    { f: S.market[1], t: [24, -2, 6], yaw: deg(6), pitch: deg(56), dist: 128, fov: 32 },
    { f: S.outro[1], t: [24, -2, 6], yaw: deg(12), pitch: deg(58), dist: 136, fov: 32 },
  ],
];

export const RISK_BOARD_POS = RISK_BOARD as [number, number, number];

export function camAt(f: number) {
  let shot = SHOTS[0];
  for (const s of SHOTS) if (f >= s[0].f) shot = s;
  let k0 = shot[0];
  let k1 = shot[shot.length - 1];
  for (let i = 0; i < shot.length - 1; i++) {
    if (f >= shot[i].f && f < shot[i + 1].f) {
      k0 = shot[i];
      k1 = shot[i + 1];
      break;
    }
  }
  const t = f >= k1.f ? 1 : easeInOutSine((f - k0.f) / (k1.f - k0.f));
  const target = lerp3(k0.t, k1.t, t);
  const yaw = lerp(k0.yaw, k1.yaw, t);
  const pitch = lerp(k0.pitch, k1.pitch, t);
  const dist = lerp(k0.dist, k1.dist, t);
  // 정지 구간에서도 아주 약하게 흐르도록
  const drift = 0.004 * Math.sin(f / 70);
  const pos: [number, number, number] = [
    target[0] + dist * Math.sin(yaw + drift) * Math.cos(pitch),
    target[1] + dist * Math.sin(pitch),
    target[2] + dist * Math.cos(yaw + drift) * Math.cos(pitch),
  ];
  return { pos, target, yaw, fov: lerp(k0.fov ?? 34, k1.fov ?? 34, t), dist };
}

export { CORE };
