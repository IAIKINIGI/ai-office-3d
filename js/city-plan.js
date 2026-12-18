import { S } from './scope.js';

const W = 2048;

function collectMeshes(highwayOnly) {
  // Same 1.6 m mesh-AABB cutoff as the clean plan Andrew reviews, so short
  // sheds that live inside combined city meshes are included, but low ground
  // decks that are invisible on the plan are not.
  const minH = 1.6;
  const buildings = [];
  const takeMesh = (o) => {
    if (!o.isMesh || !o.geometry) return;
    const box = new S.THREE.Box3().setFromObject(o);
    if (box.max.y - box.min.y < minH) return;
    buildings.push(o);
  };
  for (const root of [window.__city, S.oldSiteFill]) {
    if (!root) continue;
    root.updateMatrixWorld(true);
    root.traverse(takeMesh);
  }
  const roads = [];
  S.scene.traverse(o => { if (o.isMesh && o.userData.planRoad) roads.push(o); });
  const inHighway = (m) => {
    let n = m;
    while (n) { if (n === window.__hwGroup) return true; n = n.parent; }
    return false;
  };
  const shownRoads = highwayOnly ? roads.filter(inHighway) : roads;
  return { buildings, roads, shownRoads };
}

function planFrame(buildings, roads, fixed) {
  let world, half, cx, cz, x0, x1, z0, z1;
  if (fixed) {
    // Same 210 m orthographic frame as docs/city-plan.md
    world = 210;
    half = world / 2;
    x0 = -100.76154028251767;
    z0 = -87.36261804588139;
    x1 = x0 + world;
    z1 = z0 + world;
    cx = x0 + half;
    cz = z0 + half;
  } else {
    const bounds = new S.THREE.Box3();
    buildings.forEach(m => bounds.expandByObject(m));
    bounds.expandByPoint(new S.THREE.Vector3(-S.FW / 2, 0, -S.FD / 2));
    bounds.expandByPoint(new S.THREE.Vector3(S.FW / 2, 30, S.FD / 2));
    roads.forEach(m => bounds.expandByObject(m));
    const spanNeed = Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z) + 24;
    world = Math.ceil(spanNeed / 10) * 10;
    half = world / 2;
    cx = (bounds.min.x + bounds.max.x) / 2;
    cz = (bounds.min.z + bounds.max.z) / 2;
    x0 = cx - half; x1 = cx + half;
    z0 = cz - half; z1 = cz + half;
  }
  return { world, half, cx, cz, x0, x1, z0, z1 };
}

// Only overlays and flat materials belong to this pass. Never dispose a
// building's geometry or a material borrowed from the live scene.
function drawPlan({ world, half, cx, cz }, buildings, roads, highwayOnly, occupancy) {
  const { THREE, renderer, scene } = S;
  const savedVis = new Map();
  const savedMat = new Map();
  const overlays = [];
  const materials = new Map();
  const previousTarget = renderer.getRenderTarget();
  const { fog, background } = scene;
  const target = new THREE.WebGLRenderTarget(W, W);

  function flat(color, Type = THREE.MeshBasicMaterial) {
    const key = `${Type.name}:${color}`;
    if (!materials.has(key)) materials.set(key, new Type({ color }));
    return materials.get(key);
  }

  function highlight(mesh, color) {
    if (!savedMat.has(mesh)) savedMat.set(mesh, mesh.material);
    mesh.material = flat(color);
    for (let node = mesh; node; node = node.parent) node.visible = true;
  }

  function overlay(geometry, color) {
    const mesh = new THREE.Mesh(geometry, flat(color));
    overlays.push(mesh);
    scene.add(mesh);
    return mesh;
  }

  function outline(mesh, color, angle) {
    const edges = new THREE.EdgesGeometry(mesh.geometry, angle);
    const line = new THREE.LineSegments(edges, flat(color, THREE.LineBasicMaterial));
    overlays.push(line);
    mesh.add(line);
  }

  try {
    scene.traverse(o => {
      savedVis.set(o, o.visible);
      o.visible = false;
    });
    scene.visible = true;
    scene.fog = null;
    scene.background = new THREE.Color(0xffffff);
    const ground = overlay(new THREE.PlaneGeometry(world + 40, world + 40), 0xffffff);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(cx, -0.4, cz);
    for (const building of buildings) {
      highlight(building, 0x8d939c);
      outline(building, 0x2a2e33, 28);
    }
    if (!occupancy) {
      const office = overlay(new THREE.BoxGeometry(S.TOWER_FW || S.FW, 1.2, S.TOWER_FD || S.FD), 0xff2ad0);
      office.position.set(S.TOWER_X || 0, 0.2, S.TOWER_Z || 0);
      office.rotation.y = (S.TOWER_ROT ?? 138) * Math.PI / 180;
      outline(office, 0x7a1060);
    }
    if (!occupancy || window.__atom) {
      const atom = overlay(new THREE.BoxGeometry(6.6, 1.2, 6.6), occupancy ? 0x8d939c : 0xd4a017);
      atom.position.set(42.4, 0.2, -37.2);
      if (!occupancy) outline(atom, 0x7a5a08);
    }
    const colors = { walk: 0xb7c0c8, mark: 0xf7f4ea, road: 0x4e5966 };
    for (const road of roads) {
      highlight(road, highwayOnly ? 0xff7a18 : (colors[road.userData.planRoad] ?? colors.road));
    }

    const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 800);
    cam.position.set(cx, 240, cz);
    cam.up.set(0, 0, -1);
    cam.lookAt(cx, 0, cz);
    // The offscreen target has its own viewport; leave the live canvas alone.
    renderer.setRenderTarget(target);
    renderer.render(scene, cam);
    const buf = new Uint8Array(W * W * 4);
    renderer.readRenderTargetPixels(target, 0, 0, W, W, buf);
    return buf;
  } finally {
    renderer.setRenderTarget(previousTarget);
    scene.fog = fog;
    scene.background = background;
    for (const [node, visible] of savedVis) node.visible = visible;
    for (const [mesh, material] of savedMat) mesh.material = material;
    for (const overlay of overlays) {
      overlay.removeFromParent();
      overlay.geometry.dispose();
    }
    for (const material of materials.values()) material.dispose();
    target.dispose();
  }
}

