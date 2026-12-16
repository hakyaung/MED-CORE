// 프레임 기반 애니메이션 도우미 (모든 값은 frame 의 순수 함수)

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: number[], b: number[], t: number): [number, number, number] => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeIn = (t: number) => t * t * t;
export const easeOutBack = (t: number) => {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

/** start 부터 dur 프레임 동안 0→1 */
export const prog = (f: number, start: number, dur: number, ease: (t: number) => number = easeInOut) =>
  ease(clamp((f - start) / dur));

/** [a, b] 구간에서 보이는 정도 (앞뒤 fade 프레임) */
export const win = (f: number, a: number, b: number, fade = 10) =>
  Math.min(clamp((f - a) / fade), clamp((b - f) / fade));

/** 0..1 을 반복하는 톱니파 */
export const saw = (f: number, period: number, offset = 0) => (((f + offset) % period) + period) % period / period;

export const pulse = (f: number, period: number) => 0.5 + 0.5 * Math.sin((f / period) * Math.PI * 2);
