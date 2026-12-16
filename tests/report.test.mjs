import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument } from "pdf-lib";
import { handleAgent } from "../api/_lib/agent.js";
import { retrieve, tokenize } from "../api/_lib/rag.js";
import { handleReport } from "../api/report.js";
import { forecast, pastRiskMap, sensorStream, soldiers, trainingPlan as plan } from "../src/data/sample-unit.js";
import { runPipeline } from "../src/pipeline/index.js";
import { buildCard, emptyCard, normalizeCard } from "../src/report/card.js";

const streams = Object.fromEntries(soldiers.map(s => [s.id, sensorStream(s)]));
const at = (minute, actions = {}) => runPipeline({ soldiers, plan, forecast, riskMap: pastRiskMap, streams, minute, actions });
const cardAt = (minute, extra = {}) => {
  const r = at(minute, { "A-03": ["즉시 행군 중지, 그늘로 이동"] });
  const id = r.focus?.id;
  return buildCard({ r, plan, forecast, profile: soldiers.find(s => s.id === id)?.profile, readings: id ? streams[id] : [], ...extra });
};
const post = (path, body, headers = {}) =>
  new Request(`http://localhost:4173${path}`, { method: "POST", headers: { host: "localhost:4173", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });

test("RAG: 한국어는 두 글자씩 묶어 색인한다", () => {
  assert.deepEqual(tokenize("열사병 SBAR"), ["열사", "사병", "sbar"]);
});

test("RAG: 경고 단계는 현장 조치를, 기준 도달은 열사병 의심 조치를 찾는다", () => {
  const warn = retrieve("sbar", { event: { level: "경고", minutesToLimit: 19 } }).map(s => s.section);
  const severe = retrieve("sbar", { event: { level: "위험", minutesToLimit: 0 } }).map(s => s.section);
  assert.ok(warn.includes("경고 단계 현장 조치"));
  assert.ok(warn.includes("추정 병명"));
  assert.ok(severe.includes("열사병 의심 시 조치"));
  assert.ok(retrieve("briefing", {}).every(s => s.title === "혹서기 훈련 예방 지침"));
});

test("RAG: 검색한 근거를 AI에 넘기고, 실제로 넘긴 근거만 인용으로 인정한다", async () => {
  let prompt = "";
  const fetchImpl = async (url, init) => {
    prompt = JSON.parse(init.body).messages[1].content;
    const content = JSON.stringify({ estimate: "온열질환 위험 증가 추정", patientType: "온열 · 의식 확인 필요", S: "s", B: "b", A: "a", R: "r", notes: ["n"], citations: ["K1", "K99"] });
    return Response.json({ choices: [{ message: { content }, finish_reason: "stop" }] });
  };
  const env = { OPENAI_API_KEY: "sk-test-not-a-real-key-0000000000", OPENAI_MODEL: "m" };
  const res = await handleAgent(post("/api/agent", { task: "sbar", payload: { event: { level: "경고", minutesToLimit: 19 } } }), { env, fetchImpl, ip: "rag1" });
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.match(prompt, /\[근거\]/);
  assert.match(prompt, /\[K1\] /);
  assert.deepEqual(data.result.citations, ["K1"]);
  assert.equal(data.sources.find(s => s.id === "K1").cited, true);
  assert.ok(data.sources.length >= 4);
});

test("개인카드: 숫자·시각·인원은 파이프라인 값으로 채운다", () => {
  const card = cardAt(255);
  assert.equal(card.status, "filled");
  assert.equal(card.reportNo, "MC-20260721-A03-1315");
  assert.equal(card.occurred, "2026년 7월 21일 13시 15분 (경고 발생)");
  assert.equal(card.vitals.length, 6);
  assert.equal(card.vitals.at(-1).time, "13:15");
  assert.match(card.sbar.R, /즉시 행군 중지/);
  assert.equal(card.source, "template");
  assert.equal(card.handover.length, 2);
});

test("개인카드: AI 정리본은 서술 칸만 바꾸고 인용한 근거만 싣는다", () => {
  const ai = { estimate: "추정 문구", patientType: "유형 문구", S: "AI S", B: "AI B", A: "AI A", R: "AI R", notes: ["확인할 것"] };
  const sources = [{ id: "K1", title: "t", section: "s", cited: true }, { id: "K2", title: "t2", section: "s2", cited: false }];
  const card = cardAt(255, { ai, model: "m", sources });
  assert.equal(card.sbar.S, "AI S");
  assert.equal(card.estimate, "추정 문구");
  assert.equal(card.reportNo, "MC-20260721-A03-1315");
  assert.deepEqual(card.sources.map(s => s.id), ["K1"]);
  assert.match(card.meta.author, /AI 초안\(m\)/);
});

test("개인카드: 경고 전에는 빈 서식, 들어온 카드는 알려진 필드와 길이만 남긴다", () => {
  assert.equal(cardAt(0).status, "empty");
  assert.equal(emptyCard(plan).reportNo, "");
  const clean = normalizeCard({ status: "filled", name: "x".repeat(500), evil: "<script>", sbar: { S: 1 }, vitals: Array(20).fill({ time: "1" }) });
  assert.equal(clean.name.length, 40);
  assert.equal(clean.evil, undefined);
  assert.equal(clean.sbar.S, "1");
  assert.equal(clean.vitals.length, 8);
});

test("문서: PDF는 A4 한 장, Word는 docx(zip)로 만든다", async () => {
  const card = cardAt(255);
  const pdf = await handleReport(post("/api/report", { format: "pdf", card }));
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get("content-type"), "application/pdf");
  const doc = await PDFDocument.load(new Uint8Array(await pdf.arrayBuffer()));
  assert.equal(doc.getPageCount(), 1);
  assert.equal(Math.round(doc.getPage(0).getWidth()), 595);

  const word = await handleReport(post("/api/report", { format: "docx", card }));
  const bytes = Buffer.from(await word.arrayBuffer());
  assert.equal(word.status, 200);
  assert.equal(bytes.subarray(0, 2).toString(), "PK");
  assert.ok(bytes.includes(Buffer.from("word/document.xml")));
  assert.match(word.headers.get("content-disposition"), /filename\*=UTF-8''/);
});

test("문서: 형식·출처·크기를 확인한다", async () => {
  assert.equal((await handleReport(post("/api/report", { format: "exe", card: {} }))).status, 400);
  assert.equal((await handleReport(post("/api/report", { format: "pdf", card: {} }, { origin: "https://evil.example" }))).status, 403);
  assert.equal((await handleReport(post("/api/report", "x".repeat(30000)))).status, 413);
  const empty = await handleReport(post("/api/report", { format: "pdf", card: emptyCard(plan) }));
  assert.equal(empty.status, 200);
});
