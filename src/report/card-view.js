// 응급환자 개인카드 HTML 미리보기. 서식은 PDF·Word와 같은 배치입니다.
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const blank = v => (v ? esc(v) : "&nbsp;");

export function renderCard(card) {
  const sb = card.sbar;
  const filled = card.status === "filled";
  const sbar = filled
    ? [["S", "상황", sb.S], ["B", "배경", sb.B], ["A", "평가", sb.A], ["R", "요청", sb.R]]
        .map(([k, label, text]) => `<p class="sbar-line"><b>${k}</b><small>${label}</small><span>${esc(text)}</span></p>`)
        .join("")
    : `<p class="paper-empty">경고 이상 상황이 생기면 SBAR 순서로 자동으로 채워집니다.</p>`;
  const vitals = card.vitals.length
    ? `<table class="vitals"><caption>생체 기록 · 최근 30분</caption>
        <tr><th scope="row">시각</th>${card.vitals.map(v => `<td>${esc(v.time)}</td>`).join("")}</tr>
        <tr><th scope="row">심부체온(°C)</th>${card.vitals.map(v => `<td>${esc(v.core)}</td>`).join("")}</tr>
        <tr><th scope="row">심박(회/분)</th>${card.vitals.map(v => `<td>${esc(v.hr)}</td>`).join("")}</tr>
      </table>`
    : "";
  const [h1 = {}, h2 = {}] = card.handover;
  const sources = card.sources.length
    ? `<p class="paper-src">근거 문서(RAG): ${card.sources.map(s => `[${esc(s.id)}] ${esc(s.title)} › ${esc(s.section)}`).join(" · ")}</p>`
    : filled
      ? `<p class="paper-src">근거 문서: 규칙 템플릿 초안이라 없음 · AI로 정리하면 부대 지침 근거가 붙습니다</p>`
      : "";

  return `
    <header class="paper-head">
      <h4>${esc(card.title)}</h4>
      <dl class="paper-meta">
        <div><dt>수 신 처</dt><dd>${blank(card.meta.to)}</dd></div>
        <div><dt>작 성 자</dt><dd>${blank(card.meta.author)}</dd></div>
        <div><dt>일 자</dt><dd>${blank(card.meta.date)}</dd></div>
      </dl>
    </header>
    <table class="form">
      <colgroup><col class="w-l"><col><col class="w-s"><col class="w-s"><col class="w-s"><col class="w-s"></colgroup>
      <tr><th scope="row">보고번호</th><td colspan="5">${blank(card.reportNo)}</td></tr>
      <tr><th scope="row">환 자 명</th><td>${blank(card.name)}</td><td class="c">${card.age ? esc(card.age) : "&nbsp;&nbsp;&nbsp;세"}</td><th scope="row">성 별</th><td class="c" colspan="2">${card.sex ? esc(card.sex) : "남 · 여"}</td></tr>
      <tr><th scope="row">구 분</th><td colspan="2">${blank(card.category)}</td><th scope="row">소 속</th><td colspan="2">${blank(card.unit)}</td></tr>
      <tr><th scope="row">발생 시각</th><td class="c" colspan="5">${blank(card.occurred)}</td></tr>
      <tr><th scope="row">추정 병명<small>AI 추정 · 진단 아님</small></th><td colspan="5">${blank(card.estimate)}</td></tr>
      <tr class="tall"><th scope="row">사고 내용<small>SBAR</small></th><td colspan="5">${sbar}${vitals}</td></tr>
      <tr><th scope="row">환자 유형</th><td colspan="5">${blank(card.patientType)}</td></tr>
    </table>
    <table class="form form-b">
      <colgroup><col class="w-l"><col><col class="w-l"><col><col class="w-s"><col></colgroup>
      <tr><th colspan="4" class="band" scope="colgroup">훈 련 상 황</th><th colspan="2" class="band" scope="colgroup">전 송 · 인 계</th></tr>
      <tr><th scope="row">훈 련 명</th><td>${blank(card.training.title)}</td><th scope="row">구 간</th><td>${blank(card.training.segment)}</td><th scope="row">${blank(h1.to)}</th><td>${blank(h1.purpose)}</td></tr>
      <tr><th scope="row">훈 련 장</th><td>${blank(card.training.area)}</td><th scope="row">WBGT·군장</th><td>${blank(card.training.conditions)}</td><th scope="row">${blank(h2.to)}</th><td>${blank(h2.purpose)}</td></tr>
    </table>
    <div class="paper-notes">
      <b>※ 참고사항</b>
      ${card.notes.length ? `<ul>${card.notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
      ${sources}
    </div>
    <footer class="paper-foot">MED-CORE · ${esc(card.disclaimer)}</footer>`;
}
