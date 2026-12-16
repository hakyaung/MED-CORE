// AI 에이전트 연결 설정: 터미널에서 OpenAI API 키를 입력받아
// 1) 키와 모델을 확인하고  2) 로컬 .env.local에 저장하고  3) 원하면 Vercel 운영 환경변수에도 넣습니다.
// 키는 화면에 표시하지 않고, 이 스크립트 밖으로 출력하지 않습니다.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { callModel, config } from "../api/_lib/agent.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envFile = resolve(root, ".env.local");
// 값싼 모델부터. 계정에서 쓸 수 있는 첫 모델을 기본값으로 제안합니다.
const PREFERRED = ["gpt-6-luna", "gpt-6.1-terra", "gpt-5-mini", "gpt-4.1-mini", "gpt-4o-mini"];

function askHidden(question) {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) throw new Error("키는 터미널에서 직접 입력해야 합니다. 터미널에서 npm run setup:ai 를 실행하세요.");
  return new Promise(resolveKey => {
    let value = "";
    const finish = () => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
      resolveKey(value.trim());
    };
    const onData = chunk => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") return finish();
        if (ch === "\u0003") {
          stdin.setRawMode(false);
          stdout.write("\n취소했습니다.\n");
          process.exit(130);
        }
        if (ch === "\u007f" || ch === "\b") {
          if (value) {
            value = value.slice(0, -1);
            stdout.write("\b \b");
          }
        } else if (ch >= " ") {
          value += ch;
          stdout.write("*");
        }
      }
    };
    stdout.write(question);
    stdin.setEncoding("utf8");
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on("data", onData);
  });
}

async function listModels(c) {
  const res = await fetch(`${c.baseUrl}/models`, {
    headers: { authorization: `Bearer ${c.key}` },
    signal: AbortSignal.timeout(20000),
  });
  if (res.status === 401) throw new Error("API 키가 올바르지 않습니다(401).");
  if (!res.ok) throw new Error(`모델 목록을 가져오지 못했습니다(${res.status}).`);
  const json = await res.json();
  return (json.data || []).map(m => m.id);
}

function saveLocal(values) {
  const lines = existsSync(envFile) ? readFileSync(envFile, "utf8").split(/\r?\n/) : [];
  const kept = lines.filter(l => !Object.keys(values).some(k => l.startsWith(`${k}=`)));
  while (kept.length && kept[kept.length - 1] === "") kept.pop();
  const added = Object.entries(values).map(([k, v]) => `${k}=${v}`);
  writeFileSync(envFile, [...kept, ...added, ""].join("\n"));
}

function vercelEnv(name, value, sensitive) {
  const args = ["env", "add", name, "--environment", "production", "--force", "--yes", sensitive ? "--sensitive" : "--no-sensitive"];
  return new Promise(done => {
    const child = spawn("vercel", args, { cwd: root, shell: true, stdio: ["pipe", "ignore", "pipe"] });
    let err = "";
    child.stderr.on("data", d => (err += d));
    child.on("error", () => done({ ok: false, err: "vercel CLI를 찾지 못했습니다." }));
    child.on("close", code => done({ ok: code === 0, err: err.split(/\r?\n/).filter(Boolean).slice(-2).join(" ") }));
    child.stdin.end(value);
  });
}

async function main() {
  console.log("\nMED-CORE AI 에이전트 설정 (MVP: OpenAI API)");
  console.log("키는 화면에 * 로만 표시되고, 이 PC의 .env.local과 (원하면) Vercel 환경변수에만 저장됩니다.\n");

  const key = await askHidden("OpenAI API 키를 붙여 넣고 Enter: ");
  if (!/^sk-[\w-]{20,}$/.test(key)) throw new Error("키 형식이 아닙니다(sk- 로 시작해야 합니다).");

  const c = { ...config({ OPENAI_API_KEY: key }), key };
  process.stdout.write("키 확인 중… ");
  const models = await listModels(c);
  console.log(`확인됨 (사용 가능한 모델 ${models.length}개)`);

  const suggestion = PREFERRED.find(m => models.includes(m)) || models.find(m => /mini|luna|nano/.test(m)) || "gpt-4o-mini";
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const typed = (await rl.question(`사용할 모델 [Enter = ${suggestion}]: `)).trim();
  const model = typed || suggestion;
  if (!models.includes(model)) console.log(`주의: 이 계정의 모델 목록에 ${model} 이(가) 없습니다. 시험 호출로 확인합니다.`);

  process.stdout.write(`${model} 시험 호출 중… `);
  const reply = await callModel(
    [
      { role: "system", content: 'JSON 객체 하나로만 답한다: {"ok": true}' },
      { role: "user", content: "연결 확인" },
    ],
    { ...c, model },
  );
  JSON.parse(reply.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  console.log("성공");

  saveLocal({ OPENAI_API_KEY: key, OPENAI_MODEL: model });
  console.log("로컬 .env.local 에 저장했습니다 (git과 배포 파일에서 제외됨).");

  const answer = (await rl.question("Vercel 운영 사이트에도 이 키를 넣을까요? [Y/n]: ")).trim().toLowerCase();
  rl.close();
  if (answer === "" || answer === "y" || answer === "yes") {
    const a = await vercelEnv("OPENAI_API_KEY", key, true);
    const b = await vercelEnv("OPENAI_MODEL", model, false);
    if (a.ok && b.ok) console.log("Vercel production 환경변수에 저장했습니다. 다음 배포부터 적용됩니다.");
    else console.log(`Vercel 저장 실패: ${a.err || b.err}\n나중에 다시 npm run setup:ai 를 실행하세요.`);
  } else {
    console.log("Vercel에는 넣지 않았습니다. 배포 사이트의 AI 버튼은 '키 미설정'으로 표시됩니다.");
  }
  console.log("\n완료. 이 창은 닫아도 됩니다.");
}

main().catch(err => {
  console.error(`\n설정 실패: ${err.message}`);
  process.exit(1);
});
