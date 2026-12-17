// 3D 공간에 띄우는 화면(단말·그래프·SBAR 문서)을 2D 캔버스로 그립니다.
import { C } from "../timeline";
import { FIRST_AID, GENERAL_LIMIT, LIMIT, NOW, SBAR, SOLDIERS, TREND } from "../data";
import { font, rr } from "./CanvasSprite";
import { clamp } from "../lib/anim";

const card = (ctx: CanvasRenderingContext2D, w: number, h: number, r = 28) => {
  ctx.save();
  ctx.shadowColor = "rgba(74,52,34,0.22)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = C.surface;
  rr(ctx, 10, 8, w - 20, h - 22, r);
  ctx.fill();
  ctx.restore();
};

const text = (ctx: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, weight: number, color: string, align: CanvasTextAlign = "left") => {
  ctx.font = font(size, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(t, x, y);
  ctx.textAlign = "left";
};

const pill = (ctx: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, fg: string, bg: string) => {
  ctx.font = font(size, 800);
  const w = ctx.measureText(t).width + size * 1.1;
  ctx.fillStyle = bg;
  rr(ctx, x, y - size * 1.05, w, size * 1.5, size * 0.75);
  ctx.fill();
  text(ctx, t, x + size * 0.55, y, size, 800, fg);
  return w;
};

// ───────── 심부체온 추세 그래프 ─────────
export const GRAPH = { w: 1000, h: 640 };

export function drawGraph(ctx: CanvasRenderingContext2D, p: number, q: number, r: number) {
  const { w, h } = GRAPH;
  card(ctx, w, h);
  text(ctx, "A-03 심부체온 추세", 52, 78, 40, 800, C.ink);
  text(ctx, "최근 30분 · 개인 기준선 대비 · 엣지 AI 계산", 52, 120, 25, 600, C.muted);

  const x0 = 96, x1 = 930, y0 = 168, y1 = 560;
  const tMin = 0, tMax = 55; // 12:45 → 13:40
  const vMin = 37.5, vMax = 38.62;
  const X = (m: number) => x0 + ((m - tMin) / (tMax - tMin)) * (x1 - x0);
  const Y = (v: number) => y1 - ((v - vMin) / (vMax - vMin)) * (y1 - y0);

  // 축
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 2;
  for (const v of [37.6, 37.8, 38.0, 38.2, 38.4]) {
    ctx.beginPath();
    ctx.moveTo(x0, Y(v));
    ctx.lineTo(x1, Y(v));
    ctx.stroke();
    text(ctx, v.toFixed(1), x0 - 14, Y(v) + 8, 21, 600, C.dim, "right");
  }
  [["12:45", 0], ["13:00", 15], ["13:15", 30], ["13:30", 45]].forEach(([t, m]) => text(ctx, t as string, X(m as number), y1 + 40, 22, 600, C.dim, "center"));

  // 일률 기준 38.5
  ctx.setLineDash([10, 10]);
  ctx.strokeStyle = C.dim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, Y(GENERAL_LIMIT));
  ctx.lineTo(x1, Y(GENERAL_LIMIT));
  ctx.stroke();
  text(ctx, `일률 기준 ${GENERAL_LIMIT}°C`, x1 - 6, Y(GENERAL_LIMIT) - 12, 22, 700, C.dim, "right");
  // 개인 기준 38.1
  ctx.strokeStyle = C.danger;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x0, Y(LIMIT));
  ctx.lineTo(x1, Y(LIMIT));
  ctx.stroke();
  ctx.setLineDash([]);
  text(ctx, `A-03 개인 기준 ${LIMIT}°C (피로 누적으로 하향)`, x0 + 8, Y(LIMIT) - 14, 23, 800, C.danger);

  // 측정값
  const pts = [...TREND, NOW].map((d, i) => ({ m: i * 5, v: d.v }));
  const n = p * pts.length;
  const shown = pts.filter((_, i) => i < n);
  if (shown.length) {
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    shown.forEach((pt, i) => (i ? ctx.lineTo(X(pt.m), Y(pt.v)) : ctx.moveTo(X(pt.m), Y(pt.v))));
    ctx.stroke();
    shown.forEach((pt, i) => {
      const a = clamp(n - i);
      ctx.fillStyle = C.surface;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(X(pt.m), Y(pt.v), 9 * a, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }

  // 추세 연장선 → 13:35 에 38.1 도달
  if (q > 0) {
    const last = pts[pts.length - 1];
    const hitM = 50;
    const m = last.m + (hitM - last.m) * q;
    const v = last.v + ((LIMIT - last.v) * (m - last.m)) / (hitM - last.m);
    ctx.setLineDash([14, 10]);
    ctx.strokeStyle = C.accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(X(last.m), Y(last.v));
    ctx.lineTo(X(m), Y(v));
    ctx.stroke();
    ctx.setLineDash([]);
    // 지금 표시
    ctx.fillStyle = C.accentInk;
    ctx.beginPath();
    ctx.arc(X(last.m), Y(last.v), 11, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, "지금 13:15", X(last.m), Y(last.v) + 44, 22, 800, C.accentInk, "center");
  }
  if (r > 0) {
    const cx = X(50), cy = Y(LIMIT);
    ctx.globalAlpha = r;
    ctx.fillStyle = C.danger;
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.danger;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 14 + 16 * r, 0, Math.PI * 2);
    ctx.stroke();
    // 말풍선
    const bw = 330, bh = 96, bx = cx - bw + 40, by = cy - bh - 150;
    ctx.fillStyle = C.danger;
    rr(ctx, bx, by, bw, bh, 18);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 20, by + bh);
    ctx.lineTo(cx, cy - 22);
    ctx.lineTo(cx + 4, by + bh);
    ctx.fill();
    text(ctx, "약 20분 뒤 도달 예상", bx + 24, by + 44, 30, 800, "#fff");
    text(ctx, "13:35 · 기준 닿기 전 선제 경고", bx + 24, by + 80, 22, 600, "#ffe9df");
    ctx.globalAlpha = 1;
  }
}

