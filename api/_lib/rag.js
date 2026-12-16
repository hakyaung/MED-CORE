// RAG 검색기: knowledge/*.md를 "## 항목" 단위로 잘라 BM25로 찾습니다.
// 한국어는 글자 2개씩 묶은 토큰(bigram)으로 색인해 형태소 분석기 없이 동작합니다.
// 외부 호출이나 임베딩 모델이 없어 폐쇄망 온프레미스 서버에서도 그대로 돕니다.
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const DEFAULT_DIR = fileURLToPath(new URL("../../knowledge/", import.meta.url));
const K1 = 1.2;
const B = 0.75;

export function tokenize(text) {
  const tokens = [];
  for (const word of String(text).toLowerCase().match(/[\p{L}\p{N}.]+/gu) || []) {
    const w = word.replace(/^\.+|\.+$/g, "");
    if (!w) continue;
    if (/\p{Script=Hangul}/u.test(w)) {
      const chars = [...w.replace(/[^\p{Script=Hangul}]/gu, "")];
      if (chars.length === 1) tokens.push(chars[0]);
      for (let i = 0; i < chars.length - 1; i++) tokens.push(chars[i] + chars[i + 1]);
    } else if (w.length >= 2) {
      tokens.push(w);
    }
  }
  return tokens;
}

export function parseDoc(file, text) {
  const lines = text.split(/\r?\n/);
  const title = (lines.find(l => l.startsWith("# ")) || `# ${file}`).slice(2).trim();
  const chunks = [];
  let current = null;
  for (const line of lines) {
    if (line.startsWith("## ")) {
      current = { doc: file, title, section: line.slice(3).trim(), body: [] };
      chunks.push(current);
    } else if (current && line.trim() && !line.startsWith(">")) {
      current.body.push(line.trim());
    }
  }
  return chunks.map((c, i) => ({ key: `${file}#${i + 1}`, doc: c.doc, title: c.title, section: c.section, text: c.body.join("\n") }));
}

export function buildIndex(chunks) {
  const docs = chunks.map(c => {
    const tokens = tokenize(`${c.title} ${c.section} ${c.section} ${c.text}`);
    const tf = new Map();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    return { chunk: c, tf, length: tokens.length };
  });
  const df = new Map();
  for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  const avg = docs.reduce((s, d) => s + d.length, 0) / Math.max(1, docs.length);
  return { docs, df, avg, n: docs.length };
}

export function search(index, query, k = 4) {
  const terms = [...new Set(tokenize(query))];
  return index.docs
    .map(d => {
      let score = 0;
      for (const t of terms) {
        const f = d.tf.get(t);
        if (!f) continue;
        const idf = Math.log(1 + (index.n - index.df.get(t) + 0.5) / (index.df.get(t) + 0.5));
        score += (idf * f * (K1 + 1)) / (f + K1 * (1 - B + (B * d.length) / index.avg));
      }
      return { ...d.chunk, score: Math.round(score * 100) / 100 };
    })
    .filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

let cached = null;
export function knowledgeIndex(dir = DEFAULT_DIR) {
  if (cached && cached.dir === dir) return cached.index;
  const chunks = readdirSync(dir)
    .filter(f => f.endsWith(".md"))
    .sort()
    .flatMap(f => parseDoc(f, readFileSync(`${dir}/${f}`, "utf8")));
  cached = { dir, index: buildIndex(chunks) };
  return cached.index;
}

// 작업별 검색어: 파이프라인이 넘긴 구조화 값에서 필요한 관점마다 하나씩 만듭니다(다중 질의).
export function queriesFor(task, payload = {}) {
  if (task === "sbar") {
    const e = payload.event || {};
    const actions = Array.isArray(payload.actionsTaken) ? payload.actionsTaken.join(" ") : "";
    const severe = e.minutesToLimit === 0 || e.level === "위험";
    return [
      severe ? "열사병 의심 시 조치 빠르게 냉각 후송 요청" : `${e.level || "경고"} 단계 현장 조치 냉각 의식 확인 ${actions}`,
      "SBAR 평가 작성 추세 진단 단정 의심 요청 작성 처치",
      "응급환자 개인카드 추정 병명 환자 유형 분류 의식 상태 후송 우선순위",
      "후송 우선순위 즉시 긴급 관찰 인계 전달 항목",
    ];
  }
  return ["훈련 전 브리핑 항목 고위험 시간대 인원", "WBGT 구간별 주의 휴식", "누적 피로자 관찰 기준"];
}

export function retrieve(task, payload, { k = task === "sbar" ? 6 : 3, perQuery = 2, dir } = {}) {
  const index = knowledgeIndex(dir);
  const picked = new Map();
  for (const q of queriesFor(task, payload)) {
    for (const r of search(index, q, perQuery)) {
      if (!picked.has(r.key) || picked.get(r.key).score < r.score) picked.set(r.key, r);
    }
  }
  return [...picked.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((r, i) => ({ id: `K${i + 1}`, ...r }));
}
