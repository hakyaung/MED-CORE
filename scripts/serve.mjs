// 로컬 미리보기용 정적 서버. 의존성 없이 Node.js만으로 실행합니다.
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PORT || 4173);
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".md": "text/markdown; charset=utf-8",
};

createServer((req, res) => {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url || "/", "http://localhost").pathname);
  } catch {
    return res.writeHead(400).end("Bad request");
  }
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
