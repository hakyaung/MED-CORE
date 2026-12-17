// 응급환자 개인카드: 3단계 SBAR를 문서 서식으로 옮긴 모델입니다.
// 브라우저 미리보기와 서버의 PDF·Word 생성이 같은 필드를 씁니다.
// 숫자·시각·인원·훈련 정보는 파이프라인 값으로 채우고, AI는 서술 칸(추정 병명, 환자 유형, SBAR, 참고사항)만 다듬습니다.
import { clock, hourAt, segmentAt, wbgtAt } from "../pipeline/shared.js";
import { RECIPIENTS } from "../pipeline/stage3-report.js";

export const CARD_TITLE = "응급환자 개인카드";
export const DISCLAIMER = "시연용 가상 데이터 · AI·규칙 추정 초안이며 진단이 아님 · 의무 인력 확인 후 전송";

const pad = n => String(n).padStart(2, "0");

export function koreanDate(iso) {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  return y && m && d ? `${y}년 ${m}월 ${d}일` : "20  년   월   일";
}

export function emptyCard(plan = {}) {
  return normalizeCard({
    status: "empty",
    meta: { to: "의무대 · 지통실", author: plan.reporter || "", date: koreanDate(plan.date) },
    occurred: "20  년   월   일   시   분",
    training: { title: plan.title || "", area: plan.area || "", segment: "", conditions: "" },
    handover: RECIPIENTS,
    notes: ["경고 이상 상황이 생기면 생체 추세와 처치 내역으로 자동으로 채워집니다."],
  });
}

// r: runPipeline 결과, readings: 해당 인원의 측정값, ai: AI 정리 결과(없으면 규칙 템플릿)
export function buildCard({ r, plan, forecast, profile = {}, readings = [], ai = null, model = "", sources = [] }) {
  if (!r?.sbar || !r.focus) return emptyCard(plan);
  const e = r.focus;
  const sb = r.sbar;
  const seg = segmentAt(plan, e.minute);
  const wbgt = wbgtAt(forecast, hourAt(plan, e.minute));
  const [hh, mm] = sb.time.split(":");
  const severe = e.level === "위험" || e.minutes === 0;
  const estimate = severe
    ? `개인 기준 ${e.limit}°C 도달, 온열질환 의심 · 심부체온 ${e.core}°C, 심박 ${e.hr}회/분`
    : `온열질환 위험 증가(조기 경고) 추정 · 심부체온 ${e.core}°C, 약 ${e.minutes}분 뒤 개인 기준 ${e.limit}°C 도달 예상`;
  const cited = sources.filter(s => s.cited);
  const vitals = readings
    .filter(p => p.minute <= e.minute)
    .slice(-6)
    .map(p => ({ time: clock(plan, p.minute), core: p.core.toFixed(2), hr: String(p.hr) }));

  return normalizeCard({
    status: "filled",
    source: ai ? "ai" : "template",
    model: ai ? model : "",
    meta: {
      to: "의무대 · 지통실",
      author: `${plan.reporter || "간부 단말"} · ${ai ? `AI 초안(${model})` : "규칙 템플릿 초안"}`,
      date: koreanDate(plan.date),
    },
    reportNo: `MC-${String(plan.date || "").replaceAll("-", "")}-${hh}${mm}`,
    name: profile.name && profile.rank ? `${profile.name}(${profile.rank})` : "시연용 가상 인원",
    age: profile.age ? `${profile.age} 세` : "",
    sex: profile.sex || "",
    category: `훈련 중 온열 ${e.level}`,
    unit: profile.unit || "",
    occurred: `${koreanDate(plan.date)} ${pad(hh)}시 ${pad(mm)}분 (${e.level} 발생)`,
    estimate: ai?.estimate || estimate,
    sbar: ai ? { S: ai.S, B: ai.B, A: ai.A, R: ai.R } : { S: sb.S, B: sb.B, A: sb.A, R: sb.R },
    vitals,
    patientType: ai?.patientType || `온열 · 의식 확인 필요 · ${e.level} 단계 · 후송 우선순위 의무 인력 판단`,
    training: { title: plan.title, area: plan.area, segment: seg.name, conditions: `WBGT ${wbgt}°C · 군장 ${plan.ruckKg}kg` },
    handover: RECIPIENTS,
    notes: ai?.notes?.length
      ? ai.notes
      : ["인계 시 마지막 수치와 측정 시각, 냉각 시작 시각, 마신 물의 양 확인", "의식 상태는 현장 확인 후 기재"],
    sources: cited.map(s => ({ id: s.id, title: s.title, section: s.section })),
  });
}

// 서버로 들어온 카드도 이 함수를 거쳐 알려진 필드·길이만 남깁니다.
export function normalizeCard(input = {}) {
  const s = (v, max = 160) => (typeof v === "string" || typeof v === "number" ? String(v).replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, max) : "");
  const obj = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const arr = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
  const meta = obj(input.meta);
  const sbar = obj(input.sbar);
  const training = obj(input.training);
  return {
    status: input.status === "filled" ? "filled" : "empty",
    source: input.source === "ai" ? "ai" : "template",
    model: s(input.model, 60),
    title: CARD_TITLE,
    meta: { to: s(meta.to, 40), author: s(meta.author, 80), date: s(meta.date, 30) },
    reportNo: s(input.reportNo, 40),
    name: s(input.name, 40),
    age: s(input.age, 10),
    sex: s(input.sex, 6),
    category: s(input.category, 40),
    unit: s(input.unit, 40),
    occurred: s(input.occurred, 60),
    estimate: s(input.estimate, 160),
    sbar: { S: s(sbar.S, 400), B: s(sbar.B, 400), A: s(sbar.A, 400), R: s(sbar.R, 400) },
    vitals: arr(input.vitals, 8).map(v => ({ time: s(obj(v).time, 8), core: s(obj(v).core, 8), hr: s(obj(v).hr, 6) })),
    patientType: s(input.patientType, 160),
    training: { title: s(training.title, 60), area: s(training.area, 40), segment: s(training.segment, 40), conditions: s(training.conditions, 60) },
    handover: arr(input.handover, 2).map(h => ({ to: s(obj(h).to, 20), purpose: s(obj(h).purpose, 40) })),
    notes: arr(input.notes, 4).map(n => s(n, 200)).filter(Boolean),
    sources: arr(input.sources, 6).map(x => ({ id: s(obj(x).id, 6), title: s(obj(x).title, 60), section: s(obj(x).section, 60) })),
    disclaimer: DISCLAIMER,
  };
}

export function cardFileName(card, ext) {
  const tail = card.reportNo || "빈양식";
  return `${CARD_TITLE.replaceAll(" ", "")}_${tail}.${ext}`;
}
