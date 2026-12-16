const viewer = document.getElementById("medcoreModel");

if (viewer) {
  const status = document.getElementById("modelState");
  const title = document.getElementById("modelFocusTitle");
  const description = document.getElementById("modelFocusDescription");
  const initialView = { focus: "system", angle: "front" };
  const state = { ...initialView, autoRotate: false };

  const focuses = {
    system: {
      title: "전체 시스템",
      description: "전술 생체 패치, 패치 센서 스택, 분대장 엣지 단말을 한 장면에 배치했습니다.",
      target: [0.15, 0.95, 0],
      radius: 7.5,
    },
    soldier: {
      title: "착용 병사",
      description: "전신 장구 모델과 소매 안 위팔 패치·스트랩을 확인합니다. 병사 모델은 공개 CC0 참고 모델이며 한국군 제식 장구 재현은 아닙니다.",
      target: [-1.78, 1.0, 0],
      radius: 2.65,
    },
    patch: {
      title: "위팔 패치",
      description: "겨드랑이에서 손가락 3~4개 아래, 위팔 안쪽(몸통 쪽 면)입니다. 점착식이 아니라 패치 양쪽 슬롯에 신축성 스트랩을 끼워 팔에 감고, 군복 소매 안에서 피부에 직접 닿게 착용합니다. 모델은 소매 일부를 잘라 내부를 보여 줍니다.",
      target: [-1.5, 1.15, -0.015],
      radius: 0.78,
    },
    stack: {
      title: "센서 분해도",
      description: "이중 온도 지점, 광학 PPG, 움직임 보정 IMU, MCU/BLE, 저프로파일 배터리, 피부 접촉면(센서 창)과 양쪽 스트랩 슬롯을 분해 개념으로 보여줍니다.",
      target: [0.28, 1.36, 0.02],
      radius: 2.0,
    },
    terminal: {
      title: "현장 단말",
      description: "분대장 로컬 엣지 단말의 개념 외형입니다. 화면의 수치와 경고는 실측값이 아닌 시연용 가상 데이터입니다.",
      target: [2.2, 1.1, 0.05],
      radius: 1.65,
    },
  };

  const angles = {
    front: { label: "정면", theta: 0, phi: 75 },
    left: { label: "좌측", theta: -90, phi: 75 },
    right: { label: "우측", theta: 90, phi: 75 },
    back: { label: "후면", theta: 180, phi: 75 },
    top: { label: "상단", theta: 0, phi: 25 },
  };

  function applyView() {
    const focus = focuses[state.focus];
    const angle = angles[state.angle];
    viewer.cameraTarget = `${focus.target[0]}m ${focus.target[1]}m ${focus.target[2]}m`;
    viewer.cameraOrbit = `${angle.theta}deg ${angle.phi}deg ${focus.radius}m`;
    title.textContent = focus.title;
    description.textContent = focus.description;
    document.querySelectorAll(".focus-control").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.focus === state.focus));
    });
    document.querySelectorAll("[data-angle]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.angle === state.angle));
    });
  }

  function setFocus(key, scroll = false) {
    if (!focuses[key]) return;
    state.focus = key;
    applyView();
    if (scroll) viewer.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  customElements.whenDefined("model-viewer").then(() => {
    viewer.addEventListener("load", () => {
      status.textContent = "3D 모델 준비 완료 · 드래그로 회전";
      viewer.classList.add("model-ready");
    });
    viewer.addEventListener("error", () => {
      status.textContent = "모델을 불러오지 못했습니다 · 아래 렌더 이미지를 확인하세요";
      viewer.classList.add("model-error");
    });
    viewer.addEventListener("progress", event => {
      const progress = Math.round((event.detail?.totalProgress || 0) * 100);
      if (progress > 0 && progress < 100) status.textContent = `3D 모델 불러오는 중 · ${progress}%`;
    });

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
      state.focus = initialView.focus;
      state.angle = initialView.angle;
      state.autoRotate = false;
      viewer.removeAttribute("auto-rotate");
      document.getElementById("modelAutoRotate").setAttribute("aria-pressed", "false");
      applyView();
    });

    document.getElementById("modelAutoRotate").addEventListener("click", event => {
      state.autoRotate = !state.autoRotate;
      if (state.autoRotate) viewer.setAttribute("auto-rotate", "");
      else viewer.removeAttribute("auto-rotate");
      event.currentTarget.setAttribute("aria-pressed", String(state.autoRotate));
      status.textContent = state.autoRotate ? "자동 회전 중 · 버튼을 다시 누르면 멈춥니다" : "자동 회전 해제";
    });

    applyView();
  });
}
