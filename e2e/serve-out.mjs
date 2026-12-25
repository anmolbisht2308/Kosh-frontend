// Serves the static export in ./out the way Cloudflare does (clean URLs, 404.html), for test-all.sh.
//   node e2e/serve-out.mjs <dir> <port>
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const [dir = "out", port = "3310"] = process.argv.slice(2);
const root = path.resolve(dir);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webp": "image/webp", ".woff2": "font/woff2", ".txt": "text/plain", ".xml": "application/xml", ".webmanifest": "application/manifest+json" };

async function file(p) {
  try {
    return (await stat(p)).isFile() ? p : null;
  } catch {
    return null;
  }
}

createServer(async (req, res) => {
  const url = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
  const p = path.join(root, path.normalize(url).replace(/^(\.\.[/\\])+/, ""));
  if (!p.startsWith(root)) return res.writeHead(400).end();
  const hit = (await file(p)) ?? (await file(`${p.replace(/\/$/, "")}.html`)) ?? (await file(path.join(p, "index.html")));
  const target = hit ?? path.join(root, "404.html");
  res.writeHead(hit ? 200 : 404, { "content-type": TYPES[path.extname(target)] ?? "application/octet-stream" });
  res.end(await readFile(target));
}).listen(Number(port), "127.0.0.1", () => console.log(`serving ${root} on :${port}`));
