// 배경음 생성: 잔잔한 패드 + 2단계 심박 + 장면 이벤트 효과음 → public/bgm.wav
// 외부 음원 없이 직접 합성하므로 저작권 문제가 없습니다.
import fs from "node:fs";
import path from "node:path";

const SR = 44100;
const FPS = 30;
// 아래 효과음 시각은 장면 시간표 프레임(src/timeline.ts 의 S)이고, 영상은 timeScale 배로 빨리 재생됩니다.
const NAR = JSON.parse(fs.readFileSync(new URL("../src/narration.json", import.meta.url), "utf8"));
const SPEED = NAR.timeScale ?? 1;
const STORY_FRAMES = 2970;
const N = Math.ceil((Math.ceil(STORY_FRAMES / SPEED) / FPS) * SR);
const L = new Float32Array(N);
const R = new Float32Array(N);

const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
const sec = (frame) => frame / FPS / SPEED;
/** 화면 움직임에 맞춘 소리 길이(초)도 같은 배율로 줄입니다 */
const dur = (s) => s / SPEED;

// ── 패드: Am → F → C → G (8초마다) ──
const CHORDS = [
  [45, 52, 57, 60, 64],
  [41, 48, 53, 57, 60],
  [48, 55, 60, 64, 67],
  [43, 50, 55, 59, 62],
];
const CHORD_LEN = 8;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const idx = Math.floor(t / CHORD_LEN);
  const local = t - idx * CHORD_LEN;
  const fade = Math.min(1, local / 2.5);
  const cur = CHORDS[idx % 4];
  const prev = CHORDS[(idx + 3) % 4];
  let s = 0;
  const voice = (notes, amp) => {
    for (let k = 0; k < notes.length; k++) {
      const f = midi(notes[k]);
      const det = 1 + 0.0018 * Math.sin(t * 0.3 + k);
      const ph = 2 * Math.PI * f * det * t;
      s += amp * (Math.sin(ph) + 0.22 * Math.sin(2 * ph) + 0.08 * Math.sin(3 * ph)) / notes.length;
    }
  };
  voice(cur, fade);
  if (fade < 1 && t > CHORD_LEN) voice(prev, 1 - fade);
  const lfo = 0.75 + 0.25 * Math.sin(2 * Math.PI * 0.07 * t);
  const master = Math.min(1, t / 3) * Math.min(1, (N / SR - t) / 4);
  const v = 0.11 * s * lfo * master;
  L[i] += v * (1 + 0.15 * Math.sin(t * 0.5));
  R[i] += v * (1 - 0.15 * Math.sin(t * 0.5));
}

