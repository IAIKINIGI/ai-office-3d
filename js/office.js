import { S } from './scope.js';
import { addHbRichInterior } from './hb-interior.js';


S.screenKeyFor = function screenKeyFor(floor) {
  const id = floor && floor.id;
  if (id === 'hb') return 'book';
  if (id === 'auto') return 'code';
  if (id === 'crypto') return 'chart';
  if (id === 'penny') return 'watch';
  if (id === 'exec') return 'ceo';
  return 'meet';
}


S.paintScreen = function paintScreen(key, t) {
  const s = S.screenBank[key]; if (!s) return;
  const ctx = s.ctx, w = 320, h = 180, ph = t / 1000;
  ctx.fillStyle = '#070b12'; ctx.fillRect(0, 0, w, h);
  ctx.font = '700 15px sans-serif';
  if (key === 'book') {
    ctx.fillStyle = '#062033'; ctx.fillRect(0, 0, w, 28);
    ctx.fillStyle = '#7fe3ff'; ctx.fillText('SAMPLE BOARD   not a live diary', 10, 19);
    ['Mon','Tue','Wed','Thu','Fri'].forEach((d, i) => {
      ctx.fillStyle = i === (Math.floor(ph) % 5) ? '#16384e' : '#101820';
      ctx.fillRect(12 + i * 60, 42, 52, 122);
      ctx.fillStyle = '#9ad7ff'; ctx.font = '12px sans-serif'; ctx.fillText(d, 24 + i * 60, 58);
      ctx.fillStyle = '#00e5ff'; ctx.fillRect(20 + i * 60, 78 + ((i * 19 + ph * 12) % 60), 34, 7);
    });
  } else if (key === 'chart') {
    ctx.fillStyle = '#07140c'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#39ff14'; ctx.fillText('SIMULATED CHART   paper only', 10, 20);
    ctx.beginPath(); ctx.strokeStyle = '#39ff14'; ctx.lineWidth = 2;
    for (let x = 0; x < 300; x++) {
      const y = 108 + Math.sin((x + ph * 24) * 0.07) * 26 + Math.sin(x * 0.19 + ph) * 8;
      if (x === 0) ctx.moveTo(12 + x, y); else ctx.lineTo(12 + x, y);
    }
    ctx.stroke();
    ctx.fillStyle = '#145'; ctx.fillRect(12, 150, 80, 14);
    ctx.fillStyle = '#9f9'; ctx.font = '11px sans-serif'; ctx.fillText('no orders', 18, 161);
  } else if (key === 'code') {
    ctx.fillStyle = '#39ff14'; ctx.fillText('SAMPLE SCRIPT', 10, 20);
    const lines = ['def tick():', '    # demo only', '    queue.step()', '    check.ok()', '    return True'];
    ctx.font = '13px monospace';
    lines.forEach((ln, i) => {
      ctx.fillStyle = i === (Math.floor(ph * 1.5) % lines.length) ? '#d8ffb0' : '#6d6';
      ctx.fillText(ln, 16, 48 + i * 24);
    });
  } else if (key === 'watch') {
    ctx.fillStyle = '#4bb3f2'; ctx.fillText('OVERSIGHT   sample list', 10, 20);
    ['quiet desks', 'duplicates', 'notes', 'hours'].forEach((item, i) => {
      const on = ((Math.floor(ph) + i) % 4) !== 0;
      ctx.fillStyle = on ? '#b7e4ff' : '#445566';
      ctx.font = '14px sans-serif';
      ctx.fillText((on ? '[x]  ' : '[ ]  ') + item, 16, 52 + i * 28);
    });
  } else if (key === 'ceo') {
    ctx.fillStyle = '#fcee0a'; ctx.fillText('FLOOR GLANCE   sample', 10, 20);
    ['hall', 'watch', 'desks', 'scripts', 'paper', 'penthouse'].forEach((ln, i) => {
      ctx.fillStyle = '#3a3418'; ctx.fillRect(16, 36 + i * 22, 50 + ((i * 17 + ph * 8) % 150), 14);
      ctx.fillStyle = '#f6e7a2'; ctx.font = '12px sans-serif'; ctx.fillText(ln, 20, 47 + i * 22);
    });
  } else if (key === 'game') {
    ctx.fillStyle = '#140810'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff4d8d'; ctx.fillText('GAME LOUNGE', 10, 22);
    ctx.fillStyle = '#00f0ff'; ctx.fillRect(30 + ((ph * 40) % 210), 88, 26, 8);
    ctx.fillStyle = '#ff2a6d'; ctx.fillRect(250, 48 + Math.sin(ph * 2) * 28 + 30, 8, 40);
    ctx.fillStyle = '#888'; ctx.font = '11px sans-serif'; ctx.fillText('demo paddle', 10, 168);
  } else {
    ctx.fillStyle = '#7fe3ff'; ctx.fillText('MEETING   sample agenda', 10, 20);
    ctx.fillStyle = '#c5e8ff'; ctx.font = '14px sans-serif';
    ctx.fillText('open floor', 16, 64);
    ctx.fillText('no live minutes', 16, 92);
  }
  s.tex.needsUpdate = true;
}


S.screenMat = function screenMat(key) {
  if (S.screenBank[key]) return S.screenBank[key].mat;
  const c = document.createElement('canvas'); c.width = 320; c.height = 180;
  const ctx = c.getContext('2d');
  const tex = new S.THREE.CanvasTexture(c);
  tex.colorSpace = S.THREE.SRGBColorSpace;
  tex.magFilter = S.THREE.LinearFilter;
  const mat = new S.THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  S.screenBank[key] = { ctx, tex, mat };
  S.paintScreen(key, 0);
  return mat;
}


S.updateScreens = function updateScreens(dt) {
  S.screenAcc += dt;
  if (S.screenAcc < 0.55) return;
  S.screenAcc = 0;
  const keys = Object.keys(S.screenBank);
  if (!keys.length) return;
  S.paintScreen(keys[S.screenCursor++ % keys.length], performance.now());
}


// Tower footprint scale compresses X (8/22) and Z (8/14) and leaves Y alone,
// so a local 16:9 plane becomes a tall slab in the building. Screen panels are
// authored in world metres and counter-scaled so the 320×180 texture stays 16:9.
S.footScale = function footScale() {
  const sx = (S.TOWER_FW || 8) / (S.FW || 22);
  const sz = (S.TOWER_FD || 8) / (S.FD || 14);
  return { sx: sx || 1, sz: sz || 1, invX: 1 / (sx || 1), invZ: 1 / (sz || 1) };
};


S.addScreenPanel = function addScreenPanel(parent, x, y, z, key, worldW, opts) {
  opts = opts || {};
  const sc = S.footScale();
  const W = worldW;
  const H = worldW * 9 / 16;
  const bezel = opts.bezel != null ? opts.bezel : 0.022;
  const scr = new S.THREE.Mesh(new S.THREE.PlaneGeometry(W, H), S.screenMat(key));
  scr.scale.set(sc.invX, 1, 1);
  scr.position.set(x, y, z);
  scr.castShadow = scr.receiveShadow = false;
  scr.renderOrder = 2;
  parent.add(scr);
  // Depth is in world metres. Counter-scaling Z would shove a naively placed
  // box through the picture, so the front face stays a few millimetres behind it.
  const depth = opts.depth || 0.022;
  const frame = S.box(W + bezel * 2, H + bezel * 2, depth, opts.mat || S.frameMat, x, y, z, parent);
  frame.scale.set(sc.invX, 1, sc.invZ);
  frame.position.z = z - (0.004 + depth / 2) / sc.sz;
  frame.castShadow = frame.receiveShadow = false;
  frame.renderOrder = 1;
  if (opts.stand) {
    const sh = opts.stand;
    const st = S.box(0.042, sh, 0.028, opts.mat || S.frameMat, x, y - H / 2 - sh / 2 + 0.01, z, parent);
    st.scale.set(sc.invX, 1, sc.invZ);
    st.position.z = z - 0.02 / sc.sz;
    st.castShadow = st.receiveShadow = false;
  }
  return { scr, frame, W, H };
};


S.addMonitor = function addMonitor(parent, x, y, z, key) {
  return S.addScreenPanel(parent, x, y, z, key, 0.38, { stand: 0.11, bezel: 0.02 });
};


