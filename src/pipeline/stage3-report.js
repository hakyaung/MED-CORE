// 3단계 · 위기·종료 후 (논스톱 보고·데이터 환류)
// 입력: 패치 생체 추세, 현장 처치 내역, 발생 위치·시각·훈련 종류
// 출력: SBAR 정형 보고(지통실·의무대 동시 전송), 훈련장·시각별 위험 지도, 차기 훈련 지침

import { clock, hourAt, round1, segmentAt, wbgtAt } from "./shared.js";

export const RECIPIENTS = [
  { to: "지통실", purpose: "후송·통제 판단" },
  { to: "의무대", purpose: "수용 준비" },
];

export function buildSbar({ event, person, plan, forecast, actions = [] }) {
  const seg = segmentAt(plan, event.minute);
  const wbgt = wbgtAt(forecast, hourAt(plan, event.minute));
  const time = clock(plan, event.minute);
  const rise = round1(event.slope * 30);
  const when = event.minutes === 0 ? `개인 기준 ${event.limit}°C 도달` : `약 ${event.minutes}분 뒤 개인 기준 ${event.limit}°C 도달 예상`;
  const lowered = person.level > 0 ? `누적 피로로 개인 기준을 ${person.coreLimit}°C로 낮춰 둔 인원` : `개인 기준 ${person.coreLimit}°C`;
  const profile = person.profile || {};
  const name = profile.name && profile.rank ? `${profile.name}(${profile.rank})` : "시연용 인원";
  return {
    id: event.id,
    time,
    S: `${name}, ${time} ${seg.name}에서 심부체온 ${event.core}°C, ${when}. 단계: ${event.level}.`,
    B: `${plan.title} · ${plan.area} · 군장 ${plan.ruckKg}kg · WBGT 약 ${wbgt}°C. 입대 초기 기준선 ${person.baseline.core}°C, 최근 7일 야간 근무 ${person.duty.nightShifts}회·연속 새벽 근무 ${person.duty.consecutiveDawn}회, 과거 온열 위험 ${person.history.heatEvents}회. ${lowered}.`,
    A: `최근 30분 상승 약 ${rise}°C, 심박 ${event.hr}회/분. AI 추세 추정이며 진단이 아님. 의무 인력 확인 필요.`,
    R: `현장 조치: ${actions.length ? actions.join(", ") : "기록 대기"}. 요청: 의무대 수용 준비, 지통실 후송 수단·경로 검토.`,
  };
}

// 같은 시각에 두 곳으로 보내는 모의 전송 기록. 실제 통신은 하지 않습니다.
export function dispatch(sbar) {
  return RECIPIENTS.map(r => ({ ...r, at: sbar.time, id: sbar.id }));
}

export function updateRiskMap(riskMap, events, plan) {
  const map = riskMap.map(cell => ({ ...cell, added: 0 }));
  for (const e of events) {
    const hour = hourAt(plan, e.minute);
    const cell = map.find(c => c.area === plan.area && c.hour === hour);
    if (cell) {
      cell.count += 1;
      cell.added += 1;
    } else {
      map.push({ area: plan.area, hour, count: 1, added: 1 });
    }
  }
  return map;
}

export function nextGuidance(riskMap) {
  return riskMap
    .filter(c => c.count >= 2)
    .sort((a, b) => b.count - a.count || a.hour - b.hour)
    .map(c => ({
      ...c,
      text: `${c.area} ${c.hour}시대 경고 누적 ${c.count}건 → 다음 훈련에서 이 시간 전 휴식 주기를 줄이고 출발 시각을 앞당기는 안 검토`,
    }));
}
