import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

window.__STUDIO_BOOTED__ = true;

const MAX_HISTORY = 30;
const DEFAULT_CAMERA = {
  position: [4.8, 3.2, 5.4],
  target: [0, 0.75, 0],
  fov: 45,
};

const LIGHT_PRESETS = {
  studio: {
    background: "#111827",
    keyColor: "#ffffff",
    keyIntensity: 2.4,
    azimuth: 42,
    elevation: 52,
    hemiSkyColor: "#dbeafe",
    hemiGroundColor: "#27272a",
    hemiIntensity: 0.9,
    rimColor: "#93c5fd",
    rimIntensity: 1.0,
    envIntensity: 0.65,
  },
  siang: {
    background: "#bfdbfe",
    keyColor: "#fff7ed",
    keyIntensity: 3.1,
    azimuth: 55,
    elevation: 62,
    hemiSkyColor: "#e0f2fe",
    hemiGroundColor: "#78716c",
    hemiIntensity: 1.15,
    rimColor: "#fde68a",
    rimIntensity: 0.7,
    envIntensity: 0.85,
  },
  malam: {
    background: "#090d16",
    keyColor: "#c7d2fe",
    keyIntensity: 1.65,
    azimuth: 325,
    elevation: 44,
    hemiSkyColor: "#312e81",
    hemiGroundColor: "#0f172a",
    hemiIntensity: 0.65,
    rimColor: "#38bdf8",
    rimIntensity: 1.25,
    envIntensity: 0.35,
  },
  neon: {
    background: "#0d0a1a",
    keyColor: "#f472b6",
    keyIntensity: 2.5,
    azimuth: 60,
    elevation: 38,
    hemiSkyColor: "#581c87",
    hemiGroundColor: "#0f172a",
    hemiIntensity: 0.85,
    rimColor: "#22d3ee",
    rimIntensity: 2.2,
    envIntensity: 0.55,
  },
};

const MATERIAL_PRESETS = {
  matte: { roughness: 0.88, metalness: 0.04, opacity: 1 },
  plastik: { roughness: 0.32, metalness: 0.06, opacity: 1 },
  metal: { roughness: 0.2, metalness: 0.92, opacity: 1 },
  transparan: { roughness: 0.14, metalness: 0.08, opacity: 0.42 },
};

const SHAPE_META = {
  box: { label: "Kubus", defaultY: 0.5, scale: [1, 1, 1], rot: [0, 0, 0], color: "#38bdf8", cast: true },
  sphere: { label: "Bola", defaultY: 0.5, scale: [1, 1, 1], rot: [0, 0, 0], color: "#f59e0b", cast: true },
  cylinder: { label: "Tabung", defaultY: 0.5, scale: [1, 1, 1], rot: [0, 0, 0], color: "#10b981", cast: true },
  cone: { label: "Kerucut", defaultY: 0.5, scale: [1, 1, 1], rot: [0, 0, 0], color: "#a78bfa", cast: true },
  torus: { label: "Donat", defaultY: 0.61, scale: [1, 1, 1], rot: [0, 0, 0], color: "#f43f5e", cast: true },
  plane: { label: "Bidang", defaultY: 0, scale: [8, 8, 1], rot: [-90, 0, 0], color: "#1e293b", cast: false },
};

function createEmptyProject(name = "Proyek Baru") {
  const slug = slugify(name) || "proyek-baru";
  return {
    schemaVersion: 1,
    meta: {
      id: slug,
      name,
      updatedAt: new Date().toISOString(),
    },
    scene: {
      background: LIGHT_PRESETS.studio.background,
      transparent: false,
      showGrid: true,
      shadows: true,
      lightPreset: "studio",
      lighting: {
        keyColor: LIGHT_PRESETS.studio.keyColor,
        keyIntensity: LIGHT_PRESETS.studio.keyIntensity,
        azimuth: LIGHT_PRESETS.studio.azimuth,
        elevation: LIGHT_PRESETS.studio.elevation,
        hemiSkyColor: LIGHT_PRESETS.studio.hemiSkyColor,
        hemiGroundColor: LIGHT_PRESETS.studio.hemiGroundColor,
        hemiIntensity: LIGHT_PRESETS.studio.hemiIntensity,
        rimColor: LIGHT_PRESETS.studio.rimColor,
        rimIntensity: LIGHT_PRESETS.studio.rimIntensity,
        envIntensity: LIGHT_PRESETS.studio.envIntensity,
      },
    },
    camera: structuredClone(DEFAULT_CAMERA),
    objects: [],
    assets: [],
    animation: {
      duration: 5,
      fps: 30,
      speed: 1,
      tracks: {},
    },
  };
}

function slugify(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, 64);
}

