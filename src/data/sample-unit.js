import { segmentAt, wbgtAt } from "../pipeline/shared.js";

// 시연용 가상 데이터입니다. 실제 장병·부대·생체 정보가 아니며, 모든 값은 설명을 위해 만든 예시입니다.

export const trainingPlan = {
  title: "혹서기 주간 행군 20km",
  confirmed: "훈련 3주 전 확정",
  date: "2026-07-21", // 시연용 가상 훈련일
  reporter: "1소대장 단말",
  area: "B 훈련장",
  ruckKg: 25,
  startMinute: 9 * 60,
  // from·to는 출발 후 경과 분
  segments: [
    { from: 0, to: 90, name: "평지 구간", intensity: 0.6 },
    { from: 90, to: 120, name: "휴식", intensity: 0 },
    { from: 120, to: 210, name: "완만한 오르막", intensity: 0.7 },
    { from: 210, to: 240, name: "휴식·식사", intensity: 0 },
    { from: 240, to: 330, name: "급경사 오르막", intensity: 1 },
    { from: 330, to: 360, name: "내리막·복귀", intensity: 0.5 },
  ],
};

// 기상 예보를 바탕으로 한 시간대별 WBGT 추정값(°C)
export const forecast = [
  { hour: 9, wbgt: 24.5 },
  { hour: 10, wbgt: 26 },
  { hour: 11, wbgt: 27.5 },
  { hour: 12, wbgt: 29 },
  { hour: 13, wbgt: 30.5 },
  { hour: 14, wbgt: 31 },
  { hour: 15, wbgt: 30 },
];

// profile: 보고 문서 인적 사항(가상) · baseline: 입대 초기 생체 기준선 · history: 과거 위험 이력 · duty: 최근 7일 근무표 요약
// susceptibility는 아래 모의 센서값을 만드는 데만 쓰며 파이프라인은 이 값을 보지 않습니다.
export const soldiers = [
  { id: "A-01", profile: { name: "박준서", rank: "이병", age: 21, sex: "남", unit: "1소대 1분대" }, baseline: { core: 37.0, restingHr: 62 }, history: { heatEvents: 0 }, duty: { nightShifts: 1, consecutiveDawn: 0, hardDays: 2 }, susceptibility: 0.86 },
  { id: "A-02", profile: { name: "이민재", rank: "일병", age: 22, sex: "남", unit: "1소대 1분대" }, baseline: { core: 36.9, restingHr: 66 }, history: { heatEvents: 0 }, duty: { nightShifts: 2, consecutiveDawn: 0, hardDays: 3 }, susceptibility: 0.94 },
  { id: "A-03", profile: { name: "김도현", rank: "상병", age: 21, sex: "남", unit: "1소대 1분대" }, baseline: { core: 37.1, restingHr: 70 }, history: { heatEvents: 1 }, duty: { nightShifts: 3, consecutiveDawn: 2, hardDays: 3 }, susceptibility: 1.22 },
  { id: "A-04", profile: { name: "최유진", rank: "일병", age: 20, sex: "여", unit: "1소대 1분대" }, baseline: { core: 36.8, restingHr: 58 }, history: { heatEvents: 0 }, duty: { nightShifts: 0, consecutiveDawn: 0, hardDays: 2 }, susceptibility: 0.82 },
  { id: "A-05", profile: { name: "정우진", rank: "상병", age: 23, sex: "남", unit: "1소대 2분대" }, baseline: { core: 37.0, restingHr: 64 }, history: { heatEvents: 0 }, duty: { nightShifts: 1, consecutiveDawn: 1, hardDays: 2 }, susceptibility: 0.92 },
  { id: "A-06", profile: { name: "한서준", rank: "일병", age: 21, sex: "남", unit: "1소대 2분대" }, baseline: { core: 37.0, restingHr: 68 }, history: { heatEvents: 0 }, duty: { nightShifts: 2, consecutiveDawn: 1, hardDays: 2 }, susceptibility: 1.06 },
  { id: "A-07", profile: { name: "윤서연", rank: "상병", age: 22, sex: "여", unit: "1소대 2분대" }, baseline: { core: 36.9, restingHr: 60 }, history: { heatEvents: 0 }, duty: { nightShifts: 0, consecutiveDawn: 0, hardDays: 1 }, susceptibility: 0.8 },
  { id: "A-08", profile: { name: "강민호", rank: "이병", age: 20, sex: "남", unit: "1소대 2분대" }, baseline: { core: 37.0, restingHr: 65 }, history: { heatEvents: 1 }, duty: { nightShifts: 1, consecutiveDawn: 0, hardDays: 2 }, susceptibility: 0.95 },
];

// 지난 훈련에서 쌓인 위험 지도(훈련장 × 시각별 경고 건수)
export const pastRiskMap = [
  { area: "A 훈련장", hour: 11, count: 1 },
  { area: "B 훈련장", hour: 13, count: 2 },
  { area: "B 훈련장", hour: 14, count: 1 },
  { area: "C 사격장", hour: 14, count: 1 },
];

export const areas = ["A 훈련장", "B 훈련장", "C 사격장"];

// 패치가 5분마다 보낸다고 가정한 모의 심부체온·심박 값
export function sensorStream(soldier, plan = trainingPlan, weather = forecast) {
  const out = [];
  const { core: base, restingHr } = soldier.baseline;
  let core = base;
  for (let minute = 0, i = 0; minute <= 360; minute += 5, i++) {
    const seg = segmentAt(plan, minute);
    const hour = Math.floor((plan.startMinute + minute) / 60);
    const wbgt = wbgtAt(weather, hour);
    if (minute > 0) {
      const gain = 0.083 * seg.intensity * (1 + 0.1 * (wbgt - 25)) * soldier.susceptibility;
      const cool = (seg.intensity === 0 ? 0.22 : 0.1) * (core - base);
      core += gain - cool;
    }
    const wobble = 0.025 * Math.sin(i * 1.7 + base * 10);
    const hr = restingHr + 68 * seg.intensity * soldier.susceptibility + 22 * (core - base) + 3 * Math.sin(i * 0.9 + restingHr);
    out.push({ minute, core: round(core + wobble, 2), hr: Math.round(hr) });
  }
  return out;
}

const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
