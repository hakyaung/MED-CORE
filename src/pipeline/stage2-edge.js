// 2단계 · 훈련·작전 중 (실시간 예측·현장 대응)
// 입력: 전술 생체 패치의 심부체온·심박(5분 간격), 1단계의 개인별 기준
// 처리: 엣지 단말에서 최근 30분 추세로 개인 기준 도달 시점을 계산
// 출력: 소대장·분대장 단말 경고와 응급처치 안내(사람이 확인하고 조치)

export const LEVELS = ["정상", "주의", "경고", "위험"];
export const TREND_POINTS = 6; // 5분 간격 6개 = 최근 30분
export const WARN_MINUTES = 20;
export const WATCH_MINUTES = 30;

// 부대 승인 교범 문구로 바꿔 쓰는 자리입니다. 여기 문구는 시연용 예시입니다.
export const FIRST_AID = {
  정상: [],
  주의: ["다음 휴식 지점에서 상태 확인", "물 마신 양 확인", "분대장이 가까이서 관찰"],
  경고: ["즉시 행군 중지, 그늘로 이동", "군장·장구 풀기", "의식·호흡 확인", "물·아이스팩으로 냉각 시작", "의무병 호출"],
  위험: ["즉시 행군 중지, 그늘로 이동", "군장·장구 풀기", "의식·호흡 확인", "물·아이스팩으로 냉각 시작", "의무병 호출", "지통실에 후송 판단 요청"],
};

const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;

// 최근 구간의 기울기(°C/분), 최소제곱 직선
export function trend(readings, n = TREND_POINTS) {
  const pts = readings.slice(-n);
  if (pts.length < 3) return 0;
  const mx = mean(pts.map(p => p.minute));
  const my = mean(pts.map(p => p.core));
  let num = 0;
  let den = 0;
  for (const p of pts) {
    num += (p.minute - mx) * (p.core - my);
    den += (p.minute - mx) ** 2;
  }
  return den ? num / den : 0;
}

// 개인 기준까지 남은 분. 이미 도달했으면 0, 오르지 않으면 null
export function predictMinutes(readings, limit) {
  const last = readings[readings.length - 1];
  if (last.core >= limit) return 0;
  const slope = trend(readings);
  if (slope <= 0.002) return null;
  return Math.round((limit - last.core) / slope);
}

export function assess(readings, limits) {
  const last = readings[readings.length - 1];
  const minutes = predictMinutes(readings, limits.coreLimit);
  let level = "정상";
  if (minutes === 0) level = "위험";
  else if (minutes !== null && minutes <= WARN_MINUTES) level = "경고";
  else if ((minutes !== null && minutes <= WATCH_MINUTES) || last.hr >= limits.hrLimit) level = "주의";
  return {
    id: limits.id,
    minute: last.minute,
    core: last.core,
    hr: last.hr,
    slope: trend(readings),
    limit: limits.coreLimit,
    minutes,
    level,
    guidance: FIRST_AID[level],
  };
}

const severity = s => LEVELS.indexOf(s.level);

export function monitor(prepared, streams, minute) {
  const statuses = prepared.people
    .map(p => assess(streams[p.id].filter(r => r.minute <= minute), p))
    .sort((a, b) => severity(b) - severity(a) || (a.minutes ?? 999) - (b.minutes ?? 999));
  return { minute, statuses, top: statuses[0] };
}

// 각 인원이 처음 '경고' 이상이 된 순간을 사건으로 기록합니다(3단계 입력).
export function detectEvents(prepared, streams, minute) {
  const events = [];
  for (const p of prepared.people) {
    const readings = streams[p.id];
    for (let i = 0; i < readings.length && readings[i].minute <= minute; i++) {
      const status = assess(readings.slice(0, i + 1), p);
      if (severity(status) >= LEVELS.indexOf("경고")) {
        events.push(status);
        break;
      }
    }
  }
  return events.sort((a, b) => a.minute - b.minute);
}