function clampNum(v, min, max, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function normalizeAzimuth(v, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return ((n % 360) + 360) % 360;
}

function safeHex(v, fallback) {
  return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : fallback;
}

function vec3Array(arr, fallback) {
  if (!Array.isArray(arr) || arr.length !== 3) return [...fallback];
  return [
    clampNum(arr[0], -1000, 1000, fallback[0]),
    clampNum(arr[1], -1000, 1000, fallback[1]),
    clampNum(arr[2], -1000, 1000, fallback[2]),
  ];
}

function normalizeProject(raw) {
  const base = createEmptyProject(raw?.meta?.name || "Proyek Baru");
  base.meta.id = slugify(raw?.meta?.id || base.meta.name) || "proyek-baru";
  base.meta.updatedAt = typeof raw?.meta?.updatedAt === "string" ? raw.meta.updatedAt : base.meta.updatedAt;

  const s = raw?.scene || {};
  base.scene.background = safeHex(s.background, base.scene.background);
  base.scene.transparent = Boolean(s.transparent);
  base.scene.showGrid = s.showGrid !== false;
  base.scene.shadows = s.shadows !== false;
  base.scene.lightPreset = LIGHT_PRESETS[s.lightPreset] ? s.lightPreset : "studio";

  const l = s.lighting || {};
  const preset = LIGHT_PRESETS[base.scene.lightPreset];
  base.scene.lighting = {
    keyColor: safeHex(l.keyColor, preset.keyColor),
    keyIntensity: clampNum(l.keyIntensity, 0, 4, preset.keyIntensity),
    azimuth: normalizeAzimuth(l.azimuth, preset.azimuth),
    elevation: clampNum(l.elevation, 10, 85, preset.elevation),
    hemiSkyColor: safeHex(l.hemiSkyColor, preset.hemiSkyColor),
    hemiGroundColor: safeHex(l.hemiGroundColor, preset.hemiGroundColor),
    hemiIntensity: clampNum(l.hemiIntensity, 0, 3, preset.hemiIntensity),
    rimColor: safeHex(l.rimColor, preset.rimColor),
    rimIntensity: clampNum(l.rimIntensity, 0, 4, preset.rimIntensity),
    envIntensity: clampNum(l.envIntensity, 0, 2, preset.envIntensity),
  };

  if (raw?.camera) {
    base.camera = {
      position: vec3Array(raw.camera.position, DEFAULT_CAMERA.position),
      target: vec3Array(raw.camera.target, DEFAULT_CAMERA.target),
      fov: clampNum(raw.camera.fov, 20, 85, DEFAULT_CAMERA.fov),
    };
  }

  const seenIds = new Set();
  const rawObjs = Array.isArray(raw?.objects) ? raw.objects.slice(0, 200) : [];
  for (const item of rawObjs) {
    if (!item || typeof item !== "object") continue;
    const type = SHAPE_META[item.type] ? item.type : "box";
    const meta = SHAPE_META[type];
    let id = String(item.id || "").trim() || makeObjectId();
    if (seenIds.has(id)) id = makeObjectId();
    seenIds.add(id);

    const m = item.material || {};
    base.objects.push({
      id,
      name: String(item.name || meta.label).trim().slice(0, 40) || meta.label,
      type,
      visible: item.visible !== false,
      castShadow: typeof item.castShadow === "boolean" ? item.castShadow : meta.cast,
      receiveShadow: item.receiveShadow !== false,
      position: vec3Array(item.position, [0, meta.defaultY, 0]),
      rotation: vec3Array(item.rotation, meta.rot),
      scale: vec3Array(item.scale, meta.scale).map((v) => clampNum(v, 0.05, 50, 1)),
      material: {
        color: safeHex(m.color, meta.color),
        roughness: clampNum(m.roughness, 0, 1, type === "plane" ? 0.9 : 0.35),
        metalness: clampNum(m.metalness, 0, 1, type === "plane" ? 0.05 : 0.15),
        opacity: clampNum(m.opacity, 0.1, 1, 1),
      },
    });
  }

  if (Array.isArray(raw?.assets)) base.assets = raw.assets;
  if (raw?.animation && typeof raw.animation === "object") {
    base.animation = {
      duration: clampNum(raw.animation.duration, 0.5, 300, 5),
      fps: clampNum(raw.animation.fps, 1, 120, 30),
      speed: clampNum(raw.animation.speed, 0.1, 4, 1),
      tracks: raw.animation.tracks && typeof raw.animation.tracks === "object" ? raw.animation.tracks : {},
    };
  }
  return base;
}

function makeObjectId() {
  return `obj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

// =========================================================
// Three.js Setup (r186 WebGL2, offline IBL, touch OrbitControls)
// =========================================================
const canvas = document.getElementById("glCanvas");
const viewport = document.getElementById("viewport");

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
  powerPreference: "default",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 200);
camera.position.set(...DEFAULT_CAMERA.position);

const pmrem = new THREE.PMREMGenerator(renderer);
const envRoom = new RoomEnvironment();
const envTex = pmrem.fromScene(envRoom, 0.04).texture;
scene.environment = envTex;
scene.environmentIntensity = 0.65;
envRoom.dispose();
pmrem.dispose();

// Fixed light rig (hanya ubah intensity/color/position, tidak tambah/hapus lampu)
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x27272a, 0.9);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
keyLight.position.set(5, 8, 5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -8;
keyLight.shadow.camera.right = 8;
keyLight.shadow.camera.top = 8;
keyLight.shadow.camera.bottom = -8;
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 36;
keyLight.shadow.bias = -0.0002;
keyLight.shadow.normalBias = 0.025;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.0);
rimLight.position.set(-6, 4.5, -6);
scene.add(rimLight);

const gridHelper = new THREE.GridHelper(16, 16, 0x3b82f6, 0x334155);
gridHelper.position.y = 0.002;
gridHelper.material.transparent = true;
gridHelper.material.opacity = 0.45;
scene.add(gridHelper);

const objectsGroup = new THREE.Group();
objectsGroup.name = "studio_objects";
scene.add(objectsGroup);

const selectionHelper = new THREE.BoxHelper(new THREE.Object3D(), 0x38bdf8);
selectionHelper.visible = false;
selectionHelper.material.depthTest = true;
scene.add(selectionHelper);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 1.2;
controls.maxDistance = 45;
controls.maxPolarAngle = Math.PI * 0.98;
controls.touches = {
  ONE: THREE.TOUCH.ROTATE,
  TWO: THREE.TOUCH.DOLLY_PAN,
};
controls.target.set(...DEFAULT_CAMERA.target);

// Shared geometries for primitives (hemat VRAM di GPU HP)
const sharedGeos = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(0.5, 32, 20),
  cylinder: new THREE.CylinderGeometry(0.45, 0.45, 1, 28),
  cone: new THREE.ConeGeometry(0.5, 1, 28),
  torus: new THREE.TorusGeometry(0.45, 0.16, 18, 36),
  plane: new THREE.PlaneGeometry(1, 1),
};

const meshMap = new Map();
const raycaster = new THREE.Raycaster();
const ndcPointer = new THREE.Vector2();
const tempBox = new THREE.Box3();
const tempVec = new THREE.Vector3();

let project = createEmptyProject("Demo Studio");
let selectedId = null;
let history = [];
let historyIndex = -1;
let isDirty = false;
let toastTimer = null;

const timer = new THREE.Timer();
timer.connect(document);

function resizeViewport() {
  const rect = viewport.getBoundingClientRect();
  const w = Math.max(1, Math.floor(rect.width));
  const h = Math.max(1, Math.floor(rect.height));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

const resizeObserver = new ResizeObserver(resizeViewport);
resizeObserver.observe(viewport);
window.addEventListener("resize", resizeViewport);
resizeViewport();

canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  showErrorOverlay(
    "Memori GPU Penuh (WebGL Terputus)",
    "Browser Android menghentikan tampilan 3D. Tutup aplikasi berat di latar belakang lalu muat ulang halaman.",
    ""
  );
});

renderer.setAnimationLoop(() => {
  timer.update();
  controls.update(timer.getDelta());
  renderer.render(scene, camera);
});

// =========================================================
// UI Elements
// =========================================================
const els = {
  dirtyDot: document.getElementById("dirtyDot"),
  btnUndo: document.getElementById("btnUndo"),
  btnRedo: document.getElementById("btnRedo"),
  btnSaveTop: document.getElementById("btnSaveTop"),
  selectionChip: document.getElementById("selectionChip"),
  btnResetCam: document.getElementById("btnResetCam"),
  btnFocusObj: document.getElementById("btnFocusObj"),
  toast: document.getElementById("toast"),
  errorOverlay: document.getElementById("errorOverlay"),
  errorTitle: document.getElementById("errorTitle"),
  errorMessage: document.getElementById("errorMessage"),
  errorCode: document.getElementById("errorCode"),
  drawer: document.getElementById("drawer"),
  btnDrawerHeight: document.getElementById("btnDrawerHeight"),
  drawerToggleLabel: document.getElementById("drawerToggleLabel"),

  // Tab View
  bgColorInput: document.getElementById("bgColorInput"),
  bgColorHex: document.getElementById("bgColorHex"),
  chkTransparent: document.getElementById("chkTransparent"),
  chkGrid: document.getElementById("chkGrid"),
  chkShadows: document.getElementById("chkShadows"),
  lightPresets: document.getElementById("lightPresets"),
  sldKeyIntensity: document.getElementById("sldKeyIntensity"),
  valKeyIntensity: document.getElementById("valKeyIntensity"),
  sldEnvIntensity: document.getElementById("sldEnvIntensity"),
  valEnvIntensity: document.getElementById("valEnvIntensity"),
  sldLightAzimuth: document.getElementById("sldLightAzimuth"),
  valLightAzimuth: document.getElementById("valLightAzimuth"),
  sldLightElevation: document.getElementById("sldLightElevation"),
  valLightElevation: document.getElementById("valLightElevation"),

  // Tab Objects
  objectCountBadge: document.getElementById("objectCountBadge"),
  objectList: document.getElementById("objectList"),
  inspectorCard: document.getElementById("inspectorCard"),
  emptyInspector: document.getElementById("emptyInspector"),
  btnDuplicateObj: document.getElementById("btnDuplicateObj"),
  btnDeleteObj: document.getElementById("btnDeleteObj"),
  objNameInput: document.getElementById("objNameInput"),
  chkObjVisible: document.getElementById("chkObjVisible"),
  chkObjCast: document.getElementById("chkObjCast"),
  chkObjReceive: document.getElementById("chkObjReceive"),
  objColorInput: document.getElementById("objColorInput"),
  objColorHex: document.getElementById("objColorHex"),
  matPresets: document.getElementById("matPresets"),
  sldRoughness: document.getElementById("sldRoughness"),
  valRoughness: document.getElementById("valRoughness"),
  sldMetalness: document.getElementById("sldMetalness"),
  valMetalness: document.getElementById("valMetalness"),
  sldOpacity: document.getElementById("sldOpacity"),
  valOpacity: document.getElementById("valOpacity"),
  btnSnapFloor: document.getElementById("btnSnapFloor"),
  btnResetRot: document.getElementById("btnResetRot"),
  chkUniformScale: document.getElementById("chkUniformScale"),
  posControls: document.getElementById("posControls"),
  rotControls: document.getElementById("rotControls"),
  scaleControls: document.getElementById("scaleControls"),

  // Tab Project
  projectNameInput: document.getElementById("projectNameInput"),
  btnSaveProject: document.getElementById("btnSaveProject"),
  btnNewProject: document.getElementById("btnNewProject"),
  historyInfo: document.getElementById("historyInfo"),
  btnRefreshProjects: document.getElementById("btnRefreshProjects"),
  projectList: document.getElementById("projectList"),
  btnDownloadJson: document.getElementById("btnDownloadJson"),
  fileImportJson: document.getElementById("fileImportJson"),
};

function showToast(msg, kind = "") {
  els.toast.textContent = msg;
  els.toast.className = `toast${kind ? ` ${kind}` : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 2400);
}

function showErrorOverlay(title, message, codeText) {
  els.errorTitle.textContent = title;
  els.errorMessage.textContent = message;
  if (codeText) {
    els.errorCode.textContent = codeText;
    els.errorCode.classList.remove("hidden");
  } else {
    els.errorCode.classList.add("hidden");
  }
  els.errorOverlay.classList.remove("hidden");
}

function setDirty(flag) {
  isDirty = flag;
  els.dirtyDot.classList.toggle("hidden", !flag);
}

// =========================================================
// History (Undo / Redo)
// =========================================================
function resetHistory() {
  history = [JSON.stringify(project)];
  historyIndex = 0;
  updateHistoryUI();
}

function commitHistory() {
  const snap = JSON.stringify(project);
  if (history[historyIndex] === snap) {
    updateHistoryUI();
    return;
  }
  history = history.slice(0, historyIndex + 1);
  history.push(snap);
  if (history.length > MAX_HISTORY) {
    history.shift();
  }
  historyIndex = history.length - 1;
  setDirty(true);
  updateHistoryUI();
}

function updateHistoryUI() {
  els.btnUndo.disabled = historyIndex <= 0;
  els.btnRedo.disabled = historyIndex >= history.length - 1;
  els.historyInfo.textContent = `${historyIndex + 1} / ${history.length}`;
}

function doUndo() {
  if (historyIndex <= 0) return;
  historyIndex -= 1;
  project = normalizeProject(JSON.parse(history[historyIndex]));
  if (selectedId && !project.objects.some((o) => o.id === selectedId)) {
    selectedId = null;
  }
  syncAll({ restoreCamera: false });
  setDirty(true);
  updateHistoryUI();
  showToast("Undo berhasil");
}

function doRedo() {
  if (historyIndex >= history.length - 1) return;
  historyIndex += 1;
  project = normalizeProject(JSON.parse(history[historyIndex]));
  if (selectedId && !project.objects.some((o) => o.id === selectedId)) {
    selectedId = null;
  }
  syncAll({ restoreCamera: false });
  setDirty(true);
  updateHistoryUI();
  showToast("Redo berhasil");
}

// =========================================================
// Scene Synchronization
// =========================================================
function disposeMesh(mesh) {
  objectsGroup.remove(mesh);
  if (mesh.material) {
    mesh.material.dispose();
  }
}

function buildMeshForObject(obj) {
  const geo = sharedGeos[obj.type] || sharedGeos.box;
  const isTransparent = obj.material.opacity < 0.999;
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(obj.material.color),
    roughness: obj.material.roughness,
    metalness: obj.material.metalness,
    opacity: obj.material.opacity,
    transparent: isTransparent,
    depthWrite: !isTransparent,
    side: obj.type === "plane" ? THREE.DoubleSide : THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.objectId = obj.id;
  applyObjectToMesh(obj, mesh);
  return mesh;
}

function applyObjectToMesh(obj, mesh) {
  mesh.name = obj.name;
  mesh.visible = obj.visible;
  mesh.castShadow = obj.castShadow;
  mesh.receiveShadow = obj.receiveShadow;
  mesh.position.set(obj.position[0], obj.position[1], obj.position[2]);
  mesh.rotation.set(
    THREE.MathUtils.degToRad(obj.rotation[0]),
    THREE.MathUtils.degToRad(obj.rotation[1]),
    THREE.MathUtils.degToRad(obj.rotation[2])
  );
  mesh.scale.set(obj.scale[0], obj.scale[1], obj.scale[2]);

  const mat = mesh.material;
  mat.color.set(obj.material.color);
  mat.roughness = obj.material.roughness;
  mat.metalness = obj.material.metalness;
  mat.opacity = obj.material.opacity;
  const shouldTransparent = obj.material.opacity < 0.999;
  if (mat.transparent !== shouldTransparent) {
    mat.transparent = shouldTransparent;
    mat.depthWrite = !shouldTransparent;
    mat.needsUpdate = true;
  }
}

function syncMeshesFromProject() {
  const activeIds = new Set(project.objects.map((o) => o.id));
  for (const [id, mesh] of meshMap.entries()) {
    if (!activeIds.has(id)) {
      disposeMesh(mesh);
      meshMap.delete(id);
    }
  }
  for (const obj of project.objects) {
    let mesh = meshMap.get(obj.id);
    if (!mesh || mesh.geometry !== sharedGeos[obj.type]) {
      if (mesh) disposeMesh(mesh);
      mesh = buildMeshForObject(obj);
      objectsGroup.add(mesh);
      meshMap.set(obj.id, mesh);
    } else {
      applyObjectToMesh(obj, mesh);
    }
  }
  updateSelectionHelper();
}

function applySceneSettings() {
  const s = project.scene;
  const l = s.lighting;

  if (s.transparent) {
    scene.background = null;
    renderer.setClearColor(0x000000, 0);
    viewport.classList.add("is-transparent");
  } else {
    scene.background = new THREE.Color(s.background);
    renderer.setClearColor(s.background, 1);
    viewport.classList.remove("is-transparent");
  }

  gridHelper.visible = s.showGrid;
  renderer.shadowMap.enabled = s.shadows;
  keyLight.castShadow = s.shadows;

  keyLight.color.set(l.keyColor);
  keyLight.intensity = l.keyIntensity;
  const azRad = THREE.MathUtils.degToRad(l.azimuth);
  const elRad = THREE.MathUtils.degToRad(l.elevation);
  const radius = 11.5;
  keyLight.position.set(
    Math.cos(elRad) * Math.sin(azRad) * radius,
    Math.sin(elRad) * radius,
    Math.cos(elRad) * Math.cos(azRad) * radius
  );

  hemiLight.color.set(l.hemiSkyColor);
  hemiLight.groundColor.set(l.hemiGroundColor);
  hemiLight.intensity = l.hemiIntensity;

  rimLight.color.set(l.rimColor);
  rimLight.intensity = l.rimIntensity;
  rimLight.position.set(
    -Math.sin(azRad) * 8,
    5.5,
    -Math.cos(azRad) * 8
  );

  scene.environmentIntensity = l.envIntensity;

  // Update View UI
  els.bgColorInput.value = s.background;
  els.bgColorHex.textContent = s.background;
  els.chkTransparent.checked = s.transparent;
  els.chkGrid.checked = s.showGrid;
  els.chkShadows.checked = s.shadows;

  els.sldKeyIntensity.value = String(l.keyIntensity);
  els.valKeyIntensity.textContent = l.keyIntensity.toFixed(2);
  els.sldEnvIntensity.value = String(l.envIntensity);
  els.valEnvIntensity.textContent = l.envIntensity.toFixed(2);
  els.sldLightAzimuth.value = String(Math.round(l.azimuth));
  els.valLightAzimuth.textContent = `${Math.round(l.azimuth)}°`;
  els.sldLightElevation.value = String(Math.round(l.elevation));
  els.valLightElevation.textContent = `${Math.round(l.elevation)}°`;

  for (const btn of els.lightPresets.querySelectorAll(".chip-btn")) {
    btn.classList.toggle("active", btn.dataset.preset === s.lightPreset);
  }
}

function applyCameraFromProject() {
  camera.fov = project.camera.fov;
  camera.position.set(...project.camera.position);
  camera.updateProjectionMatrix();
  controls.target.set(...project.camera.target);
  controls.update();
}

function captureCameraIntoProject() {
  project.camera = {
    position: [
      Number(camera.position.x.toFixed(3)),
      Number(camera.position.y.toFixed(3)),
      Number(camera.position.z.toFixed(3)),
    ],
    target: [
      Number(controls.target.x.toFixed(3)),
      Number(controls.target.y.toFixed(3)),
      Number(controls.target.z.toFixed(3)),
    ],
    fov: camera.fov,
  };
}

function getSelectedObject() {
  return project.objects.find((o) => o.id === selectedId) || null;
}

function updateSelectionHelper() {
  const obj = getSelectedObject();
  const mesh = obj ? meshMap.get(obj.id) : null;
  if (obj && mesh && obj.visible) {
    mesh.updateMatrixWorld(true);
    selectionHelper.setFromObject(mesh);
    selectionHelper.visible = true;
    els.selectionChip.textContent = obj.name;
    els.btnFocusObj.classList.remove("hidden");
  } else if (obj) {
    selectionHelper.visible = false;
    els.selectionChip.textContent = `${obj.name} (tersembunyi)`;
    els.btnFocusObj.classList.add("hidden");
  } else {
    selectionHelper.visible = false;
    els.selectionChip.textContent = "Ketuk objek untuk memilih";
    els.btnFocusObj.classList.add("hidden");
  }
}

function renderObjectList() {
  els.objectCountBadge.textContent = String(project.objects.length);
  els.objectList.textContent = "";

  if (project.objects.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-note";
    empty.textContent = "Belum ada objek. Tambahkan bentuk dasar di atas.";
    els.objectList.appendChild(empty);
    return;
  }

  for (const obj of project.objects) {
    const row = document.createElement("div");
    row.className = `list-item${obj.id === selectedId ? " selected" : ""}`;

    const mainBtn = document.createElement("button");
    mainBtn.type = "button";
    mainBtn.className = "list-main";
    mainBtn.addEventListener("click", () => selectObject(obj.id));

    const dot = document.createElement("span");
    dot.className = "list-dot";
    dot.style.background = obj.material.color;

    const textWrap = document.createElement("span");
    textWrap.className = "list-text";

    const nameEl = document.createElement("span");
    nameEl.className = "list-name";
    nameEl.textContent = obj.name;

    const metaEl = document.createElement("span");
    metaEl.className = "list-meta";
    const label = SHAPE_META[obj.type]?.label || obj.type;
    metaEl.textContent = obj.visible ? label : `${label} (disembunyikan)`;

    textWrap.append(nameEl, metaEl);
    mainBtn.append(dot, textWrap);

    const eyeBtn = document.createElement("button");
    eyeBtn.type = "button";
    eyeBtn.className = "btn-mini";
    eyeBtn.textContent = obj.visible ? "Tampil" : "Mati";
    eyeBtn.addEventListener("click", () => {
      obj.visible = !obj.visible;
      const mesh = meshMap.get(obj.id);
      if (mesh) applyObjectToMesh(obj, mesh);
      updateSelectionHelper();
      renderObjectList();
      if (obj.id === selectedId) renderInspector();
      commitHistory();
    });

    row.append(mainBtn, eyeBtn);
    els.objectList.appendChild(row);
  }
}

// Axis controls builders
const axisInputs = {
  position: [],
  rotation: [],
  scale: [],
};

function buildAxisControls(container, groupKey, opts) {
  const axes = [
    { key: "x", label: "X", idx: 0 },
    { key: "y", label: "Y", idx: 1 },
    { key: "z", label: "Z", idx: 2 },
  ];
  container.textContent = "";
  axisInputs[groupKey] = [];

  for (const ax of axes) {
    const row = document.createElement("div");
    row.className = "axis-row";

    const badge = document.createElement("span");
    badge.className = `axis-badge ${ax.key}`;
    badge.textContent = ax.label;

    const range = document.createElement("input");
    range.type = "range";
    range.min = String(opts.min);
    range.max = String(opts.max);
    range.step = String(opts.step);

    const num = document.createElement("input");
    num.type = "number";
    num.className = "num-input";
    num.step = String(opts.step);

    const applyValue = (val, commit) => {
      const obj = getSelectedObject();
      if (!obj) return;
      const clamped = clampNum(val, opts.hardMin ?? opts.min, opts.hardMax ?? opts.max, obj[groupKey][ax.idx]);
      if (groupKey === "scale" && els.chkUniformScale.checked) {
        const prev = obj.scale[ax.idx] || 1;
        const ratio = clamped / prev;
        obj.scale = obj.scale.map((s) => Number(clampNum(s * ratio, 0.05, 50, 1).toFixed(3)));
        obj.scale[ax.idx] = Number(clamped.toFixed(3));
        syncAxisValues("scale", obj.scale);
      } else {
        obj[groupKey][ax.idx] = Number(clamped.toFixed(groupKey === "rotation" ? 1 : 3));
        range.value = String(obj[groupKey][ax.idx]);
        num.value = String(obj[groupKey][ax.idx]);
      }
      const mesh = meshMap.get(obj.id);
      if (mesh) applyObjectToMesh(obj, mesh);
      updateSelectionHelper();
      if (commit) commitHistory();
    };

    range.addEventListener("input", () => applyValue(range.value, false));
    range.addEventListener("change", () => applyValue(range.value, true));
    num.addEventListener("change", () => applyValue(num.value, true));

    row.append(badge, range, num);
    container.appendChild(row);
    axisInputs[groupKey].push({ range, num });
  }
}

function syncAxisValues(groupKey, arr) {
  for (let i = 0; i < 3; i++) {
    const pair = axisInputs[groupKey][i];
    if (!pair) continue;
    pair.range.value = String(arr[i]);
    pair.num.value = String(arr[i]);
  }
}

buildAxisControls(els.posControls, "position", { min: -10, max: 10, hardMin: -100, hardMax: 100, step: 0.05 });
buildAxisControls(els.rotControls, "rotation", { min: -180, max: 180, hardMin: -360, hardMax: 360, step: 1 });
buildAxisControls(els.scaleControls, "scale", { min: 0.1, max: 12, hardMin: 0.05, hardMax: 50, step: 0.05 });

function renderInspector() {
  const obj = getSelectedObject();
  if (!obj) {
    els.inspectorCard.classList.add("hidden");
    els.emptyInspector.classList.remove("hidden");
    return;
  }
  els.emptyInspector.classList.add("hidden");
  els.inspectorCard.classList.remove("hidden");

  els.objNameInput.value = obj.name;
  els.chkObjVisible.checked = obj.visible;
  els.chkObjCast.checked = obj.castShadow;
  els.chkObjReceive.checked = obj.receiveShadow;

  els.objColorInput.value = obj.material.color;
  els.objColorHex.textContent = obj.material.color;
  els.sldRoughness.value = String(obj.material.roughness);
  els.valRoughness.textContent = obj.material.roughness.toFixed(2);
  els.sldMetalness.value = String(obj.material.metalness);
  els.valMetalness.textContent = obj.material.metalness.toFixed(2);
  els.sldOpacity.value = String(obj.material.opacity);
  els.valOpacity.textContent = obj.material.opacity.toFixed(2);

  syncAxisValues("position", obj.position);
  syncAxisValues("rotation", obj.rotation);
  syncAxisValues("scale", obj.scale);
}

function selectObject(id, switchTab = false) {
  selectedId = id;
  updateSelectionHelper();
  renderObjectList();
  renderInspector();
  if (switchTab && id) {
    activateTab("objects");
  }
}

function syncAll({ restoreCamera = false } = {}) {
  els.projectNameInput.value = project.meta.name;
  applySceneSettings();
  syncMeshesFromProject();
  if (restoreCamera) {
    applyCameraFromProject();
  }
  renderObjectList();
  renderInspector();
}

// =========================================================
// Interactions: Tabs, Drawer Height, Raycast Pick
// =========================================================
function activateTab(tabName) {
  for (const btn of document.querySelectorAll(".tab-btn")) {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
  }
  for (const panel of document.querySelectorAll(".tab-panel")) {
    panel.classList.toggle("active", panel.id === `tab-${tabName}`);
  }
}

for (const btn of document.querySelectorAll(".tab-btn")) {
  btn.addEventListener("click", () => {
    activateTab(btn.dataset.tab);
    if (els.drawer.classList.contains("state-min")) {
      setDrawerState("medium");
    }
  });
}

const drawerOrder = ["medium", "tall", "min"];
const drawerLabels = { medium: "Luas", tall: "Tutup", min: "Buka" };

function setDrawerState(state) {
  els.drawer.classList.remove("state-min", "state-medium", "state-tall");
  els.drawer.classList.add(`state-${state}`);
  els.drawerToggleLabel.textContent = drawerLabels[state];
  setTimeout(resizeViewport, 190);
}

els.btnDrawerHeight.addEventListener("click", () => {
  const cur = drawerOrder.find((s) => els.drawer.classList.contains(`state-${s}`)) || "medium";
  const next = drawerOrder[(drawerOrder.indexOf(cur) + 1) % drawerOrder.length];
  setDrawerState(next);
});

// Tap to select object without breaking OrbitControls gestures
const pointerDownInfo = { active: false, id: null, x: 0, y: 0, time: 0, multi: false };
const activePointers = new Set();

canvas.addEventListener("pointerdown", (e) => {
  activePointers.add(e.pointerId);
  if (activePointers.size > 1) {
    pointerDownInfo.multi = true;
    return;
  }
  pointerDownInfo.active = true;
  pointerDownInfo.id = e.pointerId;
  pointerDownInfo.x = e.clientX;
  pointerDownInfo.y = e.clientY;
  pointerDownInfo.time = performance.now();
  pointerDownInfo.multi = false;
});

canvas.addEventListener("pointerup", (e) => {
  activePointers.delete(e.pointerId);
  if (!pointerDownInfo.active || e.pointerId !== pointerDownInfo.id) return;
  const dist = Math.hypot(e.clientX - pointerDownInfo.x, e.clientY - pointerDownInfo.y);
  const elapsed = performance.now() - pointerDownInfo.time;
  const wasTap = !pointerDownInfo.multi && dist < 8 && elapsed < 320;
  pointerDownInfo.active = false;
  if (!wasTap) return;

  const rect = canvas.getBoundingClientRect();
  ndcPointer.set(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(ndcPointer, camera);
  const pickable = Array.from(meshMap.values()).filter((m) => m.visible);
  const hits = raycaster.intersectObjects(pickable, false);
  if (hits.length > 0) {
    selectObject(hits[0].object.userData.objectId, false);
  } else {
    selectObject(null, false);
  }
});

canvas.addEventListener("pointercancel", (e) => {
  activePointers.delete(e.pointerId);
  pointerDownInfo.active = false;
});

// Camera Buttons
els.btnResetCam.addEventListener("click", () => {
  camera.fov = DEFAULT_CAMERA.fov;
  camera.position.set(...DEFAULT_CAMERA.position);
  camera.updateProjectionMatrix();
  controls.target.set(...DEFAULT_CAMERA.target);
  controls.update();
  showToast("Kamera direset");
});

els.btnFocusObj.addEventListener("click", () => {
  const obj = getSelectedObject();
  const mesh = obj ? meshMap.get(obj.id) : null;
  if (!mesh) return;
  mesh.updateMatrixWorld(true);
  tempBox.setFromObject(mesh);
  tempBox.getCenter(tempVec);
  const size = tempBox.getSize(new THREE.Vector3()).length();
  const dist = Math.max(2.6, size * 1.9);
  const dir = camera.position.clone().sub(controls.target).normalize();
  controls.target.copy(tempVec);
  camera.position.copy(tempVec).addScaledVector(dir, dist);
  controls.update();
});

// =========================================================
// View Tab Events
// =========================================================
function setBgColor(hex, commit) {
  project.scene.background = safeHex(hex, project.scene.background);
  project.scene.transparent = false;
  applySceneSettings();
  if (commit) commitHistory();
}

els.bgColorInput.addEventListener("input", () => setBgColor(els.bgColorInput.value, false));
els.bgColorInput.addEventListener("change", () => setBgColor(els.bgColorInput.value, true));
for (const sw of document.querySelectorAll("#bgSwatches .swatch")) {
  sw.addEventListener("click", () => setBgColor(sw.dataset.bg, true));
}

els.chkTransparent.addEventListener("change", () => {
  project.scene.transparent = els.chkTransparent.checked;
  applySceneSettings();
  commitHistory();
});

els.chkGrid.addEventListener("change", () => {
  project.scene.showGrid = els.chkGrid.checked;
  applySceneSettings();
  commitHistory();
});

els.chkShadows.addEventListener("change", () => {
  project.scene.shadows = els.chkShadows.checked;
  applySceneSettings();
  commitHistory();
});

for (const btn of els.lightPresets.querySelectorAll(".chip-btn")) {
  btn.addEventListener("click", () => {
    const presetName = btn.dataset.preset;
    const preset = LIGHT_PRESETS[presetName];
    if (!preset) return;
    project.scene.lightPreset = presetName;
    if (!project.scene.transparent) {
      project.scene.background = preset.background;
    }
    project.scene.lighting = {
      keyColor: preset.keyColor,
      keyIntensity: preset.keyIntensity,
      azimuth: preset.azimuth,
      elevation: preset.elevation,
      hemiSkyColor: preset.hemiSkyColor,
      hemiGroundColor: preset.hemiGroundColor,
      hemiIntensity: preset.hemiIntensity,
      rimColor: preset.rimColor,
      rimIntensity: preset.rimIntensity,
      envIntensity: preset.envIntensity,
    };
    applySceneSettings();
    commitHistory();
    showToast(`Preset lampu: ${btn.textContent}`);
  });
}

function bindLightSlider(input, key, commitOnChange = true) {
  const apply = (commit) => {
    project.scene.lighting[key] = Number(input.value);
    applySceneSettings();
    if (commit) commitHistory();
  };
  input.addEventListener("input", () => apply(false));
  if (commitOnChange) input.addEventListener("change", () => apply(true));
}
bindLightSlider(els.sldKeyIntensity, "keyIntensity");
bindLightSlider(els.sldEnvIntensity, "envIntensity");
bindLightSlider(els.sldLightAzimuth, "azimuth");
bindLightSlider(els.sldLightElevation, "elevation");

// =========================================================
// Objects Tab Events
// =========================================================
for (const btn of document.querySelectorAll("[data-add]")) {
  btn.addEventListener("click", () => {
    const type = btn.dataset.add;
    const meta = SHAPE_META[type];
    if (!meta) return;
    const count = project.objects.filter((o) => o.type === type).length + 1;
    const offsetIdx = project.objects.length % 6;
    const offsetX = type === "plane" ? 0 : Number(((offsetIdx % 3 - 1) * 0.55).toFixed(2));
    const offsetZ = type === "plane" ? 0 : Number((Math.floor(offsetIdx / 3) * 0.55).toFixed(2));
    const obj = {
      id: makeObjectId(),
      name: `${meta.label} ${count}`,
      type,
      visible: true,
      castShadow: meta.cast,
      receiveShadow: true,
      position: [offsetX, meta.defaultY, offsetZ],
      rotation: [...meta.rot],
      scale: [...meta.scale],
      material: {
        color: meta.color,
        roughness: type === "plane" ? 0.9 : 0.35,
        metalness: type === "plane" ? 0.05 : 0.15,
        opacity: 1,
      },
    };
    project.objects.push(obj);
    syncMeshesFromProject();
    selectObject(obj.id, false);
    commitHistory();
    showToast(`${obj.name} ditambahkan`);
  });
}

els.objNameInput.addEventListener("change", () => {
  const obj = getSelectedObject();
  if (!obj) return;
  obj.name = els.objNameInput.value.trim().slice(0, 40) || SHAPE_META[obj.type].label;
  els.objNameInput.value = obj.name;
  updateSelectionHelper();
  renderObjectList();
  commitHistory();
});

for (const [el, prop] of [
  [els.chkObjVisible, "visible"],
  [els.chkObjCast, "castShadow"],
  [els.chkObjReceive, "receiveShadow"],
]) {
  el.addEventListener("change", () => {
    const obj = getSelectedObject();
    if (!obj) return;
    obj[prop] = el.checked;
    const mesh = meshMap.get(obj.id);
    if (mesh) applyObjectToMesh(obj, mesh);
    updateSelectionHelper();
    renderObjectList();
    commitHistory();
  });
}

function setObjColor(hex, commit) {
  const obj = getSelectedObject();
  if (!obj) return;
  obj.material.color = safeHex(hex, obj.material.color);
  els.objColorInput.value = obj.material.color;
  els.objColorHex.textContent = obj.material.color;
  const mesh = meshMap.get(obj.id);
  if (mesh) applyObjectToMesh(obj, mesh);
  if (commit) {
    renderObjectList();
    commitHistory();
  }
}

els.objColorInput.addEventListener("input", () => setObjColor(els.objColorInput.value, false));
els.objColorInput.addEventListener("change", () => setObjColor(els.objColorInput.value, true));
for (const sw of document.querySelectorAll("#matSwatches .swatch")) {
  sw.addEventListener("click", () => setObjColor(sw.dataset.color, true));
}

for (const btn of els.matPresets.querySelectorAll(".chip-btn")) {
  btn.addEventListener("click", () => {
    const obj = getSelectedObject();
    const p = MATERIAL_PRESETS[btn.dataset.mat];
    if (!obj || !p) return;
    obj.material.roughness = p.roughness;
    obj.material.metalness = p.metalness;
    obj.material.opacity = p.opacity;
    const mesh = meshMap.get(obj.id);
    if (mesh) applyObjectToMesh(obj, mesh);
    renderInspector();
    commitHistory();
  });
}

function bindMaterialSlider(input, valEl, key) {
  const apply = (commit) => {
    const obj = getSelectedObject();
    if (!obj) return;
    obj.material[key] = Number(input.value);
    valEl.textContent = obj.material[key].toFixed(2);
    const mesh = meshMap.get(obj.id);
    if (mesh) applyObjectToMesh(obj, mesh);
    if (commit) commitHistory();
  };
  input.addEventListener("input", () => apply(false));
  input.addEventListener("change", () => apply(true));
}
bindMaterialSlider(els.sldRoughness, els.valRoughness, "roughness");
bindMaterialSlider(els.sldMetalness, els.valMetalness, "metalness");
bindMaterialSlider(els.sldOpacity, els.valOpacity, "opacity");

els.btnSnapFloor.addEventListener("click", () => {
  const obj = getSelectedObject();
  const mesh = obj ? meshMap.get(obj.id) : null;
  if (!obj || !mesh) return;
  mesh.updateMatrixWorld(true);
  tempBox.setFromObject(mesh);
  if (Number.isFinite(tempBox.min.y)) {
    obj.position[1] = Number((obj.position[1] - tempBox.min.y).toFixed(3));
    applyObjectToMesh(obj, mesh);
    syncAxisValues("position", obj.position);
    updateSelectionHelper();
    commitHistory();
    showToast("Objek ditaruh di lantai");
  }
});

els.btnResetRot.addEventListener("click", () => {
  const obj = getSelectedObject();
  if (!obj) return;
  obj.rotation = [...SHAPE_META[obj.type].rot];
  const mesh = meshMap.get(obj.id);
  if (mesh) applyObjectToMesh(obj, mesh);
  syncAxisValues("rotation", obj.rotation);
  updateSelectionHelper();
  commitHistory();
});

els.btnDuplicateObj.addEventListener("click", () => {
  const obj = getSelectedObject();
  if (!obj) return;
  const copy = structuredClone(obj);
  copy.id = makeObjectId();
  copy.name = `${obj.name} Copy`.slice(0, 40);
  copy.position[0] = Number((copy.position[0] + 0.8).toFixed(3));
  project.objects.push(copy);
  syncMeshesFromProject();
  selectObject(copy.id, false);
  commitHistory();
  showToast("Objek diduplikat");
});

els.btnDeleteObj.addEventListener("click", () => {
  const obj = getSelectedObject();
  if (!obj) return;
  project.objects = project.objects.filter((o) => o.id !== obj.id);
  selectedId = null;
  syncMeshesFromProject();
  renderObjectList();
  renderInspector();
  commitHistory();
  showToast("Objek dihapus");
});

// =========================================================
// Undo / Redo / Keyboard Shortcuts
// =========================================================
els.btnUndo.addEventListener("click", doUndo);
els.btnRedo.addEventListener("click", doRedo);

window.addEventListener("keydown", (e) => {
  const tag = (document.activeElement?.tagName || "").toLowerCase();
  if (tag === "input" || tag === "textarea") return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    if (e.shiftKey) doRedo();
    else doUndo();
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
    e.preventDefault();
    doRedo();
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
    e.preventDefault();
    saveCurrentProject();
  }
});

// =========================================================
// Projects API (Termux disk + Download/Import JSON)
// =========================================================
async function refreshProjectList() {
  els.projectList.textContent = "";
  const loading = document.createElement("div");
  loading.className = "empty-note";
  loading.textContent = "Memuat daftar proyek...";
  els.projectList.appendChild(loading);

  try {
    const res = await fetch("/api/projects", { cache: "no-store" });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Gagal membaca proyek");
    renderProjectList(data.projects || []);
    return data.projects || [];
  } catch (err) {
    els.projectList.textContent = "";
    const msg = document.createElement("div");
    msg.className = "empty-note";
    msg.textContent = `Gagal memuat daftar proyek: ${err.message}`;
    els.projectList.appendChild(msg);
    return [];
  }
}

function renderProjectList(items) {
  els.projectList.textContent = "";
  if (items.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-note";
    empty.textContent = "Belum ada proyek tersimpan di folder projects/.";
    els.projectList.appendChild(empty);
    return;
  }

  for (const item of items) {
    const row = document.createElement("div");
    row.className = `list-item${item.id === project.meta.id ? " selected" : ""}`;

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "list-main";
    openBtn.addEventListener("click", () => loadProjectFromServer(item.id));

    const textWrap = document.createElement("span");
    textWrap.className = "list-text";

    const nameEl = document.createElement("span");
    nameEl.className = "list-name";
    nameEl.textContent = item.name;

    const metaEl = document.createElement("span");
    metaEl.className = "list-meta";
    metaEl.textContent = `${item.objectCount} objek - ${item.id}.json`;

    textWrap.append(nameEl, metaEl);
    openBtn.appendChild(textWrap);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-mini danger";
    delBtn.textContent = "Hapus";
    delBtn.addEventListener("click", async () => {
      if (!confirm(`Hapus proyek "${item.name}" dari Termux?`)) return;
      try {
        const res = await fetch(`/api/projects/${encodeURIComponent(item.id)}`, { method: "DELETE" });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || "Gagal menghapus");
        showToast(`"${item.name}" dihapus`, "ok");
        refreshProjectList();
      } catch (err) {
        showToast(err.message, "err");
      }
    });

    row.append(openBtn, delBtn);
    els.projectList.appendChild(row);
  }
}

