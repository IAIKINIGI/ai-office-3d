import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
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
import { initHud } from './ui.js';

S.THREE = THREE;
S.OrbitControls = OrbitControls;
S.EffectComposer = EffectComposer;
S.RenderPass = RenderPass;
S.UnrealBloomPass = UnrealBloomPass;
S.OutputPass = OutputPass;
S.GLTFLoader = GLTFLoader;
S.MeshoptDecoder = MeshoptDecoder;
S.DRACOLoader = DRACOLoader;
S.SkeletonUtils = SkeletonUtils;
S.mergeGeometries = mergeGeometries;

// Runtime QA telemetry and optional compact dashboard. Sampling is once per second.
(() => {
  const qa = {
    lodEnabled: true,
    frames: 0,
    windowStart: performance.now(),
    frameTimes: [],
    latest: null,
    panel: null,
    recordFrame(nowMs, frameMs, info) {
      this.frames++;
      if (Number.isFinite(frameMs) && frameMs > 0 && frameMs < 2000) this.frameTimes.push(frameMs);
      const elapsed = nowMs - this.windowStart;
      if (elapsed < 1000) return;
      const sorted = this.frameTimes.slice().sort((a, b) => a - b);
      const avg = sorted.length ? sorted.reduce((a, b) => a + b, 0) / sorted.length : null;
      const pct = (p) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))] : null;
      const render = info && info.render ? info.render : {};
      this.latest = {
        fps: +(this.frames * 1000 / elapsed).toFixed(1),
        frameMsAvg: avg == null ? null : +avg.toFixed(2),
        frameMsP50: pct(0.50) == null ? null : +pct(0.50).toFixed(2),
        frameMsP95: pct(0.95) == null ? null : +pct(0.95).toFixed(2),
        drawCalls: render.calls || 0,
        triangles: render.triangles || 0,
        points: render.points || 0,
        lines: render.lines || 0,
        geometries: info ? info.memory.geometries : null,
        textures: info ? info.memory.textures : null,
        assetQueue: window.__assetStreaming ? { queued: window.__assetStreaming.queued, active: window.__assetStreaming.active, concurrency: window.__assetStreaming.concurrency } : null,
        lod: window.__assetLOD || null,
        animationMixers: S.mixers ? S.mixers.length : 0,
        proofCharacters: S.proofHumans ? S.proofHumans.map(e => ({ id: e.id, clip: e.current || null, availableClips: Object.keys(e.clips || {}) })) : []
      };
      this.frames = 0;
      this.frameTimes.length = 0;
      this.windowStart = nowMs;
      if (this.panel) this.renderDashboard();
    },
    snapshot() { return this.latest || { status: 'warming-up' }; },
    setLODEnabled(enabled) {
      this.lodEnabled = !!enabled;
      if (S.updateAssetLOD) S.updateAssetLOD(performance.now());
      return this.lodEnabled;
    },
    renderDashboard() {
      if (!this.panel) return;
      const d = this.snapshot();
      const fmt = (v) => v == null ? 'warming up' : String(v);
      this.panel.textContent =
        `AI OFFICE · RUNTIME QA\n` +
        `FPS             ${fmt(d.fps)}\n` +
        `Frame avg       ${fmt(d.frameMsAvg)} ms\n` +
        `Frame P95       ${fmt(d.frameMsP95)} ms\n` +
        `Draw calls      ${fmt(d.drawCalls)}\n` +
        `Triangles       ${fmt(d.triangles)}\n` +
        `Geometries      ${fmt(d.geometries)}\n` +
        `Textures        ${fmt(d.textures)}\n` +
        `LOD hidden      ${fmt(d.lod && d.lod.hidden)}\n` +
        `Animation rigs  ${fmt(d.animationMixers)}\n` +
        `GLB queue       ${d.assetQueue ? `${d.assetQueue.active} active / ${d.assetQueue.queued} queued` : 'n/a'}\n` +
        `LOD A/B         window.__AI_OFFICE_QA.setLODEnabled(false/true)`;
    },
    showDashboard() {
      if (!this.panel) {
        const el = document.createElement('pre');
        el.id = 'ai-office-qa-dashboard';
        Object.assign(el.style, {
          position: 'fixed', right: '12px', bottom: '12px', zIndex: '99999',
          margin: '0', padding: '12px 14px', minWidth: '250px',
          color: '#d9faff', background: 'rgba(5, 10, 24, .90)',
          border: '1px solid rgba(0, 229, 255, .55)', borderRadius: '8px',
          boxShadow: '0 8px 28px rgba(0,0,0,.35)', font: '12px/1.55 monospace',
          whiteSpace: 'pre', pointerEvents: 'none'
        });
        document.body.appendChild(el);
        this.panel = el;
      }
      this.renderDashboard();
      return 'Runtime QA dashboard shown';
    },
    hideDashboard() {
      if (this.panel) this.panel.remove();
      this.panel = null;
      return 'Runtime QA dashboard hidden';
    }
  };
  window.__AI_OFFICE_QA = qa;
})();


