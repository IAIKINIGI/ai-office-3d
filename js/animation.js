import { S } from './scope.js';

export function updateScene(t, dt) {
  if (window.__streetGirls) S.updateStreetGirls(dt);
  updateCars(t, dt);
  updatePedestrians(t, dt);
  for (const mixer of S.mixers) mixer.update(dt);
  S.syncProof(dt);
  updateStreetProps(t, dt);
  updateAircraft(t, dt);
  updateHolograms(t);
  if (S.rain) fall(S.rain, 50 * dt);
  if (window.__rainLines) fall(window.__rainLines, 65 * dt);
  updateGlitchHolos(t);
}

const routePoint = {},
  lookAhead = {};
function updateCars(t, dt) {
  S.cars.forEach((c) => {
    if (c.route) {
      c.u = (c.u + dt * c.routeSpeed) % 1;
      const p = S.pointOnLoop(c.route, c.u, routePoint);
      const n = S.pointOnLoop(c.route, c.u + 0.012, lookAhead);
      const bob =
        c.hoverHeight != null
          ? Math.sin(t * 2.2 + c.u * 6) * 0.045
          : c.fly
            ? Math.sin(t * 1.3 + c.u * 8) * 0.35
            : 0;
      const y = (c.hoverHeight != null ? c.hoverHeight : p.y) + bob;
      c.g.position.set(p.x, y, p.z);
      const dx = n.x - p.x,
        dz = n.z - p.z;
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
}

function updatePedestrians(t, dt) {
  S.pedestrians.forEach((p) => {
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
      u.legL.rotation.x = swing * 0.75;
      u.legR.rotation.x = -swing * 0.75;
      u.armL.rotation.x = -swing * 0.55;
      if (u.mode !== 'phone') u.armR.rotation.x = swing * 0.55;
      p.g.position.y = Math.abs(swing) * 0.045;
    } else if (p.mode === 'stand') {
      u.head.rotation.y = Math.sin(t * 0.6 + p.ph) * 0.35;
      u.armL.rotation.x = -0.25 + Math.sin(t * 1.2 + p.ph) * 0.1;
    }
  });
}

function updateStreetProps(t, dt) {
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
    for (let j = 1; j < a.array.length; j += 3) {
      a.array[j] += 0.8 * dt;
      if (a.array[j] > 1.2) a.array[j] = 0;
    }
    a.needsUpdate = true;
  }

  S.monoCar.position.x += 11 * dt;
  if (S.monoCar.position.x > 48) S.monoCar.position.x = -48;
  if (window.__DIAG_LIGHT && !window.__diagOn) {
    const diag = new S.THREE.DirectionalLight(0xffffff, 3.4);
    diag.position.set(1.2, 3.2, 4);
    S.scene.add(diag);
    S.scene.add(new S.THREE.AmbientLight(0xffffff, 0.7));
    window.__diagOn = true;
  }
}

function updateAircraft(t, dt) {
  if (window.__roofFlyer) {
    const f = window.__roofFlyer;
    const cycleSeconds = 26;
    const u = window.__flyerU != null ? window.__flyerU : (t % cycleSeconds) / cycleSeconds;
    const pad = S.ROOF_PAD;
    const hover = pad.y + 16;
    let x = pad.x,
      y = hover,
      z = pad.z,
      yaw = 0;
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
    } else if (u < 0.7) {
      x = pad.x;
      y = pad.y;
      z = pad.z;
      yaw = 0;
    } else {
      const k = (u - 0.7) / 0.3;
      const e = k * k;
      x = pad.x + 48 * e;
      y = pad.y + (hover + 8 - pad.y) * e;
      z = pad.z - 6 * e;
      yaw = -0.3 * k;
    }
    f.position.set(x, y, z);
    f.rotation.y = yaw;
    f.rotation.z = y > pad.y + 1 ? Math.sin(t * 1.4) * 0.04 : 0;
  }
  S.avs.forEach((a) => {
    a.g.position.x += a.speed * dt * (a.side || 1);
    if (a.side && a.side < 0) {
      if (a.g.position.x > -30) a.g.position.x = -55;
      if (a.g.position.x < -55) a.g.position.x = -30;
    } else {
      if (a.g.position.x > 55) a.g.position.x = 30;
      if (a.g.position.x < 30) a.g.position.x = 55;
    }
    if (Math.abs(a.g.position.x) < 22) a.g.position.x = (a.side || 1) < 0 ? -36 : 40;
    a.g.position.y = a.y + Math.sin(t * 1.2 + a.ph) * 0.4;
  });
}

function updateHolograms(t) {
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
  S.neonFlickers.forEach((p, i) => {
    if (!p.userData.ready) return;
    p.material.opacity = 0.94 + Math.sin(t * 1.5 + i) * 0.05;
  });
}

function fall(particles, distance) {
  const position = particles.geometry.attributes.position;
  const xyz = position.array;
  for (let i = 1; i < xyz.length; i += 3) {
    xyz[i] -= distance;
    if (xyz[i] < 0) xyz[i] = 95;
  }
  position.needsUpdate = true;
}

function updateGlitchHolos(t) {
  S.glitchHolos.forEach((h, i) => {
    const flick = 0.28 + 0.35 * Math.abs(Math.sin(t * (4.5 + i) + h.ph));
    h.mats.forEach((m, mi) => {
      if (m && m.opacity != null) m.opacity = flick * (mi === 0 ? 1 : 0.7 + 0.3 * Math.sin(t * 9 + mi));
    });
    h.g.rotation.y = Math.sin(t * 0.7 + h.ph) * 0.08;
  });
}
