import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "public");
const PROJECTS_DIR = path.join(__dirname, "projects");
const ASSETS_DIR = path.join(__dirname, "assets");
const OUTPUT_DIR = path.join(__dirname, "output");
const TMP_DIR = path.join(__dirname, "tmp");
const THREE_ADDONS_URL_PREFIX = "vendor/three/addons/";
const THREE_ADDONS_FS_DIR = path.join(PUBLIC_DIR, "vendor", "three", "examples", "jsm");

const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number.parseInt(process.env.PORT || "3000", 10);
const MAX_JSON_BYTES = 5 * 1024 * 1024; // 5 MB

for (const dir of [PUBLIC_DIR, PROJECTS_DIR, ASSETS_DIR, OUTPUT_DIR, TMP_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".wasm": "application/wasm",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".ico": "image/x-icon",
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

function sanitizeProjectId(raw) {
  const cleaned = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, 64);
  return cleaned || "";
}

function resolveSafeFile(baseDir, relPath) {
  const normalized = path.resolve(baseDir, relPath);
  const prefix = baseDir.endsWith(path.sep) ? baseDir : baseDir + path.sep;
  if (normalized === baseDir || !normalized.startsWith(prefix)) {
    return null;
  }
  return normalized;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_JSON_BYTES) {
        req.destroy();
        reject(new Error("BODY_TOO_LARGE"));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error("INVALID_JSON"));
      }
    });
    req.on("error", () => reject(new Error("READ_ERROR")));
  });
}

function hasVendorThree() {
  const vendorBase = path.join(PUBLIC_DIR, "vendor", "three");
  const required = [
    path.join(vendorBase, "build", "three.module.js"),
    path.join(vendorBase, "examples", "jsm", "controls", "OrbitControls.js"),
    path.join(vendorBase, "examples", "jsm", "environments", "RoomEnvironment.js"),
  ];
  return required.every((p) => fs.existsSync(p));
}

function readVendorThreeVersion() {
  const pkgPath = path.join(__dirname, "node_modules", "three", "package.json");
  if (!fs.existsSync(pkgPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(pkgPath, "utf8")).version || null;
  } catch {
    return null;
  }
}

function listProjects() {
  const files = fs.readdirSync(PROJECTS_DIR).filter((f) => f.toLowerCase().endsWith(".json"));
  const items = [];
  for (const file of files) {
    const fullPath = resolveSafeFile(PROJECTS_DIR, file);
    if (!fullPath) continue;
    try {
      const stat = fs.statSync(fullPath);
      const raw = fs.readFileSync(fullPath, "utf8");
      const data = JSON.parse(raw);
      const id = file.slice(0, -5);
      items.push({
        id,
        name: typeof data?.meta?.name === "string" ? data.meta.name : id,
        updatedAt:
          typeof data?.meta?.updatedAt === "string"
            ? data.meta.updatedAt
            : stat.mtime.toISOString(),
        objectCount: Array.isArray(data?.objects) ? data.objects.length : 0,
        schemaVersion: Number(data?.schemaVersion) || 1,
        size: stat.size,
      });
    } catch {
      // Lewati file JSON yang rusak agar daftar tetap jalan
    }
  }
  items.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  return items;
}

function validateProjectPayload(project) {
  if (!project || typeof project !== "object" || Array.isArray(project)) {
    return "Data proyek tidak valid.";
  }
  if (!project.scene || typeof project.scene !== "object") {
    return "Bagian scene tidak ditemukan.";
  }
  if (!Array.isArray(project.objects)) {
    return "Bagian objects harus berupa array.";
  }
  if (project.objects.length > 200) {
    return "Maksimal 200 objek per proyek di Tahap 1.";
  }
  return null;
}