S.qText = function qText() {
  const label = S.Q_TIERS[S.qTier].label;
  if (S.qMode === 'auto') return S.qTier === 0 ? '畫質：自動' : `畫質：自動 · ${label}`;
  return S.qMode === 'high' ? '畫質：高畫質' : '畫質：流暢';
}


S.applyQuality = function applyQuality() {
  const t = S.Q_TIERS[S.qTier];
  const cap = Math.min(devicePixelRatio || 1, t.dpr);
  S.renderer.setPixelRatio(cap);
  S.renderer.shadowMap.enabled = t.shadow;
  S.renderer.shadowMap.type = t.soft ? S.THREE.PCFSoftShadowMap : S.THREE.PCFShadowMap;
  S.renderer.shadowMap.needsUpdate = true;
  S.moon.shadow.mapSize.set(t.map, t.map);
  if (S.moon.shadow.map) { S.moon.shadow.map.dispose(); S.moon.shadow.map = null; }
  S.renderer.setSize(innerWidth, innerHeight);
  S.composer.setSize(innerWidth, innerHeight);
  S.composer.setPixelRatio(cap);
  S.bloomPass.setSize(Math.max(2, innerWidth * cap * t.bloom), Math.max(2, innerHeight * cap * t.bloom));
  S.gndMat.clearcoat = t.coat; S.gndMat.needsUpdate = true;
  S.glass.clearcoat = t.coat; S.glass.needsUpdate = true;
  if (S.qBtn) S.qBtn.textContent = S.qText();
}


S.observeQuality = function observeQuality(elapsed, frameMs) {
  if (S.qMode !== 'auto' || elapsed < S.INTRO + 0.5) return;
  if (frameMs > 4000) return; // ignore a one-off shader compile, keep real slow frames
  S.qGaps.push(frameMs);
  if (S.qGaps.length < 10) return;
  const s = S.qGaps.slice().sort((a, b) => a - b);
  const p50 = s[4];
  S.qGaps = [];
  if (p50 > 34 && S.qTier < S.Q_TIERS.length - 1) { S.qTier++; S.applyQuality(); }
}