S.workstation = function workstation(parent, x, z, color, name, floor, monCol = 0x00f0ff, seatTop = 0.60, fit) {
  // fit is only set for Mandy. It slides her desk toward the chair, raises the
  // desktop so the seat is not a stool at a counter, and parks her hips on the cushion.
  fit = fit || {};
  const dz = fit.deskShift || 0;
  const deskY = fit.deskY != null ? fit.deskY : 1.02;
  const dy = deskY - 1.02;
  const deskBits = new S.THREE.Group();
  deskBits.userData.procDesk = true;
  parent.add(deskBits);
  S.box(2.6, 0.1, 1.35, S.deskMat, x, deskY, z + dz, deskBits);
  for (const dx of [-1.15, 1.15]) S.box(0.12, 1.0, 1.1, S.deskMat, x + dx, 0.5 + dy * 0.45, z + dz, deskBits);
  const key = S.screenKeyFor(floor);
  // 0.38 m × 0.214 m world (about 17"), 16:9, with a gap. Two fit the
  // footprint-scaled 2.6 m desk (~0.95 m wide) without covering it or the sitter.
  const sc = S.footScale();
  const monW = 0.38, monH = monW * 9 / 16, gap = 0.08;
  const halfSep = (monW + gap) / 2 / sc.sx;
  const deskTop = deskY + 0.05;
  const screenY = deskTop + 0.09 + monH / 2;
  S.addMonitor(deskBits, x - halfSep, screenY, z + dz - 0.42, key);
  S.addMonitor(deskBits, x + halfSep, screenY, z + dz - 0.42, key);
  const gTex = monCol === 0xff2a6d ? S.GLOW.mag : (monCol === 0xfcee0a ? S.GLOW.yel : S.GLOW.cyan);
  S.glow(gTex, x - halfSep, screenY, z + dz - 0.58, 0.50 * sc.invX, 0.30, 0.2, deskBits);
  S.glow(gTex, x + halfSep, screenY, z + dz - 0.58, 0.50 * sc.invX, 0.30, 0.2, deskBits);
  S.box(0.9, 0.04, 0.35, S.M(0x1a1e28), x, 1.1 + dy, z + dz + 0.15, deskBits);
  if (!window.__procDesks) window.__procDesks = [];
  window.__procDesks.push({ bits: deskBits, parent, x, z: z + dz });
  const seatLift = seatTop - 0.60;
  const seatZ = fit.seatZ != null ? fit.seatZ : 1.15;
  const backZ = fit.backZ != null ? fit.backZ : 1.45;
  const seatD = fit.seatD || 0.7;
  const seatW = fit.seatW || 0.7;
  const backH = fit.backH || 0.7;
  const backD = fit.backD || 0.1;
  S.box(seatW, 0.1, seatD, S.chairMat, x, 0.55 + seatLift, z + seatZ, parent);
  S.box(fit.backW || (seatW - 0.05), backH, backD, S.chairMat, x, (fit.backY != null ? fit.backY : 0.95) + seatLift, z + backZ, parent);
  if (seatLift === 0 && !fit.seatZ) S.box(0.12, 0.5, 0.12, S.frameMat, x, 0.28, z + seatZ, parent);
  else {
    const postTop = seatTop - 0.1, postBottom = 0.38, postH = Math.max(0.12, postTop - postBottom);
    S.box(0.12, postH, 0.12, S.frameMat, x, postBottom + postH / 2, z + seatZ, parent);
  }
  const personZ = fit.personZ != null ? fit.personZ : 1.05;
  if (name) S.person(parent, x, z + personZ, color, name, floor, Math.PI);
}


S.buildLobbyShell = function buildLobbyShell(g, f, mat) {
  const gh = S.FH - 0.35, gy = S.FH / 2 + 0.15;
  const doorW = 2.8, doorH = 3.05;
  const bottom = gy - gh / 2;
  const zf = S.FD / 2;
  const sideW = (S.FW - doorW) / 2;
  const pick = (mesh) => { mesh.userData.floor = f; g.add(mesh); S.pickables.push(mesh); };
  const left = new S.THREE.Mesh(new S.THREE.BoxGeometry(sideW, gh, 0.12), mat);
  left.position.set(-S.FW / 2 + sideW / 2, gy, zf); pick(left);
  const right = new S.THREE.Mesh(new S.THREE.BoxGeometry(sideW, gh, 0.12), mat);
  right.position.set(S.FW / 2 - sideW / 2, gy, zf); pick(right);
  const transomH = Math.max(0.4, gh - doorH);
  const transom = new S.THREE.Mesh(new S.THREE.BoxGeometry(doorW, transomH, 0.12), mat);
  transom.position.set(0, bottom + doorH + transomH / 2, zf); pick(transom);
  for (const x of [-S.FW / 2, S.FW / 2]) {
    const side = new S.THREE.Mesh(new S.THREE.BoxGeometry(0.12, gh, S.FD), mat);
    side.position.set(x, gy, 0); pick(side);
  }
  const back = new S.THREE.Mesh(new S.THREE.BoxGeometry(S.FW, gh, 0.12), mat);
  back.position.set(0, gy, -S.FD / 2); pick(back);
  S.box(0.16, doorH, 0.28, S.E(0x39f3ff, 4.2), -doorW / 2, bottom + doorH / 2, zf + 0.12, g);
  S.box(0.16, doorH, 0.28, S.E(0xff2a6d, 4.2), doorW / 2, bottom + doorH / 2, zf + 0.12, g);
  S.box(doorW + 0.2, 0.14, 0.28, S.E(0xfcee0a, 3.6), 0, bottom + doorH, zf + 0.12, g);
}


S.addCityFacade = function addCityFacade(g, f) {
  const lv = f.lv;
  const dark = S.M(0x12151e, { metalness: 0.4, roughness: 0.52 });
  const lit = S.E(0xe7f7ff, 3.4);
  const mag = S.E(0xff2a6d, 4.6);
  const cyn = S.E(0x39f3ff, 4.6);
  const tier = lv <= 2 ? 0 : lv <= 4 ? 1 : 2;
  const out = tier === 0 ? 1.15 : tier === 1 ? 0.5 : 0.2;
  const ox = tier === 1 ? 1.3 : tier === 2 ? -0.85 : 0;
  const xb = S.FW / 2 + out;
  const zf = S.FD / 2 + out;
  const mark = (mesh) => { mesh.userData.floor = f; S.pickables.push(mesh); return mesh; };
  if (lv === 1) {
    const doorW = 2.8;
    const cheek = (xb * 2 - doorW) / 2;
    mark(S.box(cheek, S.FH - 0.25, 0.46, dark, -xb + cheek / 2, S.FH / 2, zf, g));
    mark(S.box(cheek, S.FH - 0.25, 0.46, dark, xb - cheek / 2, S.FH / 2, zf, g));
  } else {
    mark(S.box(xb * 2, 0.72, 0.46, dark, ox, 0.72, zf, g));
    mark(S.box(xb * 2, 0.58, 0.46, dark, ox, S.FH - 0.48, zf, g));
    mark(S.box(xb * 2 - 1.4, 0.12, 0.08, S.E(lv % 2 ? 0xff2a6d : 0x39f3ff, 3.6), ox, 1.95, zf + 0.26, g));
  }
  mark(S.box(0.52, S.FH - 0.2, S.FD + out * 1.5, dark, ox - xb, S.FH / 2, 0, g));
  mark(S.box(0.52, S.FH - 0.2, S.FD + out * 1.5, dark, ox + xb, S.FH / 2, 0, g));
  mark(S.box((xb - Math.abs(ox)) * 2, 0.8, 0.42, dark, ox, S.FH * 0.38, -S.FD / 2 - out * 0.45, g));
  const cols = lv === 1 ? [-8.2, -5.4, 5.4, 8.2] : [-8, -4, 0, 4, 8];
  for (const wx of cols) {
    S.box(0.62, 0.32, 0.08, lit, ox + wx, 2.2, zf + 0.28, g);
    S.box(0.36, 0.18, 0.06, lit, ox + wx + 0.15, 2.75, zf + 0.28, g);
  }
  for (const [sx, sz, neon] of [[-1, 1, mag], [1, 1, cyn], [-1, -1, cyn], [1, -1, mag]]) {
    S.box(0.2, S.FH + 0.08, 0.2, neon, ox + sx * xb, S.FH / 2, sz * (S.FD / 2 + out), g);
  }
  if (lv === 2 || lv === 3) {
    mark(S.box(2.6, S.FH - 0.35, 6.2, dark, xb + 1.15, S.FH / 2, 1.4, g));
    for (let i = 0; i < 4; i++) S.box(0.28, 0.2, 0.08, lit, xb + 2.35, 1.15 + i * 0.7, -0.6 + i * 1.1, g);
    S.box(0.14, S.FH - 0.2, 0.14, mag, xb + 2.45, S.FH / 2, 4.2, g);
  }
  if (lv === 4 || lv === 5) {
    mark(S.box(2.3, S.FH - 0.4, 5.4, dark, -xb - 0.95, S.FH / 2, -1.5, g));
    for (let i = 0; i < 3; i++) S.box(0.26, 0.18, 0.08, lit, -xb - 2.0, 1.35 + i * 0.75, -1.5, g);
    S.box(0.14, S.FH - 0.2, 0.14, cyn, -xb - 2.05, S.FH / 2, -3.9, g);
  }
}


