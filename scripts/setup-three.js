import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const srcRoot = path.join(rootDir, "node_modules", "three");
const dstRoot = path.join(rootDir, "public", "vendor", "three");

const srcBuild = path.join(srcRoot, "build");
const srcJsm = path.join(srcRoot, "examples", "jsm");

if (!fs.existsSync(path.join(srcBuild, "three.module.js")) || !fs.existsSync(srcJsm)) {
  console.warn("[setup:three] node_modules/three belum ditemukan.");
  console.warn("[setup:three] Jalankan: npm install");
  process.exit(0);
}

const dstBuild = path.join(dstRoot, "build");
const dstJsm = path.join(dstRoot, "examples", "jsm");

fs.rmSync(dstRoot, { recursive: true, force: true });
fs.mkdirSync(dstBuild, { recursive: true });
fs.mkdirSync(dstJsm, { recursive: true });

fs.cpSync(srcBuild, dstBuild, { recursive: true });
fs.cpSync(srcJsm, dstJsm, { recursive: true });

const pkgPath = path.join(srcRoot, "package.json");
let version = "unknown";
if (fs.existsSync(pkgPath)) {
  try {
    version = JSON.parse(fs.readFileSync(pkgPath, "utf8")).version || "unknown";
  } catch {
    // Abaikan jika package.json gagal dibaca
  }
}

console.log(`[setup:three] Selesai menyalin three@${version} ke public/vendor/three/ (mode offline siap).`);