// ───────── 분대장 단말 ─────────
export const TABLET = { w: 880, h: 620 };

export type TabletState = { mode: "list" | "alert"; focusLevel: 0 | 1 | 2; checks: number; blink: boolean };

const LEVEL = [
  { t: "정상", fg: C.ok, bg: C.okSoft },
  { t: "주의", fg: C.watch, bg: C.watchSoft },
  { t: "경고", fg: C.warn, bg: C.warnSoft },
];

export function drawTablet(ctx: CanvasRenderingContext2D, s: TabletState) {
  const { w, h } = TABLET;
  // 단말 외곽
  ctx.save();
  ctx.shadowColor = "rgba(40,28,18,0.35)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = "#2f2721";
  rr(ctx, 12, 8, w - 24, h - 26, 44);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = C.surface;
  rr(ctx, 40, 36, w - 80, h - 82, 24);
  ctx.fill();

  // 헤더
  text(ctx, "분대장 단말 · 1소대 8명", 74, 96, 32, 800, C.ink);
  const cw = pill(ctx, "엣지 AI", w - 290, 94, 22, C.accentInk, C.accentSoft);
  text(ctx, "13:15", w - 290 + cw + 20, 94, 26, 800, C.muted);
  ctx.fillStyle = C.line;
  ctx.fillRect(74, 120, w - 148, 3);

  if (s.mode === "list") {
    SOLDIERS.forEach((sd, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 74 + col * 372;
      const y = 186 + row * 92;
      const lv = sd.id === "A-03" ? LEVEL[s.focusLevel] : sd.id === "A-06" ? LEVEL[s.focusLevel > 0 ? 1 : 0] : LEVEL[0];
      ctx.fillStyle = sd.id === "A-03" && s.focusLevel > 0 ? lv.bg : "#f7f0e6";
      rr(ctx, x, y - 50, 340, 74, 16);
      ctx.fill();
      text(ctx, sd.id, x + 22, y - 2, 30, 800, C.ink);
      pill(ctx, lv.t, x + 210, y - 4, 24, lv.fg, sd.id === "A-03" && s.focusLevel > 0 ? C.surface : lv.bg);
    });
    return;
  }

  // 경고 화면
  ctx.fillStyle = s.blink ? C.warn : "#cf6a3c";
  rr(ctx, 74, 146, w - 148, 122, 18);
  ctx.fill();
  text(ctx, "경고 · A-03", 104, 200, 40, 800, "#fff");
  text(ctx, "약 20분 뒤 개인 기준(38.1°C) 도달 예상", 104, 246, 26, 700, "#fff3ec");

  text(ctx, "응급처치 안내", 74, 318, 26, 800, C.muted);
  FIRST_AID.forEach((a, i) => {
    const y = 364 + i * 44;
    const done = i < s.checks;
    ctx.strokeStyle = done ? C.ok : C.dim;
    ctx.lineWidth = 3;
    ctx.fillStyle = done ? C.ok : C.surface;
    rr(ctx, 78, y - 26, 30, 30, 8);
    ctx.fill();
    ctx.stroke();
    if (done) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(85, y - 11);
      ctx.lineTo(92, y - 3);
      ctx.lineTo(103, y - 19);
      ctx.stroke();
    }
    text(ctx, a, 126, y, 26, done ? 700 : 600, done ? C.ink : C.muted);
  });
}