S.B = function B(hex) {
  let m = S.basicMat.get(hex);
  if (!m) { m = new S.THREE.MeshBasicMaterial({ color: hex, toneMapped: false }); S.basicMat.set(hex, m); }
  return m;
}


S.prop = function prop(w, h, d, mat, x, y, z, parent) {
  const m = S.box(w, h, d, mat, x, y, z, parent);
  m.castShadow = m.receiveShadow = false;
  return m;
}


S.plaque = function plaque(text, ink, w, h, parent, x, y, z, ry = 0) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x2 = c.getContext('2d');
  x2.fillStyle = 'rgba(6,8,16,0.72)'; x2.fillRect(0, 0, 512, 256);
  x2.strokeStyle = ink; x2.lineWidth = 14; x2.strokeRect(12, 12, 488, 232);
  x2.fillStyle = ink; x2.textAlign = 'center'; x2.textBaseline = 'middle';
  const lines = String(text).split('\n');
  x2.font = lines.length === 1 ? '800 84px sans-serif' : '800 68px sans-serif';
  lines.forEach((line, i) => x2.fillText(line, 256, lines.length === 1 ? 132 : 88 + i * 88));
  const tex = new S.THREE.CanvasTexture(c); tex.colorSpace = S.THREE.SRGBColorSpace;
  const m = new S.THREE.Mesh(new S.THREE.PlaneGeometry(w, h), new S.THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
  m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = false; parent.add(m);
  return m;
}


S.liftY = function liftY(lv) { return (lv - 1) * S.FH + 0.2; }


S.addFloorLanding = function addFloorLanding(parent, f) {
  const yDoor = 1.2;
  const frame = S.M(0x1a2030, { metalness: 0.75, roughness: 0.3 });
  S.prop(2.3, 0.1, 1.7, frame, S.LIFT_X, 0.08, S.LIFT_Z, parent);
  S.prop(0.1, 2.3, 0.1, frame, S.LIFT_X - 1.05, yDoor, S.FD / 2 + 0.12, parent);
  S.prop(0.1, 2.3, 0.1, frame, S.LIFT_X + 1.05, yDoor, S.FD / 2 + 0.12, parent);
  S.prop(2.3, 0.1, 0.1, frame, S.LIFT_X, 2.35, S.FD / 2 + 0.12, parent);
  const leafMat = S.M(0x12161e, { metalness: 0.7, roughness: 0.35 });
  const left = S.prop(0.82, 2.05, 0.08, leafMat, S.LIFT_X - 0.46, yDoor, S.FD / 2 + 0.16, parent);
  const right = S.prop(0.82, 2.05, 0.08, leafMat, S.LIFT_X + 0.46, yDoor, S.FD / 2 + 0.16, parent);
  S.prop(0.06, 0.28, 0.06, S.B(f.id === 'exec' ? 0xfcee0a : 0x00f0ff), S.LIFT_X + 1.2, 1.25, S.FD / 2 - 0.2, parent);
  S.prop(0.9, 0.015, 0.45, S.B(f.id === 'exec' ? 0xc8a84a : 0x00f0ff), S.LIFT_X, 0.04, S.FD / 2 - 0.7, parent);
  S.plaque('LIFT', f.id === 'exec' ? '#FCEE0A' : '#d7f6ff', 0.72, 0.28, parent, S.LIFT_X, 2.15, S.FD / 2 + 0.22);
  left.userData.kind = right.userData.kind = 'lift-door';
  S.lift.doors.push({ lv: f.lv, left, right, cx: S.LIFT_X });
}


S.addRestCorner = function addRestCorner(parent, f) {
  const s = S.REST_STYLE[f.id] || S.REST_STYLE.hall;
  const cloth = S.M(s.cloth, { roughness: 0.82, metalness: 0.08 });
  const metal = S.M(0x1a2030, { metalness: 0.6, roughness: 0.4 });
  const x = 8.05, z = 4.35;
  const g = new S.THREE.Group(); g.position.set(x, 0, z); g.userData.kind = 'rest-corner'; g.userData.floorId = f.id; parent.add(g); S.restCount++;
  S.prop(2.4, 0.04, 1.5, cloth, 0, 0.04, 0, g);
  // Seat top 0.78: Mandy's sit pose, feet on the slab, puts her pelvis here.
  S.prop(2.1, 0.36, 0.7, cloth, 0, 0.60, 0.15, g);
  S.prop(2.1, 0.7, 0.16, cloth, 0, 1.03, 0.48, g);
  S.prop(0.16, 0.42, 0.7, cloth, -1.05, 0.68, 0.15, g);
  S.prop(0.16, 0.42, 0.7, cloth, 1.05, 0.68, 0.15, g);
  S.prop(2.15, 0.06, 0.08, S.B(s.accent), 0, 0.76, 0.52, g);
  S.prop(0.7, 0.08, 0.45, metal, 0.15, 0.32, -0.55, g);
  const pot = new S.THREE.Mesh(new S.THREE.CylinderGeometry(0.12, 0.14, 0.22, 8), metal);
  pot.position.set(-0.85, 0.16, -0.35); pot.castShadow = pot.receiveShadow = false; g.add(pot);
  const leaf = new S.THREE.Mesh(new S.THREE.SphereGeometry(0.22, 8, 6), S.B(s.accent));
  leaf.position.set(-0.85, 0.48, -0.35); g.add(leaf);
  const sign = S.plaque(s.label, s.ink, 1.35, 0.48, g, 0, 1.62, 0.62);
  sign.userData.kind = 'rest-corner';
  g.traverse(o => { if (o.isMesh) o.userData.kind = 'rest-corner'; });
}


S.addGamingRoom = function addGamingRoom(parent, f) {
  const g = new S.THREE.Group(); g.position.set(8.35, 0, -2.35); g.userData.kind = 'gaming-zone'; parent.add(g);
  const shell = S.M(0x0c0e14, { metalness: 0.72, roughness: 0.32 });
  S.prop(2.4, 0.08, 0.9, shell, 0, 0.78, -0.55, g);
  S.prop(0.08, 0.74, 0.8, shell, -1.1, 0.4, -0.55, g);
  S.prop(0.08, 0.74, 0.8, shell, 1.1, 0.4, -0.55, g);
  S.prop(2.2, 0.05, 0.06, S.B(0xff2a6d), 0, 0.84, -0.12, g);
  S.prop(2.2, 0.04, 0.05, S.B(0x00f0ff), 0, 0.72, -0.95, g);
  [-0.55, 0.55].forEach(x => {
    // Counter is 2.4 m local (~0.87 m world). 0.32 m 16:9 panels sit on it.
    const gy = 0.82 + 0.08 + (0.32 * 9 / 16) / 2;
    S.addScreenPanel(g, x, gy, -0.9, 'game', 0.32, { mat: shell, bezel: 0.018, stand: 0.08 });
  });
  S.prop(0.55, 0.04, 0.22, S.M(0x222), 0, 0.84, -0.35, g);
  const pad = new S.THREE.Mesh(new S.THREE.BoxGeometry(0.28, 0.04, 0.16), S.B(0x202028));
  pad.position.set(0.35, 0.86, -0.2); g.add(pad);
  S.prop(0.45, 0.7, 0.4, shell, 1.15, 0.4, -0.7, g);
  S.prop(0.38, 0.06, 0.04, S.B(0xff2a6d), 1.15, 0.62, -0.48, g);
  S.prop(0.38, 0.04, 0.04, S.B(0x00f0ff), 1.15, 0.28, -0.48, g);
  for (const sx of [-0.5, 0.5]) {
    S.prop(0.08, 0.30, 0.08, S.M(0x141820), sx, 0.53, 0.42, g);
    S.prop(0.46, 0.1, 0.46, S.M(0x141820), sx, 0.73, 0.42, g);
    S.prop(0.4, 0.5, 0.08, S.M(0x141820), sx, 0.94, 0.64, g);
  }
  S.plaque('GAME\nLOUNGE', '#ff4d8d', 1.5, 0.55, g, 0, 1.9, -1.02);
  g.traverse(o => { if (o.isMesh) { o.userData.kind = 'gaming-zone'; o.userData.floor = f; } });
}


