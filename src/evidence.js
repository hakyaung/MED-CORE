const svgNs = "http://www.w3.org/2000/svg";

function createSvg(svg, label, height = 250) {
  const width = Math.max(280, Math.round(svg.getBoundingClientRect().width || 520));
  const accessibleLabel = svg.getAttribute("aria-label") || label;
  svg.replaceChildren();
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("height", String(height));
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  svg.setAttribute("aria-label", accessibleLabel);
  const caption = svg.closest(".evidence-card")?.querySelector(".chart-caption");
  if (caption) {
    if (!caption.id) caption.id = `${svg.id}-caption`;
    svg.setAttribute("aria-describedby", caption.id);
  }
  const title = node("title", {}, accessibleLabel);
  svg.append(title);
  return { width, height };
}

function node(tag, attrs = {}, text) {
  const element = document.createElementNS(svgNs, tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value !== undefined && value !== null) element.setAttribute(key, String(value));
  }
  if (text !== undefined) element.textContent = text;
  return element;
}

function addText(svg, x, y, text, className = "ev-axis-label", anchor = "middle") {
  svg.append(node("text", { x, y, class: className, "text-anchor": anchor }, text));
}

function renderLine(id, data, options) {
  const svg = document.getElementById(id);
  if (!svg) return;
  const label = options.label;
  const { width } = createSvg(svg, label, 250);
  const margin = { top: 24, right: 16, bottom: 38, left: 48 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = 250 - margin.top - margin.bottom;
  const x = i => margin.left + (data.length === 1 ? plotWidth / 2 : (plotWidth * i) / (data.length - 1));
  const y = value => margin.top + plotHeight * (1 - value / options.max);

  for (const tick of options.ticks) {
    const yy = y(tick);
    svg.append(node("line", { x1: margin.left, x2: width - margin.right, y1: yy, y2: yy, class: "ev-gridline" }));
    addText(svg, margin.left - 8, yy + 4, options.tickFormat(tick), "ev-axis-label", "end");
  }

  const path = data.map((item, index) => `${index === 0 ? "M" : "L"}${x(index)},${y(item.value)}`).join(" ");
  svg.append(node("path", { d: path, class: options.secondary ? "ev-line ev-line-secondary" : "ev-line" }));
  data.forEach((item, index) => {
    const cx = x(index);
    const cy = y(item.value);
    const dot = node("circle", { cx, cy, r: 4.5, class: options.secondary ? "ev-point ev-point-secondary" : "ev-point" });
    dot.append(node("title", {}, `${item.label}: ${options.valueFormat(item.value)}`));
    svg.append(dot);
    const dy = options.labelDy ? options.labelDy(item, index) : -11;
    addText(svg, cx, cy + dy, options.valueFormat(item.value), "ev-value");
    addText(svg, cx, 250 - 12, item.label, "ev-axis-label");
  });
}

function renderBars(id, data, options) {
  const svg = document.getElementById(id);
  if (!svg) return;
  const { width } = createSvg(svg, options.label, 250);
  const margin = { top: 22, right: 14, bottom: 48, left: 48 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = 250 - margin.top - margin.bottom;
  const y = value => margin.top + plotHeight * (1 - value / options.max);

  for (const tick of options.ticks) {
    const yy = y(tick);
    svg.append(node("line", { x1: margin.left, x2: width - margin.right, y1: yy, y2: yy, class: "ev-gridline" }));
    addText(svg, margin.left - 8, yy + 4, options.tickFormat(tick), "ev-axis-label", "end");
  }

  const step = plotWidth / data.length;
  const barWidth = Math.min(52, step * 0.5);
  data.forEach((item, index) => {
    const barHeight = plotHeight * item.value / options.max;
    const bx = margin.left + step * index + (step - barWidth) / 2;
    const by = margin.top + plotHeight - barHeight;
    const bar = node("rect", { x: bx, y: by, width: barWidth, height: barHeight, rx: 5, class: item.secondary ? "ev-bar ev-bar-secondary" : "ev-bar" });
    bar.append(node("title", {}, `${item.label}: ${options.valueFormat(item.value)}${item.uncertainty ? ` ± ${item.uncertainty}` : ""}`));
    svg.append(bar);
    if (item.uncertainty) {
      const upper = y(item.value + item.uncertainty);
      const lower = y(Math.max(0, item.value - item.uncertainty));
      const center = bx + barWidth / 2;
      svg.append(node("line", { x1: center, x2: center, y1: upper, y2: lower, class: "ev-errorbar" }));
      svg.append(node("line", { x1: center - 6, x2: center + 6, y1: upper, y2: upper, class: "ev-errorbar" }));
      svg.append(node("line", { x1: center - 6, x2: center + 6, y1: lower, y2: lower, class: "ev-errorbar" }));
    }
    const labelTop = item.uncertainty ? y(item.value + item.uncertainty) : by;
    addText(svg, bx + barWidth / 2, Math.max(14, labelTop - 7), options.labelFormat ? options.labelFormat(item) : options.valueFormat(item.value), "ev-value");
    addText(svg, bx + barWidth / 2, 250 - 12, item.label, "ev-axis-label");
  });
}

function renderHorizontal(id, data, options) {
  const svg = document.getElementById(id);
  if (!svg) return;
  const { width } = createSvg(svg, options.label, options.height || 250);
  const height = options.height || 250;
  const margin = { top: 22, right: options.right || 58, bottom: 30, left: options.left || 108 };
  const plotWidth = width - margin.left - margin.right;
  const rowHeight = (height - margin.top - margin.bottom) / data.length;
  const x = value => margin.left + (plotWidth * value) / options.max;
  const tickValues = options.ticks || [0, options.max / 2, options.max];

  for (const tick of tickValues) {
    const xx = x(tick);
    svg.append(node("line", { x1: xx, x2: xx, y1: margin.top - 5, y2: height - margin.bottom + 3, class: "ev-gridline" }));
    addText(svg, xx, height - 7, options.tickFormat(tick), "ev-axis-label");
  }

  data.forEach((item, index) => {
    const cy = margin.top + rowHeight * index + rowHeight / 2;
    addText(svg, margin.left - 9, cy + 4, item.label, "ev-axis-label", "end");
    const end = x(item.value);
    const bar = node("rect", {
      x: margin.left,
      y: cy - 10,
      width: Math.max(0, end - margin.left),
      height: 20,
      rx: 5,
      class: item.secondary ? "ev-bar ev-bar-secondary" : "ev-bar",
    });
    bar.append(node("title", {}, `${item.label}: ${options.valueFormat(item.value)}`));
    svg.append(bar);
    const textX = end + 6;
    const label = options.valueFormat(item.value);
    const anchor = textX + label.length * 6.5 > width - 2 ? "end" : "start";
    addText(svg, anchor === "end" ? end - 5 : textX, cy + 4, label, "ev-value", anchor);
  });
}

function renderRmse(id, data) {
  const svg = document.getElementById(id);
  if (!svg) return;
  const { width } = createSvg(svg, "심부체온 추정 연구의 위치별 RMSE 평균과 표준편차", 250);
  const height = 250;
  const margin = { top: 22, right: 96, bottom: 30, left: 92 };
  const plotWidth = width - margin.left - margin.right;
  const rowHeight = (height - margin.top - margin.bottom) / data.length;
  const max = 0.35;
  const x = value => margin.left + (plotWidth * value) / max;

  for (const tick of [0, 0.1, 0.2, 0.3]) {
    const xx = x(tick);
    svg.append(node("line", { x1: xx, x2: xx, y1: margin.top - 5, y2: height - margin.bottom + 3, class: "ev-gridline" }));
    addText(svg, xx, height - 7, tick.toFixed(1), "ev-axis-label");
  }
  data.forEach((item, index) => {
    const cy = margin.top + rowHeight * index + rowHeight / 2;
    addText(svg, margin.left - 8, cy + 4, item.label, "ev-axis-label", "end");
    const low = x(item.mean - item.sd);
    const high = x(item.mean + item.sd);
    const mean = x(item.mean);
    svg.append(node("line", { x1: low, x2: high, y1: cy, y2: cy, class: "ev-errorbar" }));
    svg.append(node("line", { x1: low, x2: low, y1: cy - 5, y2: cy + 5, class: "ev-errorbar" }));
    svg.append(node("line", { x1: high, x2: high, y1: cy - 5, y2: cy + 5, class: "ev-errorbar" }));
    svg.append(node("circle", { cx: mean, cy, r: 4.5, class: "ev-point" }));
    addText(svg, high + 5, cy + 4, `${item.mean.toFixed(2)} ± ${item.sd.toFixed(2)}`, "ev-value", "start");
  });
}

function renderAgreement(id) {
  const svg = document.getElementById(id);
  if (!svg) return;
  const { width } = createSvg(svg, "USARIEM 심박 기반 심부체온 추정의 편향과 일치 한계", 250);
  const margin = { left: 38, right: 18 };
  const min = -0.8;
  const max = 0.8;
  const x = value => margin.left + ((value - min) / (max - min)) * (width - margin.left - margin.right);
  const centerY = 105;

  for (const tick of [-0.6, -0.3, 0, 0.3, 0.6]) {
    const xx = x(tick);
    svg.append(node("line", { x1: xx, x2: xx, y1: 54, y2: 146, class: "ev-gridline" }));
    addText(svg, xx, 164, tick === 0 ? "0" : tick.toFixed(1), "ev-axis-label");
  }

  const low = x(-0.63);
  const high = x(0.63);
  svg.append(node("line", { x1: low, x2: high, y1: centerY, y2: centerY, class: "ev-errorbar" }));
  svg.append(node("line", { x1: low, x2: low, y1: centerY - 9, y2: centerY + 9, class: "ev-errorbar" }));
  svg.append(node("line", { x1: high, x2: high, y1: centerY - 9, y2: centerY + 9, class: "ev-errorbar" }));
  svg.append(node("circle", { cx: x(-0.03), cy: centerY, r: 5, class: "ev-point" }));
  addText(svg, width / 2, 30, "오차 범위 (°C)", "ev-axis-label");
  addText(svg, width / 2, 204, "LoA ±0.63°C · 편향 −0.03°C", "ev-value");
}

const percent = value => `${value}%`;
const people = value => value.toLocaleString("ko-KR");

function drawEvidenceCharts() {
  renderLine("ev-military-cases", [
    { label: "2021", value: 123 }, { label: "2022", value: 174 },
    { label: "2023", value: 188 }, { label: "2024", value: 204 },
  ], { label: "군 온열질환 치료 인원 · 연간", max: 240, ticks: [0, 60, 120, 180, 240], tickFormat: people, valueFormat: people });

  renderLine("ev-military-severe", [
    { label: "2021", value: 76 }, { label: "2022", value: 82 },
    { label: "2023", value: 61 }, { label: "2024", value: 73 },
  ], { label: "군내 온열질환 중증 비율 · 연간", max: 100, ticks: [0, 20, 40, 60, 80, 100], tickFormat: percent, valueFormat: percent, secondary: true });

  renderLine("ev-kdca-cases", [
    { label: "2021", value: 1376 }, { label: "2022", value: 1564 }, { label: "2023", value: 2818 },
    { label: "2024", value: 3704 }, { label: "2025", value: 4460 }, { label: "2026*", value: 4066 },
  ], { label: "질병관리청 온열질환 응급실감시 신고 인원 · 연도별", max: 5000, ticks: [0, 1000, 2000, 3000, 4000, 5000], tickFormat: people, valueFormat: people, labelDy: (item) => item.label === "2026*" ? 18 : -11 });

  renderLine("ev-kdca-deaths", [
    { label: "2021", value: 20 }, { label: "2022", value: 9 }, { label: "2023", value: 32 },
    { label: "2024", value: 34 }, { label: "2025", value: 29 }, { label: "2026*", value: 36 },
  ], { label: "질병관리청 온열질환 추정 사망 신고 · 연도별", max: 40, ticks: [0, 10, 20, 30, 40], tickFormat: people, valueFormat: people, secondary: true, labelDy: item => item.label === "2026*" ? 18 : -11 });

  renderHorizontal("ev-kdca-places", [
    { label: "실외 작업장", value: 1431 }, { label: "논밭", value: 542 },
    { label: "길가", value: 522 }, { label: "실내 작업장", value: 359, secondary: true },
    { label: "운동장·공원", value: 237 }, { label: "집", value: 237, secondary: true },
  ], { label: "2025년 온열질환 발생 주요 장소 · 일부 장소", max: 1600, ticks: [0, 500, 1000, 1500], tickFormat: people, valueFormat: people, height: 280, left: 104, right: 56 });

  renderBars("ev-kdca-peak", [
    { label: "전체 신고", value: 38.0 }, { label: "추정 사망", value: 44.4, secondary: true },
  ], { label: "2026년 8월 1~10일 전체 대비 비중", max: 50, ticks: [0, 10, 20, 30, 40, 50], tickFormat: percent, valueFormat: value => `${value.toFixed(1)}%` });

  renderBars("ev-kdca-months", [
    { label: "5월", value: 63 }, { label: "6월", value: 416 }, { label: "7월", value: 2477 },
    { label: "8월", value: 1315 }, { label: "9월", value: 189 },
  ], { label: "2025년 월별 온열질환 응급실감시 신고", max: 3000, ticks: [0, 1000, 2000, 3000], tickFormat: people, valueFormat: people });

  renderBars("ev-telemedicine", [
    { label: "운영", value: 26, secondary: true }, { label: "미운영", value: 74 },
  ], { label: "격오지 부대 원격진료 운영 비율", max: 100, ticks: [0, 20, 40, 60, 80, 100], tickFormat: percent, valueFormat: percent, labelFormat: item => percent(item.value) });

  renderRmse("ev-core-rmse", [
    { label: "가슴", mean: 0.18, sd: 0.04 },
    { label: "갈비뼈", mean: 0.18, sd: 0.09 },
    { label: "흉골", mean: 0.20, sd: 0.10 },
  ]);

  renderAgreement("ev-usariem");

  renderHorizontal("ev-ectemp-sensitivity", [
    { label: "38.0° 초과", value: 96 }, { label: "38.5° 초과", value: 88 },
    { label: "38.75° 초과", value: 73 }, { label: "39.0° 초과", value: 48 },
  ], { label: "ECTemp 추정 임계값별 민감도 · 엘리트 선수 연구", max: 100, ticks: [0, 25, 50, 75, 100], tickFormat: percent, valueFormat: percent, height: 250, left: 91, right: 50 });

  renderBars("ev-cold-sensor-bias", [
    { label: "온화 23.2°", value: 0.09, secondary: true }, { label: "혹한 −18.7°", value: 2.16 },
  ], { label: "이중 센서의 환경별 식도 기준 평균 편향 · n=21", max: 3, ticks: [0, 1, 2, 3], tickFormat: value => `${value.toFixed(0)}°C`, valueFormat: value => `+${value.toFixed(2)}°C` });

  renderHorizontal("ev-ktas-reliability", [
    { label: "가중 κ", value: 0.73 }, { label: "관찰 일치도", value: 0.77, secondary: true },
  ], { label: "KTAS 간호사 간 분류 신뢰도 · 성인 자료", max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], tickFormat: value => value.toFixed(2), valueFormat: value => value.toFixed(2), height: 250, left: 98, right: 42 });

  renderHorizontal("ev-ktas", [
    { label: "민감도", value: 91.6 }, { label: "특이도", value: 58.1, secondary: true },
    { label: "양성예측도", value: 9.7, secondary: true }, { label: "음성예측도", value: 99.3 },
  ], { label: "KTAS 예측 타당도 지표 · 단일 연구", max: 100, ticks: [0, 25, 50, 75, 100], tickFormat: percent, valueFormat: percent, height: 250, left: 88, right: 58 });

  renderBars("ev-sbar", [
    { label: "SBAR 교육 전", value: 102 }, { label: "SBAR 교육 후", value: 25, secondary: true },
  ], { label: "단일 응급실에서 보고된 오류 건수 · 각 3개월", max: 120, ticks: [0, 30, 60, 90, 120], tickFormat: people, valueFormat: people });

  renderBars("ev-sleep-temp", [
    { label: "수면박탈", value: 0.7 }, { label: "정상수면", value: 0.5, secondary: true },
  ], { label: "운동 중 식도 온도 변화 · 5명 남성", max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], tickFormat: value => value.toFixed(2), valueFormat: value => `${value.toFixed(1)}°C` });

  renderBars("ev-hisi", [
    { label: "수면박탈 후", value: 28, uncertainty: 16 }, { label: "대조 조건", value: 20, uncertainty: 16, secondary: true },
  ], { label: "열질환 증상지수 HISI · 여성 9명", max: 50, ticks: [0, 10, 20, 30, 40, 50], tickFormat: people, valueFormat: people, labelFormat: item => `${item.value} ± ${item.uncertainty}` });
}

drawEvidenceCharts();
let resizeFrame = 0;
window.addEventListener("resize", () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(drawEvidenceCharts);
}, { passive: true });