// ───────── 응급환자 개인카드 ─────────
// MED-CORE/docs/응급환자개인카드_MC-20260721-A03-1315.pdf 1쪽을 그대로 이미지로 쓴 것(public/emergency-card.png).
export const CARD_DOC = { w: 1272, h: 1794 };
const CARD_PAGE = { x: 16, y: 12, w: 1240, h: 1754 };
/** 카드 안 SBAR 칸 위치 (페이지 대비 비율) */
const CARD_SBAR = { x0: 0.19, y0: 0.292, x1: 0.93, y1: 0.441 };

/**
 * reveal 0→1: 위에서부터 카드가 채워짐 · mark 0→1: SBAR 칸 강조
 */
export function drawCard(ctx: CanvasRenderingContext2D, img: CanvasImageSource | null, reveal: number, mark: number) {
  const { x, y, w, h } = CARD_PAGE;
  ctx.save();
  ctx.shadowColor = "rgba(74,52,34,0.28)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  if (!img) return;
  const r = clamp(reveal);
  const edge = y + h * r;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, edge - y);
  ctx.clip();
  ctx.drawImage(img, x, y, w, h);
  ctx.restore();
  if (r > 0 && r < 1) {
    // 아직 채워지지 않은 칸: 옅은 줄
    ctx.fillStyle = "#efe7dc";
    for (let yy = edge + 40; yy < y + h - 60; yy += 70) ctx.fillRect(x + 90, yy, w - 180 - ((yy * 7) % 260), 16);
    ctx.fillStyle = C.accent;
    ctx.fillRect(x + 60, edge - 5, w - 120, 10);
  }
  if (mark > 0) {
    const bx = x + w * CARD_SBAR.x0;
    const by = y + h * CARD_SBAR.y0;
    const bw = w * (CARD_SBAR.x1 - CARD_SBAR.x0);
    const bh = h * (CARD_SBAR.y1 - CARD_SBAR.y0);
    ctx.save();
    ctx.globalAlpha = mark;
    ctx.fillStyle = "rgba(226,128,77,0.10)";
    rr(ctx, bx, by, bw, bh, 18);
    ctx.fill();
    ctx.strokeStyle = C.accent;
    ctx.lineWidth = 9;
    rr(ctx, bx, by, bw, bh, 18);
    ctx.stroke();
    pill(ctx, "SBAR 자동 정리", bx + bw - 330, by - 14, 40, "#fff", C.accent);
    ctx.restore();
  }
}

// ───────── SBAR 보고서 (이전 버전, 지금은 응급환자 개인카드를 씀) ─────────
export const SBAR_DOC = { w: 900, h: 1000 };
const SBAR_COLORS = [C.accent, C.watch, C.ok, C.warn];

export function drawSbar(ctx: CanvasRenderingContext2D, reveal: number, stamp: number) {
  const { w, h } = SBAR_DOC;
  card(ctx, w, h, 30);
  text(ctx, "SBAR 보고 · 자동 정리", 54, 86, 42, 800, C.ink);
  text(ctx, "A-03 · B 훈련장 · 13:16 · 지통실 / 의무대 동시 전송", 54, 130, 24, 600, C.muted);
  ctx.fillStyle = C.line;
  ctx.fillRect(54, 156, w - 108, 3);
  let y = 186;
  SBAR.forEach((sec, i) => {
    const a = clamp(reveal - i);
    const hSec = 36 + sec.text.length * 40 + 30;
    if (a > 0) {
      ctx.globalAlpha = a;
      const dx = (1 - a) * 40;
      ctx.fillStyle = SBAR_COLORS[i];
      rr(ctx, 54 + dx, y, 74, 74, 18);
      ctx.fill();
      text(ctx, sec.k, 91 + dx, y + 52, 42, 800, "#fff", "center");
      text(ctx, sec.name, 150 + dx, y + 34, 28, 800, SBAR_COLORS[i]);
      sec.text.forEach((t, j) => text(ctx, t, 150 + dx, y + 76 + j * 40, 26, 600, C.ink));
      ctx.globalAlpha = 1;
    }
    y += hSec;
  });
  text(ctx, "AI가 정리한 초안 · 진단·후송 결정은 의무 인력과 지휘관", 54, h - 46, 22, 600, C.dim);
  if (stamp > 0) {
    ctx.save();
    ctx.globalAlpha = stamp;
    ctx.translate(w - 170, 96);
    ctx.rotate(-0.14);
    ctx.strokeStyle = C.ok;
    ctx.lineWidth = 5;
    rr(ctx, -110, -40, 220, 80, 14);
    ctx.stroke();
    text(ctx, "전송 완료", 0, 14, 34, 800, C.ok, "center");
    ctx.restore();
  }
}