S.tick = function tick() {
  const nowMs = performance.now();
  const frameMs = nowMs - S.qPrevMs; S.qPrevMs = nowMs;
  const t = S.clock.getElapsedTime(), dt = Math.min(t - S.last, 0.05); S.last = t;
  if (document.hidden) { S.wasHidden = true; return; }
  if (S.wasHidden) { S.wasHidden = false; S.last = t; S.qPrevMs = nowMs; }
  if (window.__LOCK_CAM) {
    S.camera.position.copy(window.__LOCK_CAM.pos);
    S.controls.target.copy(window.__LOCK_CAM.tgt);
    S.camera.lookAt(S.controls.target);
    S.controls.enabled = false;
  } else if (t < S.INTRO && !S.camFlyTween && !S.camFlyHold) {
    const k = S.ease(t / S.INTRO);
    S.camera.position.lerpVectors(S.CAM_START, S.CAM_END, k);
    S.controls.target.y = S.TGT_Y + 4 * (1 - k);
  } else if (!S.controls.enabled && !S.camFlyTween) { S.controls.enabled = true; }
  const flyBusy = S.stepCamFly ? S.stepCamFly() : false;
  if (!flyBusy && !window.__LOCK_CAM && t >= S.INTRO && S.panel && !S.panel.classList.contains('open')) {
    S.ceoInspect = false;
    S.hbInspect = false;
  }
  if (!flyBusy && !window.__LOCK_CAM && t >= S.INTRO && !S.userTook) {
    const want = S.ceoInspect ? 1 : 0;
    S.ceoBlend += (want - S.ceoBlend) * (1 - Math.exp(-2.8 * dt));
    if (S.ceoBlend > 0.004 && !S.hbInspect) {
      S.controls.minDistance = 8;
      S.camHomeTgt.y = S.focusY != null ? S.focusY : S.TGT_Y;
      S.camera.position.lerpVectors(S.CAM_END, S.CEO_POS, S.ceoBlend);
      S.controls.target.lerpVectors(S.camHomeTgt, S.CEO_TGT, S.ceoBlend);
    } else if (!S.hbInspect && S.hbBlend <= 0.004) S.controls.minDistance = 22;
  }
  // 3F inspect: dolly inside the booking floor when the user clicks 3F.
  // Runs even after a prior orbit so the floor click always frames the room.
  // Skipped while a name-click fly is driving the camera.
  if (!flyBusy && !window.__LOCK_CAM && t >= S.INTRO && S.HB_POS && S.HB_TGT) {
    const wantHb = S.hbInspect ? 1 : 0;
    S.hbBlend += (wantHb - S.hbBlend) * (1 - Math.exp(-4.2 * dt));
    if (S.hbBlend > 0.004) {
      S.controls.minDistance = 5;
      S.camera.position.lerp(S.HB_POS, 0.085);
      S.controls.target.lerp(S.HB_TGT, 0.085);
    } else if (!(S.ceoBlend > 0.004 && !S.userTook)) {
      S.controls.minDistance = 22;
    }
  }
  if (S.setHbRoomView) S.setHbRoomView(!!(S.hbInspect || S.camFlyInspect === 'hb' || S.hbBlend > 0.05 || (S.cameraNearHb && S.cameraNearHb())));
  if (!flyBusy) {
    const wantFov = window.__LOCK_CAM ? S.camera.fov : ((S.hbInspect || S.hbBlend > 0.15) ? 58 : 42);
    if (Math.abs(S.camera.fov - wantFov) > 0.05) {
      S.camera.fov += (wantFov - S.camera.fov) * 0.14;
      S.camera.updateProjectionMatrix();
    }
  }
  window.__hbInspect = S.hbInspect;
  window.__hbBlend = S.hbBlend;

  S.typers.forEach(p => { p.armL.rotation.x = Math.sin(t * 10 + p.ph) * 0.25; p.armR.rotation.x = Math.cos(t * 10 + p.ph) * 0.25; p.head.rotation.y = Math.sin(t * 0.7 + p.ph) * 0.3; if (p.legL) { p.legL.rotation.x = Math.sin(t * 8 + p.ph) * 0.15; p.legR.rotation.x = Math.cos(t * 8 + p.ph) * 0.15; } });
  if (window.__streetGirls) S.updateStreetGirls(dt, t);
  if (S.updateTrafficSignals) S.updateTrafficSignals(dt);
  S.cars.forEach(c => {
    if (c.route) {
      c.u = (c.u + dt * c.routeSpeed) % 1;
      const p = S.pointOnLoop(c.route, c.u);
      const n = S.pointOnLoop(c.route, c.u + 0.012);
      const bob = c.hoverHeight != null ? Math.sin(t * 2.2 + c.u * 6) * 0.045 : (c.fly ? Math.sin(t * 1.3 + c.u * 8) * 0.35 : 0);
      const y = (c.hoverHeight != null ? c.hoverHeight : p.y) + bob;
      c.g.position.set(p.x, y, p.z);
      const dx = n.x - p.x, dz = n.z - p.z;
      if (dx * dx + dz * dz > 1e-6) c.g.rotation.y = Math.atan2(dx, dz) + (c.yaw0 == null ? -Math.PI / 2 : c.yaw0);
      return;
    }
    if (!c.speed) return;
    c.g.position.x += c.speed * dt;
    // hero ground cars stay in close-shot band
    if (c.hero && !c.fly) {
      if (c.g.position.x > 22) c.g.position.x = -22;
      if (c.g.position.x < -22) c.g.position.x = 22;
    } else {
      if (c.g.position.x > 70) c.g.position.x = -70;
      if (c.g.position.x < -70) c.g.position.x = 70;
    }
    if (c.fly && c.baseY != null) {
      c.g.position.y = c.baseY + Math.sin(t * 1.2 + (c.ph || 0)) * 0.4;
      const lo = c.laneMin != null ? c.laneMin : -55;
      const hi = c.laneMax != null ? c.laneMax : -30;
      if (c.g.position.x > hi) c.g.position.x = lo;
      if (c.g.position.x < lo) c.g.position.x = hi;
      // hard keep clear of tower column |x|<18
      if (Math.abs(c.g.position.x) < 18) c.g.position.x = c.g.position.x < 0 ? -32 : 36;
    } else if (c.hover) c.g.position.y = 0.5 + Math.sin(t * 3 + c.g.position.x) * 0.1;
  });
  S.pedestrians.forEach(p => {
    if (p.speed) {
      p.g.position.x += p.speed * dt;
      if (p.speed > 0 && p.g.position.x > p.x1) p.g.position.x = p.x0;
      if (p.speed < 0 && p.g.position.x < p.x0) p.g.position.x = p.x1;
    }
    const u = p.g.userData;
    if (!u.legL) return;
    if (p.mode === 'walk' || u.mode === 'walk') {
      const spd = 6.5 + (p.ph % 3);
      const swing = Math.sin(t * spd + p.ph);
      u.legL.rotation.x = swing * 0.75; u.legR.rotation.x = -swing * 0.75;
      u.armL.rotation.x = -swing * 0.55;
      if (u.mode !== 'phone') u.armR.rotation.x = swing * 0.55;
      p.g.position.y = Math.abs(swing) * 0.045;
    } else if (p.mode === 'stand') {
      u.head.rotation.y = Math.sin(t * 0.6 + p.ph) * 0.35;
      u.armL.rotation.x = -0.25 + Math.sin(t * 1.2 + p.ph) * 0.1;
    }
  });
  S.mixers.forEach(m => m.update(dt));
  if (typeof S.syncProof === 'function') S.syncProof(dt);
  if (window.__drone) {
    const d = window.__drone;
    d.position.x = 17 + Math.sin(t * 0.35) * 6;
    d.position.z = 28 + Math.cos(t * 0.35) * 4;
    d.position.y = 2.2 + Math.sin(t * 2.2) * 0.25;
    d.rotation.y = t * 0.5;
  }
  if (window.__sidewalkBot) {
    const b = window.__sidewalkBot;
    b.position.x = -16 + ((t * 1.4) % 20);
    if (b.position.x > 4) b.position.x = -16;
    b.position.z = 33 + Math.sin(t * 0.8) * 0.3;
  }
  if (window.__stallSteam) {
    const a = window.__stallSteam.geometry.attributes.position;
    for (let j = 1; j < a.array.length; j += 3) { a.array[j] += 0.8 * dt; if (a.array[j] > 1.2) a.array[j] = 0; }
    a.needsUpdate = true;
  }

  S.monoCar.position.x += 11 * dt; if (S.monoCar.position.x > 48) S.monoCar.position.x = -48;
  if (window.__DIAG_LIGHT && !window.__diagOn) {
    const diag = new S.THREE.DirectionalLight(0xffffff, 3.4);
    diag.position.set(1.2, 3.2, 4);
    S.scene.add(diag);
    S.scene.add(new S.THREE.AmbientLight(0xffffff, 0.7));
    window.__diagOn = true;
  }
  if (window.__roofFlyer) {
    const f = window.__roofFlyer;
    const cyc = 26;
    const u = window.__flyerU != null ? window.__flyerU : (t % cyc) / cyc;
    const pad = S.ROOF_PAD;
    const hover = pad.y + 16;
    let x = pad.x, y = hover, z = pad.z, yaw = 0;
    if (u < 0.28) {
      const k = u / 0.28;
      x = -42 + (pad.x + 6 - -42) * k;
      y = hover + 6 * (1 - k);
      z = pad.z + 10 * (1 - k);
      yaw = 0.4;
    } else if (u < 0.46) {
      const k = (u - 0.28) / 0.18;
      const e = k * k * (3 - 2 * k);
      x = pad.x + 6 * (1 - e);
      y = hover + (pad.y - hover) * e;
      z = pad.z;
      yaw = 0.15 * (1 - e);
    } else if (u < 0.70) {
      x = pad.x; y = pad.y; z = pad.z; yaw = 0;
    } else {
      const k = (u - 0.70) / 0.30;
      const e = k * k;
      x = pad.x + 48 * e;
      y = pad.y + (hover + 8 - pad.y) * e;
      z = pad.z - 6 * e;
      yaw = -0.3 * k;
    }
    f.position.set(x, y, z);
    f.rotation.y = yaw;
    f.rotation.z = (y > pad.y + 1) ? Math.sin(t * 1.4) * 0.04 : 0;
  }
  S.avs.forEach(a => {
    a.g.position.x += a.speed * dt * (a.side || 1);
    if (a.side && a.side < 0) { if (a.g.position.x > -30) a.g.position.x = -55; if (a.g.position.x < -55) a.g.position.x = -30; }
    else { if (a.g.position.x > 55) a.g.position.x = 30; if (a.g.position.x < 30) a.g.position.x = 55; }
    if (Math.abs(a.g.position.x) < 22) a.g.position.x = (a.side || 1) < 0 ? -36 : 40;
    a.g.position.y = a.y + Math.sin(t * 1.2 + a.ph) * 0.4;
  });
  // holograms
  S.koi.position.set(-24 + Math.sin(t * 0.35) * 3, 20 + Math.sin(t * 0.55) * 1.4, 2 + Math.cos(t * 0.3) * 2);
  S.koi.material.rotation = Math.sin(t * 0.4) * 0.12;
  S.koi.material.opacity = 0.75 + Math.sin(t * 2.2) * 0.15;
  S.dancer.position.y = 16 + Math.sin(t * 0.5) * 0.8;
  S.dancer.material.opacity = 0.7 + Math.sin(t * 3.5) * 0.18;
  if (window.__corpEmblem) window.__corpEmblem.material.opacity = 0.85 + Math.sin(t * 4.2) * 0.12;
  if (window.__holoLogo) {
    const h = window.__holoLogo;
    h.anchor.getWorldPosition(h.mesh.position);
    h.mesh.quaternion.copy(S.camera.quaternion);
    h.mat.uniforms.uTime.value = t;
  }
  S.neonFlickers.forEach((p, i) => { if (!p.userData.ready) return; p.material.opacity = 0.94 + Math.sin(t * 1.5 + i) * 0.05; });
  if (S.rain) { const a = S.rain.geometry.attributes.position; for (let i = 1; i < a.array.length; i += 3) { a.array[i] -= 50 * dt; if (a.array[i] < 0) a.array[i] = 95; } a.needsUpdate = true; }
  if (window.__rainLines) { const a = window.__rainLines.geometry.attributes.position; for (let i = 1; i < a.array.length; i += 3) { a.array[i] -= 65 * dt; if (a.array[i] < 0) a.array[i] = 95; } a.needsUpdate = true; }
  S.steams.forEach((p, i) => { const a = p.geometry.attributes.position; for (let j = 1; j < a.array.length; j += 3) { a.array[j] += (0.9 + i * 0.05) * dt; if (a.array[j] > 4.5) a.array[j] = 0; } a.needsUpdate = true; });
  if (typeof S.glitchHolos !== 'undefined') {
    S.glitchHolos.forEach((h, i) => {
      const flick = 0.28 + 0.35 * Math.abs(Math.sin(t * (4.5 + i) + h.ph));
      h.mats.forEach((m, mi) => { if (m && m.opacity != null) m.opacity = flick * (mi === 0 ? 1 : 0.7 + 0.3 * Math.sin(t * 9 + mi)); });
      h.g.rotation.y = Math.sin(t * 0.7 + h.ph) * 0.08;
    });
  }

  // hero events every 18–35s
  // hero fly-bys disabled

  if (!window.__LOCK_CAM && !(S.camFlyTween)) {
    if (!flyBusy && !(S.ceoBlend > 0.004 && !S.userTook) && !S.hbInspect && S.hbBlend <= 0.004 && S.focusY != null) S.controls.target.y += (S.focusY - S.controls.target.y) * 0.06;
    S.controls.update();
  }
  if (S.clampInteriorCamera) S.clampInteriorCamera();
  if (S.tuneCloseView) S.tuneCloseView();
  if (!window.__neonReady) window.__neonReady = S.commitNeon();
  if (!window.__PAUSE_LIFE) S.stepLife(window.__SIM_DT > 0 ? window.__SIM_DT : dt);
  S.updateScreens(dt);
  if (S.updateAssetLOD) S.updateAssetLOD(nowMs);

  // DOM label projection is intentionally capped at 30 Hz. Scene animation and
  // rendering remain full-rate; this reduces per-frame layout/style work.
  if (!S.__lastLabelUpdate || nowMs - S.__lastLabelUpdate >= 1000 / 30) {
    S.__lastLabelUpdate = nowMs;
    // project labels — keep floor tags clear of top HUD (y > 90)
    const zoomFloor = S.camFlyHold ? S.zoomFloor : null;
    S.labels.forEach(l => {
      l.obj.getWorldPosition(S.v); S.v.project(S.camera);
      const x = (S.v.x * 0.5 + 0.5) * innerWidth, y = (-S.v.y * 0.5 + 0.5) * innerHeight;
      const offFloor = zoomFloor && l.floor && l.floor !== zoomFloor;
      l.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
      l.el.style.display = offFloor || S.v.z > 1 || x < 0 || x > innerWidth || y < 56 || y > innerHeight - 30 ? 'none' : '';
    });
    const narrow = innerWidth < 720;
    S.floorTags.forEach(({ f, el }, i) => {
      S.v.set(S.FW / 2 + 2, (f.lv - 1) * S.FH + S.FH / 2, 0); S.tower.localToWorld(S.v); S.v.project(S.camera);
      let x = (S.v.x * 0.5 + 0.5) * innerWidth + 12;
      let y = (-S.v.y * 0.5 + 0.5) * innerHeight;
      // keep clear of top HUD bar (~80px) and stack from top floor downward with min gap
      const minY = (narrow ? 96 : 56) + (S.TOPLV - f.lv) * (narrow ? 30 : 34);
      if (y < minY) y = minY;
      if (y > innerHeight - 50) y = innerHeight - 50;
      if (narrow) el.style.transform = `translate(${innerWidth - 8}px,${y}px) translate(-100%,-50%)`;
      else el.style.transform = `translate(${Math.min(x, innerWidth - 280)}px,${y}px) translate(0,-50%)`;
      el.style.display = S.v.z > 1 ? 'none' : '';
    });
    const hideSites = !!(S.camFlyHold && S.controls && S.controls.minDistance < 14);
    if (S.siteTags) S.siteTags.forEach(l => {
      l.getPos(S.v); S.v.project(S.camera);
      const x = (S.v.x * 0.5 + 0.5) * innerWidth, y = (-S.v.y * 0.5 + 0.5) * innerHeight;
      l.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
      l.el.style.display = hideSites || S.v.z > 1 || x < 0 || x > innerWidth || y < 56 || y > innerHeight - 30 ? 'none' : '';
    });

  }
  S.observeQuality(t, frameMs);
  // v21 QA telemetry: capture one complete composer frame, including all passes.
  if (S.renderer && S.renderer.info && S.renderer.info.reset) S.renderer.info.reset();
  S.composer.render();
  if (window.__AI_OFFICE_QA) window.__AI_OFFICE_QA.recordFrame(nowMs, frameMs, S.renderer.info);
  if (!S.bootHid) {
    S.bootHid = true;
    const boot = document.getElementById('boot');
    if (boot) {
      boot.classList.add('hide');
      setTimeout(() => boot.remove(), 480);
    }
  }
  requestAnimationFrame(S.tick);
}

