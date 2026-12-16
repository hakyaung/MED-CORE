// 사이트(MED-CORE)의 시연용 가상 데이터와 같은 값. 실제 장병 정보가 아닙니다.
import { C } from "./timeline";

export type Risk = "낮음" | "보통" | "높음";

export const SOLDIERS: { id: string; risk: Risk; fatigue: number; coreLimit: number }[] = [
  { id: "A-01", risk: "낮음", fatigue: 20, coreLimit: 38.5 },
  { id: "A-02", risk: "보통", fatigue: 34, coreLimit: 38.3 },
  { id: "A-03", risk: "높음", fatigue: 77, coreLimit: 38.1 },
  { id: "A-04", risk: "낮음", fatigue: 12, coreLimit: 38.5 },
  { id: "A-05", risk: "보통", fatigue: 30, coreLimit: 38.3 },
  { id: "A-06", risk: "보통", fatigue: 38, coreLimit: 38.3 },
  { id: "A-07", risk: "낮음", fatigue: 6, coreLimit: 38.5 },
  { id: "A-08", risk: "보통", fatigue: 35, coreLimit: 38.3 },
];

export const FOCUS = 2; // A-03

export const riskColor = (r: Risk) => (r === "높음" ? C.warn : r === "보통" ? C.watch : C.ok);
export const riskSoft = (r: Risk) => (r === "높음" ? C.warnSoft : r === "보통" ? C.watchSoft : C.okSoft);

// A-03 최근 30분 심부체온 (5분 간격) — 사이트의 2단계 재생 시각 13:15 기준
export const TREND = [
  { t: "12:45", v: 37.65 },
  { t: "12:50", v: 37.7 },
  { t: "12:55", v: 37.76 },
  { t: "13:00", v: 37.8 },
  { t: "13:05", v: 37.86 },
  { t: "13:10", v: 37.9 },
];
export const NOW = { t: "13:15", v: 37.95 };
export const LIMIT = 38.1;
export const GENERAL_LIMIT = 38.5;

export const FIRST_AID = [
  "즉시 행군 중지, 그늘로 이동",
  "군장·장구 풀기",
  "의식·호흡 확인",
  "물·아이스팩으로 냉각 시작",
  "의무병 호출",
];

export const SBAR = [
  {
    k: "S",
    name: "상황",
    text: ["13:15 B 훈련장 급경사 오르막", "A-03 심부체온 37.95°C, 상승 추세", "약 20분 뒤 개인 기준 38.1°C 도달 예상"],
  },
  {
    k: "B",
    name: "배경",
    text: ["혹서기 행군 20km · 군장 25kg · WBGT 30.5°C", "피로도 77 (연속 새벽근무 2회)", "과거 온열 위험 1건 · 경고 기준 하향"],
  },
  {
    k: "A",
    name: "평가",
    text: ["개인 기준선 대비 상승 추세 +0.3°C/30분", "추세 추정이며 진단이 아님"],
  },
  {
    k: "R",
    name: "요청",
    text: ["현장 조치: 행군 중지·그늘 이동, 군장 해제, 냉각", "의무대 수용 준비 · 지통실 후송 검토"],
  },
];

// 위험 지도 (훈련장 × 시각, 누적 경고 건수)
export const AREAS = ["A 훈련장", "B 훈련장", "C 사격장"];
export const HOURS = [11, 12, 13, 14, 15];
export const PAST_MAP: Record<string, number> = { "A 훈련장|11": 1, "B 훈련장|13": 2, "B 훈련장|14": 1, "C 사격장|14": 1 };
export const NEW_CELL = "B 훈련장|13";
