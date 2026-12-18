import { S } from './scope.js';
import { initZoom } from './zoom.js';


S.openPanel = function openPanel(f, opts) {
  const rows = f.tasks.length ? f.tasks.map(t => {
    const status = t[2] === '完成' ? '已完成' : t[2] === '等緊' ? '待處理' : (t[2] || '進行中');
    const statusClass = t[2] === '完成' ? 'ok' : t[2] === '等緊' ? 'wait' : 'go';
    return `<li><span class="t">${S.esc(t[0])}</span><span class="d">${S.esc(t[1])}</span><span class="s ${statusClass}">${S.esc(status)}</span></li>`;
  }).join('')
    : `<li class="empty">${f.id === 'hall' ? '暫時沒有會議安排。' : S.isVac(f) ? '此樓層尚未分配部門。' : '暫時沒有新的工作紀錄。'}</li>`;
  const agents = (S.labels || []).filter(l => l.floor === f);
  const who = agents.length
    ? `<div class="who"><h3>部門團隊</h3>${agents.map(l => `<button type="button" class="who-name" data-zoom-agent="${S.esc(l.text)}">${S.esc(l.text)}</button>`).join('')}</div>`
    : '';
  S.panel.innerHTML = `<button class="x" type="button" aria-label="關閉樓層資料" title="關閉">×</button>
  <div class="panel-kicker">樓層資料 <span>FLOOR PROFILE</span></div>
  <div class="panel-heading"><div class="lv">${f.lv}F</div><div class="panel-heading-copy"><h2 id="floor-panel-title">${S.isVac(f) ? '尚未分配' : `${S.esc(f.dept)} · ${S.esc(f.name)}`}</h2><p class="role">${S.esc(f.role || '')}</p></div></div>
  ${who}
  <div class="panel-section-title"><span>部門概況</span><small>AT A GLANCE</small></div>
  <div class="cards">${f.health ? `<div class="kv"><b>運作狀態</b><span>${S.dot(f)}${S.esc(f.healthLabel || '')}</span></div>` : ''}${f.usage ? `<div class="kv"><b>本週用量</b><span>${S.esc(f.usage)}</span></div>` : ''}${f.seen ? `<div class="kv"><b>最近更新</b><span>${S.esc(f.seen)}</span></div>` : ''}${f.last ? `<div class="kv"><b>最近任務</b><span>${S.esc(f.last)}</span></div>` : ''}</div>
  ${f.stats ? `<div class="kv warn"><b>今日摘要</b><span>${S.esc(f.stats)}</span></div>` : ''}
  <div class="panel-section-title"><span>工作紀錄</span><small>RECENT ACTIVITY</small></div><ul>${rows}</ul>`;
  const closeBtn = S.panel.querySelector('.x');
  if (closeBtn) closeBtn.addEventListener('click', ev => {
    ev.preventDefault();
    ev.stopPropagation();
    if (S.camFlyHold || S.camFlySaved) S.flyBack();
    else { S.panel.classList.remove('open'); S.panel.setAttribute('aria-hidden', 'true'); }
  });
  S.panel.querySelectorAll('.who-name').forEach(btn => {
    btn.addEventListener('click', ev => {
      ev.preventDefault();
      ev.stopPropagation();
      const lab = S.findAgentLabel && S.findAgentLabel(btn.getAttribute('data-zoom-agent'));
      if (lab) S.frameAgent(lab);
    });
  });
  S.panel.setAttribute('aria-label', `${f.lv} 樓樓層資料`);
  S.panel.setAttribute('aria-labelledby', 'floor-panel-title');
  S.panel.setAttribute('aria-hidden', 'false');
  S.panel.classList.add('open'); S.focusY = (f.lv - 1) * S.FH + S.FH / 2;
  S.hbInspect = f.id === 'hb';
  S.ceoInspect = f.id === 'exec' && !S.userTook && !(S.camFlyHold);
  S.floorTags.forEach(x => x.el.classList.toggle('sel', x.f === f));
}

