// Vercel 함수: POST /api/report { format: "pdf" | "docx", card } → 응급환자 개인카드 파일
// 카드는 normalizeCard로 알려진 필드·길이만 남긴 뒤 파일로 만듭니다. AI 호출은 없습니다.
import { cardToDocx } from "./_lib/report-docx.js";
import { cardToPdf } from "./_lib/report-pdf.js";
import { cardFileName, normalizeCard } from "../src/report/card.js";

const MAX_BODY = 24000;
const TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};
const hits = new Map();
const json = (status, data) => Response.json(data, { status, headers: { "cache-control": "no-store" } });

function limited(ip, now = Date.now()) {
  if (hits.size > 2000) hits.clear();
  const list = (hits.get(ip) || []).filter(t => now - t < 10 * 60 * 1000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 60;
}

export async function handleReport(request, { ip = "local" } = {}) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (origin && host) {
    let same = false;
    try {
      same = new URL(origin).host === host;
    } catch {
      same = false;
    }
    if (!same) return json(403, { error: "다른 사이트에서 온 요청은 받지 않습니다." });
  }
  if (limited(ip)) return json(429, { error: "잠시 후 다시 시도하세요(10분에 60회 제한)." });

  const raw = await request.text();
  if (raw.length > MAX_BODY) return json(413, { error: "요청이 너무 큽니다." });
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: "JSON 형식이 아닙니다." });
  }
  const format = body?.format;
  if (!Object.hasOwn(TYPES, format)) return json(400, { error: "형식은 pdf 또는 docx만 됩니다." });

  const card = normalizeCard(body.card);
  try {
    const bytes = format === "pdf" ? await cardToPdf(card) : await cardToDocx(card);
    const name = cardFileName(card, format);
    return new Response(bytes, {
      status: 200,
      headers: {
        "content-type": TYPES[format],
        "content-disposition": `attachment; filename="med-core-card.${format}"; filename*=UTF-8''${encodeURIComponent(name)}`,
        "cache-control": "no-store",
      },
    });
  } catch {
    return json(500, { error: "문서를 만들지 못했습니다." });
  }
}

export function POST(request) {
  const ip = (request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  return handleReport(request, { ip });
}