export function initCamera() {


// ---- camera: concept framing — pulled back, looking slightly up ----
S.camera = new S.THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 1600);

window.__brightShot = (fov) => {
  S.renderer.toneMappingExposure = 0.78;
  if (fov) { S.camera.fov = fov; S.camera.updateProjectionMatrix(); }
  if (window.__bloom) window.__bloom.strength = 0.07;
};

// ~80 m back, low street, look-up ~17° — tower fills ~50% height, HQ crown above roof
S.ROOF_Y = S.TOPLV * 4.2 + 6;

// Street / intro camera was authored for the tower at the origin. Shift it
// with the west-plot placement so the opening shot still frames the H tower.
S.SITE_X = S.TOWER_X || 0;
S.SITE_Z = S.TOWER_Z || 0;

S.CAM_END = new S.THREE.Vector3(S.SITE_X + 9, 9.0, S.SITE_Z + 104);

S.CAM_START = new S.THREE.Vector3(S.SITE_X + 20, 14, S.SITE_Z + 115);

S.CAM_WIDE = new S.THREE.Vector3(S.SITE_X + 14, 8.0, S.SITE_Z + 130);

S.camera.position.copy(S.CAM_START);

S.controls = new S.OrbitControls(S.camera, S.renderer.domElement);

S.TGT_Y = S.ROOF_Y * 0.45;

