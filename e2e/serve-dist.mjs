/* يخدم بناء التطبيق لتشغيل E2E واحد على 127.0.0.1:<port> (بديل vite preview الذي كان يُوقَف
   على مستوى الجهاز كله). بلا اعتماديات؛ ملفات ثابتة + رجوع SPA إلى index.html.
     node e2e/serve-dist.mjs <dir> <port> */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const [dir, port] = process.argv.slice(2);
if (!dir || !port) { console.error("usage: serve-dist.mjs <dir> <port>"); process.exit(2); }
const root = path.resolve(dir);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".txt": "text/plain" };
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let f = path.join(root, p);
  if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(root, "index.html");
  res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
  fs.createReadStream(f).pipe(res);
}).listen(Number(port), "127.0.0.1", () => console.log(`serve-dist ${root} on ${port}`));