export function initHud() {


// ---- HUD / labels ----
S.labelWrap = document.getElementById('labels');

S.labels.forEach(l => { const d = document.createElement('div'); d.className = 'tag'; d.textContent = l.tag || l.text; d.onclick = () => S.openPanel(l.floor); S.labelWrap.appendChild(d); l.el = d; });

S.floorTags = S.FLOORS.map(f => {
  const d = document.createElement('button'); d.type = 'button'; d.className = `ftag h-${S.hOf(f)}`;
  d.setAttribute('aria-label', `${f.lv} 樓，${S.isVac(f) ? '尚未使用' : `${f.dept} ${f.name}`}。按一下查看樓層資料`);
  d.title = `${f.lv} 樓 · ${S.isVac(f) ? '空置' : `${f.dept} ${f.name}`}`;
  d.innerHTML = S.isVac(f) ? `<b>${f.lv}F</b><span class="dp">未分配</span>${S.dot(f)}`
    : `<b>${f.lv}F</b><span class="dp">${S.esc(f.dept)}</span>${f.health ? `${S.dot(f)}<span class="hl">${S.esc(f.healthLabel || '')}</span>${f.usage ? `<span class="u">${S.esc(S.useTxt(f.usage))}</span>` : ''}` : ''}`;
  d.onclick = () => S.openPanel(f); S.labelWrap.appendChild(d); return { f, el: d };
});


S.wxIcon = (() => {
  const sun = `<circle cx="11" cy="10" r="5" fill="#ffc94d"/>`;
  const cl = (S.WEATHER.cloud || 0) >= 30 ? `<path d="M6 19h13a4 4 0 0 0-1-7.9A5 5 0 0 0 8.4 12 3.5 3.5 0 0 0 6 19z" fill="#e8ecff"/>` : '';
  return `<svg viewBox="0 0 26 26" width="26" height="26" aria-hidden="true">${sun}${cl}</svg>`;
})();

S.todayHtml = '';

if (S.TODAY) {
  const pct = Math.min(1, S.TODAY.booked / S.TODAY.target), C = 2 * Math.PI * 15;
  S.todayHtml = `<div class="today" aria-label="今日預約進度"><svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="15" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="4"/><circle class="arc" cx="20" cy="20" r="15" fill="none" stroke="#FCEE0A" stroke-width="4" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" style="--to:${C * (1 - pct)}" transform="rotate(-90 20 20)"/></svg><div><small>今日預約進度</small><b>${S.TODAY.booked} / ${S.TODAY.target}</b><small>${S.TODAY.booked >= S.TODAY.target ? '已達今日目標' : `尚差 ${S.TODAY.target - S.TODAY.booked}`} · 更新於 ${String(S.TODAY.asOf).slice(11)}</small></div></div>`;
}

document.getElementById('top').innerHTML = `<div class="wx" aria-label="倫敦天氣">${S.wxIcon}<div><b>倫敦 ${S.WEATHER.temp}°C</b><span>${S.esc(S.WEATHER.desc)}</span></div></div>${S.USAGE ? `<div class="use" aria-label="Grok Bot 每週用量"><small>Grok Bot · ${S.esc(S.USAGE.plan)}</small><b>本週用量 ${S.esc(S.USAGE.used)}</b></div>` : ''}${S.todayHtml}`;

S.btns = document.getElementById('btns');
 // left list removed — right ftags only
if (S.btns) S.btns.innerHTML = '';

S.panel = document.getElementById('panel');

// Compact, bilingual-independent interaction guide. It explains only controls that exist.
const helpButton = document.getElementById('help-button');
if (helpButton) {
  const overlay = document.createElement('div');
  overlay.className = 'help-overlay';
  overlay.id = 'help-dialog';
  overlay.hidden = true;
  overlay.innerHTML = `
    <section class="help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-title">
      <header>
        <div><h2 id="help-title">操作指南</h2><p>幾個簡單操作，帶你探索整座 AI Office。</p></div>
        <button class="help-close" type="button" aria-label="關閉操作指南">×</button>
      </header>
      <div class="help-grid">
        <div class="help-item"><b>旋轉視角</b><span>電腦：按住滑鼠左鍵拖曳。<br>手機：單指拖曳。</span></div>
        <div class="help-item"><b>縮放畫面</b><span>電腦：使用滑鼠滾輪。<br>手機：雙指捏合。</span></div>
        <div class="help-item"><b>查看樓層</b><span>點擊建築物或樓層標籤，查看部門狀態、用量及工作紀錄。</span></div>
        <div class="help-item"><b>查看團隊成員</b><span>在樓層資料中點擊成員名稱，可聚焦查看該角色。</span></div>
        <div class="help-item"><b>日夜與畫質</b><span>使用右上角按鈕切換日夜模式及畫質設定。</span></div>
        <div class="help-item"><b>返回總覽</b><span>按「返回總覽」或鍵盤 Esc，回到原本視角。</span></div>
      </div>
      <div class="help-foot">提示：畫質可選「自動」、「高畫質」或「流暢」。如畫面不順，建議使用「流暢」。</div>
    </section>`;
  document.body.appendChild(overlay);
  const closeHelp = () => {
    overlay.hidden = true;
    helpButton.setAttribute('aria-expanded', 'false');
    helpButton.focus();
  };
  helpButton.addEventListener('click', () => {
    overlay.hidden = false;
    helpButton.setAttribute('aria-expanded', 'true');
    const close = overlay.querySelector('.help-close');
    if (close) close.focus();
  });
  overlay.querySelector('.help-close').addEventListener('click', closeHelp);
  overlay.addEventListener('click', ev => { if (ev.target === overlay) closeHelp(); });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && !overlay.hidden) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      closeHelp();
    }
  }, true);
}
S.syncHint = function syncHint() {
  const hint = document.getElementById('hint');
  if (!hint) return;
  const coarse = matchMedia('(pointer: coarse)').matches || innerWidth < 720;
  hint.textContent = coarse
    ? '單指旋轉 · 雙指縮放 · 點按樓層查看部門'
    : '拖曳旋轉 · 滾輪縮放 · 選擇樓層查看部門 · Esc 返回總覽';
};
S.syncHint();

S.focusY = null;

window.openPanel = S.openPanel;

S.ray = new S.THREE.Raycaster(), S.mouse = new S.THREE.Vector2();
 S.down;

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
