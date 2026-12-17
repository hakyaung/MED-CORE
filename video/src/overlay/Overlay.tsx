import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { C, CUTS, FONT, S, useStoryFrame } from "../timeline";
import { clamp, easeOut, prog, win } from "../lib/anim";
import { LINES } from "../voice";

const base: React.CSSProperties = { fontFamily: FONT, color: C.ink, letterSpacing: "-0.02em", wordBreak: "keep-all" };

const Mark: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 32 32">
    <circle cx="16" cy="16" r="16" fill={C.accent} />
    <path d="M8 22V10l8 8 8-8v12" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** 장면 제목 블록 (좌상단) */
const Caption: React.FC<{ f: number; a: number; b: number; kicker: string; title: string; chip?: string }> = ({ f, a, b, kicker, title, chip }) => {
  const o = win(f, a, b, 14);
  if (o <= 0) return null;
  const y = (1 - prog(f, a, 18, easeOut)) * 24;
  return (
    <div style={{ position: "absolute", left: 96, top: 84, maxWidth: 1560, opacity: o, transform: `translateY(${y}px)` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
        {chip && (
          <span style={{ padding: "6px 16px", borderRadius: 999, background: C.accent, color: "#fff", fontSize: 24, fontWeight: 800 }}>{chip}</span>
        )}
        <span style={{ color: C.accentInk, fontSize: 28, fontWeight: 800 }}>{kicker}</span>
      </div>
      <div style={{ fontSize: 54, fontWeight: 800, lineHeight: 1.18, whiteSpace: "nowrap", textShadow: "0 2px 18px rgba(250,245,238,0.9)" }}>{title}</div>
    </div>
  );
};

/** 하단 설명 자막 */
const Sub: React.FC<{ f: number; a: number; b: number; children: React.ReactNode }> = ({ f, a, b, children }) => {
  const o = win(f, a, b, 10);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 86, display: "flex", justifyContent: "center", opacity: o }}>
      <div
        style={{
          maxWidth: 1500,
          padding: "18px 34px",
          borderRadius: 22,
          background: "rgba(47,39,33,0.86)",
          color: "#fffaf3",
          fontSize: 34,
          fontWeight: 600,
          lineHeight: 1.4,
          textAlign: "center",
          transform: `translateY(${(1 - prog(f, a, 12, easeOut)) * 12}px)`,
        }}
      >
        {children}
      </div>
    </div>
  );
};

/** 2단계: 실제 착용 모습 (Blender 클로즈업 · MED-CORE/model-assets/med-core-patch-closeup.png) */
const PatchInset: React.FC<{ f: number }> = ({ f }) => {
  const a = 996;
  const b = 1152;
  const o = win(f, a, b, 12);
  if (o <= 0) return null;
  const x = (1 - prog(f, a, 16, easeOut)) * -30;
  return (
    <div
      style={{
        position: "absolute",
        left: 96,
        top: 236,
        width: 440,
        padding: 18,
        borderRadius: 26,
        background: "rgba(255,253,249,0.96)",
        boxShadow: "0 12px 36px rgba(74,52,34,0.22)",
        opacity: o,
        transform: `translateX(${x}px)`,
      }}
    >
      <div style={{ fontSize: 29, fontWeight: 800, lineHeight: 1.2 }}>위팔 뒤쪽(삼두 윗부분) 착용</div>
      <div style={{ fontSize: 22, fontWeight: 600, color: C.muted, marginTop: 6, marginBottom: 12 }}>
        패치 양쪽 슬롯에 스트랩을 끼워 팔에 감고 벨크로로 고정 · 점착식 아님
      </div>
      <Img src={staticFile("patch-closeup.jpg")} style={{ width: 404, height: 269, borderRadius: 16, display: "block" }} />
      <div style={{ fontSize: 19, fontWeight: 600, color: C.dim, marginTop: 10 }}>군복 소매 안 피부에 직접 닿게 착용 · 소매 일부를 잘라 표시</div>
    </div>
  );
};

const STAGES = [
  { n: 1, t: "훈련 전", r: S.s1 },
  { n: 2, t: "훈련 중", r: S.s2 },
  { n: 3, t: "보고·환류", r: S.s3 },
];

