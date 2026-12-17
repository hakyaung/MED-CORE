const viewer = document.getElementById("medcoreModel");

if (viewer) {
  const status = document.getElementById("modelState");
  const title = document.getElementById("modelFocusTitle");
  const description = document.getElementById("modelFocusDescription");
  const overlay = document.getElementById("modelAnnotations");
  const leaders = overlay?.querySelector(".model-leaders");
  const legend = document.getElementById("modelLegend");
  const labelsToggle = document.getElementById("modelLabels");
  const initialView = { focus: "system", angle: "front" };
  const state = { ...initialView, autoRotate: false, labels: true, part: null, ready: false };

  const focuses = {
    system: {
      title: "전체 시스템",
      description: "전술 생체 패치, 패치 센서 스택, 분대장 엣지 단말을 한 장면에 배치했습니다.",
      target: [0.15, 0.95, 0],
      radius: 7.5,
    },
    soldier: {
      title: "착용 병사",
      description: "전신 장구 모델과 소매 안 위팔 뒤쪽(삼두) 패치·스트랩을 확인합니다. 병사 모델은 공개 CC0 참고 모델이며 한국군 제식 장구 재현은 아닙니다.",
      target: [-1.78, 1.0, 0],
      radius: 4.0,
    },
    patch: {
      title: "위팔 패치",
      description: "위팔 뒤쪽 삼두근 아래쪽, 팔꿈치 몇 cm 위에 착용합니다. 점착식이 아니라 패치 양쪽 슬롯에 신축성 스트랩을 끼워 팔에 감고 팔 바깥쪽 벨크로로 조이며, 군복 소매 안에서 피부에 직접 닿게 착용합니다. 뒤에서 본 시점이며, 모델은 소매 일부를 잘라 내부를 보여 줍니다.",
      target: [-1.44, 1.21, -0.115],
      radius: 0.9,
      angle: "back",
    },
    stack: {
      title: "센서 분해도",
      description: "이중 온도 지점, 광학 PPG, 움직임 보정 IMU, MCU/BLE, 저프로파일 배터리, 피부 접촉면(센서 창)과 양쪽 스트랩 슬롯을 분해 개념으로 보여줍니다.",
      target: [0.28, 1.36, 0.02],
      radius: 2.75,
    },
    terminal: {
      title: "현장 단말",
      description: "분대장 로컬 엣지 단말의 개념 외형입니다. 화면의 수치와 경고는 실측값이 아닌 시연용 가상 데이터입니다.",
      target: [2.2, 1.1, 0.05],
      radius: 2.0,
    },
  };

  const angles = {
    front: { label: "정면", theta: 0, phi: 75 },
    left: { label: "좌측", theta: -90, phi: 75 },
    right: { label: "우측", theta: 90, phi: 75 },
    back: { label: "후면", theta: 180, phi: 75 },
    top: { label: "상단", theta: 0, phi: 25 },
  };

  // Label anchors are glTF scene coordinates (metres, y up) taken from med-core-system.glb.
  // "normal" decides from which side a label is shown: model-viewer hides it when the camera is behind it.
  const UP = [0, 1, 0];
  const FRONT = [0, 0, 1];
  const BACK = [0, 0, -1];

  const annotations = {
    system: {
      clear: [],
      parts: [
        { id: "sys-soldier", side: "top", normal: UP, pos: [-1.781, 1.871, 0.109], label: "① 착용 병사 · 위팔 뒤쪽 패치", go: "soldier" },
        { id: "sys-stack", side: "top", normal: UP, pos: [0.28, 1.995, 0.03], label: "② 센서 패치 · 10배 확대 분해도", go: "stack" },
        { id: "sys-ble", side: "top", normal: UP, pos: [1.348, 1.415, 0.072], label: "BLE 무선 전송", desc: "패치가 계산한 값을 BLE로 분대장 엣지 단말에 보냅니다. 장면의 점선은 연결을 나타내는 개념 표현입니다." },
        { id: "sys-terminal", side: "top", normal: UP, pos: [2.2, 1.575, 0.05], label: "③ 분대장 엣지 단말", go: "terminal" },
      ],
    },
    soldier: {
      clear: [[-1.36, 1.15, 0]],
      parts: [
        { id: "sol-model", side: "top", normal: [0, 0.3, 0.95], pos: [-1.781, 1.871, 0.109], label: "착용 병사 · CC0 참고 모델", desc: "공개 CC0 병사 모델에 패치를 배치했습니다. 한국군 제식 장구를 재현한 모델은 아닙니다." },
        { id: "sol-patch", side: "right", normal: FRONT, pos: [-1.399, 1.205, -0.024], label: "위팔 뒤쪽 패치 · 스트랩 착용", go: "patch" },
      ],
    },
    patch: {
      // Seen from behind: screen left is the outer side of the arm, screen right the torso side.
      clear: [[-1.37, 1.21, -0.06], [-1.52, 1.21, -0.14]],
      parts: [
        { id: "pat-sleeve", side: "left", normal: BACK, pos: [-1.425, 1.233, -0.127], label: "군복 소매 · 절개해 표시", desc: "실제로는 패치와 스트랩이 군복 소매 안에 있습니다. 모델은 안쪽이 보이도록 소매 일부를 잘라 표현했습니다." },
        { id: "pat-strap", side: "left", normal: [0.966, 0, -0.259], pos: [-1.394, 1.205, -0.077], label: "신축성 스트랩 · 벨크로", desc: "패치 양쪽 슬롯에 끼운 신축성 스트랩을 위팔에 감고 팔 바깥쪽 벨크로로 조입니다. 점착식이 아닙니다." },
        { id: "pat-body", side: "right", normal: BACK, pos: [-1.468, 1.211, -0.148], label: "센서 패치 · 50 × 35 mm", desc: "위팔 뒤쪽 삼두근 아래쪽, 팔꿈치 몇 cm 위에 오는 패치입니다. 센서 창이 있는 면이 피부에 닿습니다." },
        { id: "pat-slot", side: "right", normal: BACK, pos: [-1.493, 1.198, -0.147], label: "양쪽 스트랩 슬롯", desc: "패치 하우징 양쪽 끝의 슬롯입니다. 스트랩을 끼운 뒤 접어서 고정합니다." },
      ],
    },
    stack: {
      clear: [[-0.13, 0.845, 0.05], [0.69, 0.845, 0.05]],
      parts: [
        { id: "stk-outside", side: "note", normal: FRONT, pos: [0.28, 2.07, 0.03], label: "바깥쪽 ↑" },
        { id: "stk-cover", side: "right", normal: FRONT, pos: [0.44, 1.875, 0.053], label: "유연 상부 커버", desc: "패치 바깥쪽(소매 쪽)을 덮어 내부 전자부를 보호하는 유연 커버 개념입니다. 소재와 방수 등급은 정하지 않았습니다." },
        { id: "stk-battery", side: "right", normal: FRONT, pos: [0.395, 1.645, 0.062], label: "저프로파일 배터리", desc: "패치 두께를 줄이기 위한 얇은 배터리 개념입니다. 용량과 사용 시간은 정하지 않았습니다." },
        { id: "stk-ppg", side: "right", normal: FRONT, pos: [0.39, 1.455, 0.08], label: "광학 PPG · 심박", desc: "녹색 LED와 포토다이오드로 혈류 변화를 읽어 심박을 계산합니다. 피부 쪽 센서 창을 통해 측정합니다." },
        { id: "stk-mcu", side: "left", normal: FRONT, pos: [0.178, 1.425, 0.072], label: "MCU · BLE 무선", desc: "센서 신호를 처리하고 BLE로 분대장 엣지 단말에 보냅니다." },
        { id: "stk-imu", side: "right", normal: FRONT, pos: [0.39, 1.34, 0.068], label: "IMU · 심박 움직임 보정", desc: "3축 가속도계로 팔 움직임을 재서 PPG 심박 신호에 섞이는 움직임 잡음을 보정합니다." },
        { id: "stk-thermal", side: "left", normal: FRONT, pos: [0.159, 1.125, 0.083], label: "T1 · T2 이중 온도", desc: "얇은 단열층을 사이에 두고 피부 쪽(T1)과 바깥쪽(T2) 온도를 재고, 그 차이로 열 흐름을 계산해 심부체온을 추정합니다(DHF 개념)." },
        { id: "stk-strap", side: "right", normal: FRONT, pos: [0.6, 0.88, 0.101], label: "양쪽 스트랩 슬롯 · 신축성 밴드", desc: "점착식이 아니라 하우징 양쪽 슬롯에 신축성 스트랩을 끼워 위팔에 감아 고정합니다." },
        { id: "stk-base", side: "left", normal: FRONT, pos: [0.24, 0.765, 0.065], label: "하우징 바닥 · 피부 접촉면", desc: "피부에 닿는 면입니다. 온도 센서 창과, 녹색 LED·포토다이오드가 있는 PPG 광학 창이 이 면에 있습니다." },
        { id: "stk-skin", side: "note", normal: FRONT, pos: [0.28, 0.695, 0.05], label: "피부 쪽 ↓" },
      ],
    },
    terminal: {
      clear: [[1.91, 1.1, 0.13], [2.49, 1.1, 0.13]],
      parts: [
        { id: "trm-header", side: "left", normal: FRONT, pos: [2.0, 1.41, 0.165], label: "엣지 AI · 오프라인 동작", desc: "패치 데이터를 외부망 없이 단말 안에서 처리하는 로컬 엣지 AI 개념입니다." },
        { id: "trm-alert", side: "right", normal: FRONT, pos: [2.37, 1.26, 0.168], label: "개인 경고 · A-03", desc: "기준을 넘을 위험이 있는 병사를 번호(A-03)와 단계(경고)로 표시합니다. 화면 값은 시연용 가상 데이터입니다." },
        { id: "trm-trend", side: "right", normal: FRONT, pos: [2.36, 1.1, 0.178], label: "생체 신호 추세", desc: "최근 생체 신호 변화를 그래프로 보여 줍니다. 시연용 가상 데이터입니다." },
        { id: "trm-reading", side: "left", normal: FRONT, pos: [2.0, 0.945, 0.17], label: "심부체온 추정 · 심박", desc: "패치에서 받은 값으로 계산한 심부체온 추정치(37.74°C)와 심박(168회/분)입니다. 시연값입니다." },
        { id: "trm-forecast", side: "left", normal: FRONT, pos: [2.0, 0.82, 0.17], label: "기준 도달 예측", desc: "지금 추세가 이어지면 개인 기준 38.1°C에 약 19분 뒤 도달한다는 예측입니다. 시연값입니다." },
        { id: "trm-keys", side: "right", normal: FRONT, pos: [2.32, 0.684, 0.168], label: "물리 버튼 · 측면 경보 키", desc: "화면 아래 물리 버튼 3개와 측면 경보 키입니다. 버튼 기능은 정하지 않은 개념 외형입니다." },
      ],
    },
  };

  const SVG_NS = "http://www.w3.org/2000/svg";
  const COMPACT_WIDTH = 560;
  const GAP = 24;
  const PAD = 8;
  const SPACING = 6;
  const TOP_LINE = 22;
  const parts = new Map();
  const groupClear = new Map();

  function vec(values) {
    return values.map(value => `${value}m`).join(" ");
  }

  function anchorElement(slot, position, normal) {
    const anchor = document.createElement("span");
    anchor.className = "model-anchor";
    anchor.slot = `hotspot-${slot}`;
    anchor.dataset.position = vec(position);
    anchor.dataset.normal = normal.join(" ");
    anchor.setAttribute("aria-hidden", "true");
    viewer.appendChild(anchor);
  }

  function buildAnnotations() {
    if (!overlay || !leaders) return;
    for (const [group, config] of Object.entries(annotations)) {
      const clearSlots = config.clear.map((position, index) => {
        const slot = `${group}-clear-${index}`;
        anchorElement(slot, position, UP);
        return slot;
      });
      groupClear.set(group, clearSlots);

      let number = 0;
      config.parts.forEach((part, order) => {
        anchorElement(part.id, part.pos, part.normal);
        const note = part.side === "note";
        const label = document.createElement(note ? "span" : "button");
        label.className = `model-label${note ? " note" : ""}${part.go ? " go" : ""}`;
        label.textContent = part.label;
        label.hidden = true;
        if (!note) {
          label.type = "button";
          label.setAttribute("aria-pressed", "false");
          label.addEventListener("click", () => activatePart(part.id));
        } else {
          label.setAttribute("aria-hidden", "true");
        }
        overlay.appendChild(label);

        const line = document.createElementNS(SVG_NS, "path");
        const dot = document.createElementNS(SVG_NS, "g");
        dot.setAttribute("class", "model-dot");
        const circle = document.createElementNS(SVG_NS, "circle");
        circle.setAttribute("r", "4.5");
        const numberText = document.createElementNS(SVG_NS, "text");
        numberText.setAttribute("text-anchor", "middle");
        numberText.setAttribute("dominant-baseline", "central");
        if (!note) numberText.textContent = String(++number);
        dot.append(circle, numberText);
        line.style.display = "none";
        dot.style.display = "none";
        leaders.append(line, dot);

        parts.set(part.id, { ...part, group, order, note, number: note ? 0 : number, el: label, line, dot, width: 0, height: 0 });
      });
    }
  }

  function renderInfo() {
    const part = state.part && parts.get(state.part);
    const focus = focuses[state.focus];
    title.textContent = part ? part.label : focus.title;
    description.textContent = part ? part.desc : focus.description;
    for (const item of parts.values()) {
      if (!item.note) item.el.setAttribute("aria-pressed", String(item.id === state.part));
      item.dot.classList.toggle("selected", item.id === state.part);
    }
    legend?.querySelectorAll("button[data-part]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.part === state.part));
    });
  }

  function activatePart(id) {
    const part = parts.get(id);
    if (!part) return;
    if (part.go) {
      setFocus(part.go);
      return;
    }
    state.part = state.part === id ? null : id;
    renderInfo();
  }

  function renderLegend() {
    if (!legend) return;
    legend.replaceChildren();
    for (const part of parts.values()) {
      if (part.group !== state.focus || part.note) continue;
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.part = part.id;
      button.setAttribute("aria-pressed", String(part.id === state.part));
      const badge = document.createElement("span");
      badge.className = "model-legend-number";
      badge.textContent = String(part.number);
      button.append(badge, document.createTextNode(part.label + (part.go ? " ↗" : "")));
      button.addEventListener("click", () => activatePart(part.id));
      item.appendChild(button);
      legend.appendChild(item);
    }
  }

  function applyView() {
    const focus = focuses[state.focus];
    const angle = angles[state.angle];
    viewer.cameraTarget = `${focus.target[0]}m ${focus.target[1]}m ${focus.target[2]}m`;
    viewer.cameraOrbit = `${angle.theta}deg ${angle.phi}deg ${focus.radius}m`;
    renderInfo();
    document.querySelectorAll(".focus-control").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.focus === state.focus));
    });
    document.querySelectorAll("[data-angle]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.angle === state.angle));
    });
  }

  function setFocus(key, scroll = false) {
    if (!focuses[key]) return;
    const changed = state.focus !== key;
    state.focus = key;
    state.angle = focuses[key].angle || "front";
    state.part = null;
    if (changed) renderLegend();
    applyView();
    layout();
    startLoop();
    if (scroll) viewer.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // ---- label layout -------------------------------------------------------

  function setShown(element, shown) {
    const display = shown ? "" : "none";
    if (element.style.display !== display) element.style.display = display;
  }

  function hidePart(part) {
    if (!part.el.hidden) part.el.hidden = true;
    setShown(part.line, false);
    setShown(part.dot, false);
  }

  function project(slot) {
    const hit = viewer.queryHotspot?.(`hotspot-${slot}`);
    if (!hit || !hit.canvasPosition) return null;
    const { x, y } = hit.canvasPosition;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { x, y, facing: hit.facingCamera };
  }

  function spread(list, height) {
    list.sort((a, b) => a.y - b.y || a.part.order - b.part.order);
    let previous = -Infinity;
    for (const item of list) {
      const half = item.part.height / 2;
      item.ly = Math.max(item.y, previous + SPACING + half);
      previous = item.ly + half;
    }
    let next = Infinity;
    for (let index = list.length - 1; index >= 0; index -= 1) {
      const item = list[index];
      const half = item.part.height / 2;
      item.ly = Math.min(item.ly, height - PAD - half, next - SPACING - half);
      next = item.ly - half;
    }
    for (const item of list) item.ly = Math.max(item.ly, PAD + item.part.height / 2);
  }

  function place(part, x, y, path, dotX, dotY) {
    const transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    if (part.el.style.transform !== transform) part.el.style.transform = transform;
    if (part.el.hidden) part.el.hidden = false;
    if (path) {
      if (part.line.getAttribute("d") !== path) part.line.setAttribute("d", path);
      setShown(part.line, true);
    } else {
      setShown(part.line, false);
    }
    if (dotX !== undefined) {
      part.dot.setAttribute("transform", `translate(${dotX.toFixed(1)} ${dotY.toFixed(1)})`);
      setShown(part.dot, true);
    } else {
      setShown(part.dot, false);
    }
  }

  function layout() {
    if (!overlay) return;
    const width = viewer.clientWidth;
    const height = viewer.clientHeight;
    const show = state.labels && state.ready && width > 0;
    const compact = width < COMPACT_WIDTH;
    overlay.hidden = !show;
    if (overlay.classList.contains("compact") !== compact) {
      overlay.classList.toggle("compact", compact);
      for (const part of parts.values()) part.dot.firstChild.setAttribute("r", compact ? "10" : "4.5");
    }
    if (legend) legend.hidden = !(show && compact);
    if (!show) return;

    const visible = [];
    for (const part of parts.values()) {
      if (part.group !== state.focus) {
        hidePart(part);
        continue;
      }
      const point = project(part.id);
      const inside = point && point.facing && point.x >= -2 && point.x <= width + 2 && point.y >= -2 && point.y <= height + 2;
      if (!inside || (compact && part.note)) {
        hidePart(part);
        continue;
      }
      if (!part.width) {
        part.el.hidden = false;
        part.width = part.el.offsetWidth;
        part.height = part.el.offsetHeight;
      }
      visible.push({ part, x: point.x, y: point.y });
    }

    if (compact) {
      for (const { part, x, y } of visible) {
        if (!part.el.hidden) part.el.hidden = true;
        setShown(part.line, false);
        part.dot.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
        setShown(part.dot, true);
      }
      return;
    }

    const clearX = groupClear.get(state.focus).map(project).filter(Boolean).map(point => point.x);
    const right = visible.filter(item => item.part.side === "right");
    const left = visible.filter(item => item.part.side === "left");

    if (right.length) {
      const widest = Math.max(...right.map(item => item.part.width));
      let column = Math.max(...right.map(item => item.x), ...clearX) + GAP;
      column = Math.min(column, width - PAD - widest - 4);
      spread(right, height);
      for (const item of right) {
        const run = Math.max(0, column - item.x);
        const elbow = item.x + Math.min(Math.abs(item.ly - item.y), run);
        const path = `M${item.x.toFixed(1)} ${item.y.toFixed(1)}L${elbow.toFixed(1)} ${item.ly.toFixed(1)}L${column.toFixed(1)} ${item.ly.toFixed(1)}`;
        place(item.part, column + 4, item.ly - item.part.height / 2, path, item.x, item.y);
      }
    }

    if (left.length) {
      const widest = Math.max(...left.map(item => item.part.width));
      let column = Math.min(...left.map(item => item.x), ...clearX) - GAP;
      column = Math.max(column, PAD + widest + 4);
      spread(left, height);
      for (const item of left) {
        const run = Math.max(0, item.x - column);
        const elbow = item.x - Math.min(Math.abs(item.ly - item.y), run);
        const path = `M${item.x.toFixed(1)} ${item.y.toFixed(1)}L${elbow.toFixed(1)} ${item.ly.toFixed(1)}L${column.toFixed(1)} ${item.ly.toFixed(1)}`;
        place(item.part, column - 4 - item.part.width, item.ly - item.part.height / 2, path, item.x, item.y);
      }
    }

    for (const item of visible) {
      const { part, x, y } = item;
      if (part.side === "top") {
        const labelX = Math.min(Math.max(x - part.width / 2, PAD), width - PAD - part.width);
        const labelY = Math.max(y - TOP_LINE - part.height, PAD);
        const path = `M${x.toFixed(1)} ${y.toFixed(1)}L${x.toFixed(1)} ${(labelY + part.height).toFixed(1)}`;
        place(part, labelX, labelY, path, x, y);
      } else if (part.note) {
        place(part, x - part.width / 2, y - part.height / 2);
      }
    }
  }

  let frameId = 0;
  let lastSignature = "";
  let settleFrames = 0;
  let onScreen = true;

  function tick() {
    frameId = 0;
    if (!onScreen || !state.ready) return;
    const orbit = viewer.getCameraOrbit?.();
    const target = viewer.getCameraTarget?.();
    const signature = [
      orbit?.theta, orbit?.phi, orbit?.radius, target?.x, target?.y, target?.z,
      viewer.turntableRotation, viewer.clientWidth, viewer.clientHeight,
      state.focus, state.labels,
    ].join("|");
    if (signature !== lastSignature) {
      lastSignature = signature;
      settleFrames = 3;
    }
    if (settleFrames > 0) {
      settleFrames -= 1;
      layout();
    }
    frameId = requestAnimationFrame(tick);
  }

  function startLoop() {
    lastSignature = "";
    if (!frameId) frameId = requestAnimationFrame(tick);
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(entries => {
      onScreen = entries.some(entry => entry.isIntersecting);
      if (onScreen) startLoop();
    }).observe(viewer);
  }

  document.fonts?.ready.then(() => {
    for (const part of parts.values()) part.width = 0;
    startLoop();
  });

  // ---- wiring ---------------------------------------------------------------

  buildAnnotations();
  renderLegend();

  customElements.whenDefined("model-viewer").then(() => {
    const onLoad = () => {
      status.textContent = "3D 모델 준비 완료 · 드래그로 회전 · 라벨을 누르면 설명";
      viewer.classList.add("model-ready");
      state.ready = true;
      startLoop();
    };
    viewer.addEventListener("load", onLoad);
    viewer.addEventListener("error", () => {
      status.textContent = "모델을 불러오지 못했습니다 · 아래 렌더 이미지를 확인하세요";
      viewer.classList.add("model-error");
    });
    viewer.addEventListener("progress", event => {
      const progress = Math.round((event.detail?.totalProgress || 0) * 100);
      if (progress > 0 && progress < 100) status.textContent = `3D 모델 불러오는 중 · ${progress}%`;
    });
    if (viewer.loaded) onLoad();

    document.querySelectorAll("[data-angle]").forEach(button => {
      button.addEventListener("click", () => {
        if (!angles[button.dataset.angle]) return;
        state.angle = button.dataset.angle;
        applyView();
      });
    });
    document.querySelectorAll("[data-focus]").forEach(button => {
      button.addEventListener("click", () => setFocus(button.dataset.focus, button.classList.contains("text-button")));
    });

    document.getElementById("modelReset").addEventListener("click", () => {
      state.angle = initialView.angle;
      state.autoRotate = false;
      viewer.removeAttribute("auto-rotate");
      document.getElementById("modelAutoRotate").setAttribute("aria-pressed", "false");
      setFocus(initialView.focus);
    });

    document.getElementById("modelAutoRotate").addEventListener("click", event => {
      state.autoRotate = !state.autoRotate;
      if (state.autoRotate) viewer.setAttribute("auto-rotate", "");
      else viewer.removeAttribute("auto-rotate");
      event.currentTarget.setAttribute("aria-pressed", String(state.autoRotate));
      status.textContent = state.autoRotate ? "자동 회전 중 · 버튼을 다시 누르면 멈춥니다" : "자동 회전 해제";
    });

    labelsToggle?.addEventListener("click", () => {
      state.labels = !state.labels;
      labelsToggle.setAttribute("aria-pressed", String(state.labels));
      layout();
      startLoop();
    });

    applyView();
  });
}