async function saveCurrentProject() {
  const name = els.projectNameInput.value.trim() || project.meta.name || "Proyek Baru";
  const id = slugify(name) || "proyek-baru";
  captureCameraIntoProject();
  project.meta.name = name;
  project.meta.id = id;

  try {
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, name, project }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Gagal menyimpan");
    project = normalizeProject(data.project);
    els.projectNameInput.value = project.meta.name;
    setDirty(false);
    showToast(`Tersimpan: projects/${data.id}.json`, "ok");
    refreshProjectList();
  } catch (err) {
    showToast(`Gagal simpan: ${err.message}`, "err");
  }
}

async function loadProjectFromServer(id, silent = false) {
  try {
    const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, { cache: "no-store" });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Gagal membuka proyek");
    project = normalizeProject(data.project);
    selectedId = null;
    syncAll({ restoreCamera: true });
    resetHistory();
    setDirty(false);
    if (!silent) showToast(`Dimuat: ${project.meta.name}`, "ok");
    refreshProjectList();
    return true;
  } catch (err) {
    if (!silent) showToast(err.message, "err");
    return false;
  }
}

els.btnSaveTop.addEventListener("click", saveCurrentProject);
els.btnSaveProject.addEventListener("click", saveCurrentProject);
els.btnRefreshProjects.addEventListener("click", refreshProjectList);

