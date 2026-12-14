import { S } from './scope.js';
import { initZoom } from './zoom.js';


const NARROW_WIDTH = 720;
const HUD_BOTTOM = 56;
let projected;

function placeLabel(label, x, y, anchor) {
  const style = label.el.style;
  if (style.display === 'none') style.display = '';
  if (label.screenX === x && label.screenY === y && label.anchor === anchor) return;
  label.screenX = x;
  label.screenY = y;
  label.anchor = anchor;
  style.transform = `translate(${x}px,${y}px) translate(${anchor})`;
}

function hideLabel(label) {
  if (label.el.style.display !== 'none') label.el.style.display = 'none';
}

function projectLabel(label, width, height) {
  projected.project(S.camera);
  const x = (projected.x * 0.5 + 0.5) * width;
  const y = (-projected.y * 0.5 + 0.5) * height;
  if (projected.z > 1 || x < 0 || x > width || y < HUD_BOTTOM || y > height - 30) {
    hideLabel(label);
  } else {
    placeLabel(label, x, y, '-50%,-100%');
  }
}

export function updateLabels() {
  const width = innerWidth, height = innerHeight;
  const zoomFloor = S.camFlyHold ? S.zoomFloor : null;
  for (const label of S.labels) {
    if (zoomFloor && label.floor && label.floor !== zoomFloor) {
      hideLabel(label);
      continue;
    }
    label.obj.getWorldPosition(projected);
    projectLabel(label, width, height);
  }

  // Stack floor tags down from the HUD, pinned to the right on narrow screens.
  const narrow = width < NARROW_WIDTH;
  for (const tag of S.floorTags) {
    const level = tag.f.lv;
    projected.set(S.FW / 2 + 2, (level - 1) * S.FH + S.FH / 2, 0);
    S.tower.localToWorld(projected).project(S.camera);
    if (projected.z > 1) {
      hideLabel(tag);
      continue;
    }
    const minY = (narrow ? 96 : HUD_BOTTOM) + (S.TOPLV - level) * (narrow ? 30 : 34);
    const y = Math.min(height - 50, Math.max(minY, (-projected.y * 0.5 + 0.5) * height));
    const x = narrow ? width - 8 : Math.min((projected.x * 0.5 + 0.5) * width + 12, width - 280);
    placeLabel(tag, x, y, narrow ? '-100%,-50%' : '0,-50%');
  }

  const hideSites = S.camFlyHold && S.controls.minDistance < 14;
  for (const label of S.siteTags) {
    if (hideSites) {
      hideLabel(label);
      continue;
    }
    label.getPos(projected);
    projectLabel(label, width, height);
  }
}

S.openPanel = function openPanel(f) {
  const rows = f.tasks.length ? f.tasks.map(t => `<li><span class="t">${t[0]}</span><span class="d">${t[1]}</span><span class="s ${t[2] === '完成' ? 'ok' : t[2] === '等緊' ? 'wait' : 'go'}">${t[2]}</span></li>`).join('')
    : `<li class="empty">${f.id === 'hall' ? '會議廳暫時冇會議進行中。' : S.isVac(f) ? '空置樓層。' : '閒置。'}</li>`;
  const agents = (S.labels || []).filter(l => l.floor === f);
  const who = agents.length
    ? `<div class="who"><h3>員工</h3>${agents.map(l => `<button type="button" class="who-name" data-zoom-agent="${S.esc(l.text)}">${S.esc(l.text)}</button>`).join('')}</div>`
    : '';
  S.panel.innerHTML = `<button class="x" type="button" aria-label="關閉">✕</button>
  <div class="lv">${f.lv}F</div><h2>${S.isVac(f) ? '空置' : `${f.dept}・${f.name}`}</h2><p class="role">${f.role}</p>
  ${who}
  <div class="cards">${f.health ? `<div class="kv"><b>狀態</b><span>${S.dot(f)}${f.healthLabel || ''}</span></div>` : ''}${f.usage ? `<div class="kv"><b>本週用量</b><span>${f.usage}</span></div>` : ''}${f.seen ? `<div class="kv"><b>上次活動</b><span>${f.seen}</span></div>` : ''}${f.last ? `<div class="kv"><b>最後工作</b><span>${f.last}</span></div>` : ''}</div>
  ${f.stats ? `<div class="kv warn"><b>今日數字</b><span>${f.stats}</span></div>` : ''}
  <h3>工作報告</h3><ul>${rows}</ul>`;
  const closeBtn = S.panel.querySelector('.x');
  if (closeBtn) closeBtn.addEventListener('click', ev => {
    ev.preventDefault();
    ev.stopPropagation();
    if (S.camFlyHold || S.camFlySaved) S.flyBack();
    else S.panel.classList.remove('open');
  });
  S.panel.querySelectorAll('.who-name').forEach(btn => {
    btn.addEventListener('click', ev => {
      ev.preventDefault();
      ev.stopPropagation();
      const lab = S.findAgentLabel && S.findAgentLabel(btn.getAttribute('data-zoom-agent'));
      if (lab) S.frameAgent(lab);
    });
  });
  S.panel.classList.add('open'); S.focusY = (f.lv - 1) * S.FH + S.FH / 2;
  S.hbInspect = f.id === 'hb';
  S.ceoInspect = f.id === 'exec' && !S.userTook && !(S.camFlyHold);
  S.floorTags.forEach(x => x.el.classList.toggle('sel', x.f === f));
}

