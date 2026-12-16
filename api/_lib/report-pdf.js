// 응급환자 개인카드 → PDF(A4 한 장). 나눔고딕(OFL)을 필요한 글자만 넣어 한글이 그대로 보입니다.
// 굵은 글씨는 같은 글꼴에 얇은 외곽선을 더해 그립니다. 굵은 글꼴 파일은 부분 삽입 때 글자가 빠지는 문제가 있어 쓰지 않습니다.
import { readFileSync } from "node:fs";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, TextRenderingMode, popGraphicsState, pushGraphicsState, rgb, setLineWidth, setStrokingColor, setTextRenderingMode } from "pdf-lib";

const fontFile = name => readFileSync(new URL(`./fonts/${name}`, import.meta.url));
let fonts = null;
const loadFonts = () => (fonts ||= { regular: fontFile("NanumGothic-Regular.ttf") });

const hex = h => rgb(parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255);
const C = { rule: hex("3f4a9c"), line: hex("b9b9c3"), label: hex("ececef"), ink: hex("1f1f24"), muted: hex("6b6b75") };
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 42;
const W = PAGE_W - 2 * M;
const PAD = 7;
const MAIN_COLS = [74, 165, 68, 68, 68, W - 74 - 165 - 68 * 3];
const FOOT_COLS = [64, 140, 66, 100, 50, W - 64 - 140 - 66 - 100 - 50];