S.controls.target.set(S.SITE_X + 2, S.TGT_Y + 9, S.SITE_Z - 4);

S.controls.enableDamping = true;
 S.controls.dampingFactor = 0.075;
 S.controls.zoomSpeed = matchMedia('(pointer: coarse)').matches ? 0.72 : 0.9;
 S.controls.rotateSpeed = matchMedia('(pointer: coarse)').matches ? 0.58 : 0.78;
 S.controls.screenSpacePanning = false;
 S.controls.maxPolarAngle = Math.PI * 0.495;

S.controls.minDistance = 22;
 S.controls.maxDistance = 200;
 S.controls.enabled = false;
if (matchMedia('(pointer: coarse)').matches) {
  S.controls.rotateSpeed = 0.7;
  S.controls.zoomSpeed = 0.85;
  S.controls.enablePan = false;
}

S.userTook = false;

S.ceoInspect = false;
S.hbInspect = false;
S.hbBlend = 0;
S.CEO_POS = new S.THREE.Vector3(S.SITE_X + 2.4, 23.5, S.SITE_Z + 15.5);

S.CEO_TGT = new S.THREE.Vector3(S.SITE_X + 0.5, 22.6, S.SITE_Z - 0.4);

S.camHomePos = new S.THREE.Vector3();

S.camHomeTgt = new S.THREE.Vector3(S.SITE_X + 2, S.TGT_Y + 9, S.SITE_Z - 4);

