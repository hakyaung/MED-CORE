import * as THREE from "three";
import { clamp } from "../lib/anim";

// 섬(디오라마) 크기: x ∈ [-24, 24], z ∈ [-16, 16], 윗면 y ≈ 0
export const ISLAND = { w: 48, d: 32 };

const HILLS = [
  { x: 14, z: -6, s: 5.2, a: 4.4 }, // 급경사 오르막(B 훈련장 고지)
  { x: 4, z: -11.5, s: 3.2, a: 1.7 },
  { x: -3, z: 11.5, s: 3.6, a: 1.1 },
  { x: 19, z: 9, s: 3.4, a: 2.1 },
  { x: -21, z: 12.5, s: 2.6, a: 0.9 },
  { x: 8, z: 12, s: 2.4, a: 0.8 },
];

export const BASE_CENTER = { x: -15, z: -2 };

export function heightAt(x: number, z: number) {
  let h = 0;
  for (const k of HILLS) h += k.a * Math.exp(-((x - k.x) ** 2 + (z - k.z) ** 2) / (2 * k.s * k.s));
  // 부대(연병장) 주변은 평평하게
  const dBase = Math.hypot(x - BASE_CENTER.x, z - BASE_CENTER.z);
  const flat = clamp((dBase - 7.5) / 4);
  h += flat * 0.14 * Math.sin(x * 0.8 + 1.3) * Math.cos(z * 0.65 - 0.4);
  // 가장자리로 갈수록 0
  const ex = clamp((ISLAND.w / 2 - Math.abs(x)) / 2.2);
  const ez = clamp((ISLAND.d / 2 - Math.abs(z)) / 2.2);
  return h * ex * ez;
}

// 행군로: 연병장 → 평지 → 완만한 오르막 → 급경사 오르막(고지)
const ROUTE_XZ: [number, number][] = [
  [-11.2, 2.4],
  [-7, 4.6],
  [-2, 6.6],
  [3, 6.1],
  [7, 3.4],
  [9.6, 0.2],
  [11.4, -2.6],
  [12.9, -4.9],
  [14.1, -6.4],
];

export const routeCurve = new THREE.CatmullRomCurve3(
  ROUTE_XZ.map(([x, z]) => new THREE.Vector3(x, 0, z)),
  false,
  "centripetal",
);

/** 행군로 위 위치 (s: 0..1) */
export function routeAt(s: number): [number, number, number] {
  const p = routeCurve.getPointAt(clamp(s));
  return [p.x, heightAt(p.x, p.z), p.z];
}

/** 진행 방향 yaw (모델의 +z 가 앞) */
export function routeYaw(s: number) {
  const t = routeCurve.getTangentAt(clamp(s, 0.0001, 0.9999));
  return Math.atan2(t.x, t.z);
}

/** 진행 방향의 수평 법선 (왼쪽) */
export function routeNormal(s: number): [number, number] {
  const t = routeCurve.getTangentAt(clamp(s, 0.0001, 0.9999));
  const len = Math.hypot(t.x, t.z) || 1;
  return [-t.z / len, t.x / len];
}

export const STEEP_FROM = 0.7; // 급경사 구간 시작 (위험 구간)

/** 길 리본 지오메트리 */
export function routeRibbon(from: number, to: number, width: number, lift = 0.05, samples = 240) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= samples; i++) {
    const s = from + ((to - from) * i) / samples;
    const p = routeCurve.getPointAt(clamp(s));
    const [nx, nz] = routeNormal(s);
    const lx = p.x + (nx * width) / 2;
    const lz = p.z + (nz * width) / 2;
    const rx = p.x - (nx * width) / 2;
    const rz = p.z - (nz * width) / 2;
    pos.push(lx, heightAt(lx, lz) + lift, lz, rx, heightAt(rx, rz) + lift, rz);
    if (i < samples) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// 나무 위치 (행군로·부대를 피해서 배치)
export const TREES: [number, number, number][] = [
  [-6, -6, 1.1], [-3.5, -8.5, 0.9], [-1, -4.5, 1.2], [1.5, -7.5, 1], [6, -6.5, 1.15], [8, -9, 0.95],
  [-5, 10, 1], [-1.2, 13.5, 1.1], [2.5, 10.5, 0.9], [6, 9, 1.05], [11, 10.5, 1.1], [15, 12.5, 0.9],
  [16.5, 1.5, 1.1], [19.5, 4, 1], [21, -2, 1.05], [20, -10, 0.9], [9, -13, 1.1], [-8, -12.5, 0.95],
  [-22, 6.5, 1], [-20.5, 9.5, 0.9], [-9, 10, 1.05], [-13, 12.6, 1], [17.5, -13, 1],
];

export const ROCKS: [number, number, number][] = [
  [10.5, -7.5, 0.5], [16.8, -3.8, 0.4], [5, 1.5, 0.35], [-4, 2.4, 0.3], [13, 1.2, 0.45], [18.5, -7.5, 0.55], [2, 12.8, 0.4],
];
