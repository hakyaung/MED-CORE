import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { C, FONT } from "../timeline";

export type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/**
 * 2D 캔버스로 그린 내용을 3D 공간의 스프라이트(항상 카메라를 향함)로 띄웁니다.
 * k: 캔버스 1px 이 차지하는 월드 크기
 */
export const CanvasSprite: React.FC<{
  w: number;
  h: number;
  draw: Draw;
  drawKey: string;
  position: [number, number, number];
  k?: number;
  opacity?: number;
  scale?: number;
  center?: [number, number];
  renderOrder?: number;
}> = ({ w, h, draw, drawKey, position, k = 0.01, opacity = 1, scale = 1, center = [0.5, 0.5], renderOrder = 20 }) => {
  const canvas = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }, [w, h]);
  const tex = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  }, [canvas]);
  useMemo(() => {
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, w, h);
    draw(ctx, w, h);
    tex.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawKey, canvas]);
  useEffect(() => () => tex.dispose(), [tex]);

  if (opacity <= 0.002 || scale <= 0.002) return null;
  return (
    <sprite position={position} scale={[w * k * scale, h * k * scale, 1]} center={center as any} renderOrder={renderOrder}>
      <spriteMaterial map={tex} transparent opacity={opacity} depthTest={false} depthWrite={false} toneMapped={false} />
    </sprite>
  );
};

// ───────── 캔버스 그리기 도우미 ─────────

const measureCanvas = typeof document !== "undefined" ? document.createElement("canvas") : null;

export const font = (size: number, weight = 700) => `${weight} ${size}px ${FONT}`;

export const textWidth = (text: string, size: number, weight = 700) => {
  const ctx = measureCanvas!.getContext("2d")!;
  ctx.font = font(size, weight);
  return ctx.measureText(text).width;
};

export const rr = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};

export type Line = { t: string; size?: number; weight?: number; color?: string; gap?: number };

/** 말풍선형 라벨: 크기를 텍스트에 맞춰 계산 */
export function labelSpec(
  lines: Line[],
  opts: { bg?: string; border?: string; accent?: string; pad?: number; radius?: number; minW?: number; pin?: boolean } = {},
) {
  const pad = opts.pad ?? 30;
  const sized = lines.map((l) => ({ size: 40, weight: 700, color: C.ink, gap: 10, ...l }));
  const accentW = opts.accent ? 14 : 0;
  const textW = Math.max(...sized.map((l) => textWidth(l.t, l.size!, l.weight)));
  const w = Math.ceil(Math.max(opts.minW ?? 0, textW + pad * 2 + accentW)) + 8;
  const textH = sized.reduce((a, l, i) => a + l.size! * 1.32 + (i ? l.gap! : 0), 0);
  const pinH = opts.pin ? 46 : 0;
  const h = Math.ceil(textH + pad * 1.6) + 8 + pinH;
  const draw: Draw = (ctx) => {
    const bw = w - 8;
    const bh = h - 8 - pinH;
    ctx.save();
    ctx.shadowColor = "rgba(74,52,34,0.18)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = opts.bg ?? C.surface;
    rr(ctx, 4, 2, bw, bh, opts.radius ?? 22);
    ctx.fill();
    ctx.restore();
    if (opts.border) {
      ctx.strokeStyle = opts.border;
      ctx.lineWidth = 3;
      rr(ctx, 4, 2, bw, bh, opts.radius ?? 22);
      ctx.stroke();
    }
    if (opts.accent) {
      ctx.fillStyle = opts.accent;
      rr(ctx, 4, 2, accentW + 8, bh, opts.radius ?? 22);
      ctx.fill();
      ctx.fillStyle = opts.bg ?? C.surface;
      ctx.fillRect(4 + accentW, 2, 10, bh);
    }
    if (opts.pin) {
      ctx.fillStyle = opts.bg ?? C.surface;
      ctx.beginPath();
      ctx.moveTo(w / 2 - 16, bh);
      ctx.lineTo(w / 2, bh + pinH - 6);
      ctx.lineTo(w / 2 + 16, bh);
      ctx.closePath();
      ctx.fill();
    }
    let y = 2 + pad * 0.8;
    sized.forEach((l, i) => {
      if (i) y += l.gap!;
      ctx.font = font(l.size!, l.weight);
      ctx.fillStyle = l.color!;
      ctx.textBaseline = "top";
      ctx.fillText(l.t, 4 + pad + accentW, y + l.size! * 0.08);
      y += l.size! * 1.32;
    });
  };
  return { w, h, draw, key: JSON.stringify([lines, opts]) };
}

/** 텍스트 라벨 스프라이트 */
export const Label: React.FC<{
  lines: Line[];
  position: [number, number, number];
  k?: number;
  opacity?: number;
  scale?: number;
  bg?: string;
  border?: string;
  accent?: string;
  pin?: boolean;
  minW?: number;
  center?: [number, number];
  renderOrder?: number;
}> = ({ lines, position, k = 0.01, opacity = 1, scale = 1, bg, border, accent, pin, minW, center, renderOrder }) => {
  const spec = useMemo(
    () => labelSpec(lines, { bg, border, accent, pin, minW }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(lines), bg, border, accent, pin, minW],
  );
  return (
    <CanvasSprite
      w={spec.w}
      h={spec.h}
      draw={spec.draw}
      drawKey={spec.key}
      position={position}
      k={k}
      opacity={opacity}
      scale={scale}
      center={center ?? (pin ? [0.5, 0] : [0.5, 0.5])}
      renderOrder={renderOrder}
    />
  );
};

/** 부드러운 원형 빛 텍스처 */
let glowTex: THREE.CanvasTexture | null = null;
export function getGlowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

export const Glow: React.FC<{ position: [number, number, number]; size: number; color: string; opacity?: number }> = ({
  position,
  size,
  color,
  opacity = 1,
}) => {
  if (opacity <= 0.002) return null;
  return (
    <sprite position={position} scale={[size, size, 1]} renderOrder={5}>
      <spriteMaterial
        map={getGlowTexture()}
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </sprite>
  );
};
