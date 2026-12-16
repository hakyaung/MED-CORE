import { test } from "node:test";
import assert from "node:assert/strict";
import { forecast, pastRiskMap, sensorStream, soldiers, trainingPlan } from "../src/data/sample-unit.js";
import {
  assess, buildSbar, detectEvents, dispatch, monitor, nextGuidance, personalLimits,
  predictMinutes, prepareTraining, riskWindows, riskWeights, runPipeline, updateRiskMap,
} from "../src/pipeline/index.js";

const inputs = { soldiers, plan: trainingPlan, forecast, riskMap: pastRiskMap };
const streams = Object.fromEntries(soldiers.map(s => [s.id, sensorStream(s)]));
const prepared = prepareTraining(inputs);
const byId = id => prepared.people.find(p => p.id === id);

test("1단계: 누적 피로가 클수록 개인 경고 기준이 낮아진다", () => {
  const rested = personalLimits({ id: "x", baseline: { core: 37, restingHr: 60 }, history: { heatEvents: 0 }, duty: { nightShifts: 0, consecutiveDawn: 0, hardDays: 1 } });
  const tired = personalLimits({ id: "y", baseline: { core: 37, restingHr: 60 }, history: { heatEvents: 1 }, duty: { nightShifts: 3, consecutiveDawn: 2, hardDays: 3 } });
  assert.equal(rested.coreLimit, 38.5);
  assert.ok(tired.coreLimit < rested.coreLimit);
  assert.ok(tired.hrLimit < rested.hrLimit);
});

test("1단계: 훈련 전 고위험 인원과 시간대를 도출한다", () => {
  assert.deepEqual(prepared.highRisk, ["A-03"]);
  assert.deepEqual(prepared.riskyWindows.map(w => w.name), ["급경사 오르막"]);
});

test("1단계: 지난 위험 지도가 같은 훈련장·시각의 위험 점수를 올린다", () => {
  const withMap = riskWindows(trainingPlan, forecast, riskWeights(pastRiskMap)).find(w => w.name === "급경사 오르막");
  const without = riskWindows(trainingPlan, forecast, riskWeights([])).find(w => w.name === "급경사 오르막");
  assert.ok(withMap.score > without.score);
});

test("2단계: 상승 추세로 기준 도달까지 남은 분을 계산한다", () => {
  const readings = [0, 5, 10, 15, 20, 25].map(minute => ({ minute, core: 37.5 + minute * 0.01, hr: 120 }));
  assert.equal(predictMinutes(readings, 38.0), 25);
  assert.equal(predictMinutes([{ minute: 0, core: 38.2, hr: 120 }], 38.0), 0);
  assert.equal(predictMinutes(readings.map(r => ({ ...r, core: 37.5 })), 38.0), null);
});

test("2단계: 기준 도달 약 20분 전에 경고가 먼저 뜬다", () => {
  const events = detectEvents(prepared, streams, 360);
  const first = events.find(e => e.id === "A-03");
  assert.equal(first.level, "경고");
  assert.ok(first.minutes > 0 && first.minutes <= 20);
  const crossed = streams["A-03"].find(r => r.core >= byId("A-03").coreLimit);
  assert.ok(crossed.minute > first.minute, "경고가 실제 도달보다 먼저 나와야 함");
});

test("2단계: 경고 이상에는 응급처치 안내가 붙고 정상에는 없다", () => {
  const warn = assess(streams["A-03"].filter(r => r.minute <= 255), byId("A-03"));
  assert.equal(warn.level, "경고");
  assert.ok(warn.guidance.length > 0);
  const calm = monitor(prepared, streams, 30).statuses.find(s => s.id === "A-07");
  assert.equal(calm.level, "정상");
  assert.equal(calm.guidance.length, 0);
});

test("3단계: SBAR 네 항목을 채우고 지통실·의무대에 같은 시각으로 보낸다", () => {
  const event = detectEvents(prepared, streams, 360)[0];
  const sbar = buildSbar({ event, person: byId(event.id), plan: trainingPlan, forecast, actions: ["냉각 시작"] });
  for (const key of ["S", "B", "A", "R"]) assert.ok(sbar[key].length > 10, key + " 비어 있음");
  assert.match(sbar.R, /냉각 시작/);
  assert.match(sbar.A, /진단이 아님/);
  const sent = dispatch(sbar);
  assert.deepEqual(sent.map(s => s.to), ["지통실", "의무대"]);
  assert.equal(new Set(sent.map(s => s.at)).size, 1);
});

test("3단계: 사건이 위험 지도에 쌓이고 다음 훈련 지침과 1단계로 돌아간다", () => {
  const events = detectEvents(prepared, streams, 360);
  const map = updateRiskMap(pastRiskMap, events, trainingPlan);
  const cell = map.find(c => c.area === "B 훈련장" && c.hour === 13);
  assert.equal(cell.count, 3);
  assert.equal(cell.added, 1);
  assert.ok(nextGuidance(map).some(g => g.hour === 13));
  const run = runPipeline({ ...inputs, streams, minute: 360 });
  const before = run.prepared.windows.find(w => w.name === "급경사 오르막").score;
  const after = run.nextPrepared.windows.find(w => w.name === "급경사 오르막").score;
  assert.ok(after > before, "환류 뒤 같은 구간 위험 점수가 올라야 함");
});

test("파이프라인: 경고 전에는 보고서를 만들지 않는다", () => {
  const early = runPipeline({ ...inputs, streams, minute: 60 });
  assert.equal(early.sbar, null);
  assert.equal(early.sent.length, 0);
});
