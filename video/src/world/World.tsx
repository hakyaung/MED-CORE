import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { C, useStoryFrame } from "../timeline";
import { clamp, easeIn, easeInOut, easeOut, easeOutBack, lerp, lerp3, prog, pulse, saw, win } from "../lib/anim";
import { BASE_CENTER, ISLAND, ROCKS, STEEP_FROM, TREES, heightAt, routeAt, routeRibbon } from "./terrain";
import { CORE, FOCUS_ROUTE_POS, HQ, MED, SERVER, SHADE_SPOT, SHADE_TREE, add, formation, soldierState } from "./state";
import { RISK_BOARD_POS, S3A_YAW, camAt, rightOf } from "./camera";
import { CanvasSprite, Glow, Label } from "./CanvasSprite";
import { CARD_IMAGE } from "./assets";
import { CARD_DOC, GRAPH, TABLET, drawCard, drawGraph, drawTablet, TabletState } from "./panels";
import { AREAS, FOCUS, HOURS, NEW_CELL, PAST_MAP, SOLDIERS, riskColor, riskSoft } from "../data";

const COL = {
  sand: "#eadcc2",
  grassLight: "#d3c991",
  grass: "#b9b277",
  high: "#a39b66",
  skirt: "#d8c2a2",
  skirtDark: "#c4a986",
  route: "#f8f0e3",
  tree: "#8a9a5a",
  tree2: "#7a8a4f",
  trunk: "#7a5a40",
  rock: "#cdbfa9",
  olive: "#7f8759",
  oliveDark: "#6a7049",
  helmet: "#6e7550",
  skin: "#efc9a2",
  pack: "#676c48",
  wall: "#f3eadf",
};

const deg = (d: number) => (d * Math.PI) / 180;

// ───────── 카메라 · 조명 ─────────
const CameraRig: React.FC = () => {
  const f = useStoryFrame();
  const { camera, gl, scene } = useThree();
  gl.toneMapping = THREE.NeutralToneMapping;
  gl.toneMappingExposure = 1.02;
  const c = camAt(f);
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...c.pos);
  cam.fov = c.fov;
  cam.near = 0.5;
  cam.far = 900;
  cam.updateProjectionMatrix();
  cam.lookAt(c.target[0], c.target[1], c.target[2]);
  if (scene.fog && scene.fog instanceof THREE.Fog) {
    scene.fog.near = c.dist * 1.1 + 20;
    scene.fog.far = c.dist * 2.8 + 90;
  }
  return null;
};

const Lights: React.FC = () => (
  <>
    <hemisphereLight args={["#fff4e6", "#d2b896", 1.6]} />
    <directionalLight
      position={[18, 32, 22]}
      intensity={2.5}
      color="#fff0dc"
      castShadow
      shadow-mapSize-width={4096}
      shadow-mapSize-height={4096}
      shadow-camera-left={-36}
      shadow-camera-right={36}
      shadow-camera-top={36}
      shadow-camera-bottom={-36}
      shadow-camera-near={1}
      shadow-camera-far={120}
      shadow-bias={-0.0004}
      shadow-normalBias={0.03}
    />
  </>
);

// ───────── 섬(디오라마) ─────────
const Terrain: React.FC = () => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(ISLAND.w, ISLAND.d, 120, 80);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const colors: number[] = [];
    const cs = new THREE.Color(COL.sand);
    const cl = new THREE.Color(COL.grassLight);
    const cg = new THREE.Color(COL.grass);
    const ch = new THREE.Color(COL.high);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = heightAt(x, z);
      pos.setY(i, h);
      const n = 0.5 + 0.5 * Math.sin(x * 0.42 + z * 0.31) * Math.cos(z * 0.47 - x * 0.18);
      const dBase = Math.hypot(x - BASE_CENTER.x, z - BASE_CENTER.z);
      tmp.copy(cs).lerp(cl, clamp(0.35 + n * 0.5 + h * 0.3) * clamp((dBase - 6) / 4));
      tmp.lerp(cg, clamp((h - 0.8) / 1.6) * 0.8);
      tmp.lerp(ch, clamp((h - 2.6) / 1.4));
      colors.push(tmp.r, tmp.g, tmp.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <group>
      <mesh geometry={geo} receiveShadow castShadow>
        <meshStandardMaterial vertexColors flatShading roughness={0.95} />
      </mesh>
      {/* 흙 단면 */}
      <mesh position={[0, -1.1, 0]} receiveShadow castShadow>
        <boxGeometry args={[ISLAND.w, 2.2, ISLAND.d]} />
        <meshStandardMaterial color={COL.skirt} roughness={1} />
      </mesh>
      <mesh position={[0, -2.05, 0]}>
        <boxGeometry args={[ISLAND.w + 0.02, 0.3, ISLAND.d + 0.02]} />
        <meshStandardMaterial color={COL.skirtDark} roughness={1} />
      </mesh>
      {/* 그림자 받는 바닥 */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -3.2, 0]} receiveShadow>
        <planeGeometry args={[600, 600]} />
        <shadowMaterial opacity={0.16} />
      </mesh>
    </group>
  );
};

const Route: React.FC<{ f: number }> = ({ f }) => {
  const main = useMemo(() => routeRibbon(0, 1, 1.05, 0.05), []);
  const steep = useMemo(() => routeRibbon(STEEP_FROM, 1, 1.25, 0.08, 120), []);
  // 1단계 개요·3단계 환류에서 위험 구간 강조
  const hi = Math.max(win(f, 845, 958, 14), win(f, 2110, 2188, 12));
  return (
    <group>
      <mesh geometry={main} receiveShadow>
        <meshStandardMaterial color={COL.route} roughness={1} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      {hi > 0 && (
        <mesh geometry={steep} renderOrder={4}>
          <meshBasicMaterial color={C.warn} transparent opacity={hi * (0.55 + 0.3 * pulse(f, 24))} toneMapped={false} depthWrite={false} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-4} />
        </mesh>
      )}
    </group>
  );
};

const Tree: React.FC<{ x: number; z: number; s: number; tone?: number }> = ({ x, z, s, tone = 0 }) => {
  const y = heightAt(x, z);
  return (
    <group position={[x, y, z]} scale={s}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.16, 0.9, 6]} />
        <meshStandardMaterial color={COL.trunk} flatShading />
      </mesh>
      <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
        <coneGeometry args={[0.95, 1.7, 7]} />
        <meshStandardMaterial color={tone ? COL.tree2 : COL.tree} flatShading />
      </mesh>
      <mesh position={[0, 2.35, 0]} castShadow>
        <coneGeometry args={[0.68, 1.3, 7]} />
        <meshStandardMaterial color={tone ? COL.tree : COL.tree2} flatShading />
      </mesh>
    </group>
  );
};

