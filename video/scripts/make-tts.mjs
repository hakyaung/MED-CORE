// 내레이션 생성: src/narration.json 의 대사 → OpenAI TTS → public/vo/<id>.wav + src/vo.json(길이)
//
//   node scripts/make-tts.mjs              바뀐 줄만 생성 (이미 만든 줄은 재사용, 크레딧 절약)
//   node scripts/make-tts.mjs --force      전부 다시 생성
//   node scripts/make-tts.mjs --only s2b   한 줄만 다시 생성 (쉼표로 여러 줄: --only s1c,s3d)
//   node scripts/make-tts.mjs --only s1c --takes 3   3번 녹음해서 받아쓰기가 가장 정확한 테이크를 사용
//   줄마다 "speed" 를 주면 그 줄만 다른 속도로 읽습니다 (전체 기본값은 narration.json 의 speed)
//   node scripts/make-tts.mjs --voice cedar  목소리 바꾸기 (marin, cedar, coral, nova, onyx, sage ...)
//   node scripts/make-tts.mjs --check      생성된 음성을 받아쓰기(STT)해서 발음 확인
//
// 영상은 narration.json 의 timeScale 배(예: 1.3)로 빨리 재생되므로, 각 줄의 구간(from~until)도
// 그만큼 짧아집니다. 생성한 음성이 구간보다 길면 ffmpeg atempo 로 음높이는 그대로 두고
// 최대 MAX_FIT 배까지 살짝 빠르게 맞춥니다. 그래도 넘치면 표에 "넘침"으로 표시합니다.
//
// API 키는 환경변수 OPENAI_API_KEY 또는 프로젝트 루트의 .env 에서 읽습니다. 키는 출력하지 않습니다.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FPS = 30;
const SR = 24000; // OpenAI pcm 출력: 24kHz, 16-bit, mono
const API = "https://api.openai.com/v1";

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n, d) => {
  const i = args.indexOf(n);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};

function loadKey() {
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY.trim();
  const p = path.join(ROOT, ".env");
  if (!fs.existsSync(p)) return null;
  for (const line of fs.readFileSync(p, "utf8").replace(/^﻿/, "").split(/\r?\n/)) {
    const m = line.match(/^\s*OPENAI_API_KEY\s*=\s*(.*?)\s*$/);
    if (m) return m[1].replace(/^["']|["']$/g, "").trim();
  }
  return null;
}

const KEY = loadKey();
if (!KEY) {
  console.error("OPENAI_API_KEY 가 없습니다. scripts/set-key.ps1 로 .env 를 만들거나 환경변수를 설정하세요.");
  process.exit(1);
}

const NAR = JSON.parse(fs.readFileSync(path.join(ROOT, "src/narration.json"), "utf8"));
const TIME_SCALE = NAR.timeScale ?? 1;
const MAX_FIT = 1.15;
/** 이 줄이 영상에서 차지하는 실제 시간(초) */
const windowOf = (line) => (line.until - line.from) / FPS / TIME_SCALE;
const FFMPEG = [
  path.join(ROOT, "node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe"),
  path.join(ROOT, "node_modules/@remotion/compositor-darwin-arm64/ffmpeg"),
  path.join(ROOT, "node_modules/@remotion/compositor-darwin-x64/ffmpeg"),
  path.join(ROOT, "node_modules/@remotion/compositor-linux-x64-gnu/ffmpeg"),
].find((p) => fs.existsSync(p));
const VO_PATH = path.join(ROOT, "src/vo.json");
const prev = fs.existsSync(VO_PATH) ? JSON.parse(fs.readFileSync(VO_PATH, "utf8")) : { clips: {} };
const OUT = path.join(ROOT, "public/vo");
fs.mkdirSync(OUT, { recursive: true });

const model = opt("--model", NAR.model);
const voice = opt("--voice", NAR.voice);
const speed = Number(opt("--speed", NAR.speed ?? 1));
const only = opt("--only", null);
const force = flag("--force");
const check = flag("--check");

const hashOf = (line) =>
  crypto
    .createHash("sha1")
    .update(JSON.stringify({ model, voice, speed: line.speed ?? speed, instructions: NAR.instructions, say: line.say, win: +windowOf(line).toFixed(3) }))
    .digest("hex")
    .slice(0, 12);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(pathname, init) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(API + pathname, { ...init, headers: { Authorization: `Bearer ${KEY}`, ...(init.headers || {}) } });
    if (res.ok) return res;
    let msg = await res.text();
    try {
      msg = JSON.parse(msg).error?.message ?? msg;
    } catch {}
    if ((res.status === 429 || res.status >= 500) && attempt < 4 && !/quota/i.test(msg)) {
      await sleep(1500 * attempt);
      continue;
    }
    if (res.status === 401) msg = "API 키가 유효하지 않습니다 (401). " + msg;
    if (/quota/i.test(msg)) msg = "크레딧/결제 한도 문제입니다. " + msg;
    throw new Error(`HTTP ${res.status}: ${msg}`);
  }
}

