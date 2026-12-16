// 화면: 파이프라인 결과를 그리기만 합니다. 계산은 모두 src/pipeline 에 있습니다.
import { areas, forecast, pastRiskMap, sensorStream, soldiers, trainingPlan as plan } from "./data/sample-unit.js";
import { clock, hourAt, runPipeline, segmentAt, wbgtAt } from "./pipeline/index.js";

{
  const $ = id => document.getElementById(id);
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const streams = Object.fromEntries(soldiers.map(s => [s.id, sensorStream(s)]));
  const state = { minute: 255, picked: null, actions: {}, sent: null, timer: null };
  const run = () => runPipeline({ soldiers, plan, forecast, riskMap: pastRiskMap, streams, minute: state.minute, actions: state.actions });

  // 1단계: 훈련 전 화면은 입력이 바뀌지 않으므로 한 번만 그립니다.
  function drawStage1(prepared) {
    $("planTitle").textContent = `훈련 계획 · ${plan.title}`;
    $("planMeta").textContent = `${plan.confirmed} · ${plan.area} · 군장 ${plan.ruckKg}kg · 예보 최고 WBGT 약 ${Math.max(...forecast.map(f => f.wbgt))}°C`;
    $("timeline").innerHTML = plan.segments.map(seg => {
      const range = `${clock(plan, seg.from)}–${clock(plan, seg.to)}`;
      const w = prepared.windows.find(x => x.name === seg.name);
      if (!w) return `<li><time>${range}</time><span class="rest">${esc(seg.name)}</span><span></span></li>`;
      const pct = Math.min(100, Math.max(6, (w.score / 8) * 100));
      return `<li><time>${range}</time><span>${esc(seg.name)} · WBGT ${w.wbgt}°C${w.weight > 1 ? " · 과거 경고 구간" : ""}</span><span class="pill lv-${w.level}">${w.level}</span><span class="bar"><i style="width:${pct}%"></i></span></li>`;
    }).join("");
    $("limits").tBodies[0].innerHTML = prepared.people.map(p => `<tr>
      <td data-l="인원"><b>${esc(p.id)}</b></td>
      <td data-l="피로도">${p.fatigue}점</td>
      <td data-l="심부체온 기준">${p.coreLimit}°C${p.level ? `<span class="down">↓ ${(0.2 * p.level).toFixed(1)}</span>` : ""}</td>
      <td data-l="심박 기준">${p.hrLimit}회/분</td>
      <td data-l="훈련 전 위험도"><span class="pill lv-${p.risk.label}">${p.risk.label}</span> ${p.risk.score}</td>
    </tr>`).join("");
  }

  // 2단계: 시각·단말·그래프·경고
  function drawStage2(r) {
    const seg = segmentAt(plan, state.minute);
    $("timeRange").value = state.minute;
    $("timeOut").textContent = clock(plan, state.minute);
    $("segOut").textContent = `${seg.name} · WBGT 약 ${wbgtAt(forecast, hourAt(plan, state.minute))}°C`;

    const focusId = state.picked || r.live.top.id;
    $("roster").innerHTML = r.live.statuses.map(s => {
      const eta = s.minutes === 0 ? "기준 도달" : s.minutes !== null && s.minutes <= 60 ? `약 ${s.minutes}분 뒤` : "추세 안정";
      return `<li><button type="button" data-id="${esc(s.id)}" aria-pressed="${s.id === focusId}">
        <b>${esc(s.id)}</b><span class="pill lv-${s.level}">${s.level}</span>
        <small>${s.core.toFixed(2)}°C · ${s.hr}회/분 · ${eta}</small></button></li>`;
    }).join("");

    drawChart(r.live.statuses.find(s => s.id === focusId));

    const top = r.live.top;
    const card = $("alert");
    card.classList.toggle("calm", top.level === "정상");
    if (top.level === "정상") {
      card.innerHTML = `<h3>모든 인원이 개인 기준 안에 있습니다</h3><p>기준 도달이 예상되는 인원이 생기면 여기서 응급처치 안내가 열립니다.</p>`;
      return;
    }
    const done = state.actions[top.id] || [];
    const msg = top.minutes === 0 ? `개인 기준 ${top.limit}°C에 도달했습니다.` : top.minutes !== null ? `약 ${top.minutes}분 뒤 개인 기준 ${top.limit}°C 도달 예상.` : `심박이 개인 기준을 넘었습니다.`;
    card.innerHTML = `<h3><span class="pill lv-${top.level}">${top.level}</span> ${esc(top.id)} · ${esc(msg)}</h3>
      <p>분대장 단말 안내입니다. 실시한 조치를 체크하면 3단계 SBAR에 그대로 들어갑니다. 문구는 부대 승인 교범으로 바꿔 씁니다.</p>
      <ul class="aid">${top.guidance.map((g, i) => `<li><label for="aid-${i}"><input id="aid-${i}" type="checkbox" data-id="${esc(top.id)}" value="${esc(g)}"${done.includes(g) ? " checked" : ""}>${esc(g)}</label></li>`).join("")}</ul>`;
  }

  function drawChart(s) {
    const svg = $("chart");
    const W = svg.clientWidth || 600, H = 260, L = 40, R = 16, T = 14, B = 28;
    const lo = 36.6, hi = 38.8;
    const x = m => L + (m / 360) * (W - L - R);
    const y = v => T + (1 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (H - T - B);
    const pts = streams[s.id].filter(p => p.minute <= state.minute);
    const rests = plan.segments.filter(g => g.intensity === 0).map(g => `<rect class="rest" x="${x(g.from)}" y="${T}" width="${x(g.to) - x(g.from)}" height="${H - T - B}" />`).join("");
    const grid = [37, 37.5, 38, 38.5].map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" /><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v.toFixed(1)}</text>`).join("");
    const hours = [0, 60, 120, 180, 240, 300, 360].map(m => `<text x="${x(m)}" y="${H - 8}" text-anchor="middle">${clock(plan, m).slice(0, 2)}시</text>`).join("");
    const line = pts.map(p => `${x(p.minute).toFixed(1)},${y(p.core).toFixed(1)}`).join(" ");
    const last = pts[pts.length - 1];
    let proj = "";
    if (s.minutes && s.minutes > 0 && s.minutes <= 90) {
      const end = Math.min(360, last.minute + s.minutes);
      const endV = last.core + s.slope * (end - last.minute);
      const tx = Math.min(x(end), W - R - 90);
      proj = `<polyline class="proj" points="${x(last.minute)},${y(last.core)} ${x(end)},${y(endV)}" /><text class="lbl-proj" x="${tx}" y="${y(endV) + 18}">약 ${s.minutes}분 뒤 도달</text>`;
    }
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = `${rests}${grid}${hours}
      <line class="limit" x1="${L}" x2="${W - R}" y1="${y(s.limit)}" y2="${y(s.limit)}" />
      <text class="lbl-limit" x="${L + 6}" y="${y(s.limit) - 6}">개인 기준 ${s.limit}°C</text>
      <polyline class="measured" points="${line}" />${proj}
      <circle class="now" cx="${x(last.minute)}" cy="${y(last.core)}" r="5" />`;
    $("chartTitle").textContent = `${s.id} 심부체온 추세`;
    $("chartMeta").textContent = `실선은 측정값, 점선은 최근 30분 추세 연장, 옅은 칸은 휴식 시간 · 현재 ${s.core.toFixed(2)}°C`;
  }

  // 3단계: SBAR·모의 전송·위험 지도·환류
  function drawStage3(r) {
    const sb = r.sbar;
    if (!sb) {
      $("sbarMeta").textContent = "경고 이상 상황이 아직 없습니다";
      $("sbar").innerHTML = `<p class="empty">경고가 뜨면 생체 추세와 처치 내역으로 SBAR 초안이 자동으로 채워집니다. 시각을 13시 이후로 옮겨 보세요.</p>`;
    } else {
      $("sbarMeta").textContent = `${sb.id} · ${sb.time} 기준 자동 작성 · 보내기 전 확인`;
      const rows = [["S", "상황", sb.S], ["B", "배경", sb.B], ["A", "평가", sb.A], ["R", "요청", sb.R]];
      $("sbar").innerHTML = rows.map(([k, label, text]) => `<dt>${k}<small>${label}</small></dt><dd>${esc(text)}</dd>`).join("");
    }
    $("sendBtn").disabled = !sb;
    const sent = state.sent && sb && state.sent.id === sb.id ? state.sent.rows : [];
    $("sent").innerHTML = sent.map(s => `<li>모의 전송 완료 · ${esc(s.at)} · ${esc(s.to)} (${esc(s.purpose)})</li>`).join("") +
      (sent.length ? `<li>두 곳이 같은 시각에 같은 보고를 받았습니다. 실제 통신은 하지 않았습니다.</li>` : "");

    const hours = [9, 10, 11, 12, 13, 14, 15];
    $("heat").innerHTML = `<thead><tr><th scope="col">훈련장</th>${hours.map(h => `<th scope="col">${h}시</th>`).join("")}</tr></thead><tbody>${areas.map(a => `<tr><th scope="row">${esc(a)}</th>${hours.map(h => {
      const c = r.riskMap.find(m => m.area === a && m.hour === h);
      const n = c ? c.count : 0;
      const cls = `c${Math.min(3, n)}${c && c.added ? " added" : ""}`;
      return `<td class="${cls}"><span>${n || "·"}</span><span class="sr-only">${c && c.added ? "이번 훈련 추가" : ""}</span></td>`;
    }).join("")}</tr>`).join("")}</tbody>`;

    $("guide").innerHTML = r.guidance.length ? r.guidance.map(g => `<li>${esc(g.text)}</li>`).join("") : `<li>누적 2건 이상인 구간이 아직 없습니다.</li>`;
    const before = r.prepared.windows.find(w => w.level === "높음") || r.prepared.windows[0];
    const after = r.nextPrepared.windows.find(w => w.name === before.name);
    $("feedback").textContent = after.score > before.score
      ? `환류: 다음 훈련의 1단계에서 '${before.name}' 위험 점수가 ${before.score} → ${after.score}로 올라 경고 기준이 더 일찍 작동합니다.`
      : `환류: 이번 훈련의 경고가 쌓이면 다음 훈련의 1단계 위험 점수에 반영됩니다.`;
  }

  function update() {
    const r = run();
    drawStage2(r);
    drawStage3(r);
    return r;
  }

  function setMinute(m) {
    state.minute = Math.max(0, Math.min(360, m));
    update();
  }

  function stop() {
    clearInterval(state.timer);
    state.timer = null;
    $("playBtn").textContent = "재생";
  }

  $("playBtn").addEventListener("click", () => {
    if (state.timer) return stop();
    if (state.minute >= 360) setMinute(0);
    $("playBtn").textContent = "일시정지";
    state.timer = setInterval(() => {
      if (state.minute >= 360) return stop();
      setMinute(state.minute + 5);
    }, 450);
  });
  $("timeRange").addEventListener("input", e => { stop(); setMinute(Number(e.target.value)); });
  $("roster").addEventListener("click", e => {
    const b = e.target.closest("button[data-id]");
    if (!b) return;
    state.picked = state.picked === b.dataset.id ? null : b.dataset.id;
    update();
  });
  $("alert").addEventListener("change", e => {
    const box = e.target.closest("input[type=checkbox]");
    if (!box) return;
    const list = new Set(state.actions[box.dataset.id] || []);
    box.checked ? list.add(box.value) : list.delete(box.value);
    state.actions[box.dataset.id] = [...list];
    drawStage3(run());
  });
  $("sendBtn").addEventListener("click", () => {
    const r = run();
    if (r.sbar) state.sent = { id: r.sbar.id, rows: r.sent };
    drawStage3(r);
  });
  new ResizeObserver(() => drawStage2(run())).observe($("chart"));

  drawStage1(update().prepared);
}