S.buildLiftCabin = function buildLiftCabin() {
  const cabin = new S.THREE.Group();
  S.tower.add(cabin);
  cabin.position.set(S.LIFT_X, S.liftY(6), S.LIFT_Z);
  const frame = S.M(0x161a24, { metalness: 0.78, roughness: 0.28 });
  S.prop(1.85, 0.08, 1.35, frame, 0, 0.04, 0, cabin);
  S.prop(1.85, 0.08, 1.35, S.B(0xfcee0a), 0, 2.28, 0, cabin);
  S.prop(0.08, 2.15, 1.2, frame, -0.9, 1.15, 0, cabin);
  S.prop(0.08, 2.15, 1.2, frame, 0.9, 1.15, 0, cabin);
  S.prop(1.7, 2.15, 0.06, frame, 0, 1.15, 0.62, cabin);
  S.prop(0.08, 2.15, 0.08, S.B(0xfcee0a), -0.95, 1.15, -0.62, cabin);
  S.prop(0.08, 2.15, 0.08, S.B(0x00f0ff), 0.95, 1.15, -0.62, cabin);
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  const tex = new S.THREE.CanvasTexture(c); tex.colorSpace = S.THREE.SRGBColorSpace;
  const sign = new S.THREE.Mesh(new S.THREE.PlaneGeometry(0.7, 0.35), new S.THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
  sign.position.set(0, 1.85, -0.7); cabin.add(sign);
  const H = S.TOPLV * S.FH + 1.4;
  const rail = S.M(0x12151c, { metalness: 0.8, roughness: 0.32 });
  for (const [dx, dz] of [[-1.05, -0.72], [1.05, -0.72], [-1.05, 0.72], [1.05, 0.72]]) {
    S.prop(0.08, H, 0.08, rail, S.LIFT_X + dx, H / 2 - 0.2, S.LIFT_Z + dz, S.tower);
  }
  S.prop(0.04, H, 0.04, S.B(0x6a5a28), S.LIFT_X - 1.12, H / 2 - 0.2, S.LIFT_Z + 0.78, S.tower);
  S.prop(0.04, H, 0.04, S.B(0x1a4a55), S.LIFT_X + 1.12, H / 2 - 0.2, S.LIFT_Z + 0.78, S.tower);
  for (let lv = 1; lv <= S.TOPLV; lv++) {
    S.prop(1.9, 0.05, 0.08, S.B(lv === S.TOPLV ? 0xc8a84a : 0x2a6a78), S.LIFT_X, S.liftY(lv) + 2.32, S.LIFT_Z + 0.7, S.tower);
  }
  S.lift.cabin = cabin;
  S.lift.label = { ctx, tex, shown: 0 };
  S.setCabinFloor(6);
}


S.setCabinFloor = function setCabinFloor(n) {
  const lab = S.lift.label; if (!lab || lab.shown === n) return;
  lab.shown = n;
  const ctx = lab.ctx;
  ctx.clearRect(0, 0, 256, 128);
  ctx.fillStyle = 'rgba(8,8,12,0.8)'; ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#FCEE0A'; ctx.lineWidth = 8; ctx.strokeRect(8, 8, 240, 112);
  ctx.fillStyle = '#FCEE0A'; ctx.font = '800 72px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(n + 'F', 128, 68);
  lab.tex.needsUpdate = true;
}


S.makeAndrew = function makeAndrew(floor) {
  const g = S.makeOfficePerson('andrew');
  const { torso, head } = g.userData;
  [torso, head].forEach(m => { m.userData.floor = floor; S.pickables.push(m); });
  S.labels.push({ obj: g.userData.labelAt, text: 'Andrew 行政總監', floor });
  g.position.set(-4, 0, 0.9); g.rotation.y = Math.PI;
  return g;
}


S.markRoom = function markRoom(root) {
  root.traverse(o => { if (o.isMesh) o.layers.enable(S.LAYER_ROOM); });
}

export function initOfficeBase() {


// ---- tower ----
S.tower = new S.THREE.Group();
 S.scene.add(S.tower);

// Yellow mark on the plan is a NE–SW rectangle. The working floors rotate with it.
S.tower.rotation.y = ((S.TOWER_ROT != null) ? S.TOWER_ROT : 138) * Math.PI / 180;
S.tower.position.set(S.TOWER_X || 0, 0, S.TOWER_Z || 0);

S.FW = 22, S.FD = 14, S.FH = 4.2;

S.glass = new S.THREE.MeshPhysicalMaterial({ color: 0x24506e, transparent: true, opacity: 0.34, roughness: 0.16, metalness: 0.74, clearcoat: 1.0, clearcoatRoughness: 0.12, side: S.THREE.DoubleSide, depthWrite: true, envMapIntensity: 1.0 });

S.glassTint = new S.THREE.MeshPhysicalMaterial({ color: 0x0a2030, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.6, clearcoat: 0.8, side: S.THREE.FrontSide, depthWrite: false });

S.panelMat = new S.THREE.MeshStandardMaterial({ color: 0x0c121c, metalness: 0.7, roughness: 0.35 });

S.backWall = new S.THREE.MeshStandardMaterial({ color: 0x2a3648, metalness: 0.22, roughness: 0.74 });

S.frameMat = S.M(0x1a2030, { metalness: 0.85, roughness: 0.25 });

S.floorMat = S.M(0x354860, { roughness: 0.58 });
 S.deskMat = S.M(0x3a5068, { metalness: 0.22 });
 S.chairMat = S.M(0x34485e);

S.pickables = [], S.typers = [], S.labels = [];

S.colors = [0xf2b84b, 0x4bb3f2, 0xe25c8a, 0x7bd36a, 0xb48cf2, 0x5fd3c4];

S.execBundle = null;

S.floorGroups = [];
}

export function initFloors() {

S.screenBank = {};

S.screenCursor = 0, S.screenAcc = 0;


S.shellMat = S.glass.clone();

S.shellMat.color.set(0x101820);

S.shellMat.opacity = 0.32;

S.shellMat.roughness = 0.2;
// Outward faces only. The shell is a solid box; DoubleSide drew the inner
// ceiling and walls into a close camera and clipped them into white/pink slabs.
S.shellMat.side = S.THREE.FrontSide;

S.FLOORS.forEach((f, idx) => {
  const h = S.hOf(f);
  const g = new S.THREE.Group(); g.position.y = (f.lv - 1) * S.FH; S.tower.add(g);
  // floor slab + lit edge strip
  S.box(S.FW + 0.4, 0.38, S.FD + 0.4, S.floorMat, 0, 0.19, 0, g);
  // opaque rear wall so interiors read against dark.
  // 3F (hb) gets a windowed back wall in addHbRichInterior instead.
  if (f.id !== 'hb') S.box(S.FW - 0.4, S.FH - 0.5, 0.25, S.backWall, 0, S.FH / 2, -S.FD / 2 + 0.2, g);
  // Dark city glass. The lobby front is a real door, not a solid pane.
  if (f.lv === 1) S.buildLobbyShell(g, f, S.shellMat);
  else {
    const shellMat = f.id === 'hb' ? S.shellMat.clone() : S.shellMat;
    if (f.id === 'hb') { shellMat.opacity = 0.16; shellMat.depthWrite = false; }
    const shell = new S.THREE.Mesh(new S.THREE.BoxGeometry(S.FW, S.FH - 0.35, S.FD), shellMat);
    shell.position.y = S.FH / 2 + 0.15; shell.userData.floor = f; g.add(shell); S.pickables.push(shell);
  }
  S.addCityFacade(g, f);
  // mullions / curtain grid — the centre mullion stops for the lobby door
  for (let i = -3; i <= 3; i++) {
    if (!(f.lv === 1 && i === 0)) S.box(0.12, S.FH - 0.2, 0.12, S.frameMat, i * S.FW / 6.5, S.FH / 2, S.FD / 2 + 0.08, g);
    S.box(0.08, S.FH - 0.2, 0.08, S.frameMat, i * S.FW / 6.5, S.FH / 2, -S.FD / 2 - 0.02, g);
  }
  for (let i = -1; i <= 1; i++) {
    S.box(0.14, S.FH, 0.14, S.frameMat, S.FW / 2 + 0.05, S.FH / 2, i * S.FD / 2, g);
    S.box(0.14, S.FH, 0.14, S.frameMat, -S.FW / 2 - 0.05, S.FH / 2, i * S.FD / 2, g);
  }
  // horizontal ledge
  S.box(S.FW + 0.5, 0.18, S.FD + 0.5, S.frameMat, 0, S.FH, 0, g);
  S.box(S.FW + 0.55, 0.06, 0.35, S.panelMat, 0, S.FH - 0.05, S.FD / 2 + 0.2, g);
  const sc = new S.THREE.Color(S.HCOL[h] || '#aab2c8');
  const strip = S.box(S.FW + 0.4, 0.1, 0.1, new S.THREE.MeshStandardMaterial({ color: sc, emissive: sc, emissiveIntensity: h === 'vacant' ? 0.15 : 2.4, toneMapped: false }), 0, S.FH - 0.02, S.FD / 2 + 0.22, g);
  // neon floor number plaque on facade
  { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d');
    x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(0, 0, 256, 96);
    const accent = f.id === 'exec' ? '#FCEE0A' : (idx % 2 ? '#00F0FF' : '#FF2A6D');
    x.strokeStyle = accent; x.lineWidth = 4; x.strokeRect(6, 6, 244, 84);
    x.font = '800 48px sans-serif'; x.fillStyle = accent; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = accent; x.shadowBlur = 16; x.fillText(f.lv + 'F', 128, 48);
    const t = new S.THREE.CanvasTexture(c); t.colorSpace = S.THREE.SRGBColorSpace;
    const plaque = new S.THREE.Mesh(new S.THREE.PlaneGeometry(2.4, 0.9), new S.THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }));
    plaque.position.set(3.6, S.FH * 0.62, S.FD / 2 + (f.lv <= 2 ? 1.45 : 0.7)); g.add(plaque);
  }
  const coolCols = [0x00f0ff, 0x39ff14, 0xff2a6d, 0x7fe3ff, 0xfcee0a, 0xff5fa2];
  const cc = f.id === 'exec' ? 0xfcee0a : coolCols[idx % coolCols.length];
  const lampCol = f.id === 'hb' ? 0xf3efe6 : cc;
  const lamp = new S.THREE.MeshStandardMaterial({ color: 0x050810, emissive: lampCol, emissiveIntensity: h === 'vacant' ? 0.05 : (f.id === 'hb' ? 0.4 : 0.55), toneMapped: f.id !== 'hb' });
  for (const lx of [-7, -2.5, 2.5, 7]) S.box(2.8, 0.05, 0.3, lamp, lx, S.FH - 0.12, 0, g);
  // interior warm fill so staff/desks read through glass
  // Neutral practicals. The coloured cove above stays the night accent;
  // a magenta point light here was washing dark jackets pink.
  const roomI = (f.id === 'hb' ? 2.4 : f.id === 'exec' ? 7.5 : 6.5) * (h === 'vacant' ? 0.05 : 1);
  const pl = new S.THREE.PointLight(0xf4f0e8, roomI, 14, 2); pl.position.set(0, 2.05, 0.4); pl.layers.set(S.LAYER_ROOM); g.add(pl);
  const fill = new S.THREE.PointLight(0xfff4e4, (f.id === 'exec' ? 5.5 : 4.2) * (h === 'vacant' ? 0.05 : 1), 12, 2); fill.position.set(0, 1.45, -1.6); fill.layers.set(S.LAYER_ROOM); g.add(fill);
  // ceiling cove light strip readable through glass.
  // 3F's strip is tone-mapped: unmapped magenta bloomed into a band in close shots.
  const coveMat = f.id === 'hb'
    ? new S.THREE.MeshStandardMaterial({ color: cc, emissive: cc, emissiveIntensity: h === 'vacant' ? 0.15 : 1.05, roughness: 0.5 })
    : S.E(cc, h === 'vacant' ? 0.2 : 1.6);
  S.box(S.FW - 2, 0.06, 0.2, coveMat, 0, S.FH - 0.25, -S.FD / 2 + 1.2, g);
  if (f.id === 'exec') { const gl = new S.THREE.PointLight(0xffe6b0, 6, 12, 1.6); gl.position.set(-4, 2.2, -1); gl.layers.set(S.LAYER_ROOM); g.add(gl); }
  // 3F 訂車部 only (ported from PR #12). The shared floor lights above sit on
  // the room layer, which the street camera never renders, so Hailey read
  // almost black. These stay on the camera layer with a short range that dies
  // inside this storey. PR #12 used 8 point lights; this keeps the same look
  // with 5 (warm key per desk, one cool fill, cyan and magenta rims) so the
  // camera-layer light budget from PR #13 only grows from 26 to 31.
  if (f.id === 'hb') {
    const bookLight = (color, intensity, dist, x, y, z) => {
      const L = new S.THREE.PointLight(color, intensity, dist, 2);
      L.position.set(x, y, z);
      g.add(L);
    };
    // Warm key in front of each desk. The range is widened a little to also
    // cover the aisle, replacing PR #12's separate aisle key.
    bookLight(0xfff1e0, 11, 4.2, -5.4, 1.65, -1.7);
    bookLight(0xfff1e0, 11, 4.2, 5.4, 1.65, -1.7);
    // Neutral fill from the aisle. A cool fill plus the old magenta rim
    // turned a dark jacket pink and blew the floor out to pale blue.
    bookLight(0xf6f3ec, 5, 5.2, 0, 1.7, 1.2);
    // Short practicals at the window line. Cyan stays a hair edge, not a wash.
    bookLight(0xc8f4ff, 2.2, 1.45, -6.6, 1.75, 0.35);
    bookLight(0xffe8d4, 2.2, 1.45, 6.6, 1.75, 0.35);
    // Hall fill so furniture reads from the street and the 3F camera.
    // Range still dies inside this storey.
    bookLight(0xf7f4ee, 6, 8, 0, 2.1, 0.15);
  }

  const c = S.colors[idx % S.colors.length];
  if (f.id === 'hall') {
    S.box(14, 0.15, 3, S.M(0x3a2a1a, { roughness: 0.4 }), 0, 1.05, 0, g);
    // Lighter than the floor slab so the twelve seats read on the plan.
    const meetChair = S.M(0x8eafc8);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = -5.5 + i * 2.2; S.box(0.9, 0.12, 0.9, meetChair, x, 0.55, s * 2.2, g); }
    // 2.4 × 1.35 m world, 16:9. The old 6 × 2.2 local plane was almost square after the footprint scale.
    { const sc = S.footScale(); const my = 2.15; S.addScreenPanel(g, 0, my, -S.FD / 2 + 0.55, 'meet', 2.4, { bezel: 0.06, depth: 0.04 });
      S.glow(S.GLOW.cyan, 0, my, -S.FD / 2 + 0.7, 2.9 * sc.invX, 1.7, 0.35, g); }
    // reception desk
    S.box(4, 1.1, 1.2, S.deskMat, 0, 0.55, 3.5, g);
    S.box(3.5, 0.08, 0.9, S.E(0x00f0ff, 1.2), 0, 1.15, 3.5, g);
    // Four desks on the open floor between the back meeting chairs and the
    // screen. Footprint scale is sx=8/22, sz=8/14, so local metres are not
    // the floor metres. In floor metres the back chairs end at z=-1.51 and
    // the screen plane is at z=-3.69 (the back wall is z=-4).
    // A desk centred at local z=-5.34 sits at floor z=-3.05. The desktop
    // (local depth 1.35) spans floor z [-3.44, -2.66], 0.24 m clear of the
    // screen. The seated body reaches about floor z=-2.03, leaving a 0.52 m
    // walk to the meeting chairs. Centres at local x = ±7.4 and ±2.5 land
    // at floor x = ±2.69 and ±0.91: outer edges at |x|=3.16 (0.81 m inside
    // the side wall) and 0.84 m aisles between desks.
    const crew = f.people || [];
    const spots = [-7.4, -2.5, 2.5, 7.4];
    const neons = [0x7fe3ff, 0xfcee0a, 0xff5fa2, 0x39ff14];
    crew.forEach((name, i) => {
      if (i >= spots.length) return;
      S.workstation(g, spots[i], -5.34, S.colors[i % S.colors.length], name, f, neons[i]);
    });
    // Street camera does not draw the room-layer lights. Three short lights
    // stay on the camera layer and die inside this storey. Two warm keys
    // sit in the walkway in front of the desks; the cool one faces the
    // sitters from the screen side.
    const hallLight = (color, intensity, dist, x, y, z) => {
      const L = new S.THREE.PointLight(color, intensity, dist, 2);
      L.position.set(x, y, z);
      g.add(L);
    };
    hallLight(0xfff1e2, 22, 8, -5.0, 2.15, -4.05);
    hallLight(0xfff1e2, 22, 8, 5.0, 2.15, -4.05);
    hallLight(0xe7f2ff, 16, 8, 0, 2.35, -6.05);
  } else if (f.id === 'hb') {
    const ppl = f.people || [];
    const named = (n) => ppl.find(p => {
      const s = String(p);
      return s === n || s.startsWith(n + ' ') || s.startsWith(n + '（') || s.startsWith(n + '・');
    });
    const sorted = ['Hailey', 'Holly', 'Hazel', 'Hailey2', 'Hannah'].map(named).filter(Boolean);
    ppl.forEach(p => { if (!sorted.includes(p)) sorted.push(p); });
    const xs = [-7.2, -3.6, 0, 3.6, 7.2];
    const neons = [0x00f0ff, 0xff5fa2, 0xf0a0c0, 0xc9a227, 0x7dffc3];
    sorted.forEach((name, i) => {
      if (i >= xs.length) return;
      S.workstation(g, xs[i], -1.45, S.colors[i % S.colors.length], name, f, neons[i]);
    });
  } else if (f.id === 'exec') {
    const gold = 0xc8a84a;
    S.box(4.2, 0.15, 2, S.M(gold, { metalness: 0.55, roughness: 0.35 }), -4, 1.05, -1, g);
    S.box(4, 0.9, 1.8, S.M(0x8a6a28, { metalness: 0.4 }), -4, 0.5, -1, g);
    // Executive display, 16:9 in world metres, on the gold desk (local 1.6×0.9 was portrait after scale).
    S.addScreenPanel(g, -4, 1.42, -1.55, 'ceo', 0.72, { bezel: 0.028, stand: 0.12 });
    S.workstation(g, 4, -1.2, 0xff2a6d, (S.FLOORS.find(x => x.id === 'exec')?.people[1] || 'Mandy').replace(/（.*）/, '') + ' 秘書', f, 0xfcee0a, 0.74, {
      deskShift: 0.34, deskY: 1.12, personZ: 1.16, seatZ: 1.39, backZ: 1.66, seatD: 0.42, seatW: 0.62, backW: 0.50, backH: 0.36, backD: 0.06, backY: 0.84,
    });
    strip.material.color.set(0xfcee0a); strip.material.emissive.set(0xfcee0a); strip.material.emissiveIntensity = 3;
  } else if ((f.people || []).length >= 3) {
    const ppl = f.people;
    S.workstation(g, -6, -1.2, c, ppl[0], f, 0x39ff14);
    S.workstation(g, 0, -1.2, S.colors[(idx + 1) % 6], ppl[1], f, 0x00f0ff);
    S.workstation(g, 6, -1.2, S.colors[(idx + 2) % 6], ppl[2], f, 0xff2a6d);
  } else if ((f.people || []).length === 2) {
    const ppl = f.people;
    const hollyIdx = ppl.findIndex(n => /Holly/i.test(n));
    const aIdx = hollyIdx === 0 ? 1 : 0, bIdx = hollyIdx >= 0 ? hollyIdx : 1;
    S.workstation(g, -4.5, -1.2, c, ppl[aIdx], f, 0x00f0ff);
    S.workstation(g, 4.5, -1.2, 0x7a8aa8, (hollyIdx >= 0 ? ppl[bIdx] + ' 準備中' : ppl[bIdx]), f, 0x7a8aa8);
    S.box(0.5, 1.6, 0.5, S.E(0xfcee0a, 1.2), 0, 0.9, 2.5, g);
  } else if (!S.isVac(f)) {
    const who = (f.people && f.people[0]) || f.name;
    if (/Penny/i.test(who)) {
      // Her sit drops the hips to about 0.50 m above the soles. The cushion
      // top has to meet that, with the backrest behind the shoulders.
      S.workstation(g, -2, -1.5, c, who, f, 0x00f0ff, 0.98, {
        deskShift: 0.28, deskY: 1.20, personZ: 1.16, seatZ: 1.08, backZ: 1.33,
        seatD: 0.42, seatW: 0.60, backW: 0.50, backH: 0.32, backD: 0.06, backY: 0.74,
      });
    } else {
      S.workstation(g, -2, -1.5, c, who, f);
    }
    S.workstation(g, 4.5, -1.5, c, null, f);
  }
  // v29 interior finish pass: low-profile architectural details along the rear wall
  // and ceiling. Keep clear of workstation footprints and the central circulation aisle.
  if (!S.isVac(f) && !['hall', 'hb'].includes(f.id)) {
    const trim = S.M(0x26394a, { metalness: 0.62, roughness: 0.38 });
    const cabinet = S.M(0x111b28, { metalness: 0.38, roughness: 0.52 });
    const inset = S.M(0x1b2b3a, { metalness: 0.25, roughness: 0.62 });
    const warm = S.E(0xffd69a, 0.72);
    const accent = f.id === 'exec' ? 0xfcee0a : (idx % 2 ? 0x00f0ff : 0xff2a6d);
    // Rear-wall credenza with framed cabinet fronts and a continuous task-light strip.
    S.box(13.2, 0.92, 0.58, cabinet, 0, 0.62, -6.02, g);
    S.box(13.35, 0.07, 0.66, trim, 0, 1.12, -6.02, g);
    for (let cx = -5.2; cx <= 5.21; cx += 2.6) {
      S.box(0.045, 0.68, 0.025, trim, cx, 0.64, -5.71, g);
      S.box(1.05, 0.52, 0.035, inset, cx + 0.62, 0.64, -5.69, g);
    }
    S.box(11.8, 0.035, 0.035, warm, 0, 1.17, -5.68, g);
    // Slim acoustic ceiling baffles, deliberately non-emissive to avoid bloom.
    for (let bx = -6; bx <= 6.01; bx += 2.4) {
      S.box(0.10, 0.08, 3.0, trim, bx, S.FH - 0.42, -1.45, g);
    }
    // Side-wall planters and a small framed information/display panel.
    for (const side of [-1, 1]) {
      S.box(0.82, 0.48, 0.72, cabinet, side * 9.55, 0.43, 3.35, g);
      S.box(0.74, 0.045, 0.64, trim, side * 9.55, 0.69, 3.35, g);
      const pot = S.box(0.34, 0.42, 0.34, S.M(0x17252a, { roughness: 0.8 }), side * 9.55, 0.92, 3.35, g);
      const leafMat = S.M(0x286b54, { roughness: 0.88 });
      for (let k = 0; k < 3; k++) {
        const leaf = new S.THREE.Mesh(new S.THREE.ConeGeometry(0.16, 0.68, 5), leafMat);
        leaf.position.set(side * 9.55 + (k - 1) * 0.16, 1.38 + (k % 2) * 0.08, 3.35 + (k % 2) * 0.12);
        leaf.rotation.z = (k - 1) * 0.28; g.add(leaf);
      }
    }
    // Department identity strip over the rear storage wall.
    S.box(3.0, 0.06, 0.035, S.E(accent, 0.9), 0, 1.48, -5.68, g);
  }
  S.floorGroups.push({ g, f });
});

