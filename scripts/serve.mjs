// 로컬 미리보기 서버. 정적 파일과 /api/agent, /api/report 를 Vercel과 같은 방식으로 제공합니다.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
for (const name of [".env.local", ".env"]) {
  const file = resolve(root, name);
  if (existsSync(file) && typeof process.loadEnvFile === "function") process.loadEnvFile(file);
}
const routes = {
  "/api/agent": () => import("../api/agent.js"),
  "/api/report": () => import("../api/report.js"),
};

const port = Number(process.env.PORT || 4173);
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".mp4": "video/mp4",
  ".pdf": "application/pdf",
  ".md": "text/markdown; charset=utf-8",
};

async function api(req, res, mod) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const request = new Request(`http://${req.headers.host}${req.url}`, {
    method: req.method,
    headers: req.headers,
    body: req.method === "POST" ? Buffer.concat(chunks) : undefined,
  });
  const handler = req.method === "POST" ? mod.POST : req.method === "GET" ? mod.GET : null;
  const response = handler ? await handler(request) : new Response("Method not allowed", { status: 405 });
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

createServer(async (req, res) => {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url || "/", "http://localhost").pathname);
  } catch {
    return res.writeHead(400).end("Bad request");
  }
  if (Object.hasOwn(routes, path)) return routes[path]().then(mod => api(req, res, mod)).catch(() => res.writeHead(500).end("Server error"));
  if (path.startsWith("/api/") || path.split("/").some(p => p.startsWith("."))) return res.writeHead(404).end("Not found");

  let file = resolve(root, "." + path);
  if (file !== root && !file.startsWith(root + sep)) return res.writeHead(403).end("Forbidden");
  try {
    if (statSync(file).isDirectory()) file = resolve(file, "index.html");
    statSync(file);
  } catch {
    return res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not found");
  }
  res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream", "cache-control": "no-store" });
  createReadStream(file).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`MED-CORE preview: http://127.0.0.1:${port}`));
