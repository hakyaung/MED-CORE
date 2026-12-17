// 파이프라인 진입점: 1단계(훈련 전) → 2단계(훈련 중) → 3단계(보고·환류) → 다음 훈련의 1단계
// 규칙 기반 계산은 모두 브라우저 안에서 끝납니다. AI 에이전트(api/agent.js)는 이 결과를 받아 문장으로 정리하는 보조 단계입니다.

import { prepareTraining } from "./stage1-pretraining.js";
import { detectEvents, monitor } from "./stage2-edge.js";
import { buildSbar, dispatch, nextGuidance, updateRiskMap } from "./stage3-report.js";

export * from "./shared.js";
export * from "./stage1-pretraining.js";
export * from "./stage2-edge.js";
export * from "./stage3-report.js";

// actions: 인원별 현장 처치 기록 { "A-03": ["군장·장구 풀기", ...] }
export function runPipeline({ soldiers, plan, forecast, riskMap, streams, minute, actions = {} }) {
  const prepared = prepareTraining({ soldiers, plan, forecast, riskMap });
  const live = monitor(prepared, streams, minute);
  const events = detectEvents(prepared, streams, minute);

  // 보고 대상: 지금 가장 심각한 인원이 경고 이상이면 그 인원, 아니면 마지막 사건
  const focus = ["경고", "위험"].includes(live.top.level) ? live.top : events[events.length - 1];
  const person = focus && prepared.people.find(p => p.id === focus.id);
  const soldierProfile = focus && soldiers.find(s => s.id === focus.id)?.profile;
  const sbar = focus ? buildSbar({ event: focus, person: { ...person, profile: soldierProfile }, plan, forecast, actions: actions[focus.id] || [] }) : null;
  const riskMapAfter = updateRiskMap(riskMap, events, plan);

  return {
    prepared,
    live,
    events,
    focus: focus || null,
    person: person || null,
    sbar,
    sent: sbar ? dispatch(sbar) : [],
    riskMap: riskMapAfter,
    guidance: nextGuidance(riskMapAfter),
    nextPrepared: prepareTraining({ soldiers, plan, forecast, riskMap: riskMapAfter }),
  };
}