const StageBar: React.FC<{ f: number }> = ({ f }) => {
  const o = win(f, S.s1[0], S.s3[1], 14);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", right: 96, top: 92, display: "flex", gap: 10, opacity: o }}>
      {STAGES.map((s, i) => {
        const on = f >= s.r[0] && f < s.r[1];
        const done = f >= s.r[1];
        return (
          <React.Fragment key={s.n}>
            {i > 0 && <div style={{ width: 26, height: 3, background: done || on ? C.accent : C.line, alignSelf: "center", borderRadius: 2 }} />}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 18px",
                borderRadius: 999,
                background: on ? C.ink : done ? C.accentSoft : "rgba(255,253,249,0.85)",
                color: on ? "#fffaf3" : done ? C.accentInk : C.dim,
                fontSize: 24,
                fontWeight: 800,
                boxShadow: "0 4px 18px rgba(74,52,34,0.10)",
              }}
            >
              <span
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  display: "grid",
                  placeItems: "center",
                  background: on ? C.accent : done ? C.accent : C.line,
                  color: "#fff",
                  fontSize: 18,
                }}
              >
                {done ? "✓" : s.n}
              </span>
              {s.t}
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

const DIFFS = [
  { t: "사후 경보가 아닌 사전 예측", d: "3주 전 확정 훈련일정·근무표 피로도·기상을 합쳐 훈련 전에 고위험 인원과 구간을 뽑습니다" },
  { t: "개인 기준선 대비 추세 예측", d: "일률 온도 기준 대신 입대 초기 기준선과 최근 30분 추세로 약 20분 먼저 경고합니다" },
  { t: "폐쇄망 안의 논스톱 의료 흐름", d: "패치 → 현장 처치 안내 → SBAR 정리 → 지통실·의무대 동시 전송, 수기 개입 없이" },
  { t: "데이터 기반 안전 환류", d: "쌓인 경고가 훈련장·시간대 위험 지도가 되어 다음 훈련 지침을 바꿉니다" },
];

const Diffs: React.FC<{ f: number }> = ({ f }) => {
  const o = win(f, S.diff[0], S.diff[1], 14);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", left: 96, right: 96, top: 270, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 28, opacity: o }}>
      {DIFFS.map((d, i) => {
        const a = prog(f, S.diff[0] + 22 + i * 26, 20, easeOut);
        return (
          <div
            key={i}
            style={{
              opacity: a,
              transform: `translateY(${(1 - a) * 30}px)`,
              padding: "34px 40px",
              borderRadius: 28,
              background: "rgba(255,253,249,0.94)",
              boxShadow: "0 10px 40px rgba(74,52,34,0.14)",
              display: "flex",
              gap: 28,
            }}
          >
            <div style={{ fontSize: 64, fontWeight: 800, color: C.accent, lineHeight: 1, minWidth: 84 }}>{String(i + 1).padStart(2, "0")}</div>
            <div>
              <div style={{ fontSize: 40, fontWeight: 800, marginBottom: 12 }}>{d.t}</div>
              <div style={{ fontSize: 28, fontWeight: 500, color: C.muted, lineHeight: 1.5 }}>{d.d}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const MARKETS = [
  { n: "1차", t: "국방·공공", d: "신병훈련소 · 혹서기 행군 · 동절기 GP·GOP 경계근무", c: C.accent },
  { n: "2차", t: "특수직·산업안전", d: "소방관 · 경찰 · 재난 구조대 · 건설·조선·물류 현장 · 극지 연구원", c: C.watch },
  { n: "3차", t: "민간 헬스케어·스포츠", d: "마라톤·대규모 야외 대회 의료 지원 · 폭염 취약 고령 농업인", c: C.ok },
];

const Market: React.FC<{ f: number }> = ({ f }) => {
  const o = win(f, S.market[0], S.market[1] + 10, 14);
  if (o <= 0) return null;
  return (
    <div style={{ position: "absolute", right: 96, top: 300, width: 720, display: "flex", flexDirection: "column", gap: 22, opacity: o }}>
      {MARKETS.map((m, i) => {
        const a = prog(f, 2546 + i * 34, 20, easeOut);
        return (
          <div
            key={i}
            style={{
              opacity: a,
              transform: `translateX(${(1 - a) * 40}px)`,
              display: "flex",
              gap: 24,
              alignItems: "flex-start",
              padding: "26px 32px",
              borderRadius: 24,
              background: "rgba(255,253,249,0.95)",
              boxShadow: "0 10px 36px rgba(74,52,34,0.14)",
              borderLeft: `10px solid ${m.c}`,
            }}
          >
            <div style={{ padding: "6px 14px", borderRadius: 12, background: m.c, color: "#fff", fontSize: 28, fontWeight: 800 }}>{m.n}</div>
            <div>
              <div style={{ fontSize: 38, fontWeight: 800, color: C.ink }}>{m.t}</div>
              <div style={{ marginTop: 8, fontSize: 26, fontWeight: 500, color: C.muted, lineHeight: 1.45 }}>{m.d}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const Title: React.FC<{ f: number }> = ({ f }) => {
  const o = win(f, -20, S.title[1] - 4, 16);
  if (o <= 0) return null;
  const a = prog(f, 8, 26, easeOut);
  const b = prog(f, 26, 26, easeOut);
  return (
    <AbsoluteFill style={{ opacity: o, background: "linear-gradient(90deg, rgba(250,245,238,0.94) 0%, rgba(250,245,238,0.75) 45%, rgba(250,245,238,0) 75%)" }}>
      <div style={{ position: "absolute", left: 120, top: 300 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 22, opacity: a, transform: `translateY(${(1 - a) * 20}px)` }}>
          <Mark size={78} />
          <div style={{ fontSize: 46, fontWeight: 800, letterSpacing: "0.04em" }}>MED-CORE</div>
          <div style={{ fontSize: 28, fontWeight: 600, color: C.dim }}>9조</div>
        </div>
        <div style={{ marginTop: 40, fontSize: 92, fontWeight: 800, lineHeight: 1.1, opacity: b, transform: `translateY(${(1 - b) * 24}px)` }}>
          국방 예방의료·
          <br />
          현장 대응 통합 AI
        </div>
        <div style={{ marginTop: 34, fontSize: 34, color: C.muted, fontWeight: 500, lineHeight: 1.5, maxWidth: 900, opacity: prog(f, 48, 24) }}>
          장병 한 명 한 명에게 맞춤형 AI 에이전트 — 훈련 전 위험 예측부터
          <br />
          지통실·의무대 보고까지, 부대 폐쇄망 안에서 한 흐름으로
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Bridge: React.FC<{ f: number }> = ({ f }) => {
  // 문제 제기 → "앞과 뒤를 붙였다" 3단계 띠
  const o = win(f, 296, S.problem[1] - 2, 12);
  if (o <= 0) return null;
  const items = ["훈련 전 · 사전 예측", "훈련 중 · 추세 경고·응급처치", "종료 후 · SBAR 보고·위험 지도"];
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 96, display: "flex", justifyContent: "center", gap: 18, opacity: o }}>
      {items.map((t, i) => {
        const a = prog(f, 302 + i * 10, 14, easeOut);
        return (
          <React.Fragment key={i}>
            {i > 0 && <div style={{ alignSelf: "center", fontSize: 40, color: C.accent, fontWeight: 800, opacity: a }}>→</div>}
            <div
              style={{
                opacity: a,
                transform: `translateY(${(1 - a) * 16}px)`,
                padding: "20px 30px",
                borderRadius: 20,
                background: i === 1 ? "rgba(255,253,249,0.95)" : C.ink,
                color: i === 1 ? C.ink : "#fffaf3",
                fontSize: 32,
                fontWeight: 800,
                boxShadow: "0 8px 30px rgba(74,52,34,0.18)",
              }}
            >
              <span style={{ color: C.accent, marginRight: 12 }}>{i + 1}</span>
              {t}
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

const Outro: React.FC<{ f: number }> = ({ f }) => {
  const o = prog(f, S.outro[0] - 6, 26, easeOut);
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{ background: `rgba(250,245,238,${0.9 * o})`, justifyContent: "center", alignItems: "center" }}>
      <div style={{ textAlign: "center", opacity: o, transform: `translateY(${(1 - o) * 20}px)` }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 22 }}>
          <Mark size={96} />
          <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: "0.04em" }}>MED-CORE</div>
        </div>
        <div style={{ marginTop: 26, fontSize: 56, fontWeight: 800 }}>국방 예방의료·현장 대응 통합 AI</div>
        <div style={{ marginTop: 34, fontSize: 32, color: C.muted, fontWeight: 500, lineHeight: 1.6, opacity: prog(f, S.outro[0] + 22, 20) }}>
          AI는 추세 추정과 문서 정리를 돕고,
          <br />
          진단·처치·후송 결정은 의무 인력과 지휘관이 합니다.
        </div>
        <div style={{ marginTop: 46, fontSize: 26, color: C.dim, fontWeight: 600, opacity: prog(f, S.outro[0] + 40, 20) }}>
          9조 · 국방 보건의료 AI 기획 · 시연용 가상 데이터 기반 개념 영상
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const Overlay: React.FC = () => {
  const f = useStoryFrame();
  const cut = Math.max(0, ...CUTS.map((c) => clamp(1 - Math.abs(f - c) / 9)));
  const showChrome = f >= S.problem[0] && f < S.outro[0];
  return (
    <AbsoluteFill style={base}>
      {/* 상단 가독성 그라데이션 */}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(250,245,238,0.85) 0%, rgba(250,245,238,0.0) 30%)", opacity: showChrome ? 1 : 0 }} />

      <Title f={f} />

      <Caption f={f} a={S.problem[0] + 6} b={296} kicker="문제" title="기존 체온 경고 패치는 이미 위험해진 뒤에 울립니다" />
      <Caption f={f} a={296} b={S.problem[1]} kicker="MED-CORE" title="그 앞과 뒤를 붙였습니다" />
      <Bridge f={f} />

      <Caption f={f} a={S.s1[0] + 4} b={S.s1[1]} chip="1단계" kicker="훈련·근무 전 · 사전 예방" title="훈련 전에 누가, 언제 위험한지 먼저 계산합니다" />
      <Caption f={f} a={S.s2[0] + 4} b={S.s2[1]} chip="2단계" kicker="훈련·작전 중 · 실시간 예측" title="기준에 닿기 전에 분대장 단말이 먼저 알립니다" />
      <PatchInset f={f} />

      <Caption f={f} a={S.s3[0] + 4} b={1882} chip="3단계" kicker="위기·종료 후 · 다시 받아 적지 않는 논스톱 보고" title="지통실·의무대에 같은 보고가 동시에 도착합니다" />
      <Caption f={f} a={1882} b={S.s3[1]} chip="3단계" kicker="데이터 환류" title="쌓인 경고는 위험 지도가 되어 다음 훈련을 바꿉니다" />

      {/* 하단 자막 = 내레이션 대사 (src/narration.json) */}
      {LINES.filter((l) => l.sub).map((l) => (
        <Sub key={l.id} f={f} a={l.from} b={l.until}>
          {l.text}
          {l.note && <div style={{ fontSize: 24, color: "#e8dccd", marginTop: 6 }}>{l.note}</div>}
        </Sub>
      ))}

      <Caption f={f} a={S.diff[0] + 4} b={S.diff[1]} kicker="차별점" title="기존 체온 경고 패치와 다른 네 가지" />
      <Diffs f={f} />

      <Caption f={f} a={S.market[0] + 4} b={S.market[1] + 6} kicker="확장" title="국방에서 검증하고 극한 환경 작업자로 넓힙니다" />
      <Market f={f} />

      <StageBar f={f} />

      {/* 항상 표시: 브랜드 · 가상 데이터 고지 */}
      {showChrome && (
        <div style={{ position: "absolute", left: 96, bottom: 34, display: "flex", alignItems: "center", gap: 12, fontSize: 22, color: C.dim, fontWeight: 600 }}>
          <Mark size={28} />
          <span style={{ color: C.muted, fontWeight: 800 }}>MED-CORE</span>
          <span>· 시연용 가상 데이터 · 개념 시연 영상</span>
        </div>
      )}

      <Outro f={f} />

      {/* 장면 전환 와이프 */}
      {cut > 0 && <AbsoluteFill style={{ background: C.cream, opacity: cut }} />}
    </AbsoluteFill>
  );
};
