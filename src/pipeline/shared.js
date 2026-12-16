// 세 단계가 함께 쓰는 시간·구간 계산 도우미

export const round1 = v => Math.round(v * 10) / 10;

// 출발 후 경과 분 → "13:25"
export function clock(plan, minute) {
  const t = plan.startMinute + minute;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

export function hourAt(plan, minute) {
  return Math.floor((plan.startMinute + minute) / 60);
}

export function segmentAt(plan, minute) {
  return plan.segments.find(s => minute >= s.from && minute < s.to) || plan.segments[plan.segments.length - 1];
}

export function wbgtAt(forecast, hour) {
  return (forecast.find(f => f.hour === hour) || forecast[forecast.length - 1]).wbgt;
}
