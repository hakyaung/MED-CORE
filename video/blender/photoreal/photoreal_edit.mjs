// Turns clean Blender renders into photoreal images with the OpenAI Images edit API.
//   node photoreal_edit.mjs <jobs.json> <outDir> [model] [name,name...]
// Image paths in jobs.json are relative to the current folder. The key is read from
// OPENAI_API_KEY (or from the .env file named by MEDCORE_ENV_FILE) and is never printed.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { basename, join } from "node:path";

if (!process.env.OPENAI_API_KEY && process.env.MEDCORE_ENV_FILE) process.loadEnvFile(process.env.MEDCORE_ENV_FILE);
if (!process.env.OPENAI_API_KEY) throw new Error("Set OPENAI_API_KEY or MEDCORE_ENV_FILE.");
const [jobsFile, outDir, model = "gpt-image-2.6-sunburst", only] = process.argv.slice(2);
const jobs = JSON.parse(readFileSync(jobsFile, "utf8")).filter(j => !only || only.split(",").includes(j.name));
mkdirSync(outDir, { recursive: true });

async function run(job) {
  const form = new FormData();
  for (const [k, v] of Object.entries({ model, prompt: job.prompt, size: job.size, quality: "high", n: "1" })) form.append(k, v);
  form.append("image[]", new Blob([readFileSync(job.image)], { type: "image/png" }), basename(job.image));
  const res = await fetch("https://api.openai.com/v1/images/edits", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: form,
  });
  const j = await res.json();
  if (!res.ok) return console.log(job.name, "ERROR", res.status, j.error?.message);
  const out = join(outDir, `${job.name}-${Date.now()}.png`);
  writeFileSync(out, Buffer.from(j.data[0].b64_json, "base64"));
  console.log(job.name, "->", out);
}

await Promise.all(jobs.map(run));