S.tower.traverse(o => { if (o.isMesh) o.layers.enable(S.LAYER_ROOM); });


// Decorative penthouse life. Unlit trims only — no extra point lights.
S.basicMat = new Map();

S.LIFT_X = -8.15, S.LIFT_Z = S.FD / 2 + 1.45;

S.lift = { doors: [], cabin: null, target: 6, open: 0, openTarget: 0, wantOpen: false, hold: false, idleT: 0, lv: 6, destQueue: [] };

S.restCount = 0;

S.REST_STYLE = {
  hall:   { cloth: 0x1c2433, accent: 0x7fe3ff, label: '會議休息', ink: '#7fe3ff' },
  penny:  { cloth: 0x172028, accent: 0x4bb3f2, label: '監察休息', ink: '#4bb3f2' },
  hb:     { cloth: 0x241820, accent: 0xff2a6d, label: '訂車休息', ink: '#ff5fa2' },
  auto:   { cloth: 0x121c18, accent: 0x39ff14, label: '自動化休息', ink: '#39ff14' },
  crypto: { cloth: 0x101810, accent: 0x39ff14, label: '交易休息', ink: '#7dff6a' },
  exec:   { cloth: 0x2c2416, accent: 0xfcee0a, label: '總監休息', ink: '#FCEE0A' },
};