export function renderCityPlan(withRoads, highwayOnly, opts) {
  const occupancy = !!opts?.occupancy;
  const { buildings, roads, shownRoads } = collectMeshes(highwayOnly);
  const frame = planFrame(buildings, roads, opts?.fixed !== false);
  const buf = drawPlan(frame, buildings, withRoads || highwayOnly ? shownRoads : [], highwayOnly, occupancy);
  const { world, cx, cz, x0, x1, z0, z1 } = frame;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = W;
  const g = canvas.getContext('2d');
  const img = g.createImageData(W, W);
  for (let y = 0; y < W; y++) {
    const src = (W - 1 - y) * W * 4;
    img.data.set(buf.subarray(src, src + W * 4), y * W * 4);
  }
  g.putImageData(img, 0, 0);
  const metadata = {
    width: W, height: W, x0, x1, z0, z1, cx, cz, world,
    metersPerPixel: world / W,
    north: '-Z is up',
  };
  if (occupancy) {
    const occ = new Uint8Array(W * W);
    let nOcc = 0;
    const data = img.data;
    for (let i = 0, p = 0; i < W * W; i++, p += 4) {
      // Anything not near-white is a building, shed, road, rail, or highway.
      if (data[p] < 230 || data[p + 1] < 230 || data[p + 2] < 230) {
        occ[i] = 1; nOcc++;
      }
    }
    return {
      png: canvas.toDataURL('image/png'),
      occupancy: occ,
      occupied: nOcc,
      ...metadata,
    };
  }
  annotatePlan(g, frame);
  return { png: canvas.toDataURL('image/png'), ...metadata };
}

function annotatePlan(g, { world, x0, x1, z0, z1 }) {
  const mpp = world / W;
  g.strokeStyle = 'rgba(20,24,28,0.22)';
  g.lineWidth = 1;
  g.fillStyle = '#1a1e22';
  g.font = '22px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let x = Math.ceil(x0 / 10) * 10; x <= x1; x += 10) {
    const px = (x - x0) / world * W;
    g.beginPath(); g.moveTo(px, 0); g.lineTo(px, W); g.stroke();
    if (x % 20 === 0) g.fillText(String(x), px, 28);
  }
  g.textAlign = 'left';
  for (let z = Math.ceil(z0 / 10) * 10; z <= z1; z += 10) {
    const py = (z - z0) / world * W;
    g.beginPath(); g.moveTo(0, py); g.lineTo(W, py); g.stroke();
    if (z % 20 === 0) g.fillText(String(z), 8, py - 12);
  }
  const barM = 50;
  const barPx = barM / mpp;
  const bx = 48, by = W - 56;
  g.strokeStyle = '#111';
  g.lineWidth = 4;
  g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + barPx, by); g.stroke();
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(bx, by - 8); g.lineTo(bx, by + 8); g.moveTo(bx + barPx, by - 8); g.lineTo(bx + barPx, by + 8); g.stroke();
  g.font = '24px sans-serif';
  g.textAlign = 'center';
  g.fillText('50 m', bx + barPx / 2, by - 18);
  const nx = W - 90, ny = 100;
  g.strokeStyle = '#111';
  g.fillStyle = '#111';
  g.lineWidth = 4;
  g.beginPath(); g.moveTo(nx, ny + 50); g.lineTo(nx, ny - 36); g.stroke();
  g.beginPath(); g.moveTo(nx, ny - 48); g.lineTo(nx - 14, ny - 20); g.lineTo(nx + 14, ny - 20); g.closePath(); g.fill();
  g.font = '28px sans-serif';
  g.textAlign = 'center';
  g.fillText('N', nx, ny - 70);
  const label = (wx, wz, text, color, dx, dy) => {
    const px = (wx - x0) / world * W + (dx || 0);
    const py = (wz - z0) / world * W + (dy || 0);
    g.fillStyle = color;
    g.font = '28px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, px, py);
  };
  label(S.TOWER_X || 0, S.TOWER_Z || 0, 'H TOWER', '#c01880', 0, 52);
  label(42.4, -37.2, 'ATOM', '#8a6a10', 0, -22);
}