S.ceoBlend = 0;

S.controls.addEventListener('start', () => {
  S.userTook = true;
  S.controls.autoRotate = false;
  // Keep 3F lighting if the user orbits after a name-click zoom.
  if (!S.camFlyHold) { S.ceoInspect = false; S.ceoBlend = 0; S.hbInspect = false; }
});

window.__setCam = (x, y, z, tx, ty, tz) => {
  S.userTook = true; S.controls.enabled = true;
  S.camera.position.set(x, y, z); S.controls.target.set(tx, ty, tz); S.controls.update();
};

window.__CAM_END = S.CAM_END;
 window.__CAM_WIDE = S.CAM_WIDE;
 window.__TGT_Y = S.TGT_Y;

window.__camera = S.camera;
 window.__controls = S.controls;
window.__renderer = S.renderer;
window.__LAYER_HB = S.LAYER_HB;


// lights — cold
S.scene.add(new S.THREE.HemisphereLight(0x4a6cff, 0x0a0614, 0.32));

// Cool fill for floor interiors only. Layer 2 keeps it off the street and the megatowers.
S.roomFill = new S.THREE.AmbientLight(0xece8e0, 0.55);

S.roomFill.layers.set(S.LAYER_ROOM);

S.scene.add(S.roomFill);

// Cheap 3F-only fill. Camera enables LAYER_HB when inspecting or near 3F
// so we never turn on the other floors' LAYER_ROOM point lights.
S.hbFill = new S.THREE.AmbientLight(0xf3f0e8, 0.62);
S.hbFill.layers.set(S.LAYER_HB);
S.scene.add(S.hbFill);

S.setHbRoomView = function setHbRoomView(on) {
  if (on) S.camera.layers.enable(S.LAYER_HB);
  else S.camera.layers.disable(S.LAYER_HB);
};

S.cameraNearHb = function cameraNearHb() {
  if (!S.HB_TGT) return false;
  return S.camera.position.distanceTo(S.HB_TGT) < 18;
};

// Keep a close camera out of the floor slab and the ceiling ledge.
// Overview shots sit outside the footprint, so the wide framing is unchanged.
S._clampLocal = new S.THREE.Vector3();
S.clampInteriorCamera = function clampInteriorCamera() {
  if (!S.tower || !S.camera || window.__LOCK_CAM) return;
  const local = S.tower.worldToLocal(S._clampLocal.copy(S.camera.position));
  const hx = (S.FW || 22) / 2 - 0.6;
  const hz = (S.FD || 14) / 2 - 0.6;
  if (Math.abs(local.x) > hx || Math.abs(local.z) > hz) return;
  const fh = S.FH || 4.2;
  const lv = Math.floor(local.y / fh);
  if (lv < 0 || lv >= (S.TOPLV || 6)) return;
  const base = lv * fh;
  const minY = base + 0.62;
  const maxY = base + fh - 0.62;
  if (local.y >= minY && local.y <= maxY) return;
  local.y = Math.min(maxY, Math.max(minY, local.y));
  S.camera.position.copy(S.tower.localToWorld(local));
};

