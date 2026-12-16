// 응급환자 개인카드 → Word(.docx). 표 배치는 PDF·화면 미리보기와 같습니다.
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeightRule,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlignTable,
  WidthType,
} from "docx";

const FONT = { ascii: "Malgun Gothic", hAnsi: "Malgun Gothic", eastAsia: "맑은 고딕", cs: "Malgun Gothic" };
const RULE = "3F4A9C";
const LINE = "B9B9C3";
const LABEL = "ECECEF";
const MUTED = "6B6B75";
const CONTENT_W = 11906 - 2 * 850; // A4 폭에서 좌우 여백을 뺀 값(twip)
const scale = cols => {
  const total = cols.reduce((a, b) => a + b, 0);
  const out = cols.map(c => Math.round((c / total) * CONTENT_W));
  out[out.length - 1] += CONTENT_W - out.reduce((a, b) => a + b, 0);
  return out;
};
const MAIN = scale([74, 165, 68, 68, 68, 68.28]);
const FOOT = scale([64, 140, 66, 100, 50, 91.28]);

const border = { style: BorderStyle.SINGLE, size: 4, color: LINE };
const BORDERS = { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border };
const NONE = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const NO_BORDERS = { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE };

// 본문 글자 크기(반 포인트). 글이 길면 cardToDocx가 줄여 한 장에 맞춥니다. 문서 객체는 동기로 만들어지므로 요청끼리 섞이지 않습니다.
let BASE = 19;
const run = (text, o = {}) => new TextRun({ text: String(text ?? ""), font: FONT, size: o.size ?? BASE, bold: o.bold, color: o.color });
const para = (children, o = {}) =>
  new Paragraph({ children: Array.isArray(children) ? children : [children], alignment: o.center ? AlignmentType.CENTER : o.right ? AlignmentType.RIGHT : AlignmentType.LEFT, spacing: { before: o.before ?? 0, after: o.after ?? 0 }, border: o.border });
const span = (cols, i, n) => cols.slice(i, i + n).reduce((a, b) => a + b, 0);

function makeRow(cols, cells, height) {
  let i = 0;
  const children = cells.map(c => {
    const n = c.span || 1;
    const width = { size: span(cols, i, n), type: WidthType.DXA };
    i += n;
    const kids = c.children || [para(run(c.text || " ", { bold: c.label, size: c.label ? 18 : BASE }), { center: c.label || c.center })];
    if (c.sub) kids.push(para(run(c.sub, { size: 14, color: MUTED }), { center: true }));
    return new TableCell({
      children: kids,
      columnSpan: n > 1 ? n : undefined,
      width,
      verticalAlign: c.top ? VerticalAlignTable.TOP : VerticalAlignTable.CENTER,
      shading: c.label ? { fill: LABEL, type: ShadingType.CLEAR, color: "auto" } : undefined,
      margins: { top: 70, bottom: 70, left: 110, right: 110 },
    });
  });
  return new TableRow({ children, height: { value: height ?? 400, rule: HeightRule.ATLEAST }, cantSplit: true });
}

const table = (cols, rows, borders = BORDERS) =>
  new Table({ rows, columnWidths: cols, width: { size: CONTENT_W, type: WidthType.DXA }, layout: TableLayoutType.FIXED, borders });

