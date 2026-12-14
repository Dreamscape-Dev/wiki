// npm run preview: serves the built wiki on http://127.0.0.1:8788/ the way
// Cloudflare does: folders get a trailing slash, and a missing page gets the
// nearest 404.html.
//
//   npm run preview                       dist/wiki on port 8788
//   npm run preview -- dist/api 8789      any folder, any port
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const dir = path.resolve(root, args.find((a) => !/^\d+$/.test(a)) ?? "dist/wiki");
const port = Number(args.find((a) => /^\d+$/.test(a)) ?? process.env.PORT ?? 8788);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".ico": "image/x-icon",
};

async function isFile(p) {
  try {
    return (await stat(p)).isFile();
  } catch {
    return false;
  }
}

function send(res, status, file) {
  res.writeHead(status, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
  createReadStream(file).pipe(res);
}

async function nearest404(urlPath) {
  const parts = urlPath.split("/").filter(Boolean);
  for (let i = parts.length; i >= 0; i--) {
    const candidate = path.join(dir, ...parts.slice(0, i), "404.html");
    if (await isFile(candidate)) return candidate;
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    let urlPath;
    try {
      urlPath = decodeURIComponent(url.pathname);
    } catch {
      urlPath = "/";
    }
    const target = path.resolve(dir, `.${urlPath}`);
    if (target !== dir && !target.startsWith(dir + path.sep)) {
      res.writeHead(400).end();
      return;
    }
    if (urlPath.endsWith("/")) {
      const index = path.join(target, "index.html");
      if (await isFile(index)) return send(res, 200, index);
    } else if (await isFile(target)) {
      return send(res, 200, target);
    } else if (await isFile(path.join(target, "index.html"))) {
      res.writeHead(307, { location: `${url.pathname}/${url.search}` }).end();
      return;
    }
    const notFound = await nearest404(urlPath);
    if (notFound) return send(res, 404, notFound);
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not found");
  } catch (err) {
    res.writeHead(500, { "content-type": "text/plain; charset=utf-8" }).end(String(err?.message ?? err));
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Serving ${path.relative(root, dir) || "."} at http://127.0.0.1:${port}/  (Ctrl+C to stop)`);
});