async function speak(text, lineSpeed = speed) {
  const body = { model, voice, input: text, response_format: "pcm" };
  if (!model.startsWith("tts-1") && NAR.instructions) body.instructions = NAR.instructions;
  if (lineSpeed && lineSpeed !== 1) body.speed = lineSpeed;
  const res = await api("/audio/speech", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return Buffer.from(await res.arrayBuffer());
}

/** 앞뒤 무음 잘라내기 + 음량 맞추기 + 짧은 페이드 */
function polish(pcm) {
  const n = Math.floor(pcm.length / 2);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = pcm.readInt16LE(i * 2) / 32768;
  const th = 0.012;
  let a = 0;
  while (a < n && Math.abs(x[a]) < th) a++;
  let b = n - 1;
  while (b > a && Math.abs(x[b]) < th) b--;
  a = Math.max(0, a - Math.round(0.1 * SR)); // "훈"처럼 약한 ㅎ 첫소리가 잘리지 않게 넉넉히
  b = Math.min(n - 1, b + Math.round(0.12 * SR));
  const y = x.slice(a, b + 1);
  // 음성 구간 RMS를 약 -16 dBFS로 맞추고, 드문 피크는 소프트 리미터로 눌러 0.98을 넘지 않게
  let sum = 0,
    cnt = 0;
  for (const v of y) {
    if (Math.abs(v) > 0.02) {
      sum += v * v;
      cnt++;
    }
  }
  const rms = Math.sqrt(sum / Math.max(1, cnt));
  const gain = Math.min(0.16 / Math.max(rms, 1e-4), 12);
  const KNEE = 0.6;
  const limit = (v) => {
    const av = Math.abs(v);
    return av <= KNEE ? v : Math.sign(v) * (KNEE + (0.98 - KNEE) * Math.tanh((av - KNEE) / (0.98 - KNEE)));
  };
  const fade = Math.round(0.006 * SR);
  for (let i = 0; i < y.length; i++) {
    const e = Math.min(1, i / fade, (y.length - 1 - i) / fade);
    y[i] = limit(y[i] * gain) * e;
  }
  return y;
}

/** 음높이를 유지한 채 factor 배 빠르게 (ffmpeg atempo) */
function speedUp(y, factor) {
  const tmpIn = path.join(os.tmpdir(), `medcore-vo-${process.pid}-in.wav`);
  const tmpOut = path.join(os.tmpdir(), `medcore-vo-${process.pid}-out.wav`);
  writeWav(tmpIn, y);
  execFileSync(FFMPEG, ["-v", "error", "-y", "-i", tmpIn, "-filter:a", `atempo=${factor.toFixed(4)}`, "-ar", String(SR), "-ac", "1", "-c:a", "pcm_s16le", tmpOut]);
  const wav = fs.readFileSync(tmpOut);
  fs.rmSync(tmpIn);
  fs.rmSync(tmpOut);
  const at = wav.indexOf("data", 12); // 헤더 뒤 PCM 데이터 시작
  const size = wav.readUInt32LE(at + 4);
  return polish(wav.subarray(at + 8, at + 8 + size));
}

function writeWav(file, y) {
  const data = Buffer.alloc(y.length * 2);
  for (let i = 0; i < y.length; i++) data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(y[i] * 32767))), i * 2);
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(SR, 24);
  h.writeUInt32LE(SR * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
}

async function transcribe(file) {
  const fd = new FormData();
  fd.append("file", new Blob([fs.readFileSync(file)], { type: "audio/wav" }), path.basename(file));
  fd.append("model", "gpt-4o-mini-transcribe");
  fd.append("language", "ko");
  const res = await api("/audio/transcriptions", { method: "POST", body: fd });
  return (await res.json()).text;
}

