import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../assets/city/meshopt_decoder.module.js';
import { DRACOLoader } from '../assets/vehicles/DRACOLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { S } from './scope.js';
import { initShared } from './shared.js';
import { initCitySky, initVehicles, initProps, initDistrict } from './city.js';
import { initOfficeBase, initFloors, initCrown } from './office.js';
import { initCast, initLife, initCrowd, initProof } from './characters.js';
import { initHighway } from './highway.js';
import { initCamera, updateCamera, finishCamera, INTRO_SECONDS } from './camera.js';
import { updateScene } from './animation.js';
import { initHud, updateLabels } from './ui.js';

S.THREE = THREE;
S.GLTFLoader = GLTFLoader;
S.MeshoptDecoder = MeshoptDecoder;
S.DRACOLoader = DRACOLoader;
S.SkeletonUtils = SkeletonUtils;
S.mergeGeometries = mergeGeometries;

function qualityLabel() {
  const label = S.Q_TIERS[S.qTier].label;
  if (S.qMode === 'auto') return S.qTier === 0 ? '畫質 · 自動' : `畫質 · 自動 · ${label}`;
  return S.qMode === 'high' ? '畫質 · 高畫質' : '畫質 · 流暢';
}

S.applyQuality = function applyQuality() {
  const t = S.Q_TIERS[S.qTier];
  const cap = Math.min(devicePixelRatio || 1, t.dpr);
  if (S.renderer.getPixelRatio() !== cap) S.renderer.setPixelRatio(cap);
  S.renderer.shadowMap.enabled = t.shadow;
  S.renderer.shadowMap.type = t.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  S.renderer.shadowMap.needsUpdate = true;
  const shadow = S.moon.shadow;
  if (shadow.mapSize.x !== t.map || shadow.mapSize.y !== t.map || !t.shadow) {
    shadow.mapSize.set(t.map, t.map);
    shadow.map?.dispose();
    shadow.map = null;
  }
  S.renderer.setSize(innerWidth, innerHeight);
  S.composer.setSize(innerWidth, innerHeight);
  S.composer.setPixelRatio(cap);
  S.bloomPass.setSize(Math.max(2, innerWidth * cap * t.bloom), Math.max(2, innerHeight * cap * t.bloom));
  for (const material of [S.gndMat, S.glass]) {
    if (material.clearcoat === t.coat) continue;
    material.clearcoat = t.coat;
    material.needsUpdate = true;
  }
  if (S.qBtn) S.qBtn.textContent = qualityLabel();
};

const QUALITY_WINDOW = 10;
const FRAME_BUDGET_MS = 34;
const MAX_DELTA_SECONDS = 0.05;

function observeQuality(elapsed, frameMs) {
  if (S.qMode !== 'auto' || S.qTier === S.Q_TIERS.length - 1 || elapsed < INTRO_SECONDS + 0.5) return;
  if (frameMs > 4000) return; // ignore a one-off shader compile, keep real slow frames
  S.qGaps.push(frameMs);
  if (S.qGaps.length < QUALITY_WINDOW) return;
  // Use the lower median as before: at least six of ten frames must be slow.
  S.qGaps.sort((a, b) => a - b);
  const p50 = S.qGaps[Math.floor((QUALITY_WINDOW - 1) / 2)];
  S.qGaps.length = 0;
  if (p50 > FRAME_BUDGET_MS) {
    S.qTier++;
    S.applyQuality();
  }
}

function tick() {
  const nowMs = performance.now();
  const frameMs = nowMs - S.qPrevMs;
  S.qPrevMs = nowMs;
  const t = S.clock.getElapsedTime();
  const dt = Math.min(t - S.last, MAX_DELTA_SECONDS);
  S.last = t;
  if (document.hidden) {
    requestAnimationFrame(tick);
    return;
  }
  const flyBusy = updateCamera(t);
  updateScene(t, dt);
  finishCamera(flyBusy);
  if (!window.__neonReady) window.__neonReady = S.commitNeon();
  if (!window.__PAUSE_LIFE) S.stepLife(window.__SIM_DT > 0 ? window.__SIM_DT : dt);
  S.updateScreens(dt);

  updateLabels();
  observeQuality(t, frameMs);
  S.composer.render();
  if (!S.bootHid) {
    S.bootHid = true;
    const boot = document.getElementById('boot');
    if (boot) {
      boot.classList.add('hide');
      setTimeout(() => boot.remove(), 480);
    }
  }
  requestAnimationFrame(tick);
}