els.btnNewProject.addEventListener("click", () => {
  if (isDirty && !confirm("Perubahan belum disimpan. Buat proyek kosong baru?")) return;
  project = createEmptyProject("Proyek Baru");
  selectedId = null;
  syncAll({ restoreCamera: true });
  resetHistory();
  setDirty(false);
  showToast("Proyek kosong dibuat");
});

els.btnDownloadJson.addEventListener("click", () => {
  captureCameraIntoProject();
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${slugify(project.meta.name) || "project"}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  showToast("File .json diunduh", "ok");
});

els.fileImportJson.addEventListener("change", async () => {
  const file = els.fileImportJson.files?.[0];
  els.fileImportJson.value = "";
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    project = normalizeProject(parsed);
    selectedId = null;
    syncAll({ restoreCamera: true });
    resetHistory();
    setDirty(true);
    showToast(`Impor berhasil: ${project.meta.name}`, "ok");
  } catch {
    showToast("File JSON tidak valid", "err");
  }
});

// =========================================================
// Boot
// =========================================================
async function boot() {
  const list = await refreshProjectList();
  const hasDemo = list.some((p) => p.id === "demo-studio");
  if (hasDemo) {
    await loadProjectFromServer("demo-studio", true);
  } else if (list.length > 0) {
    await loadProjectFromServer(list[0].id, true);
  } else {
    project = createEmptyProject("Proyek Baru");
    syncAll({ restoreCamera: true });
    resetHistory();
    setDirty(false);
  }
}

boot();