// 받아쓰기 결과와 자막(text)의 글자 단위 차이 비율 — 여러 테이크 중 발음이 가장 또렷한 것을 고를 때 사용
const norm = (s) =>
  s.replace(/MED-CORE/g, "메드코어").replace(/SBAR/g, "에스바").replace(/[\s.,·—\-!?'"]/g, "");
const lev = (a, b) => {
  let prevRow = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prevRow[j] + 1, row[j - 1] + 1, prevRow[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prevRow = row;
  }
  return prevRow[b.length];
};
const cerOf = (line, heard) => lev(norm(line.text), norm(heard)) / norm(line.text).length;

const takes = Math.max(1, Number(opt("--takes", 1)));
const onlyIds = only ? only.split(",") : null;

// --repolish: API를 부르지 않고 이미 만든 wav의 음량·무음 처리만 다시 적용
if (flag("--repolish")) {
  for (const line of NAR.lines) {
    const file = path.join(OUT, `${line.id}.wav`);
    if (!fs.existsSync(file) || !prev.clips?.[line.id]) continue;
    const y = polish(fs.readFileSync(file).subarray(44));
    writeWav(file, y);
    const seconds = y.length / SR;
    prev.clips[line.id] = { ...prev.clips[line.id], seconds: +seconds.toFixed(3), frames: Math.ceil(seconds * FPS) };
  }
  fs.writeFileSync(VO_PATH, JSON.stringify(prev, null, 2) + "\n");
  console.log("음량 다시 맞춤 완료 (API 호출 없음)");
  process.exit(0);
}

const clips = {};
let made = 0;
for (const line of NAR.lines) {
  const file = path.join(OUT, `${line.id}.wav`);
  const hash = hashOf(line);
  const old = prev.clips?.[line.id];
  const want = onlyIds ? onlyIds.includes(line.id) : force || !old || old.hash !== hash || !fs.existsSync(file);
  if (want) {
    process.stdout.write(`생성 중  ${line.id.padEnd(10)} `);
    const win = windowOf(line);
    let best = null;
    for (let k = 0; k < takes; k++) {
      const y = polish(await speak(line.say, line.speed ?? speed));
      const seconds = y.length / SR;
      let cer = 0;
      if (takes > 1) {
        const tmp = path.join(OUT, `_take.wav`);
        writeWav(tmp, y);
        cer = cerOf(line, await transcribe(tmp));
        fs.rmSync(tmp);
        process.stdout.write(`[${seconds.toFixed(2)}s ${(cer * 100).toFixed(0)}%] `);
      }
      // 구간에 맞는 테이크를 우선, 그다음 받아쓰기 오차가 작은 것
      const score = (seconds > win + 0.15 ? 10 : 0) + cer;
      if (!best || score < best.score) best = { y, seconds, cer, score };
    }
    let fit = 1;
    if (best.seconds > win - 0.08 && FFMPEG) {
      fit = Math.min(MAX_FIT, best.seconds / (win - 0.12));
      best.y = speedUp(best.y, fit);
      best.seconds = best.y.length / SR;
    }
    writeWav(file, best.y);
    clips[line.id] = { hash, seconds: +best.seconds.toFixed(3), frames: Math.ceil(best.seconds * FPS), fit: +fit.toFixed(3) };
    made++;
    console.log(`→ ${best.seconds.toFixed(2)}s${fit > 1 ? ` (×${fit.toFixed(2)} 맞춤)` : ""}${takes > 1 ? ` (오차 ${(best.cer * 100).toFixed(0)}%)` : ""}`);
  } else {
    clips[line.id] = old;
  }
}

// 사용하지 않는 파일 정리
for (const f of fs.readdirSync(OUT)) {
  if (f.endsWith(".wav") && !NAR.lines.some((l) => `${l.id}.wav` === f)) fs.rmSync(path.join(OUT, f));
}

fs.writeFileSync(VO_PATH, JSON.stringify({ model, voice, speed, timeScale: TIME_SCALE, clips }, null, 2) + "\n");

// 길이 점검: 각 줄이 자기 구간(from~until) 안에 들어가는지
console.log(`\n새로 생성 ${made}줄 · 모델 ${model} · 목소리 ${voice}\n`);
console.log(`영상 속도 ×${TIME_SCALE} 기준 구간\n`);
console.log("줄          길이    구간    여유");
let over = 0;
for (const line of NAR.lines) {
  const c = clips[line.id];
  const win = windowOf(line);
  const slack = win - c.seconds;
  if (slack < -0.15) over++;
  console.log(`${line.id.padEnd(10)} ${c.seconds.toFixed(2).padStart(5)}s ${win.toFixed(2).padStart(6)}s ${(slack >= 0 ? "+" : "") + slack.toFixed(2)}s${slack < -0.15 ? "  ← 넘침" : ""}`);
}
if (over) console.log(`\n${over}줄이 구간을 넘습니다. narration.json 의 say 문장을 줄이거나 --speed 1.1 을 시도하세요.`);

if (check) {
  console.log("\n받아쓰기 확인 (gpt-4o-mini-transcribe)");
  for (const line of NAR.lines) {
    if (onlyIds && !onlyIds.includes(line.id)) continue;
    const t = await transcribe(path.join(OUT, `${line.id}.wav`));
    console.log(`\n[${line.id}]\n  대본: ${line.say}\n  인식: ${t}`);
  }
}