export async function cardToDocx(card) {
  const filled = card.status === "filled";
  const sb = card.sbar;
  const textLength = [sb.S, sb.B, sb.A, sb.R, card.estimate, card.patientType, ...card.notes].join("").length;
  const dense = textLength > 700;
  BASE = textLength > 900 ? 16 : dense ? 17 : 19;
  const [h1 = {}, h2 = {}] = card.handover;
  const L = (text, sub) => ({ label: true, text, sub });
  const V = (text, s = 1, center = false) => ({ text, span: s, center });

  const header = table(
    [Math.round(CONTENT_W * 0.52), CONTENT_W - Math.round(CONTENT_W * 0.52)],
    [
      new TableRow({
        children: [
          new TableCell({ children: [para(run(card.title, { bold: true, size: 44 }))], verticalAlign: VerticalAlignTable.BOTTOM, width: { size: Math.round(CONTENT_W * 0.52), type: WidthType.DXA } }),
          new TableCell({
            children: [["수 신 처", card.meta.to], ["작 성 자", card.meta.author], ["일      자", card.meta.date]].map(([k, v]) =>
              para([run(`${k} :  `, { size: 17, color: MUTED }), run(v || "", { size: 17 })]),
            ),
            width: { size: CONTENT_W - Math.round(CONTENT_W * 0.52), type: WidthType.DXA },
          }),
        ],
      }),
    ],
    NO_BORDERS,
  );
  const rule = para(run(""), { border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: RULE, space: 2 } }, after: 160 });

  const sbarParas = filled
    ? [["S", "상황", sb.S], ["B", "배경", sb.B], ["A", "평가", sb.A], ["R", "요청", sb.R]].map(([k, label, t]) =>
        para([run(`${k}  `, { bold: true, color: RULE }), run(`${label}   `, { size: 15, color: MUTED }), run(t)], { after: 100 }),
      )
    : [para(run("경고 이상 상황이 생기면 SBAR 순서로 자동으로 채워집니다.", { color: MUTED }))];
  const content = [...sbarParas];
  if (card.vitals.length) {
    const labelW = 1500;
    const colW = Math.min(900, Math.floor((span(MAIN, 1, 5) - 300 - labelW) / card.vitals.length));
    const vcols = [labelW, ...card.vitals.map(() => colW)];
    const vrow = (label, pick) =>
      new TableRow({
        children: [
          new TableCell({ children: [para(run(label, { bold: true, size: 16 }))], shading: { fill: LABEL, type: ShadingType.CLEAR, color: "auto" }, width: { size: labelW, type: WidthType.DXA } }),
          ...card.vitals.map(v => new TableCell({ children: [para(run(pick(v), { size: 16 }), { center: true })], width: { size: colW, type: WidthType.DXA } })),
        ],
      });
    content.push(para(run("생체 기록 · 최근 30분", { bold: true, size: 17 }), { before: 120, after: 60 }));
    content.push(
      new Table({
        rows: [vrow("시각", v => v.time), vrow("심부체온(°C)", v => v.core), vrow("심박(회/분)", v => v.hr)],
        columnWidths: vcols,
        width: { size: vcols.reduce((a, b) => a + b, 0), type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        borders: BORDERS,
      }),
    );
    content.push(para(run("")));
  }

  const main = table(MAIN, [
    makeRow(MAIN, [L("보고번호"), V(card.reportNo, 5)]),
    makeRow(MAIN, [L("환 자 명"), V(card.name), V(card.age || "      세", 1, true), L("성 별"), V(card.sex || "남 · 여", 2, true)]),
    makeRow(MAIN, [L("구 분"), V(card.category, 2), L("소 속"), V(card.unit, 2)]),
    makeRow(MAIN, [L("발생 시각"), V(card.occurred, 5, true)]),
    makeRow(MAIN, [L("추정 병명", "AI 추정 · 진단 아님"), V(card.estimate, 5)]),
    makeRow(MAIN, [L("사고 내용", "SBAR"), { span: 5, top: true, children: content }], dense ? 3000 : 5200),
    makeRow(MAIN, [L("환자 유형"), V(card.patientType, 5)]),
  ]);
  const foot = table(FOOT, [
    makeRow(FOOT, [{ label: true, text: "훈 련 상 황", span: 4 }, { label: true, text: "전 송 · 인 계", span: 2 }]),
    makeRow(FOOT, [L("훈 련 명"), V(card.training.title), L("구 간"), V(card.training.segment), L(h1.to || " "), V(h1.purpose)]),
    makeRow(FOOT, [L("훈 련 장"), V(card.training.area), L("WBGT·군장"), V(card.training.conditions), L(h2.to || " "), V(h2.purpose)]),
  ]);

  const srcText = card.sources.length
    ? `근거 문서(RAG): ${card.sources.map(s => `[${s.id}] ${s.title} › ${s.section}`).join(" · ")}`
    : filled ? "근거 문서: 규칙 템플릿 초안이라 없음 · AI로 정리하면 부대 지침 근거가 붙습니다" : "";
  const notes = [
    para(run("※ 참고사항", { bold: true }), { before: 160, after: 60 }),
    ...card.notes.map(n => para(run(`· ${n}`, { size: BASE - 1 }), { after: 40 })),
    ...(srcText ? [para(run(srcText, { size: 16, color: MUTED }), { before: 60 })] : []),
  ];

  const doc = new Document({
    creator: "MED-CORE",
    title: `${card.title} ${card.reportNo}`.trim(),
    description: "SBAR 보고 · 응급환자 개인카드",
    styles: { default: { document: { run: { font: FONT, size: 19 } } } },
    sections: [
      {
        properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 850, bottom: 850, left: 850, right: 850, footer: 400 } } },
        footers: {
          default: new Footer({
            children: [para(run(`MED-CORE · ${card.disclaimer}`, { size: 15, color: MUTED }), { border: { top: { style: BorderStyle.SINGLE, size: 10, color: RULE, space: 4 } } })],
          }),
        },
        children: [header, rule, main, para(run(""), { after: 120 }), foot, ...notes],
      },
    ],
  });
  return Packer.toBuffer(doc);
}
