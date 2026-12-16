// 브라우저 → 우리 서버(/api/agent) 호출. 키는 서버에만 있고 여기서는 다루지 않습니다.

export async function agentStatus() {
  try {
    const res = await fetch("/api/agent", { cache: "no-store" });
    return res.ok ? await res.json() : { ready: false };
  } catch {
    return { ready: false, offline: true };
  }
}

export async function askAgent(task, payload) {
  let res;
  try {
    res = await fetch("/api/agent", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ task, payload }),
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw new Error("AI 서버에 연결하지 못했습니다.");
  }
  let data = {};
  try {
    data = await res.json();
  } catch {
    /* 본문이 JSON이 아니면 아래 오류로 */
  }
  if (!res.ok) throw new Error(data.error || `AI 호출 실패(${res.status})`);
  return data;
}

// 응급환자 개인카드를 PDF 또는 Word(docx) 파일로 받아 옵니다.
export async function fetchReport(format, card) {
  let res;
  try {
    res = await fetch("/api/report", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ format, card }),
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw new Error("문서 서버에 연결하지 못했습니다.");
  }
  if (!res.ok) {
    let msg = `문서 만들기 실패(${res.status})`;
    try {
      msg = (await res.json()).error || msg;
    } catch {
      /* JSON이 아니면 기본 문구 */
    }
    throw new Error(msg);
  }
  return res.blob();
}