/** 카메라와 주시점 사이를 가리는 나무는 숨김 */
function occluding(f: number, x: number, z: number) {
  const c = camAt(f);
  const p = new THREE.Vector3(x, heightAt(x, z) + 1.6, z);
  const a = v3(c.pos);
  const b = v3(c.target);
  const ab = b.clone().sub(a);
  const t = clamp(p.clone().sub(a).dot(ab) / ab.lengthSq());
  if (t > 0.92) return 1; // 주시점 뒤쪽은 그대로
  const d = a.clone().add(ab.multiplyScalar(t)).distanceTo(p);
  return clamp((d - 1.7) / 1.0);
}

const Scenery: React.FC<{ f: number }> = ({ f }) => (
  <group>
    {TREES.map(([x, z, s], i) => {
      const o = occluding(f, x, z);
      return o > 0.02 ? <Tree key={i} x={x} z={z} s={s * o} tone={i % 2} /> : null;
    })}
    {/* A-03 이 쉬는 그늘 나무 */}
    <Tree x={SHADE_TREE[0]} z={SHADE_TREE[2]} s={1.45} tone={1} />
    {ROCKS.map(([x, z, s], i) => (
      <mesh key={i} position={[x, heightAt(x, z) + s * 0.4, z]} scale={s} rotation={[i, i * 2, 0]} castShadow receiveShadow>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color={COL.rock} flatShading />
      </mesh>
    ))}
  </group>
);

// ───────── 부대 시설 ─────────
const Building: React.FC<{ p: number[]; w: number; h: number; d: number; roof: string; wall?: string; children?: React.ReactNode }> = ({ p, w, h, d, roof, wall = COL.wall, children }) => (
  <group position={[p[0], heightAt(p[0], p[2]), p[2]]}>
    <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color={wall} roughness={0.9} />
    </mesh>
    <mesh position={[0, h + 0.15, 0]} castShadow>
      <boxGeometry args={[w + 0.4, 0.3, d + 0.4]} />
      <meshStandardMaterial color={roof} roughness={0.8} />
    </mesh>
    {/* 문 */}
    <mesh position={[0, 0.7, d / 2 + 0.01]}>
      <planeGeometry args={[0.9, 1.4]} />
      <meshStandardMaterial color="#5a4b40" />
    </mesh>
    {/* 창문 */}
    {[-1, 1].map((sx) => (
      <mesh key={sx} position={[sx * w * 0.3, h * 0.62, d / 2 + 0.01]}>
        <planeGeometry args={[0.9, 0.6]} />
        <meshStandardMaterial color="#9aa7a8" roughness={0.3} />
      </mesh>
    ))}
    {children}
  </group>
);