for (const { g, f } of S.floorGroups) {
  S.addFloorLanding(g, f);
  S.addRestCorner(g, f);
  if (f.id === 'exec') { S.addGamingRoom(g, f); S.execBundle = { g, f }; }
  if (f.id === 'hb') addHbRichInterior(g, f);
}

S.buildLiftCabin();

S.andrewAgent = null;

if (S.execBundle) {
  const rig = S.makeAndrew(S.execBundle.f);
  S.execBundle.g.add(rig);
  S.prop(0.55, 0.1, 0.5, S.M(0x141820), -4, 0.5, 0.85, S.execBundle.g);
  S.prop(0.48, 0.5, 0.08, S.M(0x141820), -4, 0.75, 1.08, S.execBundle.g);
  S.andrewAgent = S.registerAgent('andrew', S.execBundle.f, S.execBundle.g, rig, -4, 0.9, Math.PI);
}

for (const { g } of S.floorGroups) S.markRoom(g);

if (S.lift.cabin) S.markRoom(S.lift.cabin);
}

S.addTowerEntranceUpgrade = function addTowerEntranceUpgrade() {
  const sc = S.footScale();
  const group = new S.THREE.Group();
  group.name = 'tower-entry-architecture-v32';
  S.tower.add(group);
  const steel = S.M(0x17222d, { metalness: 0.78, roughness: 0.32 });
  const dark = S.M(0x0c121b, { metalness: 0.64, roughness: 0.28 });
  const gold = S.E(0xf2d18a, 1.7);
  const cyan = S.E(0x39f3ff, 1.25);
  const magenta = S.E(0xff2a6d, 1.05);
  const worldBox = (w, h, d, mat, x, y, z) => S.box(
    w / sc.sx, h, d / sc.sz, mat, x / sc.sx, y, z / sc.sz, group
  );
  const front = S.FD * sc.sz / 2 + 0.11;

  // Slim full-height fins give the compact tower a stronger curtain-wall rhythm.
  for (const side of [-1, 1]) {
    for (const z of [-S.FD * sc.sz * 0.29, 0, S.FD * sc.sz * 0.29]) {
      worldBox(0.12, S.ROOF - 0.12, 0.16, steel,
        side * (S.FW * sc.sx / 2 + 0.08), S.ROOF / 2, z);
    }
    worldBox(0.055, S.ROOF - 0.3, 0.045, side < 0 ? magenta : cyan,
      side * (S.FW * sc.sx / 2 + 0.155), S.ROOF / 2, 0);
  }

  // A clearly legible entrance portal and a slim glazed canopy, kept close to the facade.
  for (const side of [-1, 1]) {
    worldBox(0.12, 3.12, 0.13, steel, side * 1.52, 1.62, front);
    worldBox(0.035, 2.88, 0.045, side < 0 ? magenta : cyan, side * 1.52, 1.62, front + 0.08);
    worldBox(0.12, 2.7, 0.12, dark, side * 1.78, 1.42, front + 0.82);
  }
  worldBox(3.3, 0.13, 0.12, steel, 0, 3.18, front);
  worldBox(4.15, 0.17, 1.0, dark, 0, 3.48, front + 0.42);
  worldBox(3.72, 0.045, 0.78, S.M(0x274b5b, { metalness: 0.68, roughness: 0.18 }), 0, 3.59, front + 0.42);
  worldBox(4.02, 0.045, 0.055, gold, 0, 3.38, front + 0.87);
  worldBox(3.0, 0.035, 0.06, cyan, 0, 3.31, front + 0.86);

  // Facade plaque: a real texture rather than another blank glowing rectangle.
  const plaqueCanvas = document.createElement('canvas');
  plaqueCanvas.width = 768; plaqueCanvas.height = 192;
  const ctx = plaqueCanvas.getContext('2d');
  ctx.fillStyle = '#08131e'; ctx.fillRect(0, 0, 768, 192);
  ctx.strokeStyle = '#39f3ff'; ctx.lineWidth = 7; ctx.strokeRect(6, 6, 756, 180);
  ctx.fillStyle = '#f2d18a'; ctx.font = '800 78px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('AI OFFICE', 384, 88);
  ctx.fillStyle = '#9dd9e6'; ctx.font = '600 24px sans-serif';
  ctx.fillText('CITY HEADQUARTERS', 384, 151);
  const plaqueTex = new S.THREE.CanvasTexture(plaqueCanvas);
  plaqueTex.colorSpace = S.THREE.SRGBColorSpace;
  plaqueTex.anisotropy = 4;
  const plaque = new S.THREE.Mesh(
    new S.THREE.PlaneGeometry(3.15 / sc.sx, 0.78),
    new S.THREE.MeshBasicMaterial({ map: plaqueTex, transparent: true, toneMapped: false })
  );
  plaque.position.set(0, 4.02, front + 0.12);
  group.add(plaque);
  plaque.castShadow = false;
  plaque.receiveShadow = false;

  // Two fine bands mark the tower's floor plates without overpowering the glass.
  const band = S.M(0x1c2d39, { metalness: 0.74, roughness: 0.3 });
  for (let floor = 1; floor < S.TOPLV; floor++) {
    const y = floor * S.FH;
    worldBox(S.FW * sc.sx - 0.35, 0.055, 0.07, band, 0, y, front - 0.015);
  }
};