export function initHud() {


// ---- HUD / labels ----
S.labelWrap = document.getElementById('labels');

projected = new S.THREE.Vector3();
S.labels.forEach(l => {
  const d = document.createElement('div');
  d.className = 'tag';
  d.textContent = l.tag || l.text;
  S.labelWrap.appendChild(d);
  l.el = d;
});

S.floorTags = S.FLOORS.map(f => {
  const d = document.createElement('div'); d.className = `ftag h-${S.hOf(f)}`;
  d.innerHTML = S.isVac(f) ? `<b>${f.lv}F</b><span class="dp">空置</span>${S.dot(f)}`
    : `<b>${f.lv}F</b><span class="dp">${S.esc(f.dept)}</span>${f.health ? `${S.dot(f)}<span class="hl">${S.esc(f.healthLabel || '')}</span>${f.usage ? `<span class="u">${S.esc(S.useTxt(f.usage))}</span>` : ''}` : ''}`;
  S.labelWrap.appendChild(d);
  return { f, el: d };
});


S.wxIcon = (() => {
  const sun = `<circle cx="11" cy="10" r="5" fill="#ffc94d"/>`;
  const cl = (S.WEATHER.cloud || 0) >= 30 ? `<path d="M6 19h13a4 4 0 0 0-1-7.9A5 5 0 0 0 8.4 12 3.5 3.5 0 0 0 6 19z" fill="#e8ecff"/>` : '';
  return `<svg viewBox="0 0 26 26" width="26" height="26">${sun}${cl}</svg>`;
})();

S.todayHtml = '';

if (S.TODAY) {
  const pct = Math.min(1, S.TODAY.booked / S.TODAY.target), C = 2 * Math.PI * 15;
  S.todayHtml = `<div class="today"><svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="15" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="4"/><circle class="arc" cx="20" cy="20" r="15" fill="none" stroke="#FCEE0A" stroke-width="4" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" style="--to:${C * (1 - pct)}" transform="rotate(-90 20 20)"/></svg><div><small>今日訂車</small><b>${S.TODAY.booked} / ${S.TODAY.target}</b><small>仲差 ${S.TODAY.target - S.TODAY.booked}・截至 ${String(S.TODAY.asOf).slice(11)}</small></div></div>`;
}

document.getElementById('top').innerHTML = `<div class="wx">${S.wxIcon}<div><b>倫敦 ${S.WEATHER.temp}°C</b><span>${S.esc(S.WEATHER.desc)}</span></div></div>${S.USAGE ? `<div class="use"><small>Grok Bot ${S.esc(S.USAGE.plan)}</small><b>用量 ${S.esc(S.USAGE.used)}</b></div>` : ''}${S.todayHtml}`;

S.btns = document.getElementById('btns');
 // left list removed — right ftags only
if (S.btns) S.btns.innerHTML = '';

S.panel = document.getElementById('panel');
S.syncHint = function syncHint() {
  const hint = document.getElementById('hint');
  if (!hint) return;
  const coarse = matchMedia('(pointer: coarse)').matches || innerWidth < NARROW_WIDTH;
  hint.textContent = coarse
    ? '單指旋轉・雙指縮放・撳名可放大・返回 可返去'
    : '拖曳旋轉・滾輪縮放・撳名可放大・Esc / 返回 可返去';
};
S.syncHint();

S.focusY = null;

window.openPanel = S.openPanel;

S.ray = new S.THREE.Raycaster(), S.mouse = new S.THREE.Vector2();

S.renderer.domElement.addEventListener('pointerdown', e => S.down = [e.clientX, e.clientY]);

S.renderer.domElement.addEventListener('pointerup', e => {
  if (!S.down || Math.hypot(e.clientX - S.down[0], e.clientY - S.down[1]) > 5) return;
  S.mouse.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1);
  S.ray.setFromCamera(S.mouse, S.camera);
  const hit = S.ray.intersectObjects(S.pickables, false)[0];
  if (hit) {
    S._zoomSuppressBack = true;
    setTimeout(() => { S._zoomSuppressBack = false; }, 400);
    const floor = hit.object.userData.floor;
    if (floor && S.frameFloor) S.frameFloor(floor);
    else if (floor) S.openPanel(floor);
  }
});

addEventListener('resize', () => {
  S.camera.aspect = innerWidth / innerHeight; S.camera.updateProjectionMatrix();
  S.applyQuality();
  if (S.syncHint) S.syncHint();
});

initZoom();
}
