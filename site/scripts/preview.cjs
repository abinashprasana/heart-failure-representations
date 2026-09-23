// Local preview of the static export. No API or inference backend is required.
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const zlib = require("node:zlib");
const root = path.resolve(__dirname, "../out");
const port = Number(process.env.PORT || 4311);
let failModelOnce = process.argv.includes("--fail-model-once");
let failHeartOnce = process.argv.includes("--fail-heart-once");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".txt": "text/plain",
};
http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      const relative = decodeURIComponent(url.pathname).replace(/^\/+/, "");
      if (failHeartOnce && relative === "models/heart-anatomical.glb") {
        failHeartOnce = false;
        res
          .writeHead(503, { "Cache-Control": "no-store" })
          .end("Intentional local heart recovery check");
        return;
      }
      const candidate = path.resolve(root, relative || "index.html");
      if (!candidate.startsWith(root + path.sep)) {
        res.writeHead(403).end();
        return;
      }
      if (failModelOnce && relative === "data/model_12m.json") {
        failModelOnce = false;
        res
          .writeHead(503, { "Cache-Control": "no-store" })
          .end("Intentional local recovery check");
        return;
      }
      let file = candidate;
      try {
        if (!(await fs.stat(file)).isFile()) file = candidate + ".html";
      } catch {
        file = candidate + ".html";
      }
      let body;
      try {
        body = await fs.readFile(file);
      } catch {
        res.writeHead(404).end("Not found");
        return;
      }
      const headers = {
        "Content-Type": mime[path.extname(file)] || "application/octet-stream",
        "Cache-Control": relative.startsWith("_next/static/")
          ? "public, max-age=31536000, immutable"
          : "no-cache",
      };
      if (
        /gzip/.test(req.headers["accept-encoding"] || "") &&
        /\.(html|css|js|json|svg|txt)$/.test(file)
      ) {
        body = zlib.gzipSync(body);
        headers["Content-Encoding"] = "gzip";
        headers.Vary = "Accept-Encoding";
      }
      res.writeHead(200, headers).end(body);
    } catch {
      res.writeHead(400).end("Bad request");
    }
  })
  .listen(port, "127.0.0.1", () =>
    console.log(`Static preview: http://localhost:${port}`),
  );