S._closeNow = false;
S.tuneCloseView = function tuneCloseView() {
  if (!S.camera) return;
  const p = S.camera.position;
  const dx = p.x - (S.TOWER_X || 0);
  const dz = p.z - (S.TOWER_Z || 0);
  const nearTower = Math.hypot(dx, dz) < 26 && p.y < ((S.ROOF_Y || 32) + 12);
  const close = !!(S.camFlyHold || S.hbInspect || S.ceoInspect || nearTower);
  if (close) S.camera.layers.enable(S.LAYER_ROOM);
  else S.camera.layers.disable(S.LAYER_ROOM);
  if (S.bloomPass) {
    const want = (S.hbInspect || S.camFlyInspect === 'hb' || S.hbBlend > 0.2) ? 0.05 : 0.14;
    S.bloomPass.strength += (want - S.bloomPass.strength) * 0.18;
  }
  // Outside floor zooms look through a solid glass box. Hide that box so the
  // room reads; the street view puts it back. 3F is already inside the box.
  if (S.tower && !S._glassShells) {
    S._glassShells = [];
    S.tower.traverse(o => {
      if (!o.isMesh || !o.geometry || !o.geometry.parameters || !o.userData || !o.userData.floor) return;
      const p = o.geometry.parameters;
      if (p.width > 18 && p.depth > 10 && p.height > 3) S._glassShells.push(o);
    });
  }
  if (S._glassShells) {
    const cutId = (S.camFlyHold && S.zoomFloor && S.zoomFloor.id !== 'hb') ? S.zoomFloor.id : null;
    S._glassShells.forEach(o => {
      if (o.userData._shellOn == null) o.userData._shellOn = o.visible;
      o.visible = (cutId && o.userData.floor && o.userData.floor.id === cutId) ? false : o.userData._shellOn;
    });
  }
  const near = close ? 0.06 : 0.1;
  const far = close ? 900 : 1600;
  if (Math.abs(S.camera.near - near) > 1e-4 || Math.abs(S.camera.far - far) > 1) {
    S.camera.near = near;
    S.camera.far = far;
    S.camera.updateProjectionMatrix();
  }
};

S.moon = new S.THREE.DirectionalLight(0x6a7ab8, 0.4);

S.moon.position.set(-40, 70, 20);
 S.moon.castShadow = true;
 S.moon.shadow.mapSize.set(2048, 2048);

Object.assign(S.moon.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 250 });

S.scene.add(S.moon);

S.rimM = new S.THREE.DirectionalLight(0xff2a6d, 0.16);
 S.rimM.position.set(40, 20, -30);
 S.scene.add(S.rimM);

S.rimC = new S.THREE.DirectionalLight(0x00f0ff, 0.2);
 S.rimC.position.set(-25, 15, 40);
 S.scene.add(S.rimC);

S.streetMag = new S.THREE.PointLight(0xff2a6d, 18, 36, 2);
 S.streetMag.position.set(-12, 4, 28);
 S.scene.add(S.streetMag);

S.streetCyan = new S.THREE.PointLight(0x00f0ff, 18, 36, 2);
 S.streetCyan.position.set(12, 4, 30);
 S.scene.add(S.streetCyan);

S.streetYel = new S.THREE.PointLight(0xfcee0a, 10, 28, 2);
 S.streetYel.position.set(0, 3.5, 36);
 S.scene.add(S.streetYel);

S.streetMag2 = new S.THREE.PointLight(0xff2a6d, 12, 28, 2);
 S.streetMag2.position.set(-8, 3, 38);
 S.scene.add(S.streetMag2);

S.streetWide1 = new S.THREE.PointLight(0x00f0ff, 14, 32, 2);
 S.streetWide1.position.set(-10, 5, 75);
 S.scene.add(S.streetWide1);

S.streetWide2 = new S.THREE.PointLight(0xff2a6d, 14, 32, 2);
 S.streetWide2.position.set(12, 5, 95);
 S.scene.add(S.streetWide2);

S.streetWide3 = new S.THREE.PointLight(0xfcee0a, 10, 26, 2);
 S.streetWide3.position.set(0, 4, 115);
 S.scene.add(S.streetWide3);
}