export async function cardToPdf(card) {
  const { regular } = loadFonts();
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const R = await pdf.embedFont(regular, { subset: true });
  const B = { bold: true }; // 굵게 표시용 표식. 실제 글꼴은 R
  pdf.setTitle(`${card.title} ${card.reportNo}`.trim());
  pdf.setSubject("SBAR 보고 · 응급환자 개인카드");
  pdf.setCreator("MED-CORE");
  pdf.setProducer("MED-CORE (pdf-lib)");
  const page = pdf.addPage([PAGE_W, PAGE_H]);

  // 폰트에 없는 글자(이모지 등)는 ?로 바꿔 네모가 찍히지 않게 합니다.
  const real = font => (font === B ? R : font);
  const safe = (text, font) => [...String(text ?? "")].map(ch => (ch === "\n" || real(font).embedder.font.hasGlyphForCodePoint(ch.codePointAt(0)) ? ch : "?")).join("");
  const width = (t, font, size) => real(font).widthOfTextAtSize(t, size);

  function wrap(text, font, size, max) {
    const lines = [];
    for (const para of safe(text, font).split("\n")) {
      let line = "";
      for (const token of para.split(/(?<=\s)/)) {
        if (width((line + token).trimEnd(), font, size) <= max) {
          line += token;
          continue;
        }
        if (line.trim()) lines.push(line.trimEnd());
        line = "";
        let rest = token;
        while (width(rest.trimEnd(), font, size) > max) {
          let n = rest.length - 1;
          while (n > 1 && width(rest.slice(0, n), font, size) > max) n--;
          lines.push(rest.slice(0, n));
          rest = rest.slice(n);
        }
        line = rest;
      }
      if (line.trim() || !lines.length) lines.push(line.trimEnd());
    }
    return lines;
  }

  const text = (t, x, top, { font = R, size = 9.5, color = C.ink } = {}) => {
    const bold = font === B;
    if (bold) page.pushOperators(pushGraphicsState(), setTextRenderingMode(TextRenderingMode.FillAndOutline), setLineWidth(size * 0.035), setStrokingColor(color));
    page.drawText(safe(t, font), { x, y: PAGE_H - top - size * 0.86, size, font: R, color });
    if (bold) page.pushOperators(popGraphicsState());
  };
  const rect = (x, top, w, h, fill) =>
    page.drawRectangle({ x, y: PAGE_H - top - h, width: w, height: h, color: fill, borderColor: C.line, borderWidth: 0.6 });
  const hline = (top, color, thickness) =>
    page.drawLine({ start: { x: M, y: PAGE_H - top }, end: { x: M + W, y: PAGE_H - top }, thickness, color });

  // ── 표 셀 측정과 그리기 ──
  function cellBlock(cell, w, size, lh) {
    const font = cell.label ? B : R;
    const s = cell.label ? size - 0.5 : size;
    const lines = cell.text ? wrap(cell.text, font, s, w - 2 * PAD) : [""];
    const sub = cell.sub ? wrap(cell.sub, R, s - 2, w - 2 * PAD) : [];
    return { font, s, lines, sub, h: lines.length * lh + sub.length * (lh - 2) };
  }

  function layoutRow(cells, cols, size, lh, minH = 22) {
    let i = 0;
    const placed = cells.map(cell => {
      const x = M + cols.slice(0, i).reduce((a, b) => a + b, 0);
      const w = cols.slice(i, i + (cell.span || 1)).reduce((a, b) => a + b, 0);
      i += cell.span || 1;
      return { cell, x, w, block: cellBlock(cell, w, size, lh) };
    });
    const h = Math.max(minH, ...placed.map(p => p.block.h + 2 * PAD - 2));
    return { placed, h };
  }

  function drawRow(row, top, lh) {
    for (const { cell, x, w, block } of row.placed) {
      rect(x, top, w, row.h, cell.label ? C.label : undefined);
      let y = top + (row.h - block.h) / 2;
      for (const line of block.lines) {
        const lw = width(line, block.font, block.s);
        const lx = cell.label || cell.center ? x + (w - lw) / 2 : x + PAD;
        text(line, lx, y + (lh - block.s) / 2, { font: block.font, size: block.s });
        y += lh;
      }
      for (const line of block.sub) {
        const lw = width(line, R, block.s - 2);
        text(line, x + (w - lw) / 2, y + (lh - 2 - (block.s - 2)) / 2, { size: block.s - 2, color: C.muted });
        y += lh - 2;
      }
    }
  }

  const sb = card.sbar;
  const filled = card.status === "filled";
  const [h1 = {}, h2 = {}] = card.handover;
  const L = (t, sub) => ({ label: true, text: t, sub });
  const V = (t, span = 1, center = false) => ({ text: t, span, center });

  // 글자 크기를 줄여 가며 A4 한 장에 맞춥니다.
  let plan = null;
  for (const size of [9.5, 9, 8.5, 8, 7.5]) {
    const lh = size * 1.45;
    const mainRows = [
      [L("보고번호"), V(card.reportNo, 5)],
      [L("환 자 명"), V(card.name), V(card.age || "      세", 1, true), L("성 별"), V(card.sex || "남 · 여", 2, true)],
      [L("구 분"), V(card.category, 2), L("소 속"), V(card.unit, 2)],
      [L("발생 시각"), V(card.occurred, 5, true)],
      [L("추정 병명", "AI 추정 · 진단 아님"), V(card.estimate, 5)],
    ].map(r => layoutRow(r, MAIN_COLS, size, lh));
    const typeRow = layoutRow([L("환자 유형"), V(card.patientType, 5)], MAIN_COLS, size, lh);
    const footRows = [
      [{ label: true, text: "훈 련 상 황", span: 4 }, { label: true, text: "전 송 · 인 계", span: 2 }],
      [L("훈 련 명"), V(card.training.title), L("구 간"), V(card.training.segment), L(h1.to || " "), V(h1.purpose)],
      [L("훈 련 장"), V(card.training.area), L("WBGT·군장"), V(card.training.conditions), L(h2.to || " "), V(h2.purpose)],
    ].map(r => layoutRow(r, FOOT_COLS, size, lh, 20));

    // 사고 내용(SBAR + 생체 기록) 블록
    const contentX = M + MAIN_COLS[0];
    const contentW = W - MAIN_COLS[0];
    const textW = contentW - 2 * PAD - 44;
    const sbarLines = filled
      ? [["S", "상황", sb.S], ["B", "배경", sb.B], ["A", "평가", sb.A], ["R", "요청", sb.R]].map(([k, label, t]) => ({ k, label, lines: wrap(t, R, size, textW) }))
      : [{ k: "", label: "", lines: wrap("경고 이상 상황이 생기면 SBAR 순서로 자동으로 채워집니다.", R, size, contentW - 2 * PAD) }];
    const sbarH = sbarLines.reduce((a, s) => a + s.lines.length * lh + 5, 0);
    const vitalsH = card.vitals.length ? 14 + 3 * (lh + 3) + 6 : 0;
    const contentH = PAD + sbarH + vitalsH + PAD;

    const noteLines = card.notes.flatMap(n => wrap(`· ${n}`, R, size - 0.5, W - 10));
    const srcText = card.sources.length
      ? `근거 문서(RAG): ${card.sources.map(s => `[${s.id}] ${s.title} › ${s.section}`).join(" · ")}`
      : filled ? "근거 문서: 규칙 템플릿 초안이라 없음 · AI로 정리하면 부대 지침 근거가 붙습니다" : "";
    const srcLines = srcText ? wrap(srcText, R, size - 1, W - 10) : [];
    const notesH = 16 + noteLines.length * (lh - 1) + srcLines.length * (lh - 2) + 4;

    const tableTop = M + 64;
    const fixed = mainRows.reduce((a, r) => a + r.h, 0) + typeRow.h + 10 + footRows.reduce((a, r) => a + r.h, 0) + 10 + notesH;
    const bottomLimit = PAGE_H - M - 26;
    const tallH = Math.max(contentH, bottomLimit - tableTop - fixed);
    plan = { size, lh, mainRows, typeRow, footRows, sbarLines, contentX, contentW, contentH, tallH, noteLines, srcLines, tableTop };
    if (tableTop + fixed + contentH <= bottomLimit) break;
  }

  const { size, lh, mainRows, typeRow, footRows, sbarLines, contentX, contentW, tallH, noteLines, srcLines, tableTop } = plan;

  // ── 머리 ──
  text(card.title, M, M + 16, { font: B, size: 22 });
  const metaX = M + W - 250;
  [["수 신 처", card.meta.to], ["작 성 자", card.meta.author], ["일      자", card.meta.date]].forEach(([k, v], i) => {
    text(`${k} :`, metaX, M + i * 14, { size: 8.5, color: C.muted });
    text(wrap(v || "", R, 8.5, 190)[0] || "", metaX + 52, M + i * 14, { size: 8.5 });
  });
  hline(M + 50, C.rule, 1.6);

  // ── 본 표 ──
  let top = tableTop;
  for (const row of mainRows) {
    drawRow(row, top, lh);
    top += row.h;
  }
  rect(M, top, MAIN_COLS[0], tallH, C.label);
  const tallLabel = [["사고 내용", B, size - 0.5, C.ink], ["SBAR", R, size - 2.5, C.muted]];
  let ly = top + tallH / 2 - lh;
  for (const [t, font, s, color] of tallLabel) {
    text(t, M + (MAIN_COLS[0] - width(t, font, s)) / 2, ly + (lh - s) / 2, { font, size: s, color });
    ly += lh;
  }
  rect(contentX, top, contentW, tallH);
  let y = top + PAD;
  for (const s of sbarLines) {
    if (s.k) {
      text(s.k, contentX + PAD, y + (lh - size) / 2, { font: B, size, color: C.rule });
      text(s.label, contentX + PAD + 13, y + (lh - size + 1.5) / 2, { size: size - 1.5, color: C.muted });
    }
    s.lines.forEach((line, i) => text(line, contentX + PAD + (s.k ? 44 : 0), y + i * lh + (lh - size) / 2, { size }));
    y += s.lines.length * lh + 5;
  }
  if (card.vitals.length) {
    y += 4;
    text("생체 기록 · 최근 30분", contentX + PAD, y, { font: B, size: size - 1 });
    y += 14;
    const labelW = 74;
    const colW = Math.min(52, (contentW - 2 * PAD - labelW) / card.vitals.length);
    const rows = [["시각", v => v.time], ["심부체온(°C)", v => v.core], ["심박(회/분)", v => v.hr]];
    for (const [label, pick] of rows) {
      rect(contentX + PAD, y, labelW, lh + 3, C.label);
      text(label, contentX + PAD + 5, y + (lh + 3 - (size - 1.5)) / 2, { font: B, size: size - 1.5 });
      card.vitals.forEach((v, i) => {
        const cx = contentX + PAD + labelW + i * colW;
        rect(cx, y, colW, lh + 3);
        const t = pick(v);
        text(t, cx + (colW - width(t, R, size - 1.5)) / 2, y + (lh + 3 - (size - 1.5)) / 2, { size: size - 1.5 });
      });
      y += lh + 3;
    }
  }
  top += tallH;
  drawRow(typeRow, top, lh);
  top += typeRow.h + 10;

  // ── 훈련 상황 · 전송 인계 ──
  for (const row of footRows) {
    drawRow(row, top, lh);
    top += row.h;
  }

  // ── 참고사항 ──
  top += 10;
  text("※ 참고사항", M, top, { font: B, size });
  top += 16;
  for (const line of noteLines) {
    text(line, M + 4, top, { size: size - 0.5 });
    top += lh - 1;
  }
  for (const line of srcLines) {
    text(line, M + 4, top, { size: size - 1, color: C.muted });
    top += lh - 2;
  }

  // ── 바닥 ──
  hline(PAGE_H - M - 16, C.rule, 1.2);
  text(`MED-CORE · ${card.disclaimer}`, M, PAGE_H - M - 10, { size: 7.5, color: C.muted });

  return pdf.save();
}