// ── 효과음 ──
const add = (start, fn, dur, pan = 0) => {
  const s0 = Math.floor(start * SR);
  const n = Math.floor(dur * SR);
  for (let i = 0; i < n && s0 + i < N; i++) {
    const v = fn(i / SR);
    L[s0 + i] += v * (1 - pan) * 0.5 * 2;
    R[s0 + i] += v * (1 + pan) * 0.5 * 2;
  }
};
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));
const blip = (freq, amp = 0.12, d = 0.12) => (t) => amp * env(t, 0.005, d) * Math.sin(2 * Math.PI * freq * t + 0.6 * Math.sin(2 * Math.PI * freq * 2 * t) * env(t, 0.001, 0.05));
const chime = (f1, f2, amp = 0.12) => (t) => blip(f1, amp, 0.35)(t) + (t > 0.12 ? blip(f2, amp, 0.45)(t - 0.12) : 0);
let noiseSeed = 7;
const rnd = () => ((noiseSeed = (noiseSeed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const whoosh = (dur, amp = 0.09) => {
  let y = 0;
  return (t) => {
    const p = t / dur;
    const cutoff = 0.02 + 0.25 * Math.sin(Math.PI * p);
    y += cutoff * (rnd() - y);
    return amp * Math.sin(Math.PI * p) * y * 3;
  };
};
const heart = (amp = 0.25) => (t) => {
  const beat = (tt) => (tt > 0 ? Math.exp(-tt / 0.06) * Math.sin(2 * Math.PI * 52 * tt) : 0);
  return amp * (beat(t) + 0.7 * beat(t - 0.2));
};

// 타이틀
add(sec(10), chime(midi(76), midi(81), 0.1), 1.6);
// 문제 제기: 체온 상승 끝 경보
for (let k = 0; k < 3; k++) add(sec(290) + k * dur(0.28), blip(midi(84), 0.1, 0.1), 0.3, 0.2);
// 1단계: 입력 카드 등장 / 흡수 / 빔
for (let k = 0; k < 5; k++) add(sec(402 + k * 14), blip(midi(72 + k * 2), 0.07, 0.1), 0.3, -0.3 + k * 0.15);
add(sec(492), whoosh(dur(1.6), 0.07), dur(1.6));
for (let k = 0; k < 8; k++) add(sec(572 + k * 5), blip(midi(79 + (k % 3) * 2), 0.045, 0.08), 0.25, -0.4 + k * 0.1);
add(sec(752), chime(midi(74), midi(70), 0.08), 1.5); // A-03 기준 하향
// 2단계: 심박 (행군 중)
for (let t = sec(975); t < sec(1580); t += dur(0.92)) add(t, heart(t > sec(1290) ? 0.3 : 0.2), 0.6);
add(sec(1290), (t) => 0.09 * env(t, 0.01, 0.6) * Math.sin(2 * Math.PI * (t < 0.25 ? 880 : 660) * t), 1.2); // 경고
add(sec(1300) + dur(0.6), (t) => 0.09 * env(t, 0.01, 0.6) * Math.sin(2 * Math.PI * (t < 0.25 ? 880 : 660) * t), 1.2);
for (let k = 0; k < 5; k++) add(sec(1372 + k * 24), blip(midi(81), 0.06, 0.07), 0.2); // 체크
// 3단계: 문서 정리 · 전송 · 수신
for (let k = 0; k < 4; k++) add(sec(1608 + k * 22), blip(midi(69 + k * 3), 0.06, 0.1), 0.3);
add(sec(1728), whoosh(dur(1.8), 0.09), dur(1.8), -0.3);
add(sec(1786), whoosh(dur(1.7), 0.09), dur(1.7), 0.2);
add(sec(1840), chime(midi(79), midi(84), 0.11), 1.8);
for (let k = 0; k < 12; k++) add(sec(1928 + k * 5), blip(midi(64 + (k % 5) * 2), 0.03, 0.06), 0.2);
add(sec(1996), chime(midi(72), midi(79), 0.1), 1.6); // +1
add(sec(2062), whoosh(dur(1.6), 0.07), dur(1.6), -0.4); // 환류
add(sec(2108), chime(midi(76), midi(81), 0.08), 1.6);
// 차별점 카드 / 확장 / 마무리
for (let k = 0; k < 4; k++) add(sec(2212 + k * 26), blip(midi(76 + k * 2), 0.05, 0.12), 0.3);
for (let k = 0; k < 3; k++) add(sec(2546 + k * 34), chime(midi(67 + k * 5), midi(74 + k * 5), 0.06), 1.5);
add(sec(2796), chime(midi(81), midi(88), 0.09), 2.5);

// ── 정규화 · 16bit WAV ──
let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const gain = 0.7 / peak;
const buf = Buffer.alloc(44 + N * 4);
buf.write("RIFF", 0);
buf.writeUInt32LE(36 + N * 4, 4);
buf.write("WAVE", 8);
buf.write("fmt ", 12);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32);
buf.writeUInt16LE(16, 34);
buf.write("data", 36);
buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(L[i] * gain * 32767))), 44 + i * 4);
  buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(R[i] * gain * 32767))), 46 + i * 4);
}
const out = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..", "public", "bgm.wav");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, buf);
console.log("wrote", out, (buf.length / 1e6).toFixed(1) + " MB", "peak gain", gain.toFixed(2));