function initLights() {
  S.scene.add(new THREE.HemisphereLight(0x4a6cff, 0x0a0614, 0.32));

  // Cool fill for floor interiors only. Layer 2 keeps it off the street and the megatowers.
  const roomFill = new THREE.AmbientLight(0xece8e0, 0.55);
  roomFill.layers.set(S.LAYER_ROOM);
  S.scene.add(roomFill);

  // Cheap 3F-only fill. Camera enables LAYER_HB when inspecting or near 3F
  // so we never turn on the other floors' LAYER_ROOM point lights.
  const hbFill = new THREE.AmbientLight(0xf3f0e8, 0.62);
  hbFill.layers.set(S.LAYER_HB);
  S.scene.add(hbFill);

  S.moon = new THREE.DirectionalLight(0x6a7ab8, 0.4);
  S.moon.position.set(-40, 70, 20);
  S.moon.castShadow = true;
  Object.assign(S.moon.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 250 });
  S.scene.add(S.moon);

  const magenta = new THREE.DirectionalLight(0xff2a6d, 0.16);
  magenta.position.set(40, 20, -30);
  const cyan = new THREE.DirectionalLight(0x00f0ff, 0.2);
  cyan.position.set(-25, 15, 40);
  S.scene.add(magenta, cyan);

  function streetLight(color, intensity, distance, x, y, z) {
    const light = new THREE.PointLight(color, intensity, distance, 2);
    light.position.set(x, y, z);
    S.scene.add(light);
  }
  streetLight(0xff2a6d, 18, 36, -12, 4, 28);
  streetLight(0x00f0ff, 18, 36, 12, 4, 30);
  streetLight(0xfcee0a, 10, 28, 0, 3.5, 36);
  streetLight(0xff2a6d, 12, 28, -8, 3, 38);
  streetLight(0x00f0ff, 14, 32, -10, 5, 75);
  streetLight(0xff2a6d, 14, 32, 10, 5, 95);
  streetLight(0xfcee0a, 10, 26, 0, 4, 115);
}

function initBloom() {
  S.composer = new EffectComposer(S.renderer);
  S.composer.addPass(new RenderPass(S.scene, S.camera));
  S.bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.14, 0.28, 0.94);
  window.__bloom = S.bloomPass;
  S.composer.addPass(S.bloomPass);
  S.composer.addPass(new OutputPass());

  // Auto steps down only after measured frame time stays above budget.
  S.Q_TIERS = [
    { label: '高畫質', dpr: 1.5, shadow: true, map: 1024, soft: true, bloom: 0.5, coat: 1 },
    { label: '均衡', dpr: 1.25, shadow: true, map: 1024, soft: false, bloom: 0.55, coat: 0.45 },
    { label: '流暢', dpr: 1, shadow: true, map: 512, soft: false, bloom: 0.4, coat: 0 },
    { label: '流暢', dpr: 0.8, shadow: false, map: 256, soft: false, bloom: 0.35, coat: 0 },
  ];

  const quality = new URLSearchParams(location.search).get('quality');
  S.qMode = quality === 'high' || quality === 'smooth' ? quality : 'auto';
  S.qTier = S.qMode === 'smooth' ? 2 : 0;
  S.qGaps = [];
  S.qBtn = document.getElementById('qmode');
  S.qBtn?.addEventListener('click', () => {
    S.qMode = S.qMode === 'auto' ? 'high' : S.qMode === 'high' ? 'smooth' : 'auto';
    S.qTier = S.qMode === 'smooth' ? 2 : 0;
    S.qGaps.length = 0;
    S.applyQuality();
  });

  window.__quality = {
    get mode() {
      return S.qMode;
    },
    get tier() {
      return S.qTier;
    },
    get label() {
      return qualityLabel();
    },
    get tierCount() {
      return S.Q_TIERS.length;
    },
  };

  S.applyQuality();
}

function initLoop() {
  S.clock = new THREE.Clock();
  window.__clock = S.clock;
  S.last = 0;
  S.qPrevMs = performance.now();
}

initShared();
initCamera();
initLights();
initCitySky();
initOfficeBase();
initCast();
initFloors();
initLife();
initCrown();
initVehicles();
initCrowd();
initProps();
initHighway();
initDistrict();
initBloom();
initHud();
initLoop();
initProof();
S.applyTowerFootprintScale();
tick();
const hsh = location.hash.slice(1);
if (hsh) {
  const f = S.FLOORS.find((x) => x.id === hsh);
  if (f) S.openPanel(f);
}