export function initBloom() {

// parked cars along curb
// kerb parking handled by Kenney hero cars

// ---- bloom (moderate) ----
S.composer = new S.EffectComposer(S.renderer);

S.composer.addPass(new S.RenderPass(S.scene, S.camera));

S.bloomPass = new S.UnrealBloomPass(new S.THREE.Vector2(innerWidth, innerHeight), 0.14, 0.28, 0.94);

window.__bloom = S.bloomPass;

S.composer.addPass(S.bloomPass);

S.composer.addPass(new S.OutputPass());

// Quality: local lights are isolated on every tier (that is the real fix).
// Auto steps down only after measured frame time stays above budget.
S.Q_TIERS = [
  { label: '高畫質', dpr: 1.5, shadow: true, map: 1024, soft: true, bloom: 0.5, coat: 1 },
  { label: '均衡', dpr: 1.15, shadow: true, map: 768, soft: false, bloom: 0.50, coat: 0.35 },
  { label: '流暢', dpr: 0.9, shadow: false, map: 256, soft: false, bloom: 0.32, coat: 0 },
  { label: '流暢', dpr: 0.8, shadow: false, map: 256, soft: false, bloom: 0.35, coat: 0 },
];

S.qArg = new URLSearchParams(location.search).get('quality');

S.qMode = (S.qArg === 'high' || S.qArg === 'smooth' || S.qArg === 'auto') ? S.qArg : 'auto';

// Start in the balanced tier on every device. Desktop high-DPR screens were
// previously forced into the heaviest shadow/bloom tier before auto-QA could
// observe frame time, making first load and the opening camera move stutter.
// Users can still choose High explicitly from the quality control.
S.qTier = S.qMode === 'smooth' ? 2 : 1;

S.qGaps = [];

S.qBtn = document.getElementById('qmode');

if (S.qBtn) S.qBtn.addEventListener('click', () => {
  S.qMode = S.qMode === 'auto' ? 'high' : S.qMode === 'high' ? 'smooth' : 'auto';
  S.qTier = S.qMode === 'high' ? 0 : S.qMode === 'smooth' ? 2 : 1;
  S.qGaps = [];
  S.applyQuality();
});

window.__quality = {
  get mode() { return S.qMode; },
  get tier() { return S.qTier; },
  get label() { return S.qText(); },
  get tierCount() { return S.Q_TIERS.length; },
};

S.applyQuality();
}

export function initLoop() {


// ---- animation ----
S.v = new S.THREE.Vector3();
 S.clock = new S.THREE.Clock();
window.__clock = S.clock;


S.INTRO = 4.2;
 S.ease = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

S.last = 0;

S.qPrevMs = performance.now();

 // Reversible scene-wide ambience preset. Geometry, neon emissives and the orange loop stay untouched.
 S.mood = 'night';
 S.setMood = function setMood(mode) {
   const day = mode === 'day';
   S.mood = day ? 'day' : 'night';
   S.scene.background.set(day ? 0x8eabc4 : 0x0a0618);
   if (S.skyDome && S.skyDome.material) S.skyDome.material.color.set(day ? 0x9eb8c8 : 0x12062a);
   if (S.horizonBand && S.horizonBand.material) S.horizonBand.material.opacity = day ? 0.08 : 0.35;
   if (S.skylineShell && S.skylineShell.material) S.skylineShell.material.color.set(day ? 0xc8d8e2 : 0xffffff);
   if (S.scene.fog && S.scene.fog.color) {
     S.scene.fog.color.set(day ? 0x9bb4c5 : 0x140828);
     S.scene.fog.density = day ? 0.0018 : 0.0034;
   }
   if (S.moon) S.moon.intensity = day ? 1.05 : 0.4;
   if (S.rimM) S.rimM.intensity = day ? 0.07 : 0.16;
   if (S.rimC) S.rimC.intensity = day ? 0.09 : 0.2;
   if (S.roomFill) S.roomFill.intensity = day ? 0.72 : 0.55;
   if (S.hbFill) S.hbFill.intensity = day ? 0.72 : 0.62;
   if (S.cityRim) S.cityRim.intensity = day ? 0.12 : 0.45;
   if (S.cityRim2) S.cityRim2.intensity = day ? 0.14 : 0.4;
   ['streetMag','streetCyan','streetYel','streetMag2','streetWide1','streetWide2','streetWide3'].forEach(k => {
     if (S[k]) S[k].intensity = day ? 2.2 : ({streetMag:18,streetCyan:18,streetYel:10,streetMag2:12,streetWide1:14,streetWide2:14,streetWide3:10}[k]);
   });
   if (S.renderer) S.renderer.toneMappingExposure = day ? 1.12 : 1.0;
   const b = document.getElementById('moodmode');
   if (b) { b.textContent = day ? '☾ 夜間' : '☀ 日間'; b.setAttribute('aria-pressed', String(day)); }
 };
 const moodButton = document.getElementById('moodmode');
 if (moodButton) moodButton.addEventListener('click', () => S.setMood(S.mood === 'night' ? 'day' : 'night'));

 document.addEventListener('visibilitychange', () => {
   if (!document.hidden) { S.last = S.clock.getElapsedTime(); S.qPrevMs = performance.now(); requestAnimationFrame(S.tick); }
 });
 window.addEventListener('resize', () => {
   S.camera.aspect = innerWidth / innerHeight; S.camera.updateProjectionMatrix();
   S.renderer.setSize(innerWidth, innerHeight); S.composer.setSize(innerWidth, innerHeight);
   const tier = S.Q_TIERS[S.qTier], cap = Math.min(devicePixelRatio || 1, tier.dpr);
   S.bloomPass.setSize(Math.max(2, innerWidth * cap * tier.bloom), Math.max(2, innerHeight * cap * tier.bloom));
 });
}


initShared();
initCamera();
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
S.tick();
const hsh = location.hash.slice(1);
if (hsh) { const f = S.FLOORS.find(x => x.id === hsh); if (f) S.openPanel(f); }
