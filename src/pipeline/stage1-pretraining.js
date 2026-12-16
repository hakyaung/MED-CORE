// 1단계 · 훈련·근무 전 (사전 예방·기준선 설정)
// 입력: 입대 초기 생체 기준선, 과거 위험 이력, 3주 전 확정 훈련계획, 기상 예보, 야간·새벽 근무표, 지난 위험 지도
// 출력: 개인별 경고 기준(누적 피로자는 하향), 훈련 전 고위험 인원·위험 시간대
// 근무표는 피로도 가중치를 계산하는 입력으로만 씁니다. 근무를 편성하거나 바꾸지 않습니다.

import { round1, wbgtAt } from "./shared.js";

export const BASE_CORE_LIMIT = 38.5; // 시연용 예시 기준(°C). 실제 기준은 의무 인력이 정합니다.

export function fatigueScore({ duty, history }) {
  const score = duty.nightShifts * 8 + duty.consecutiveDawn * 10 + duty.hardDays * 6 + history.heatEvents * 15;
  return Math.min(100, score);
}

export const fatigueLevel = score => (score >= 50 ? 2 : score >= 25 ? 1 : 0);

export function personalLimits(soldier) {
  const fatigue = fatigueScore(soldier);
  const level = fatigueLevel(fatigue);
  return {
    id: soldier.id,
    baseline: soldier.baseline,
    duty: soldier.duty,
    history: soldier.history,
    fatigue,
    level,
    coreLimit: round1(BASE_CORE_LIMIT - 0.2 * level),
    hrLimit: soldier.baseline.restingHr + 105 - 5 * level,
  };
}

// 지난 위험 지도의 건수를 훈련장·시각별 가중치로 바꿉니다(3단계 → 1단계 환류).
export function riskWeights(riskMap) {
  const weights = {};
  for (const { area, hour, count } of riskMap) weights[`${area}|${hour}`] = 1 + 0.25 * count;
  return weights;
}

export function hoursOf(plan, seg) {
  const first = Math.floor((plan.startMinute + seg.from) / 60);
  const last = Math.floor((plan.startMinute + seg.to - 1) / 60);
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

export function riskWindows(plan, forecast, weights) {
  return plan.segments
    .filter(seg => seg.intensity > 0)
    .map(seg => {
      const hours = hoursOf(plan, seg);
      const wbgt = Math.max(...hours.map(h => wbgtAt(forecast, h)));
      const weight = Math.max(...hours.map(h => weights[`${plan.area}|${h}`] || 1));
      const score = round1(seg.intensity * Math.max(0, wbgt - 26) * weight);
      return { ...seg, hours, wbgt, weight, score, level: score >= 5 ? "높음" : score >= 2 ? "보통" : "낮음" };
    });
}

export function personalRisk(limits, plan, windows) {
  const peak = Math.max(...windows.map(w => w.wbgt));
  const weight = Math.max(...windows.map(w => w.weight));
  const load = (plan.ruckKg >= 25 ? 8 : 0) + Math.max(0, peak - 28) * 5 + (weight - 1) * 16;
  const score = Math.round(limits.fatigue * 0.6 + load);
  return { score, label: score >= 65 ? "높음" : score >= 45 ? "보통" : "낮음" };
}

export function prepareTraining({ soldiers, plan, forecast, riskMap }) {
  const windows = riskWindows(plan, forecast, riskWeights(riskMap));
  const people = soldiers
    .map(s => {
      const limits = personalLimits(s);
      return { ...limits, risk: personalRisk(limits, plan, windows) };
    })
    .sort((a, b) => b.risk.score - a.risk.score);
  return {
    people,
    windows,
    highRisk: people.filter(p => p.risk.label === "높음").map(p => p.id),
    riskyWindows: windows.filter(w => w.level === "높음"),
  };
}