function writeFileAtomic(targetPath, content) {
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, content, "utf8");
  fs.renameSync(tmpPath, targetPath);
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;
  const method = req.method || "GET";

  if (method === "GET" && pathname === "/api/health") {
    return sendJson(res, 200, {
      ok: true,
      stage: 1,
      node: process.version,
      threeVendorReady: hasVendorThree(),
      threeVersion: readVendorThreeVersion(),
    });
  }

  if (method === "GET" && pathname === "/api/projects") {
    return sendJson(res, 200, { ok: true, projects: listProjects() });
  }

  if (method === "POST" && pathname === "/api/projects") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      if (err.message === "BODY_TOO_LARGE") {
        return sendJson(res, 413, { ok: false, error: "Ukuran JSON melebihi 5 MB." });
      }
      return sendJson(res, 400, { ok: false, error: "Body JSON tidak valid." });
    }

    const project = body.project;
    const validationErr = validateProjectPayload(project);
    if (validationErr) {
      return sendJson(res, 400, { ok: false, error: validationErr });
    }

    const displayName = String(body.name || project?.meta?.name || "Proyek Baru")
      .trim()
      .slice(0, 80) || "Proyek Baru";
    const id = sanitizeProjectId(body.id || project?.meta?.id || displayName);
    if (!id) {
      return sendJson(res, 400, { ok: false, error: "Nama proyek tidak valid." });
    }

    const filePath = resolveSafeFile(PROJECTS_DIR, `${id}.json`);
    if (!filePath) {
      return sendJson(res, 400, { ok: false, error: "Path proyek ditolak." });
    }

    const now = new Date().toISOString();
    const savedDoc = {
      ...project,
      schemaVersion: 1,
      meta: {
        ...(project.meta && typeof project.meta === "object" ? project.meta : {}),
        id,
        name: displayName,
        updatedAt: now,
      },
    };

    try {
      writeFileAtomic(filePath, JSON.stringify(savedDoc, null, 2));
      return sendJson(res, 200, { ok: true, id, project: savedDoc });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: `Gagal menyimpan file: ${err.message}` });
    }
  }

  const projectMatch = pathname.match(/^\/api\/projects\/([^/]+)$/);
  if (projectMatch) {
    let rawId = "";
    try {
      rawId = decodeURIComponent(projectMatch[1]);
    } catch {
      return sendJson(res, 400, { ok: false, error: "ID proyek tidak valid." });
    }
    const id = sanitizeProjectId(rawId);
    if (!id || id !== rawId.toLowerCase()) {
      return sendJson(res, 400, { ok: false, error: "ID proyek mengandung karakter yang tidak diizinkan." });
    }
    const filePath = resolveSafeFile(PROJECTS_DIR, `${id}.json`);
    if (!filePath) {
      return sendJson(res, 400, { ok: false, error: "Path proyek ditolak." });
    }

    if (method === "GET") {
      if (!fs.existsSync(filePath)) {
        return sendJson(res, 404, { ok: false, error: "Proyek tidak ditemukan." });
      }
      try {
        const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
        return sendJson(res, 200, { ok: true, id, project: data });
      } catch {
        return sendJson(res, 500, { ok: false, error: "File proyek rusak atau bukan JSON valid." });
      }
    }

    if (method === "DELETE") {
      if (!fs.existsSync(filePath)) {
        return sendJson(res, 404, { ok: false, error: "Proyek tidak ditemukan." });
      }
      try {
        fs.unlinkSync(filePath);
        return sendJson(res, 200, { ok: true, deleted: id });
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: `Gagal menghapus file: ${err.message}` });
      }
    }
  }

  return sendJson(res, 404, { ok: false, error: "Endpoint tidak ditemukan." });
}

function serveStatic(req, res, url) {
  let reqPath;
  try {
    reqPath = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad Request");
    return;
  }

  if (reqPath === "/") reqPath = "/index.html";
  const relPath = reqPath.replace(/^\/+/, "");
  const filePath = relPath.startsWith(THREE_ADDONS_URL_PREFIX)
    ? resolveSafeFile(THREE_ADDONS_FS_DIR, relPath.slice(THREE_ADDONS_URL_PREFIX.length))
    : resolveSafeFile(PUBLIC_DIR, relPath);

  if (!filePath || !fs.existsSync(filePath)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  const stat = fs.statSync(filePath);
  if (stat.isDirectory()) {
    const indexPath = path.join(filePath, "index.html");
    if (!fs.existsSync(indexPath)) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    });
    fs.createReadStream(indexPath).pipe(res);
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const isVendor = relPath.startsWith("vendor/");

  res.writeHead(200, {
    "Content-Type": contentType,
    "Content-Length": stat.size,
    "Cache-Control": isVendor ? "public, max-age=86400" : "no-store",
    "X-Content-Type-Options": "nosniff",
  });

  if (req.method === "HEAD") {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || `${HOST}:${PORT}`}`);
  if (url.pathname.startsWith("/api/")) {
    handleApi(req, res, url).catch(() => {
      if (!res.headersSent) {
        sendJson(res, 500, { ok: false, error: "Terjadi kesalahan internal server." });
      }
    });
    return;
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method Not Allowed");
    return;
  }
  serveStatic(req, res, url);
});

server.listen(PORT, HOST, () => {
  const vendorOk = hasVendorThree();
  console.log("");
  console.log("================================================");
  console.log("  3D Animation AI Skill - Tahap 1 (Studio Inti)");
  console.log(`  URL   : http://${HOST}:${PORT}/`);
  console.log(`  Three : ${vendorOk ? "OK (offline ready)" : "BELUM ADA -> jalankan: npm install"}`);
  console.log("  Stop  : Ctrl + C");
  console.log("================================================");
  console.log("");
});
