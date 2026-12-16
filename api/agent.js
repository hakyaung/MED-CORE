// Vercel 함수: POST /api/agent (AI 호출), GET /api/agent (연결 상태만, 키는 내려보내지 않음)
import { handleAgent, status } from "./_lib/agent.js";

export function GET() {
  return Response.json(status(process.env), { headers: { "cache-control": "no-store" } });
}

export function POST(request) {
  const ip = (request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  return handleAgent(request, { ip });
}
