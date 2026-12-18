import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { S } from './scope.js';

export const STREET_FOV = 42;
export const BOOKING_FOV = 72;
const BLEND_EPSILON = 0.004;
const STREET_MIN_DISTANCE = 22;
export const INTRO_SECONDS = 4.2;

export function ease(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function updateCamera(t) {
  if (window.__LOCK_CAM) {
    S.camera.position.copy(window.__LOCK_CAM.pos);
    S.controls.target.copy(window.__LOCK_CAM.tgt);
    S.camera.lookAt(S.controls.target);
    S.controls.enabled = false;
  } else if (t < INTRO_SECONDS && !S.camFlyTween && !S.camFlyHold) {
    const k = ease(t / INTRO_SECONDS);
    S.camera.position.lerpVectors(S.CAM_START, S.CAM_END, k);
    S.controls.target.y = S.TGT_Y + 4 * (1 - k);
  } else if (!S.controls.enabled && !S.camFlyTween) {
    S.controls.enabled = true;
  }
  const flyBusy = S.stepCamFly();
  const canInspect = !flyBusy && !window.__LOCK_CAM && t >= INTRO_SECONDS;
  if (canInspect && S.panel && !S.panel.classList.contains('open')) {
    S.ceoInspect = false;
    S.hbInspect = false;
  }
  if (canInspect && !S.userTook) {
    const want = S.ceoInspect ? 1 : 0;
    S.ceoBlend += (want - S.ceoBlend) * 0.045;
    if (S.ceoBlend > BLEND_EPSILON && !S.hbInspect) {
      S.controls.minDistance = 8;
      S.camHomeTgt.y = S.focusY != null ? S.focusY : S.TGT_Y;
      S.camera.position.lerpVectors(S.CAM_END, S.CEO_POS, S.ceoBlend);
      S.controls.target.lerpVectors(S.camHomeTgt, S.CEO_TGT, S.ceoBlend);
    } else if (!S.hbInspect && S.hbBlend <= BLEND_EPSILON) S.controls.minDistance = STREET_MIN_DISTANCE;
  }
  // 3F inspect: dolly inside the booking floor when the user clicks 3F.
  // Runs even after a prior orbit so the floor click always frames the room.
  // Skipped while a name-click fly is driving the camera.
  if (canInspect && S.HB_POS && S.HB_TGT) {
    const wantHb = S.hbInspect ? 1 : 0;
    S.hbBlend += (wantHb - S.hbBlend) * 0.07;
    if (S.hbBlend > BLEND_EPSILON) {
      S.controls.minDistance = 5;
      S.camera.position.lerp(S.HB_POS, 0.085);
      S.controls.target.lerp(S.HB_TGT, 0.085);
    } else if (!(S.ceoBlend > BLEND_EPSILON && !S.userTook)) {
      S.controls.minDistance = STREET_MIN_DISTANCE;
    }
  }
  const nearBooking = S.HB_TGT && S.camera.position.distanceTo(S.HB_TGT) < 18;
  if (S.hbInspect || S.camFlyInspect === 'hb' || S.hbBlend > 0.05 || nearBooking) {
    S.camera.layers.enable(S.LAYER_HB);
  } else {
    S.camera.layers.disable(S.LAYER_HB);
  }
  if (!flyBusy) {
    const wantFov = window.__LOCK_CAM ? S.camera.fov : S.hbInspect || S.hbBlend > 0.15 ? BOOKING_FOV : STREET_FOV;
    if (Math.abs(S.camera.fov - wantFov) > 0.05) {
      S.camera.fov += (wantFov - S.camera.fov) * 0.14;
      S.camera.updateProjectionMatrix();
    }
  }
  window.__hbInspect = S.hbInspect;
  window.__hbBlend = S.hbBlend;

  return flyBusy;
}

// Holograms face the camera before OrbitControls applies damping.
export function finishCamera(flyBusy) {
  if (!window.__LOCK_CAM && !S.camFlyTween) {
    if (
      !flyBusy &&
      !(S.ceoBlend > BLEND_EPSILON && !S.userTook) &&
      !S.hbInspect &&
      S.hbBlend <= BLEND_EPSILON &&
      S.focusY != null
    ) {
      S.controls.target.y += (S.focusY - S.controls.target.y) * 0.06;
    }
    S.controls.update();
  }
  clampInteriorCamera();
  tuneCloseView();
}

export function initCamera() {
  // ---- camera: concept framing — pulled back, looking slightly up ----
  S.camera = new S.THREE.PerspectiveCamera(STREET_FOV, innerWidth / innerHeight, 0.1, 1600);

  window.__brightShot = (fov) => {
    S.renderer.toneMappingExposure = 0.78;
    if (fov) {
      S.camera.fov = fov;
      S.camera.updateProjectionMatrix();
    }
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

  S.controls = new OrbitControls(S.camera, S.renderer.domElement);

  S.TGT_Y = S.ROOF_Y * 0.45;

  S.controls.target.set(S.SITE_X + 2, S.TGT_Y + 9, S.SITE_Z - 4);

  S.controls.enableDamping = true;
  S.controls.maxPolarAngle = Math.PI * 0.495;

  S.controls.minDistance = STREET_MIN_DISTANCE;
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

  S.camHomeTgt = new S.THREE.Vector3(S.SITE_X + 2, S.TGT_Y + 9, S.SITE_Z - 4);

  S.ceoBlend = 0;

  S.controls.addEventListener('start', () => {
    S.userTook = true;
    S.controls.autoRotate = false;
    // Keep 3F lighting if the user orbits after a name-click zoom.
    if (!S.camFlyHold) {
      S.ceoInspect = false;
      S.ceoBlend = 0;
      S.hbInspect = false;
    }
  });

  window.__setCam = (x, y, z, tx, ty, tz) => {
    S.userTook = true;
    S.controls.enabled = true;
    S.camera.position.set(x, y, z);
    S.controls.target.set(tx, ty, tz);
    S.controls.update();
  };

  window.__CAM_END = S.CAM_END;
  window.__CAM_WIDE = S.CAM_WIDE;
  window.__TGT_Y = S.TGT_Y;

  window.__camera = S.camera;
  window.__controls = S.controls;
  window.__renderer = S.renderer;
  window.__LAYER_HB = S.LAYER_HB;

  S._clampLocal = new S.THREE.Vector3();
}

// Keep a close camera out of the floor slab and the ceiling ledge.
// Overview shots sit outside the footprint, so the wide framing is unchanged.
function clampInteriorCamera() {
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
}

function tuneCloseView() {
  if (!S.camera) return;
  const p = S.camera.position;
  const dx = p.x - (S.TOWER_X || 0);
  const dz = p.z - (S.TOWER_Z || 0);
  const nearTower = Math.hypot(dx, dz) < 26 && p.y < (S.ROOF_Y || 32) + 12;
  const close = !!(S.camFlyHold || S.hbInspect || S.ceoInspect || nearTower);
  if (close) S.camera.layers.enable(S.LAYER_ROOM);
  else S.camera.layers.disable(S.LAYER_ROOM);
  if (S.bloomPass) {
    const want = S.hbInspect || S.camFlyInspect === 'hb' || S.hbBlend > 0.2 ? 0.05 : 0.14;
    S.bloomPass.strength += (want - S.bloomPass.strength) * 0.18;
  }
  // Outside floor zooms look through a solid glass box. Hide that box so the
  // room reads; the street view puts it back. 3F is already inside the box.
  const cutId = S.camFlyHold && S.zoomFloor?.id !== 'hb' ? S.zoomFloor?.id : null;
  for (const shell of S.glassShells) shell.visible = shell.userData.floor.id !== cutId;
  const near = close ? 0.06 : 0.1;
  const far = close ? 900 : 1600;
  if (Math.abs(S.camera.near - near) > 1e-4 || Math.abs(S.camera.far - far) > 1) {
    S.camera.near = near;
    S.camera.far = far;
    S.camera.updateProjectionMatrix();
  }
}
