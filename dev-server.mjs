// Local development server with zero dependencies.
// Usage:  node --env-file=.env dev-server.mjs   →  http://localhost:3000
// Serves /public and routes /api/<name> to api/<name>.js, like Vercel does.
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { Readable } from "node:stream";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, "public");
const PORT = Number(process.env.PORT) || 3000;
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json",
};

async function handleApi(req, res, name) {
  const file = path.join(root, "api", `${name}.js`);
  try { await stat(file); } catch { res.writeHead(404).end("Not found"); return; }
  const mod = await import(pathToFileURL(file).href);
  const handler = mod[req.method];
  if (typeof handler !== "function") { res.writeHead(405).end("Method not allowed"); return; }
  const hasBody = !["GET", "HEAD"].includes(req.method);
  const request = new Request(`http://localhost:${PORT}${req.url}`, {
    method: req.method,
    headers: req.headers,
    body: hasBody ? Readable.toWeb(req) : undefined,
    duplex: "half",
  });
  const response = await handler(request);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

async function handleStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const target = path.normalize(path.join(publicDir, urlPath === "/" ? "index.html" : urlPath));
  if (!target.startsWith(publicDir)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(target);
    res.writeHead(200, { "content-type": TYPES[path.extname(target)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
}

http.createServer(async (req, res) => {
  try {
    const m = req.url.match(/^\/api\/([a-z0-9-]+)(?:\?|$)/i);
    if (m) await handleApi(req, res, m[1]);
    else await handleStatic(req, res);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.writeHead(500);
    res.end("Server error");
  }
}).listen(PORT, () => {
  console.log(`ClassCue running at http://localhost:${PORT}`);
  if (!process.env.GROQ_API_KEY) console.log("Warning: GROQ_API_KEY is not set — put it in .env");
});