const Base: React.FC<{ f: number }> = ({ f }) => {
  const blink = pulse(f, 30) > 0.5 ? 1 : 0.25;
  const medFlash = win(f, 1838, 1900, 8);
  const hqFlash = win(f, 1838, 1900, 8);
  return (
    <group>
      {/* 연병장 */}
      <mesh position={[-15, 0.03, 1.9]} receiveShadow>
        <boxGeometry args={[9.2, 0.06, 7.6]} />
        <meshStandardMaterial color="#efe2cd" roughness={1} />
      </mesh>
      {/* 생활관 */}
      <Building p={[-15.2, 0, -6.2]} w={7} h={1.8} d={2.8} roof="#8a7d70" />
      {/* 지통실 */}
      <Building p={HQ} w={5} h={2.4} d={3.6} roof="#5f554d">
        <mesh position={[1.6, 2.4 + 1.9, -0.8]} castShadow>
          <cylinderGeometry args={[0.05, 0.07, 3.6, 6]} />
          <meshStandardMaterial color="#6c6058" />
        </mesh>
        <mesh position={[1.6, 2.4 + 3.75, -0.8]}>
          <sphereGeometry args={[0.13, 10, 8]} />
          <meshBasicMaterial color={C.accent} transparent opacity={blink} toneMapped={false} />
        </mesh>
      </Building>
      <Glow position={add(HQ, [0, 2.2, 0])} size={9} color={C.ok} opacity={hqFlash * 0.8} />
      {/* 의무대 */}
      <Building p={MED} w={5} h={2.2} d={3.6} roof={C.accent} wall="#fbf6ef">
        <group position={[0, 1.65, 1.82]}>
          <mesh>
            <circleGeometry args={[0.42, 24]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, 0.01]}>
            <planeGeometry args={[0.5, 0.15]} />
            <meshBasicMaterial color={C.accent} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, 0.01]}>
            <planeGeometry args={[0.15, 0.5]} />
            <meshBasicMaterial color={C.accent} toneMapped={false} />
          </mesh>
        </group>
      </Building>
      <Glow position={add(MED, [0, 2.2, 0])} size={9} color={C.ok} opacity={medFlash * 0.8} />
      {/* 구급차 */}
      <group position={[MED[0] + 3.6, heightAt(MED[0] + 3.6, MED[2] + 2.4), MED[2] + 2.4]} rotation={[0, deg(-20), 0]}>
        <mesh position={[0, 0.65, 0]} castShadow>
          <boxGeometry args={[1.2, 0.9, 2.1]} />
          <meshStandardMaterial color="#fbf8f3" />
        </mesh>
        <mesh position={[0, 0.55, 1.25]} castShadow>
          <boxGeometry args={[1.15, 0.7, 0.6]} />
          <meshStandardMaterial color="#f1ebe2" />
        </mesh>
        <mesh position={[0.61, 0.7, 0]}>
          <boxGeometry args={[0.02, 0.18, 2.1]} />
          <meshBasicMaterial color={C.accent} toneMapped={false} />
        </mesh>
        <mesh position={[0, 1.13, 0.6]}>
          <boxGeometry args={[0.5, 0.08, 0.2]} />
          <meshBasicMaterial color={medFlash > 0 && pulse(f, 8) > 0.5 ? C.warn : "#e6d7c4"} toneMapped={false} />
        </mesh>
        {[[-0.55, 0.7], [0.55, 0.7], [-0.55, -0.7], [0.55, -0.7]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.2, z]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.2, 0.2, 0.14, 12]} />
            <meshStandardMaterial color="#3b332d" />
          </mesh>
        ))}
      </group>
      {/* 온프레미스 AI 서버 */}
      <group position={[SERVER[0], heightAt(SERVER[0], SERVER[2]), SERVER[2]]}>
        <mesh position={[0, 1.3, 0]} castShadow>
          <boxGeometry args={[1.6, 2.6, 1.2]} />
          <meshStandardMaterial color="#3b332d" roughness={0.5} />
        </mesh>
        {[0.6, 1.1, 1.6, 2.1].map((y, i) => (
          <mesh key={i} position={[0, y, 0.61]}>
            <planeGeometry args={[1.2, 0.08]} />
            <meshBasicMaterial color={(Math.floor(f / 6) + i) % 3 === 0 ? C.accent : "#86b06a"} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

// ───────── 장병 ─────────
/** 패치를 찬 팔(왼팔, +x)의 어깨 위치와 밴드 높이 */
const ARM = { x: 0.35, y: 1.4, band: -0.13, back: -0.1 };

/**
 * 위팔 뒤쪽(삼두 윗부분) 패치: 패치 양쪽 슬롯에 끼운 신축성 스트랩을 팔에 감고
 * 팔 바깥쪽 벨크로로 조입니다(점착식 아님). 패치 색 = 상태 색.
 */
const ArmBand: React.FC<{ patch: string }> = ({ patch }) => (
  <group position={[0, ARM.band, 0]}>
    <mesh>
      <cylinderGeometry args={[0.094, 0.094, 0.07, 18, 1, true]} />
      <meshStandardMaterial color="#4a5260" side={THREE.DoubleSide} flatShading />
    </mesh>
    <mesh position={[0, 0, ARM.back]}>
      <boxGeometry args={[0.11, 0.09, 0.04]} />
      <meshBasicMaterial color={patch} toneMapped={false} />
    </mesh>
    <mesh position={[0.1, 0, 0.005]}>
      <boxGeometry args={[0.02, 0.06, 0.05]} />
      <meshStandardMaterial color="#ddd6c8" flatShading />
    </mesh>
  </group>
);

/** 장병의 위팔 패치 위치 (월드 좌표, 팔 흔들림은 무시) */
export const patchPoint = (s: { pos: number[]; yaw: number }): [number, number, number] => {
  const x = ARM.x;
  const z = ARM.back - 0.02;
  const c = Math.cos(s.yaw);
  const sn = Math.sin(s.yaw);
  return [s.pos[0] + x * c + z * sn, s.pos[1] + ARM.y + ARM.band, s.pos[2] - x * sn + z * c];
};

const Soldier: React.FC<{ s: ReturnType<typeof soldierState>; patch: string; leader?: boolean }> = ({ s, patch, leader }) => {
  const swing = s.walking ? Math.sin(s.phase) * 0.55 : 0;
  const bob = s.walking ? Math.abs(Math.sin(s.phase)) * 0.06 : 0;
  return (
    <group position={[s.pos[0], s.pos[1] + bob, s.pos[2]]} rotation={[0, s.yaw, 0]}>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.14, 0.8, 0]} rotation={[side * swing, 0, 0]}>
          <mesh position={[0, -0.4, 0]} castShadow>
            <boxGeometry args={[0.18, 0.8, 0.22]} />
            <meshStandardMaterial color={COL.oliveDark} flatShading />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.15, 0]} castShadow>
        <capsuleGeometry args={[0.27, 0.42, 4, 8]} />
        <meshStandardMaterial color={COL.olive} flatShading />
      </mesh>
      {!leader && (
        <>
          <mesh position={[0, 1.22, -0.33]} castShadow>
            <boxGeometry args={[0.5, 0.62, 0.3]} />
            <meshStandardMaterial color={COL.pack} flatShading />
          </mesh>
          <mesh position={[0, 1.58, -0.33]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.1, 0.1, 0.58, 8]} />
            <meshStandardMaterial color="#7d7656" flatShading />
          </mesh>
        </>
      )}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * ARM.x, ARM.y, 0]} rotation={[-side * swing * 0.8 + (leader && side > 0 ? -0.9 : 0), 0, side * -0.08]}>
          <mesh position={[0, -0.28, 0]} castShadow>
            <capsuleGeometry args={[0.08, 0.4, 3, 6]} />
            <meshStandardMaterial color={COL.olive} flatShading />
          </mesh>
          {side > 0 && <ArmBand patch={patch} />}
        </group>
      ))}
      <mesh position={[0, 1.72, 0]} castShadow>
        <sphereGeometry args={[0.19, 12, 10]} />
        <meshStandardMaterial color={COL.skin} flatShading />
      </mesh>
      <mesh position={[0, 1.78, 0]} castShadow>
        <sphereGeometry args={[0.235, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={COL.helmet} flatShading />
      </mesh>
      {leader && (
        <mesh position={[0, 1.83, 0]}>
          <torusGeometry args={[0.236, 0.025, 6, 20]} />
          <meshBasicMaterial color={C.accent} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
};

const Halo: React.FC<{ p: number[]; color: string; opacity: number; scale?: number }> = ({ p, color, opacity, scale = 1 }) => {
  if (opacity <= 0.002) return null;
  return (
    <group position={[p[0], p[1] + 0.12, p[2]]} scale={scale}>
      <mesh rotation-x={-Math.PI / 2} renderOrder={3}>
        <ringGeometry args={[0.58, 0.76, 40]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} depthWrite={false} polygonOffset polygonOffsetFactor={-6} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} renderOrder={2}>
        <circleGeometry args={[0.58, 40]} />
        <meshBasicMaterial color={color} transparent opacity={opacity * 0.22} toneMapped={false} depthWrite={false} polygonOffset polygonOffsetFactor={-6} />
      </mesh>
    </group>
  );
};

/** 장병별 상태 색 (패치·에이전트·후광) */
function statusOf(f: number, i: number) {
  const sd = SOLDIERS[i];
  // 1단계: 훈련 전 위험도
  if (f >= 390 && f < 960) return { color: riskColor(sd.risk), soft: riskSoft(sd.risk), halo: win(f, 600 + i * 6, 958, 14) * 0.9 };
  if (f >= 960) {
    if (i === FOCUS) {
      const c = f < 1200 ? C.ok : f < 1290 ? C.watch : C.warn;
      return { color: c, soft: C.warnSoft, halo: f < 1200 ? 0.45 : 0.9 };
    }
    if (i === 5 && f >= 1200 && f < 1590) return { color: C.watch, soft: C.watchSoft, halo: 0.6 };
    return { color: C.ok, soft: C.okSoft, halo: f < 2190 ? 0.4 : 0 };
  }
  return { color: "#d9c9b4", soft: C.okSoft, halo: 0 };
}

const Troops: React.FC<{ f: number }> = ({ f }) => {
  const solo = f >= 150 && f < 390; // 문제 제기 장면: A-03 한 명만
  const agentOn = (i: number) => (f < 390 ? 0 : f < 960 ? prog(f, 590 + i * 5, 14, easeOutBack) : 1);
  return (
    <group>
      {!solo && <Soldier s={soldierState(f, -1)} patch={C.accent} leader />}
      {SOLDIERS.map((sd, i) => {
        if (solo && i !== FOCUS) return null;
        const s = soldierState(f, i);
        const st = statusOf(f, i);
        const a = agentOn(i);
        const alertPulse = i === FOCUS && f >= 1290 && f < 2190 ? 1 + 0.25 * pulse(f, 20) : 1;
        const orbY = s.pos[1] + 2.35 + 0.06 * Math.sin(f / 9 + i);
        return (
          <group key={sd.id}>
            <Soldier s={s} patch={f < 390 ? "#e9a57f" : st.color} />
            <Halo p={s.pos} color={st.color} opacity={st.halo} scale={alertPulse} />
            {a > 0 && f < 2520 && (
              <group position={[s.pos[0], orbY, s.pos[2]]} scale={a}>
                <mesh rotation={[f / 20, f / 14 + i, 0]}>
                  <octahedronGeometry args={[0.17, 0]} />
                  <meshBasicMaterial color={st.color} toneMapped={false} />
                </mesh>
                <Glow position={[0, 0, 0]} size={0.9} color={st.color} opacity={0.55} />
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
};

// ───────── 공용: 진행형 튜브(선) · 입자 ─────────
const ProgressTube: React.FC<{ curve: THREE.Curve<THREE.Vector3>; radius: number; color: string; progress: number; opacity: number; segs?: number }> = ({
  curve,
  radius,
  color,
  progress,
  opacity,
  segs = 96,
}) => {
  const geo = useMemo(() => new THREE.TubeGeometry(curve, segs, radius, 8, false), [curve, radius, segs]);
  useEffect(() => () => geo.dispose(), [geo]);
  const total = geo.index!.count;
  geo.setDrawRange(0, Math.floor((total * clamp(progress)) / 6) * 6);
  if (opacity <= 0.002 || progress <= 0) return null;
  return (
    <mesh geometry={geo} renderOrder={6}>
      <meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} depthWrite={false} />
    </mesh>
  );
};

const Particle: React.FC<{ p: THREE.Vector3 | number[]; color: string; size?: number; opacity?: number }> = ({ p, color, size = 0.12, opacity = 1 }) => {
  if (opacity <= 0.002) return null;
  const pos: [number, number, number] = p instanceof THREE.Vector3 ? [p.x, p.y, p.z] : [p[0], p[1], p[2]];
  return (
    <group position={pos}>
      <mesh>
        <sphereGeometry args={[size, 10, 8]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} />
      </mesh>
      <Glow position={[0, 0, 0]} size={size * 7} color={color} opacity={opacity * 0.7} />
    </group>
  );
};

const v3 = (p: number[]) => new THREE.Vector3(p[0], p[1], p[2]);
const arc = (a: number[], b: number[], lift: number) => {
  const m = v3(a).add(v3(b)).multiplyScalar(0.5);
  m.y += lift;
  return new THREE.QuadraticBezierCurve3(v3(a), m, v3(b));
};

// ───────── 개인별 AI 에이전트 코어 (온프레미스) ─────────
const AICore: React.FC<{ f: number }> = ({ f }) => {
  const absorbed = f < 960 ? prog(f, 490, 110) : 1;
  const loop = win(f, 2110, 2188, 12);
  const energy = 0.35 + 0.65 * absorbed + 0.4 * loop;
  const vis = f < 2190 ? 1 : 1 - prog(f, 2190, 30);
  if (vis <= 0) return null;
  return (
    <group position={CORE} scale={vis}>
      <mesh rotation={[f / 40, f / 55, 0]}>
        <icosahedronGeometry args={[1.05, 0]} />
        <meshStandardMaterial color={C.accent} emissive={C.accent} emissiveIntensity={0.35 + 0.5 * energy} flatShading roughness={0.4} />
      </mesh>
      <mesh rotation={[Math.PI / 2 + 0.3, f / 30, 0]}>
        <torusGeometry args={[1.75, 0.04, 8, 64]} />
        <meshBasicMaterial color={C.accentInk} toneMapped={false} />
      </mesh>
      <mesh rotation={[Math.PI / 2 - 0.5, -f / 45, 0.4]}>
        <torusGeometry args={[2.15, 0.03, 8, 64]} />
        <meshBasicMaterial color={C.accent} transparent opacity={0.7} toneMapped={false} />
      </mesh>
      <Glow position={[0, 0, 0]} size={5 + 2 * energy + 0.6 * pulse(f, 40)} color={C.accent} opacity={0.35 + 0.35 * energy} />
      {/* 기둥: 코어 ↔ 서버 */}
      <mesh position={[0, -3.6, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 7.2, 6]} />
        <meshBasicMaterial color={C.accent} transparent opacity={0.35} toneMapped={false} />
      </mesh>
    </group>
  );
};

// ───────── 문제 제기: 일률 체온 경고 ─────────
const ProblemLayer: React.FC<{ f: number }> = ({ f }) => {
  if (f < 150 || f >= 392) return null;
  const s = soldierState(f, FOCUS);
  const c = camAt(f);
  const r = rightOf(c.yaw);
  const base = add(s.pos, [r[0] * 1.25, 0.15, r[2] * 1.25]);
  const level = prog(f, 175, 115, (t) => t);
  const fill = 0.12 + 0.88 * level;
  const col = fill < 0.6 ? C.ok : fill < 0.86 ? C.watch : C.danger;
  const temp = 37.4 + 1.15 * level;
  const alarm = f >= 290;
  const ring = alarm ? saw(f - 290, 26) : 0;
  const H = 1.9;
  return (
    <group>
      <group position={base}>
        <mesh position={[0, 0.5 + H / 2, 0]}>
          <cylinderGeometry args={[0.17, 0.17, H, 16, 1, true]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.35} roughness={0.1} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.5 + (H * fill) / 2, 0]}>
          <cylinderGeometry args={[0.11, 0.11, H * fill, 14]} />
          <meshBasicMaterial color={col} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.38, 0]}>
          <sphereGeometry args={[0.26, 16, 12]} />
          <meshBasicMaterial color={col} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.5 + H * 0.97, 0]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.24, 0.03, 6, 24]} />
          <meshBasicMaterial color={C.danger} toneMapped={false} />
        </mesh>
        {alarm && (
          <>
            <mesh position={[0, 0.5 + H, 0]} rotation-x={Math.PI / 2} scale={1 + ring * 4}>
              <torusGeometry args={[0.3, 0.035, 6, 32]} />
              <meshBasicMaterial color={C.danger} transparent opacity={1 - ring} toneMapped={false} />
            </mesh>
            <Glow position={[0, 0.5 + H, 0]} size={3 + 1.5 * pulse(f, 10)} color={C.danger} opacity={0.6} />
          </>
        )}
      </group>
      <Label
        position={add(base, [r[0] * 0.45, 0.5 + H * 0.62, r[2] * 0.45])}
        lines={[
          { t: alarm ? "경고 — 이미 기준 초과" : "일률 기준 경고 패치", size: 30, weight: 800, color: alarm ? C.danger : C.muted },
          { t: `${temp.toFixed(1)}°C / 기준 38.5°C`, size: 40, weight: 800, color: alarm ? C.danger : C.ink },
        ]}
        k={0.0052}
        center={[0, 0.5]}
        opacity={win(f, 180, 388, 10)}
      />
    </group>
  );
};

// ───────── 1단계: 훈련 전 ─────────
const INPUTS = [
  { a: "훈련계획 · 3주 전 확정", b: "혹서기 행군 20km · 군장 25kg" },
  { a: "기상 예보", b: "14시 WBGT 31°C" },
  { a: "야간·새벽 근무표", b: "A-03 연속 새벽근무 2회" },
  { a: "입대 초기 생체 기준선", b: "37.1°C · 안정 심박 70" },
  { a: "과거 위험 이력 · 위험 지도", b: "B 훈련장 13시 누적 2건" },
];
const INPUT_SLOTS = [
  [-6.4, 2.2], [-6.9, 0.1], [-6.4, -2.0], [6.4, 1.6], [6.8, -0.7],
];

const BEAM_CURVES = SOLDIERS.map((_, i) => new THREE.LineCurve3(v3(CORE), v3(add(formation(i), [0, 2.35, 0]))));

const Stage1Layer: React.FC<{ f: number }> = ({ f }) => {
  if (f < 390 || f >= 962) return null;
  const yaw = deg(30);
  const r = rightOf(yaw);
  const fwd = [Math.sin(yaw), 0, Math.cos(yaw)];
  const ids = SOLDIERS.map((_, i) => soldierState(f, i).pos);
  return (
    <group>
      {/* 입력 카드 → AI 코어 */}
      {INPUTS.map((inp, i) => {
        const [sx, sy] = INPUT_SLOTS[i];
        const slot = add(CORE, [r[0] * sx + fwd[0] * 1.5, sy - 0.6, r[2] * sx + fwd[2] * 1.5]);
        const appear = prog(f, 402 + i * 14, 18, easeOutBack);
        const fly = prog(f, 492 + i * 10, 34, easeIn);
        const pos = lerp3(slot, CORE, fly);
        return (
          <Label
            key={i}
            position={pos as [number, number, number]}
            lines={[
              { t: inp.a, size: 28, weight: 700, color: C.accentInk },
              { t: inp.b, size: 38, weight: 800, color: C.ink, gap: 6 },
            ]}
            accent={C.accent}
            k={0.0072}
            scale={appear * (1 - fly * 0.85)}
            opacity={clamp(appear) * (1 - fly)}
          />
        );
      })}
      <Label
        position={add(CORE, [0, 2.8, 0])}
        lines={[
          { t: "개인별 AI 에이전트", size: 40, weight: 800 },
          { t: "부대 폐쇄망 · 온프레미스 서버", size: 26, weight: 600, color: C.muted, gap: 4 },
        ]}
        pin
        k={0.0105}
        opacity={win(f, 530, 700, 12)}
      />
      {/* 코어 → 장병별 빔 */}
      {ids.map((p, i) => {
        const o = win(f, 572 + i * 5, 712, 12);
        if (o <= 0) return null;
        const curve = BEAM_CURVES[i];
        const t = saw(f, 26, i * 3);
        return (
          <group key={i}>
            <ProgressTube curve={curve} radius={0.035} color={C.accent} progress={prog(f, 572 + i * 5, 16)} opacity={o * 0.6} segs={8} />
            <Particle p={curve.getPoint(t)} color={C.accent} size={0.09} opacity={o} />
          </group>
        );
      })}
      {/* 장병별 위험도 라벨 */}
      {SOLDIERS.map((sd, i) => (
        <Label
          key={sd.id}
          position={add(ids[i], [0, 2.75, 0])}
          lines={[{ t: `${sd.id} · ${sd.risk}`, size: 34, weight: 800, color: riskColor(sd.risk) }]}
          bg={riskSoft(sd.risk)}
          pin
          k={0.0072}
          opacity={win(f, 630 + i * 4, 735, 10) * (i === FOCUS ? 1 : 1)}
        />
      ))}
      {/* A-03 상세 */}
      <Label
        position={add(ids[FOCUS], [0.9, 2.1, 0.3])}
        lines={[
          { t: "A-03 · 훈련 전 위험도 높음", size: 38, weight: 800, color: C.warn },
          { t: "피로도 77 = 연속 새벽근무 2회 + 야간 3회 + 과거 온열 1건", size: 26, weight: 600, color: C.muted, gap: 8 },
          { t: "심부체온 경고 기준  38.5 → 38.1°C", size: 40, weight: 800, color: C.ink, gap: 12 },
        ]}
        accent={C.warn}
        center={[0, 0.5]}
        k={0.0044}
        scale={prog(f, 752, 16, easeOutBack)}
        opacity={win(f, 752, 840, 10)}
      />
      {/* 경로 개요: 위험 구간·기상 */}
      <Label
        position={add(routeAt(0.84), [0, 2.4, 0])}
        lines={[
          { t: "고위험 구간 · 급경사 오르막", size: 40, weight: 800, color: C.warn },
          { t: "13~14시 · WBGT 31°C · 지난 위험 지도 누적 2건", size: 28, weight: 600, color: C.muted, gap: 6 },
        ]}
        pin
        k={0.019}
        opacity={win(f, 862, 958, 12)}
      />
      <Label
        position={[-12.5, 3.4, 3.2]}
        lines={[
          { t: "훈련 전 브리핑", size: 28, weight: 700, color: C.accentInk },
          { t: "고위험 인원 A-03 · 위험 시간대 13~14시", size: 36, weight: 800, gap: 6 },
        ]}
        accent={C.accent}
        pin
        k={0.019}
        opacity={win(f, 885, 958, 12)}
      />
    </group>
  );
};

// ───────── 2단계: 훈련 중 ─────────
const Stage2Layer: React.FC<{ f: number }> = ({ f }) => {
  if (f < 960 || f >= 1592) return null;
  const leader = soldierState(f, -1);
  const c = camAt(Math.min(f, 1330));
  const r = rightOf(c.yaw);
  // 단말: 분대장 머리 위(작게) → A-03 왼쪽(크게)
  const small = add(leader.pos, [r[0] * 1.7, 0.5, r[2] * 1.7]);
  const bigYaw = camAt(1360).yaw;
  const rb = rightOf(bigYaw);
  const big = add(FOCUS_ROUTE_POS, [-rb[0] * 4.55, 0.45, -rb[2] * 4.55]);
  const m = prog(f, 1300, 36, easeInOut);
  const tabletPos = lerp3(small, big, m);
  const alert = f >= 1300;
  const checks = Math.max(0, Math.min(5, Math.floor((f - 1372) / 24) + 1));
  const tState: TabletState = {
    mode: alert ? "alert" : "list",
    focusLevel: f < 1200 ? 0 : f < 1290 ? 1 : 2,
    checks: f < 1372 ? 0 : checks,
    blink: pulse(f, 16) > 0.5,
  };
  // 그래프: A-03 오른쪽
  const gPos = add(FOCUS_ROUTE_POS, [rb[0] * 4.75, 0.55, rb[2] * 4.75]);
  const gp = prog(f, 1168, 84, (t) => t);
  const gq = prog(f, 1252, 32);
  const gr = prog(f, 1282, 16, easeOut);
  return (
    <group>
      {/* 패치 → 분대장 단말 데이터 */}
      {SOLDIERS.map((_, i) => {
        const o = win(f, 975, 1296, 14);
        if (o <= 0) return null;
        const s = soldierState(f, i);
        const a = patchPoint(s);
        const curve = arc(a, add(small, [0, 1.0, 0]), 1.6);
        return <Particle key={i} p={curve.getPoint(saw(f, 34, i * 9))} color={statusOf(f, i).color} size={0.075} opacity={o} />;
      })}
      <Label
        position={add(soldierState(f, 6).pos, [0, 2.8, 0])}
        lines={[
          { t: "전술 생체 패치", size: 36, weight: 800 },
          { t: "심부체온·심박 · 5분 간격", size: 26, weight: 600, color: C.muted, gap: 4 },
        ]}
        pin
        k={0.0095}
        opacity={win(f, 990, 1140, 12)}
      />
      <CanvasSprite
        w={TABLET.w}
        h={TABLET.h}
        draw={(ctx) => drawTablet(ctx, tState)}
        drawKey={JSON.stringify(tState)}
        position={add(tabletPos, [0, 0, 0])}
        k={lerp(0.0026, 0.0049, m)}
        scale={prog(f, 985, 16, easeOutBack)}
        opacity={win(f, 985, 1588, 10)}
        center={[0.5, 0]}
      />
      <Label
        position={add(small, [0, -0.15, 0])}
        lines={[
          { t: "분대장 단말 · 엣지 AI", size: 36, weight: 800 },
          { t: "네트워크 없이 현장에서 추세 계산", size: 26, weight: 600, color: C.muted, gap: 4 },
        ]}
        center={[0.5, 1]}
        k={0.0095}
        opacity={win(f, 1010, 1150, 12)}
      />
      {/* 추세 그래프 */}
      <CanvasSprite
        w={GRAPH.w}
        h={GRAPH.h}
        draw={(ctx) => drawGraph(ctx, gp, gq, gr)}
        drawKey={`${gp.toFixed(3)}|${gq.toFixed(3)}|${gr.toFixed(3)}`}
        position={gPos}
        k={0.0047}
        center={[0.5, 0]}
        scale={prog(f, 1150, 18, easeOutBack)}
        opacity={win(f, 1150, 1588, 10)}
      />
      {/* A-03 경고 표시 */}
      <Label
        position={add(focusOrShade(f), [0, 2.85, 0])}
        lines={[{ t: f < 1290 ? "A-03 · 주의" : "A-03 · 경고", size: 34, weight: 800, color: f < 1290 ? C.watch : C.warn }]}
        bg={f < 1290 ? C.watchSoft : C.warnSoft}
        pin
        k={0.006}
        opacity={win(f, 1205, 1588, 8)}
      />
    </group>
  );
};

const focusOrShade = (f: number) => soldierState(f, FOCUS).pos;

// ───────── 3단계: 보고 · 환류 ─────────
const DOME_R = 31;

const DOC_R = rightOf(S3A_YAW);
const DOC_HOME = add(SHADE_SPOT, [DOC_R[0] * 2.6, 0.7, DOC_R[2] * 2.6]);
const SERVER_TOP = add(SERVER, [0, 3.2, 0]);
const HQ_TOP = add(HQ, [0, 3.0, 0]);
const MED_TOP = add(MED, [0, 2.8, 0]);
const C1 = arc(add(DOC_HOME, [0, 1.5, 0]), SERVER_TOP, 6);
const C2 = arc(SERVER_TOP, HQ_TOP, 3);
const C3 = arc(SERVER_TOP, MED_TOP, 3);
const LOOP_CURVE = new THREE.CatmullRomCurve3([
  v3(add(RISK_BOARD_POS, [-6.0, 0.3, 0.6])),
  v3([-10, 9.4, -1.2]),
  v3([-13.2, 9.6, 0]),
  v3(add(CORE, [0.9, 0.9, 0])),
]);

/** 카드 크기: 예전 SBAR 문서(900px 폭)와 화면에서 비슷한 높이가 되도록 */
const CARD_K = 0.0022;
const CARD_K_FLY = 0.0042;

const Stage3Layer: React.FC<{ f: number; card: HTMLImageElement | null }> = ({ f, card }) => {
  if (f < 1590 || f >= 2200) return null;
  const docHome = DOC_HOME;
  const reveal = prog(f, 1608, 84, (t) => t);
  const mark = prog(f, 1668, 14, easeOut) * (1 - prog(f, 1724, 10));
  const stamp = prog(f, 1840, 14, easeOut);
  const toServer = prog(f, 1728, 54, easeInOut);
  const split = prog(f, 1786, 52, easeInOut);
  const serverTop = SERVER_TOP;
  const c1 = C1;
  const c2 = C2;
  const c3 = C3;
  const dome = prog(f, 1722, 50, easeOut);
  const domeO = dome * (1 - prog(f, 2170, 25));
  // 위험 지도
  const board = prog(f, 1886, 40, easeOut);
  const boardO = win(f, 1886, 2196, 14);
  const loopP = prog(f, 2062, 46, easeInOut);
  const loopCurve = LOOP_CURVE;
  const docSize = CARD_DOC;
  const cardKey = card ? "img" : "none";
  const docScale = f < 1728 ? prog(f, 1598, 18, easeOutBack) : 1;
  const docPos = f < 1728 ? docHome : (c1.getPoint(toServer).toArray() as [number, number, number]);
  return (
    <group>
      {/* 응급환자 개인카드 (SBAR 포함) */}
      {f < 1790 && (
        <CanvasSprite
          w={docSize.w}
          h={docSize.h}
          draw={(ctx) => drawCard(ctx, card, reveal, mark)}
          drawKey={`${reveal.toFixed(3)}|${mark.toFixed(2)}|${cardKey}`}
          position={docPos}
          k={f < 1728 ? CARD_K : lerp(CARD_K, CARD_K_FLY, toServer)}
          center={[0.5, f < 1728 ? 0 : 0.5]}
          scale={docScale}
          opacity={win(f, 1598, 1790, 8)}
        />
      )}
      {/* 처치 기록 → 문서 입자 */}
      {f >= 1600 && f < 1700 &&
        [0, 1, 2].map((i) => (
          <Particle key={i} p={arc(add(SHADE_SPOT, [0, 1.3, 0]), add(docHome, [0, 1.2, 0]), 0.6).getPoint(saw(f, 24, i * 8))} color={C.accent} size={0.07} />
        ))}
      {/* 경로 선 */}
      <ProgressTube curve={c1} radius={0.07} color={C.accent} progress={prog(f, 1728, 54)} opacity={win(f, 1728, 1900, 12) * 0.7} />
      <ProgressTube curve={c2} radius={0.07} color={C.accent} progress={split} opacity={win(f, 1786, 1900, 12) * 0.8} />
      <ProgressTube curve={c3} radius={0.07} color={C.accent} progress={split} opacity={win(f, 1786, 1900, 12) * 0.8} />
      {f >= 1786 && f < 1846 && (
        <>
          {[c2, c3].map((cv, i) => (
            <CanvasSprite
              key={i}
              w={docSize.w}
              h={docSize.h}
              draw={(ctx) => drawCard(ctx, card, 1, 0)}
              drawKey={`card-full|${cardKey}`}
              position={cv.getPoint(split).toArray() as [number, number, number]}
              k={CARD_K_FLY}
              center={[0.5, 0.5]}
              opacity={1 - prog(f, 1832, 14)}
            />
          ))}
        </>
      )}
      <Glow position={serverTop} size={6} color={C.accent} opacity={win(f, 1770, 1806, 8)} />
      {/* 건물 라벨 */}
      <Label
        position={add(HQ, [0, 3.3, 0])}
        lines={[
          { t: "지통실", size: 44, weight: 800 },
          { t: stamp > 0 ? "✓ 13:16 수신 · 후송·통제 판단" : "후송·통제 판단", size: 28, weight: 700, color: stamp > 0 ? C.ok : C.muted, gap: 4 },
        ]}
        pin
        k={0.018}
        opacity={win(f, 1768, 1896, 12)}
      />
      <Label
        position={add(MED, [0, 3.1, 0])}
        lines={[
          { t: "의무대", size: 44, weight: 800 },
          { t: stamp > 0 ? "✓ 13:16 수신 · 수용 준비" : "수용 준비", size: 28, weight: 700, color: stamp > 0 ? C.ok : C.muted, gap: 4 },
        ]}
        pin
        k={0.018}
        opacity={win(f, 1768, 1896, 12)}
      />
      <Label
        position={add(SERVER, [0, 3.0, 0.6])}
        lines={[{ t: "온프레미스 AI 서버", size: 34, weight: 800 }]}
        pin
        k={0.018}
        opacity={win(f, 1745, 1896, 12)}
      />
      {/* 폐쇄망 돔 */}
      {domeO > 0 && (
        <group position={[0, -0.6, 0]} scale={0.4 + 0.6 * dome}>
          <mesh renderOrder={1}>
            <sphereGeometry args={[DOME_R, 28, 9, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshBasicMaterial color={C.accent} wireframe transparent opacity={0.1 * domeO} toneMapped={false} depthWrite={false} />
          </mesh>
          <mesh renderOrder={0}>
            <sphereGeometry args={[DOME_R, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshBasicMaterial color={C.accentSoft} transparent opacity={0.1 * domeO} side={THREE.BackSide} depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.65, 0]} renderOrder={1}>
            <ringGeometry args={[DOME_R - 0.25, DOME_R + 0.25, 128]} />
            <meshBasicMaterial color={C.accent} transparent opacity={0.6 * domeO} toneMapped={false} depthWrite={false} />
          </mesh>
        </group>
      )}
      <Label
        position={[-21, 3, 3]}
        lines={[{ t: "부대 폐쇄망 안에서만 처리", size: 40, weight: 800, color: C.accentInk }]}
        bg={C.accentSoft}
        k={0.02}
        opacity={win(f, 1770, 1896, 12)}
      />
      {/* 위험 지도 */}
      {boardO > 0 && (
        <group position={add(RISK_BOARD_POS, [0, -2.5 * (1 - board), 0])}>
          <mesh castShadow>
            <boxGeometry args={[11.6, 0.3, 7.6]} />
            <meshStandardMaterial color={C.surface} transparent opacity={boardO} roughness={0.7} />
          </mesh>
          {AREAS.map((area, ri) =>
            HOURS.map((hr, ci) => {
              const key = `${area}|${hr}`;
              const past = PAST_MAP[key] ?? 0;
              const isNew = key === NEW_CELL;
              const x = -3.6 + ci * 2.05;
              const z = -2.2 + ri * 2.2;
              const grow = prog(f, 1928 + ci * 4 + ri * 6, 26, easeOut);
              const add1 = isNew ? prog(f, 1996, 26, easeOutBack) : 0;
              const hPast = past * 0.75 * grow;
              const hNew = 0.75 * add1;
              const count = past + (add1 > 0.5 ? 1 : 0);
              const col = count >= 3 ? C.danger : count === 2 ? C.warn : count === 1 ? C.watch : "#e9dccb";
              return (
                <group key={key} position={[x, 0.15, z]}>
                  <mesh position={[0, 0.02, 0]}>
                    <boxGeometry args={[1.8, 0.04, 1.95]} />
                    <meshStandardMaterial color="#f4ebdf" transparent opacity={boardO} />
                  </mesh>
                  {hPast > 0.01 && (
                    <mesh position={[0, hPast / 2, 0]} castShadow>
                      <boxGeometry args={[1.15, hPast, 1.15]} />
                      <meshStandardMaterial color={col} transparent opacity={boardO} flatShading />
                    </mesh>
                  )}
                  {hNew > 0.01 && (
                    <mesh position={[0, hPast + hNew / 2, 0]} castShadow>
                      <boxGeometry args={[1.2, hNew, 1.2]} />
                      <meshStandardMaterial color={C.danger} emissive={C.danger} emissiveIntensity={0.4 * pulse(f, 18)} transparent opacity={boardO} flatShading />
                    </mesh>
                  )}
                </group>
              );
            }),
          )}
          {HOURS.map((hr, ci) => (
            <Label key={hr} position={[-3.6 + ci * 2.05, 0.2, 4.2]} lines={[{ t: `${hr}시`, size: 34, weight: 800, color: C.muted }]} k={0.011} opacity={boardO} bg="rgba(255,253,249,0)" />
          ))}
          {AREAS.map((a, ri) => (
            <Label key={a} position={[-6.3, 0.25, -2.2 + ri * 2.2]} lines={[{ t: a, size: 32, weight: 800, color: C.ink }]} k={0.011} center={[1, 0.5]} opacity={boardO} />
          ))}
          <Label
            position={[5.9, 0.3, 4.6]}
            lines={[{ t: "누적 경고 건수", size: 28, weight: 700, color: C.muted }]}
            center={[1, 0.5]}
            k={0.011}
            opacity={boardO}
          />
          <Label
            position={[-3.6 + 2 * 2.05, 0.15 + 3 * 0.75 + 0.5, 0]}
            lines={[
              { t: "+1 이번 훈련", size: 34, weight: 800, color: "#fff" },
              { t: "A-03 · B 훈련장 13:15", size: 24, weight: 700, color: "#ffe9df", gap: 2 },
            ]}
            bg={C.danger}
            pin
            k={0.0115}
            scale={prog(f, 2008, 16, easeOutBack)}
            opacity={win(f, 2008, 2196, 10)}
          />
        </group>
      )}
      {/* 환류: 위험 지도 → 1단계 기준 */}
      <ProgressTube curve={loopCurve} radius={0.11} color={C.accent} progress={loopP} opacity={win(f, 2062, 2196, 10) * 0.85} />
      {loopP > 0.05 &&
        [0, 1, 2, 3].map((i) => (
          <Particle key={i} p={loopCurve.getPoint(saw(f, 40, i * 10) * loopP)} color={C.accentInk} size={0.14} opacity={win(f, 2070, 2196, 10)} />
        ))}
      <Label
        position={[-11.6, 9.1, -0.6]}
        lines={[{ t: "1단계 기준 보정 · B 훈련장 13시 가중치 ×1.75", size: 34, weight: 800, color: C.accentInk }]}
        pin
        k={0.0125}
        opacity={win(f, 2096, 2196, 12)}
      />
      <Label
        position={add(routeAt(0.86), [1.5, 2.6, 0])}
        lines={[
          { t: "차기 훈련 지침", size: 28, weight: 700, color: C.accentInk },
          { t: "13~14시 급경사 구간 휴식 추가·시간 조정", size: 36, weight: 800, gap: 4 },
        ]}
        accent={C.accent}
        center={[1, 0]}
        k={0.0165}
        opacity={win(f, 2120, 2196, 12)}
      />
    </group>
  );
};

// ───────── 확장 ─────────
export const RINGS = [
  { r: 28, color: C.accent, a: "1차" },
  { r: 39, color: C.watch, a: "2차" },
  { r: 51, color: C.ok, a: "3차" },
];

const MarketLayer: React.FC<{ f: number }> = ({ f }) => {
  if (f < 2520) return null;
  return (
    <group position={[0, -3.15, 0]}>
      {RINGS.map((ring, i) => {
        const g = prog(f, 2540 + i * 34, 40, easeOut);
        if (g <= 0) return null;
        const sc = 0.5 + 0.5 * g;
        return (
          <group key={i}>
            <mesh rotation-x={-Math.PI / 2} scale={sc} renderOrder={1}>
              <ringGeometry args={[ring.r - 0.45, ring.r + 0.45, 160]} />
              <meshBasicMaterial color={ring.color} transparent opacity={0.85 * g} toneMapped={false} depthWrite={false} />
            </mesh>
            <mesh rotation-x={-Math.PI / 2} scale={sc} renderOrder={0}>
              <ringGeometry args={[i === 0 ? 0 : RINGS[i - 1].r + 0.45, ring.r - 0.45, 160]} />
              <meshBasicMaterial color={ring.color} transparent opacity={0.07 * g} toneMapped={false} depthWrite={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};

// ───────── 전체 ─────────
export const World: React.FC = () => {
  const f = useStoryFrame();
  const card = CARD_IMAGE;
  return (
    <>
      <color attach="background" args={[C.bg]} />
      <fog attach="fog" args={[C.bg, 80, 200]} />
      <CameraRig />
      <Lights />
      <Terrain />
      <Route f={f} />
      <Scenery f={f} />
      <Base f={f} />
      <AICore f={f} />
      <Troops f={f} />
      <ProblemLayer f={f} />
      <Stage1Layer f={f} />
      <Stage2Layer f={f} />
      <Stage3Layer f={f} card={card} />
      <MarketLayer f={f} />
    </>
  );
};