export function initCrown() {


// Corner neon, brighter than the surrounding blocks so the tower stays the landmark.
S.neonH = S.TOPLV * S.FH + 9.2;

S.podX = S.FW / 2 + 1.2, S.podZ = S.FD / 2 + 1.2;

for (const [x, z, col] of [[-S.podX, S.podZ, 0xff2a6d], [S.podX, -S.podZ, 0xff2a6d], [S.podX, S.podZ, 0x39f3ff], [-S.podX, -S.podZ, 0x39f3ff]])
  S.box(0.34, S.neonH, 0.34, S.E(col, 4.8), x, S.neonH / 2, z);


S.ROOF = S.TOPLV * S.FH;

S.box(S.FW + 2.2, 0.7, S.FD + 2.2, S.M(0x141820, { metalness: 0.5, roughness: 0.48 }), 0, S.ROOF + 0.35, 0);

// Landing deck on the open front roof. Long axis is X, matching the car's nose.
S.PAD_Z = 3.8;

S.box(10.5, 0.16, 6.2, S.M(0x1a1c24, { metalness: 0.45, roughness: 0.55 }), 0, S.ROOF + 0.78, S.PAD_Z);

S.box(10.2, 0.04, 0.08, S.E(0xfcee0a, 1.6), 0, S.ROOF + 0.88, S.PAD_Z + 2.95);

S.box(10.2, 0.04, 0.08, S.E(0xfcee0a, 1.6), 0, S.ROOF + 0.88, S.PAD_Z - 2.95);

S.box(0.08, 0.04, 5.8, S.E(0x00f0ff, 1.4), 5.15, S.ROOF + 0.88, S.PAD_Z);

S.box(0.08, 0.04, 5.8, S.E(0x00f0ff, 1.4), -5.15, S.ROOF + 0.88, S.PAD_Z);

{ const hc = document.createElement('canvas'); hc.width = hc.height = 256; const hx = hc.getContext('2d');
  hx.strokeStyle = '#FCEE0A'; hx.lineWidth = 10; hx.beginPath(); hx.arc(128, 128, 100, 0, Math.PI * 2); hx.stroke();
  hx.font = '800 120px sans-serif'; hx.fillStyle = '#FCEE0A'; hx.textAlign = 'center'; hx.textBaseline = 'middle'; hx.fillText('H', 128, 138);
  const ht = new S.THREE.CanvasTexture(hc); ht.colorSpace = S.THREE.SRGBColorSpace;
  const hm = new S.THREE.Mesh(new S.THREE.PlaneGeometry(4.6, 4.6), new S.THREE.MeshBasicMaterial({ map: ht, transparent: true, toneMapped: false }));
  hm.rotation.x = -Math.PI / 2; hm.position.set(0, S.ROOF + 0.88, S.PAD_Z); S.scene.add(hm); }

// Penthouse sits on the back half so the street side of the roof stays a landing deck.
S.pent = S.box(S.FW - 4, 3.2, 7.2, S.M(0x10141c, { metalness: 0.45, roughness: 0.5 }), 0, S.ROOF + 2.4, -4.4);

for (let i = -2; i <= 2; i++) S.box(0.42, 0.22, 0.08, S.E(0xe7f7ff, 3.2), i * 1.6, S.ROOF + 3.3, -0.7);

S.box(0.16, 3.0, 0.16, S.E(0xff2a6d, 4.4), -(S.FW - 4) / 2, S.ROOF + 2.4, -4.4);

S.box(0.16, 3.0, 0.16, S.E(0x39f3ff, 4.4), (S.FW - 4) / 2, S.ROOF + 2.4, -4.4);


// Hex H as a roof hologram. No backing board. One additive shader plane,
// a short glitch every few seconds, and a faint beam from a roof emitter.
{
  const crownH = 34;
  const shaft = S.box(8.4, crownH, 5.4, S.M(0x12161c, { metalness: 0.62, roughness: 0.32 }), 0, S.ROOF + crownH / 2, 0, S.tower);
  shaft.userData.planHide = true;
  [-1, 1].forEach(s => {
    S.box(0.14, crownH - 2, 0.14, S.E(0xff2a6d, 2.6), s * 4.3, S.ROOF + crownH / 2, s * 2.75, S.tower);
    S.box(0.14, crownH - 2, 0.14, S.E(0x39f3ff, 2.2), s * -4.3, S.ROOF + crownH / 2, s * 2.75, S.tower);
  });
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const hPx = 512 / 8.4;
  const to = (x, y) => [256 + x * hPx, 256 - y * hPx];
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const hex = (r, thick, color) => {
    g.strokeStyle = color;
    g.lineWidth = thick * hPx;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 3;
      const p = to(Math.cos(a) * r, Math.sin(a) * r);
      if (i === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]);
    }
    g.closePath();
    g.stroke();
  };
  hex(3.15, 0.18, '#7ef6ff');
  hex(2.55, 0.14, '#d8fbff');
  g.strokeStyle = '#ff4d8d';
  g.lineWidth = 0.5 * hPx;
  g.beginPath();
  let a = to(-0.72, 1.28), b = to(-0.72, -1.28);
  g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
  a = to(0.72, 1.28); b = to(0.72, -1.28);
  g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
  g.stroke();
  g.save();
  g.translate(256, 256);
  g.rotate(0.12);
  g.beginPath();
  g.moveTo(-0.9 * hPx, 0.04 * hPx);
  g.lineTo(0.9 * hPx, -0.04 * hPx);
  g.stroke();
  g.restore();
  const tex = new S.THREE.CanvasTexture(c);
  tex.colorSpace = S.THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new S.THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: S.THREE.AdditiveBlending,
    side: S.THREE.DoubleSide,
    toneMapped: false,
    uniforms: { uMap: { value: tex }, uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'uniform sampler2D uMap; uniform float uTime; varying vec2 vUv;',
      'float hash(float n){ return fract(sin(n) * 43758.5453); }',
      'void main(){',
      '  float period = 3.8;',
      '  float cycle = floor(uTime / period);',
      '  float local = fract(uTime / period);',
      '  float burst = step(0.22, hash(cycle)) * smoothstep(0.10, 0.16, local) * (1.0 - smoothstep(0.30, 0.40, local));',
      '  float band = floor(vUv.y * 24.0);',
      '  float br = hash(band * 13.7 + cycle * 9.2);',
      '  float shift = burst * step(0.74, br) * (br - 0.5) * 0.14;',
      '  vec2 uv = vUv + vec2(shift, 0.0);',
      '  float split = burst * (0.006 + step(0.74, br) * 0.012);',
      '  vec4 sR = texture2D(uMap, uv + vec2(split, 0.0));',
      '  vec4 sG = texture2D(uMap, uv);',
      '  vec4 sB = texture2D(uMap, uv - vec2(split, 0.0));',
      '  vec3 col = vec3(sR.r, sG.g, sB.b);',
      '  float a = max(sG.a, max(sR.a, sB.a));',
      '  if (a < 0.04) discard;',
      '  float scan = 0.74 + 0.26 * sin(vUv.y * 170.0 + uTime * 5.0);',
      '  float flick = 0.94 + 0.06 * sin(uTime * 8.0);',
      '  flick *= 1.0 - burst * 0.34 * step(0.62, hash(floor(uTime * 26.0) + cycle));',
      '  gl_FragColor = vec4(col * scan * flick * 1.25, a * flick);',
      '}',
    ].join('\n'),
  });
  const mesh = new S.THREE.Mesh(new S.THREE.PlaneGeometry(8.4, 8.4), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.userData.planHide = true;
  S.scene.add(mesh);
  const anchor = new S.THREE.Object3D();
  anchor.position.set(0, S.ROOF + crownH + 7.2, 0);
  S.tower.add(anchor);
  const emitter = S.box(0.7, 0.32, 0.7, S.E(0xff4d8d, 2.4), -6.2, S.ROOF + 0.5, -4.8, S.tower);
  emitter.userData.planHide = true;
  const beamMat = new S.THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: S.THREE.AdditiveBlending,
    side: S.THREE.DoubleSide,
    toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vUv; void main(){ float a = pow(1.0 - vUv.y, 1.2) * 0.42; gl_FragColor = vec4(1.0, 0.42, 0.72, a); }',
  });
  const beam = new S.THREE.Mesh(new S.THREE.CylinderGeometry(0.28, 1.35, 1, 12, 1, true), beamMat);
  const from = new S.THREE.Vector3(-6.2, S.ROOF + 0.7, -4.8);
  const beamEnd = anchor.position.clone();
  const dir = new S.THREE.Vector3().subVectors(beamEnd, from);
  const len = dir.length();
  beam.scale.set(1, len, 1);
  beam.position.copy(from).add(beamEnd).multiplyScalar(0.5);
  beam.quaternion.setFromUnitVectors(new S.THREE.Vector3(0, 1, 0), dir.clone().normalize());
  beam.userData.planHide = true;
  S.tower.add(beam);
  const glow = new S.THREE.PointLight(0xff4d8d, 18, 28, 1.6);
  glow.position.copy(beamEnd);
  S.tower.add(glow);
  window.__holoLogo = { mesh, mat, anchor };
  window.__signY = beamEnd.y;
}
S.addTowerEntranceUpgrade();
}



S.applyTowerFootprintScale = function applyTowerFootprintScale() {
  if (!S.tower) return;
  const builtW = S.FW || 22, builtD = S.FD || 14;
  const fw = S.TOWER_FW || builtW, fd = S.TOWER_FD || builtD;
  const sx = fw / builtW, sz = fd / builtD;
  S.tower.position.set(S.TOWER_X || 0, 0, S.TOWER_Z || 0);
  S.tower.rotation.y = ((S.TOWER_ROT != null) ? S.TOWER_ROT : 138) * Math.PI / 180;
  S.tower.scale.set(sx, 1, sz);
  const invX = sx ? 1 / sx : 1, invZ = sz ? 1 / sz : 1;
  const unscale = (rig) => { if (rig && rig.scale) rig.scale.set(invX, 1, invZ); };
  const underTower = (o) => { let n = o; while (n) { if (n === S.tower) return true; n = n.parent; } return false; };
  if (S.cast) {
    S.cast.forEach(a => { if (a.rig && underTower(a.rig)) unscale(a.rig); });
  }
  // Rigs are the groups that carry head/torso userData.
  S.tower.traverse(o => {
    if (o && o.userData && (o.userData.head || o.userData.torso)) unscale(o);
  });
  S.tower.updateMatrixWorld(true);
  if (S.refreshHbInspect) S.refreshHbInspect();
};
