/* 万历十年 · 界面层
 * 渲染是状态的函数：state -> DOM；所有交互回到 Engine.act / Engine.endTurn。
 */
(function () {
  'use strict';
  const DB = window.DB;
  const E = window.Engine;
  const SAVE_KEY = 'wanli10.save.v1';

  const UI = {
    tab: 'map',
    region: null,
    officeFilter: 'all',
    slgFront: 'liaodong',
    modal: null,
    endDismissed: false
  };
  let state = null;
  let atlasMing = null;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const season = () => E.SEASONS[state.season];
  const d = () => E.derive(state);
  const faction = (id) => DB.factions.find(f => f.id === id) || { name: id, color: '#777' };
  const official = (id) => DB.officials.find(o => o.id === id);
  const office = (id) => E.office(id);
  const holder = (id) => E.holder(state, id);
  const hasAP = (n) => state.ap >= (n || 0);

  function boot() {
    let loaded = null;
    try {
      loaded = E.deserialize(localStorage.getItem(SAVE_KEY));
    } catch (e) { loaded = null; }
    state = loaded || E.newGame();
    if (!loaded && !/[?&]nointro=1/.test(location.search)) UI.modal = { type: 'intro' };
    bind();
    renderAll();
  }

  function persist() {
    try { localStorage.setItem(SAVE_KEY, E.serialize(state)); return true; }
    catch (e) { toast('存档失败：浏览器不允许本地存储。', 'warn'); return false; }
  }

  function toast(message, tone) {
    if (!message) return;
    const stack = $('toast');
    while (stack.children.length >= 4) stack.firstElementChild.remove();
    const el = document.createElement('div');
    el.className = 'toast ' + (tone || '');
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 280); }, 3200);
  }

  function renderAll() {
    $('topbar').innerHTML = topbarHTML();
    $('nav').innerHTML = navHTML();
    $('view').innerHTML = viewHTML();
    renderModal();
    document.body.classList.toggle('is-ended', !!state.ended);
  }

  /* ---------- shell ---------- */
  function statChip(label, value, unit, tone) {
    return `<div class="stat-chip ${tone || ''}"><span class="stat-label">${label}</span><span class="stat-value">${value}<small>${unit || ''}</small></span></div>`;
  }

  function topbarHTML() {
    const s = state.stats;
    const silverTone = s.silver < 80 ? 'danger' : s.silver < 200 ? 'warn' : '';
    const minxinTone = s.minxin < 35 ? 'danger' : s.minxin < 50 ? 'warn' : '';
    const borderTone = s.border > 70 ? 'danger' : s.border > 55 ? 'warn' : '';
    return `<header class="topbar">
      <div class="brand">
        <div class="brand-seal">萬</div>
        <div class="brand-text">
          <h1>万历十年</h1>
          <p>帝国治理模拟器 · 试玩版 ${DB.meta.version}</p>
        </div>
      </div>
      <div class="top-stats">
        ${statChip('太仓', Math.round(s.silver), '万两', silverTone)}
        ${statChip('漕粮', Math.round(s.grain), '万石')}
        ${statChip('民心', Math.round(s.minxin), '', minxinTone)}
        ${statChip('皇权', Math.round(s.authority), '')}
        ${statChip('边患', Math.round(s.border), '', borderTone)}
      </div>
      <div class="top-actions">
        
        
        
        <a class="mini-btn" href="#process-section" title="办理任用、举报、巡视和改革事项">事项</a>
        <button class="mini-btn" data-act="save" title="保存到浏览器本地">存档</button>
        <button class="mini-btn" data-act="load" title="读取本地存档">读档</button>
        <button class="mini-btn" data-act="new-game" title="重新开始">重开</button>
        <button class="mini-btn round" data-act="help" title="玩法与史料">?</button>
      </div>
    </header>`;
  }

  const TABS = [
    { id: 'map', label: '疆域', k: '舆' },
    { id: 'court', label: '朝堂', k: '朝' },
    { id: 'offices', label: '官制', k: '官' },
    { id: 'system', label: '机制', k: '制' },
    { id: 'slg', label: '军议', k: '军', badge: 'SLG' }
  ];

  function navHTML() {
    return `<nav class="tabs" aria-label="主导航">
      ${TABS.map(t => `<button class="tab ${UI.tab === t.id ? 'active' : ''}" data-act="tab" data-tab="${t.id}">
        <span class="tab-k">${t.k}</span><span>${t.label}</span>${t.badge ? `<em class="tab-badge">${t.badge}</em>` : ''}
      </button>`).join('')}
      <div class="nav-mini">${d().turnLabel} · 第 ${state.turn} 季 ${state.ended ? '· 已结局' : ''}</div>
    </nav>`;
  }

  function viewHTML() {
    switch (UI.tab) {
      case 'court': return courtView();
      case 'offices': return officesView();
      case 'system': return systemView();
      case 'slg': return slgView();
      default: return mapView();
    }
  }

  /* ---------- map ---------- */
  function regionPath(r) {
    return `<g class="map-region ${UI.region === r.id ? 'selected' : ''} ${riskClass(state.regions[r.id])}" data-act="region" data-region="${r.id}" tabindex="0" role="button" aria-label="${esc(r.name)}，控制 ${Math.round(state.regions[r.id].control)}，民变 ${Math.round(state.regions[r.id].unrest)}">
      <title>${esc(r.name)} · ${esc(r.type)} · ${esc(r.seat)}</title>
      <polygon points="${r.points}"></polygon>
      <text x="${r.label.x}" y="${r.label.y}" class="region-label ${r.labelSize === 'small' ? 'small' : ''}">${esc(r.name)}</text>
      <text x="${r.label.x}" y="${r.label.y + 16}" class="region-sub">${esc(r.type)}</text>
    </g>`;
  }

  function riskClass(r) {
    if (r.unrest >= 42 || r.control < 60) return 'is-tense';
    if (r.control >= 75 && r.unrest <= 30) return 'is-order';
    return 'is-watch';
  }

  function atlasMapSvg(slg) {
    const groups = atlasMing.provinces;
    const selected = UI.region;
    const fronts = slg ? Object.values(state.slg.fronts) : [];
    const paths = [];
    paths.push(`<svg class="map-svg atlas-real-map ${selected ? 'has-selection' : ''}" viewBox="0 0 1000 760" role="img" aria-label="万历十年府级政治地图">`);
    paths.push(`<defs><linearGradient id="seaGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9e2dd"/><stop offset="1" stop-color="#b9cbc5"/></linearGradient></defs>`);
    paths.push(`<rect width="1000" height="760" fill="url(#seaGrad)"/>`);
    paths.push(`<g class="atlas-real-grid"><path d="M80 160 H920 M80 280 H920 M80 400 H920 M80 520 H920 M80 640 H920"/><path d="M180 90 V700 M340 90 V700 M500 90 V700 M660 90 V700 M820 90 V700"/></g>`);
    paths.push(`<g class="atlas-real-bg">${atlasMing.background.map(b => `<path d="${b.path}"/>`).join('')}</g>`);
    paths.push(`<g class="atlas-real-units">`);
    groups.forEach(g => {
      (g.reps || []).forEach(r => {
        const isSel = String(g.id) === String(selected);
        if (r.path) {
          paths.push(`<path class="atlas-unit map-region ${isSel ? 'selected' : ''}" d="${r.path}" fill="${g.color}" data-act="region" data-region="${g.id}" tabindex="0" role="button" aria-label="${esc(r.name)}"><title>${esc(r.name)} · ${esc(g.name)}</title></path>`);
        } else if (r.point) {
          paths.push(`<g class="atlas-unit-point ${isSel ? 'selected' : ''}" data-act="region" data-region="${g.id}" tabindex="0" role="button" aria-label="${esc(r.name)}">
            <circle cx="${r.point[0]}" cy="${r.point[1]}" r="4.5"/><text x="${r.point[0]}" y="${r.point[1] - 7}">${esc(r.name)}</text>
          </g>`);
        }
      });
    });
    paths.push(`</g>`);
    paths.push(`<g class="atlas-group-labels">${groups.map(g => g.label ? `<text class="atlas-group-label ${String(g.id) === String(selected) ? 'selected' : ''}" x="${g.label[0]}" y="${g.label[1]}">${esc(g.name)}</text>` : '').join('')}</g>`);
    if (slg) {
      const groupPos = {};
      groups.forEach(g => { if (g.label) groupPos[g.id] = g.label; });
      const frontGroup = { liaodong: 'liaodong', jizhen: 'beizhili', xuanfu: 'shanxi', yulin: 'shaanxi', ningxia: 'shaanxi', guyuan: 'shaanxi' };
      const offset = { liaodong: [0, 18], jizhen: [18, 10], xuanfu: [0, 12], yulin: [10, -8], ningxia: [-18, 0], guyuan: [-6, 20] };
      const tokens = fronts.map(f => {
        const base = groupPos[frontGroup[f.id]] || [f.x, f.y];
        const off = offset[f.id] || [0, 0];
        return frontToken(Object.assign({}, f, { x: base[0] + off[0], y: base[1] + off[1] }));
      });
      paths.push(`<g class="front-tokens">${tokens.join('')}</g>`);
    }
    paths.push(`<g class="compass" transform="translate(930,678)"><circle r="24" fill="none" stroke="#6d6049" stroke-width=".8" opacity=".5"/><path d="M0 -20 L6 4 L0 -1 L-6 4 Z" fill="#96382c" opacity=".8"/><text y="36" text-anchor="middle" font-size="8" font-family="serif">北</text></g>`);
    paths.push(`</svg>`);
    return paths.join('');
  }

  function mapSvg(slg) {
    if (atlasMing) return atlasMapSvg(slg);
    const fronts = slg ? Object.values(state.slg.fronts) : [];
    return `<svg class="map-svg ${slg ? 'slg-mode' : ''}" viewBox="0 0 1000 760" role="img" aria-label="万历十年两京十三司政治地图">
      <defs>
        <linearGradient id="seaGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#d9e2dd"></stop><stop offset="1" stop-color="#b9cbc5"></stop>
        </linearGradient>
        <linearGradient id="landGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#e2d2ad"></stop><stop offset="1" stop-color="#cdb88f"></stop>
        </linearGradient>
        <pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
          <line x1="0" y1="0" x2="0" y2="9" stroke="#6d6049" stroke-width="0.6" opacity="0.22"></line>
        </pattern>
        <filter id="paperShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="4" stdDeviation="5" flood-color="#5a4a31" flood-opacity="0.18"></feDropShadow>
        </filter>
      </defs>
      <rect width="1000" height="760" fill="url(#seaGrad)"></rect>
      <g class="map-waves" opacity="0.35">
        <path d="M850 620 q30 -14 60 0 t60 0" fill="none" stroke="#6f8f8a" stroke-width="1.2"></path>
        <path d="M830 650 q30 -14 60 0 t60 0" fill="none" stroke="#6f8f8a" stroke-width="1.2"></path>
        <path d="M860 680 q30 -14 60 0 t60 0" fill="none" stroke="#6f8f8a" stroke-width="1.2"></path>
        <path d="M880 240 q30 -14 60 0 t60 0" fill="none" stroke="#6f8f8a" stroke-width="1.2"></path>
      </g>
      <g class="map-grid" opacity="0.35">
        <path d="M280 180 H900 M280 280 H900 M280 380 H900 M280 480 H900 M280 580 H900 M280 680 H900" stroke="#8b9b91" stroke-width="0.6" stroke-dasharray="2 6"></path>
        <path d="M360 120 V720 M480 120 V720 M600 120 V720 M720 120 V720 M840 120 V720" stroke="#8b9b91" stroke-width="0.6" stroke-dasharray="2 6"></path>
      </g>
      <path class="land" d="M300 392 L360 235 L480 205 L505 165 L600 150 L720 140 L752 80 L860 70 L895 110 L885 175 L850 235 L835 300 L858 420 L865 520 L875 620 L850 675 L805 690 L770 730 L700 740 L650 705 L620 680 L605 720 L540 735 L480 710 L470 700 L420 730 L345 700 L300 640 L285 600 L275 450 Z"></path>
      <path class="river yellow" d="M330 300 C400 312 470 345 540 365 S640 372 700 405 S800 470 885 480"></path>
      <path class="river yangtze" d="M315 505 C390 515 450 520 520 535 S650 575 720 555 S800 505 885 510"></path>
      <path class="canal" d="M820 545 C800 515 770 480 755 440 S725 330 710 270 S700 215 690 195"></path>
      <g class="river-labels">
        <text x="525" y="355" transform="rotate(8 525 355)">黄河</text>
        <text x="520" y="548" transform="rotate(10 520 548)">长江</text>
        <text x="752" y="350" transform="rotate(78 752 350)">大运河</text>
      </g>
      <g class="sea-labels">
        <text x="922" y="430">东 海</text>
        <text x="812" y="724">南 海</text>
        <text x="806" y="118">渤 海</text>
      </g>
      <g class="regions">${DB.regions.map(regionPath).join('')}</g>
      <g class="capitals">
        ${DB.regions.filter(r => r.capital).map(r => `<g class="capital" transform="translate(${r.capital.x},${r.capital.y})">
          <rect x="-6" y="-6" width="12" height="12" transform="rotate(45)" fill="#9b3a2e" stroke="#f8eeda" stroke-width="1.5"></rect>
          <text x="0" y="-14">${esc(r.capital.name)}</text>
        </g>`).join('')}
      </g>
      <g class="frontiers">
        ${[['辽东',825,140],['蓟州',742,182],['宣府',632,184],['大同',565,214],['延绥',465,288],['宁夏',410,258],['固原',405,335],['甘肃',355,268],['太原',548,302]].map((x, i) => `<g class="frontier" transform="translate(${x[1]},${x[2]})"><circle r="3.2"></circle><text x="7" y="3">${x[0]}</text></g>`).join('')}
      </g>
      ${slg ? `<g class="front-tokens">${fronts.map(frontToken).join('')}</g>` : ''}
      <g class="compass" transform="translate(930,660)">
        <circle r="28" fill="none" stroke="#6d6049" stroke-width="0.8" opacity="0.5"></circle>
        <path d="M0 -24 L7 4 L0 -2 L-7 4 Z" fill="#9b3a2e" opacity="0.8"></path>
        <text y="42" text-anchor="middle">北</text>
      </g>
      <g class="scale" transform="translate(40,712)">
        <path d="M0 0 H90" stroke="#5b5140" stroke-width="1.4"></path>
        <path d="M0 -4 V4 M45 -4 V4 M90 -4 V4" stroke="#5b5140" stroke-width="1.4"></path>
        <text x="0" y="18">0</text><text x="42" y="18">二百里</text><text x="86" y="18">四百里</text>
      </g>
    </svg>`;
  }

  function frontToken(f) {
    return `<g class="front-token ${UI.slgFront === f.id ? 'selected' : ''}" data-act="slg-front" data-front="${f.id}" tabindex="0" role="button" aria-label="${esc(f.name)}，兵 ${f.troops} 万，敌 ${f.enemy} 万">
      <title>${esc(f.name)} · 主将 ${esc(f.commander)} · 兵 ${f.troops}万 / 敌 ${f.enemy}万</title>
      <circle cx="${f.x}" cy="${f.y}" r="18"></circle>
      <text x="${f.x}" y="${f.y - 1}" class="ft-name">${esc(f.name.replace('镇', ''))}</text>
      <text x="${f.x}" y="${f.y + 10}" class="ft-troops">${f.troops.toFixed(1)}万</text>
    </g>`;
  }

  function mapView() {
    return `<div class="map-layout">
      <section class="map-card">
        <div class="map-head">
          <div>
            <span class="eyebrow">POLITICAL MAP · 万历十年</span>
            <h2>两京十三司 · 疆域总览</h2>
            <p>点击任一政区，查看其控制、民生、武备与地方事务。</p>
          </div>
          <div class="map-tools">
            <button class="btn ghost" data-act="tab" data-tab="slg">九边军议 →</button>
            <button class="btn ghost" data-act="help">图例</button>
          </div>
        </div>
        <div class="map-wrap">
          ${mapSvg(false)}
          <div id="map-tip" class="map-tip" hidden></div>
        </div>
        <div class="map-foot">
          <div class="legend">
            ${atlasMing
              ? '<span><i class="sw order"></i>府级政区</span><span><i class="sw watch"></i>颜色区分省级组</span><span><i class="sw tense"></i>红描边 = 当前选中</span>'
              : '<span><i class="sw order"></i>控制稳固</span><span><i class="sw watch"></i>尚可维持</span><span><i class="sw tense"></i>民变/边警</span><span><i class="sw capital-sw"></i>京师/留都</span>'}
          </div>
          <p class="fine">${atlasMing ? '底图：CHGIS V6 1582 府级面（非商业学术许可）· 16 个省级组 / 244 府 · 仅供教学演示。' : '疆域为示意底图，非精确历史边界；府州县建置据《明史·地理志》。'}</p>
        </div>
      </section>
      <aside class="side">${sideHTML()}</aside>
    </div>`;
  }

  function sideHTML() {
    return UI.region ? regionSide(UI.region) : dashboard();
  }

  function sealHead(kicker, title, sub, sealText) {
    return `<div class="side-head">
      <div class="seal">${sealText || '御'}</div>
      <div class="side-head-text"><span class="eyebrow">${kicker}</span><h2>${title}</h2><p>${sub}</p></div>
    </div>`;
  }

  function dashboard() {
    const dd = d();
    const worst = Object.values(state.regions).sort((a, b) => b.unrest - a.unrest)[0];
    const priorities = [];
    if (state.turn === 1) priorities.push({ t: '元辅病笃', s: '张居正已病重。他的去留，将决定考成法与清丈的命运。', tab: 'court', k: '朝' });
    if (state.stats.silver < 120) priorities.push({ t: '太仓告匮', s: '边饷、宗禄与河工同时催款，户部请开内帑或加征。', tab: 'system', k: '制' });
    if (state.stats.border > 60) priorities.push({ t: '九边有警', s: '蓟辽、宣大塘报频至。军议可调配兵员与粮秣。', tab: 'slg', k: '军' });
    if (worst && worst.unrest > 40) priorities.push({ t: worst.name + '民变风险', s: '饥民聚于州县，巡按与赈济可暂时弭患。', region: worst.id, k: '抚' });
    if (dd.unfilled.length) priorities.push({ t: '官缺未补', s: '有 ' + dd.unfilled.length + ' 个要职空缺，廷推与中旨皆可补人。', tab: 'court', k: '官' });
    if (priorities.length < 3) priorities.push({ t: '续丈田亩', s: '清丈尚未尽毕。继续推行可增税基，但会触动士绅。', tab: 'court', k: '政' });

    return `${sealHead('御前 · 本季', dd.turnLabel, '第 ' + state.turn + ' 季 · 行动点 ' + state.ap + ' / ' + state.maxAp)}
      <div class="ap-strip">
        <div class="ap-dots">${Array.from({ length: state.maxAp }, (_, i) => `<i class="${i < state.ap ? 'on' : ''}"></i>`).join('')}</div>
        <span>${state.ap > 0 ? '尚可处理 ' + state.ap + ' 件政务' : '本季行动已尽，可结束回合'}</span>
      </div>
      <div class="dash-actions">
        <button class="btn primary" data-act="open-policy" ${state.ended ? 'disabled' : ''}>颁布诏令</button>
        <button class="btn" data-act="tab" data-tab="court">召见廷臣</button>
      </div>
      <section class="side-section">
        <h3>本季要务</h3>
        <div class="priority-list">
          ${priorities.slice(0, 3).map(p => `<button class="priority" ${p.region ? `data-act="region" data-region="${p.region}"` : `data-act="tab" data-tab="${p.tab}"`}>
            <span class="priority-k">${p.k}</span><span><strong>${esc(p.t)}</strong><small>${esc(p.s)}</small></span><span class="arrow">→</span>
          </button>`).join('')}
        </div>
      </section>
      <section class="side-section">
        <h3>现行制度</h3>
        <div class="policy-mini-list">
          ${DB.policies.filter(p => state.policies[p.id].level > 0).map(p => `<span class="tag ${p.tone || ''}">${esc(p.name)}${state.policies[p.id].level > 1 ? ' ×' + state.policies[p.id].level : ''}</span>`).join('')}
        </div>
      </section>
      ${state.lastReport ? `<section class="side-section report">
        <h3>上季奏报</h3>
        <div class="report-grid">
          <div><span>太仓</span><b class="${state.lastReport.net >= 0 ? 'good' : 'danger'}">${state.lastReport.net >= 0 ? '+' : ''}${state.lastReport.net}万</b></div>
          <div><span>漕粮</span><b class="${state.lastReport.grainNet >= 0 ? 'good' : 'danger'}">${state.lastReport.grainNet >= 0 ? '+' : ''}${state.lastReport.grainNet}万</b></div>
          <div><span>民心</span><b class="${state.lastReport.changes.minxin >= 0 ? 'good' : 'danger'}">${state.lastReport.changes.minxin >= 0 ? '+' : ''}${state.lastReport.changes.minxin}</b></div>
          <div><span>腐败</span><b class="${state.lastReport.changes.corruption <= 0 ? 'good' : 'danger'}">${state.lastReport.changes.corruption > 0 ? '+' : ''}${state.lastReport.changes.corruption}</b></div>
        </div>
        ${state.lastReport.disaster ? `<p class="disaster">${esc(state.lastReport.disaster)}</p>` : ''}
      </section>` : ''}
      <section class="side-section">
        <h3>起居注</h3>
        <ul class="log-list">${state.log.slice(0, 5).map(l => `<li><span class="log-time">${l.year} ${l.season}</span><p>${esc(l.text)}</p></li>`).join('')}</ul>
      </section>
      <button class="end-turn" data-act="end-turn" ${state.ended ? 'disabled' : ''}>结束本季 <span>→</span></button>
      <p class="fine center">结束回合后，财政、灾异、派系与边患将自动结算。</p>`;
  }

  function meter(label, value, opts) {
    opts = opts || {};
    const v = clamp(Math.round(value), 0, 100);
    let tone = 'good';
    if (opts.invert) tone = v >= 65 ? 'danger' : v >= 50 ? 'warn' : 'good';
    else tone = v < 35 ? 'danger' : v < 50 ? 'warn' : 'good';
    return `<div class="meter"><span class="meter-label">${label}</span><div class="meter-bar"><i class="meter-fill ${tone}" style="width:${v}%"></i></div><b>${v}</b></div>`;
  }

  function regionSide(id) {
    const r = state.regions[id];
    const meta = DB.regions.find(x => x.id === id);
    if (!r || !meta) return dashboard();
    const issues = E.regionIssues(r);
    return `<div class="side-head region-head">
      <button class="back" data-act="back">← 御前</button>
      <div class="seal">抚</div>
      <div class="side-head-text"><span class="eyebrow">${esc(meta.type)} · ${esc(meta.seat)}</span><h2>${esc(meta.name)}</h2><p>${esc(meta.divisions)}</p></div>
    </div>
    <div class="region-note">${esc(meta.note)}</div>
    <div class="region-meters">
      ${meter('控制', r.control)}
      ${meter('民心', r.welfare)}
      ${meter('民变', r.unrest, { invert: true })}
      ${meter('武备', r.defense)}
      ${meter('腐败', r.corruption, { invert: true })}
      ${meter('士绅', r.gentry)}
    </div>
    <div class="chips">${meta.prefectures.map(p => `<span>${esc(p)}</span>`).join('')}</div>
    <div class="issue-box">
      <h3>地方情势</h3>
      ${issues.length ? `<div class="issue-tags">${issues.map(i => `<span class="tag danger">${i}</span>`).join('')}</div>` : '<p class="fine">暂无紧迫警讯。</p>'}
      <p class="fine">${esc(meta.census)}</p>
    </div>
    <div class="side-section">
      <h3>三司与府县</h3>
      <div class="local-org">
        <span>巡抚 / 总督</span><i>→</i><span>布政使司</span><i>↔</i><span>按察使司</span><i>↔</i><span>都指挥使司</span><i>→</i><span>府</span><i>→</i><span>州县</span>
      </div>
      <p class="fine">${esc(r.officialsNote)}</p>
    </div>
    <div class="side-section local-team-box">
      <h3>地方班子 <span class="panel-note">制度模板 · 模拟</span></h3>
      <div class="local-team-list">
        ${E.localTeam(id).map(x => `<button class="local-team-row" data-act="local-official" data-region="${esc(id)}" data-name="${esc(x.name)}" title="点击查看人物卡">
          <span class="lt-avatar">${esc(x.name.slice(0, 1))}</span>
          <span class="lt-main"><b>${esc(x.office)} <em class="lt-rank">${esc(x.rank)}</em></b><small>${esc(x.name)} · ${esc(x.power)} · ${x.age}岁 · ${esc(x.style)}</small></span>
          <span class="lt-scores">绩 ${x.performance}<br>廉 ${x.integrity}<br><em class="lt-open">人物卡 →</em></span>
        </button>`).join('')}
      </div>
      <p class="fine">按明代巡抚—布政—按察—都司—巡按模板生成；姓名为架空补位，不对应史实任职。</p>
    </div>
    <div class="action-grid">
      ${Object.keys(E.REGION_OPS).map(op => {
        const o = E.REGION_OPS[op];
        const cost = [o.ap ? o.ap + '行动' : '', o.silver ? o.silver + '银' : '', o.grain ? o.grain + '粮' : ''].filter(Boolean).join(' · ');
        const disabled = !hasAP(o.ap) || state.stats.silver < (o.silver || 0) || state.stats.grain < (o.grain || 0);
        return `<button class="region-action" data-act="region-act" data-region="${id}" data-op="${op}" ${disabled ? 'disabled' : ''} title="${esc(o.hint)}">
          <strong>${o.name}</strong><small>${cost}</small>
        </button>`;
      }).join('')}
    </div>
    <p class="fine center">地方事务消耗行动点；效果受当前吏治、民心与腐败影响。</p>`;
  }

  /* ---------- court ---------- */
  function orgCard(officeId, extraClass) {
    const off = office(officeId);
    const h = holder(officeId);
    if (!off) return '';
    return `<button class="org-card ${extraClass || ''}" data-act="open-appoint" data-office="${officeId}" title="${esc(off.note)}">
      <span class="org-rank">${esc(off.rank)}</span>
      <strong>${esc(off.name)}</strong>
      <span class="org-holder ${h ? '' : 'empty'}">${h ? esc(h.name) : '待补'}</span>
      <span class="org-org">${esc(off.org)} · ${off.influence >= 20 ? '权重' : '要职'}</span>
    </button>`;
  }

  function staticOrg(name, sub, cls) {
    return `<div class="org-card static ${cls || ''}"><strong>${esc(name)}</strong><span class="org-holder">${esc(sub)}</span></div>`;
  }

  function courtView() {
    const dd = d();
    return `<div class="page-head">
      <div><span class="eyebrow">THE COURT · 中央体制</span><h1>朝堂</h1><p>皇帝临朝，内阁票拟，司礼监批红；六部分理庶政，科道纠察百官。</p></div>
      <div class="page-side-stats"><span>行动点 <b>${state.ap}/${state.maxAp}</b></span><span>官缺 <b>${dd.unfilled.length}</b></span><span>腐败 <b>${Math.round(state.stats.corruption)}</b></span></div>
    </div>
    <div class="court-quote">“内阁之拟票，不得不决于内监之批红，而相权转归之寺人。”<span>——《明史·职官志》</span></div>
    <div class="court-layout">
      <section class="panel court-panel">
        <div class="panel-head"><h2>横向：中枢机构</h2><span class="panel-note">点击官缺或官员更替人事</span></div>
        <div class="org-chart">
          <div class="org-emperor"><span class="emperor-seal">朕</span><div><strong>皇帝</strong><small>批红 · 任免 · 征调 · 最终裁决</small></div></div>
          <div class="org-connector"></div>
          <div class="org-row two">
            <div class="org-block"><div class="block-label">票拟</div><h3>内阁</h3><div class="org-stack">${orgCard('cabinet_1')}${orgCard('cabinet_2')}${orgCard('cabinet_3')}</div></div>
            <div class="org-block inner-block"><div class="block-label">批红</div><h3>司礼监</h3><div class="org-stack">${orgCard('eunuch_1')}${staticOrg('东厂', '缉访 · 诏狱')}</div></div>
          </div>
          <div class="org-connector"></div>
          <div class="org-block wide"><div class="block-label">行政</div><h3>六部</h3><div class="org-grid six">${['libu', 'hubu', 'libu2', 'bingbu', 'xingbu', 'gongbu'].map(id => orgCard(id)).join('')}</div></div>
          <div class="org-block wide"><div class="block-label">事务 · 侍从 · 仪制</div><h3>寺监与侍从机构</h3><div class="org-grid six">
            ${staticOrg('翰林院', '制诰 · 经筵')}${staticOrg('国子监', '国学 · 教化')}${staticOrg('太常寺', '祭祀 · 礼乐')}
            ${staticOrg('光禄寺', '膳羞 · 宴享')}${staticOrg('太仆寺', '马政 · 牧监')}${staticOrg('鸿胪寺', '朝会 · 宾礼')}
            ${staticOrg('尚宝司', '宝玺 · 符牌')}${staticOrg('钦天监', '历法 · 天象')}${staticOrg('太医院', '医药 · 院判')}
          </div></div>
          <div class="org-row two">
            <div class="org-block"><div class="block-label">监察</div><h3>都察院 · 六科 · 通政 · 大理</h3><div class="org-grid">${orgCard('censorate')}${staticOrg('六科', '封驳 · 注销')}${staticOrg('通政司', '章奏 · 敷奏')}${staticOrg('大理寺', '复审 · 平反')}</div></div>
            <div class="org-block"><div class="block-label">军令</div><h3>五军都督府 · 京营</h3><div class="org-grid">${staticOrg('五军都督府', '军籍 · 操练')}${orgCard('jingying')}${orgCard('jizhen')}${orgCard('liaodong')}</div></div>
          </div>
        </div>
      </section>
      <aside class="court-aside">
        <section class="panel">
          <div class="panel-head"><h2>名臣</h2><span class="panel-note">点击查阅</span></div>
          <div class="people-strip">
            ${['zhang_juzheng', 'zhang_siwei', 'shen_shixing', 'feng_bao', 'qi_jiguang', 'li_chengliang', 'pan_jixun', 'hai_rui', 'zou_yuanbiao', 'li_zhi'].map(id => {
              const o = official(id);
              const st = state.officials[id];
              return `<button class="person" data-act="official" data-official="${id}">
                <span class="person-seal">${o.name.slice(0, 1)}</span>
                <span class="person-text"><b>${esc(o.name)}</b><small>${o.historical ? '史实' : '架空'} · ${faction(o.faction).name}</small></span>
                <span class="person-loy">${st.officeId ? '任' : '野'}</span>
              </button>`;
            }).join('')}
          </div>
        </section>
        <section class="panel">
          <div class="panel-head"><h2>派系</h2><span class="panel-note">权力 / 态度</span></div>
          <div class="faction-list">
            ${DB.factions.map(f => {
              const x = state.factions[f.id];
              return `<div class="faction-row" title="${esc(f.desc)}">
                <span class="faction-dot" style="background:${f.color}"></span>
                <div class="faction-name"><strong>${f.name}</strong><small>${f.desc}</small></div>
                <div class="faction-bars"><span>权 ${Math.round(x.power)}</span><span>意 ${Math.round(x.favor)}</span></div>
              </div>`;
            }).join('')}
          </div>
        </section>
        <section class="panel">
          <div class="panel-head"><h2>官缺</h2><span class="panel-note">廷推 / 中旨</span></div>
          ${dd.unfilled.length ? `<div class="unfilled-list">${dd.unfilled.map(o => `<button class="unfilled" data-act="open-appoint" data-office="${o.id}"><span>${esc(o.name)}</span><small>${esc(o.rank)}</small></button>`).join('')}</div>` : '<p class="fine">九卿与边镇要职俱已有人。可点击机构卡片更替。</p>'}
          <div class="side-note">任命消耗 1 行动点、20 万两；原任解职待铨，派系力量随之消长。</div>
        </section>
        <section class="panel">
          <div class="panel-head"><h2>票拟—批红</h2></div>
          <p class="body-text">内阁大学士草拟处理意见，称“票拟”；司礼监秉笔太监代皇帝朱批，称“批红”。皇帝若怠政，批红之权便可能被内廷把持；若内阁过强，则出现“权相”。</p>
          <div class="balance-bar"><span>内阁</span><i style="width:${clamp(state.factions.reform.power, 5, 95)}%"></i><span>内廷</span><i style="width:${clamp(state.factions.eunuch.power, 5, 95)}%"></i></div>
        </section>
      </aside>
    </div>
    <section class="panel chain-panel">
      <div class="panel-head"><h2>纵向：中央 → 地方</h2><span class="panel-note">明代的实际行政链条</span></div>
      <div class="vertical-chain">
        ${['皇帝', '内阁 / 司礼监', '六部 / 都察院 / 寺监', '总督 / 巡抚', '布政使司 · 按察使司 · 都指挥使司', '府', '州 / 县', '里甲 · 士绅'].map((x, i, a) => `<span class="chain-node ${i === 0 ? 'first' : ''} ${i === a.length - 1 ? 'last' : ''}">${x}</span>${i < a.length - 1 ? '<i class="chain-arrow">→</i>' : ''}`).join('')}
      </div>
      <p class="fine">督抚原为差遣，后期渐成地方最高长官；三司分掌民政、刑名、军政，互不统属，又同受督抚节制。府州县之外，里甲、士绅与宗族承担赋役、治安与教化。</p>
    </section>`;
  }

  /* ---------- offices ---------- */
  function officesView() {
    const filters = [
      { id: 'all', name: '全部' }, { id: 'central', name: '中央' }, { id: 'local', name: '地方' },
      { id: 'censor', name: '监察' }, { id: 'military', name: '武职' }, { id: 'inner', name: '内廷' }
    ];
    const rows = DB.officeRows.filter(r => UI.officeFilter === 'all' || r.group === UI.officeFilter);
    return `<div class="page-head">
      <div><span class="eyebrow">BUREAUCRACY · 官职体系</span><h1>官制</h1><p>九品十八级，文官铨选、科道监察、督抚节制、卫所武职，构成明代纵向与横向的官僚网络。</p></div>
      <div class="page-side-stats"><span>文官 <b>九品十八级</b></span><span>地方 <b>三司—府—州县</b></span><span>武职 <b>卫所—营兵</b></span></div>
    </div>
    <div class="office-filters">${filters.map(f => `<button class="filter ${UI.officeFilter === f.id ? 'active' : ''}" data-act="filter" data-filter="${f.id}">${f.name}</button>`).join('')}</div>
    <div class="offices-layout">
      <section class="panel table-panel">
        <div class="table-scroll">
          <table class="office-table">
            <thead><tr><th>衙门</th><th>官职</th><th>品级</th><th>职掌</th><th>备考</th></tr></thead>
            <tbody>${rows.map(r => `<tr><td class="org-cell">${esc(r.org)}</td><td><strong>${esc(r.name)}</strong></td><td class="rank-cell">${esc(r.rank)}</td><td>${esc(r.duty)}</td><td class="note-cell">${esc(r.note)}</td></tr>`).join('')}</tbody>
          </table>
        </div>
      </section>
      <aside class="offices-aside">
        <section class="panel">
          <div class="panel-head"><h2>品级速查</h2></div>
          <div class="rank-ladder">
            ${[['正一品', '太师、太傅、太保、五军都督府左/右都督'], ['从一品', '少师、少傅、少保、都督同知'], ['正二品', '六部尚书、都察院左/右都御史、都指挥使'], ['从二品', '布政使、都督佥事'], ['正三品', '按察使、大理寺卿、通政使、都指挥佥事'], ['从三品', '布政使参政、都转运盐使'], ['正四品', '知府、按察副使、佥都御史'], ['从四品', '国子监祭酒、布政使参议'], ['正五品', '内阁大学士、郎中、知府同知'], ['从五品', '员外郎、知州'], ['正六品', '主事、通判'], ['从六品', '布政司经历、州同知'], ['正七品', '知县、监察御史、都给事中'], ['从七品', '给事中、州判官'], ['正八品', '县丞、府经历'], ['正九品', '主簿'], ['从九品', '巡检、司狱'], ['未入流', '典史、驿丞']].map(x => `<div class="rank-row"><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}
          </div>
        </section>
        <section class="panel">
          <div class="panel-head"><h2>铨选原则</h2></div>
          <ul class="plain-list">
            <li><b>三途并用：</b>进士、举贡、吏员，清流与杂流之间界限分明。</li>
            <li><b>廷推：</b>三品以上九卿及佥都御史等，由九卿会推，上请裁夺。</li>
            <li><b>中旨：</b>皇帝不经廷推直接任命，体现皇权，也易被指为“幸门”。</li>
            <li><b>回避：</b>大臣族属不得任科道，僚属同族以下避上。</li>
            <li><b>考满：</b>三年初考、六年再考、九年通考，称职、平常、不称职分等黜陟。</li>
            <li><b>丁忧：</b>父母丧解职守制，夺情起复是政治非常之举。</li>
          </ul>
        </section>
      </aside>
    </div>`;
  }

  /* ---------- systems ---------- */
  function systemView() {
    const dd = d();
    return `<div class="page-head">
      <div><span class="eyebrow">SYSTEMS · 机制</span><h1>机制</h1><p>财政、考成、监察、派系、人事、军事与地方社会，彼此牵动。</p></div>
      <div class="page-side-stats"><span>税基 <b>${dd.taxBase}万</b></span><span>季入 <b>${dd.income}万</b></span><span>季出 <b>${dd.expense}万</b></span></div>
    </div>
    <div class="system-grid">
      <section class="panel mechanism-card">
        <span class="mech-k">01</span><h2>财政：太仓、内帑与一条鞭</h2>
        <p>田赋、盐课、关税与徭役折银汇入太仓；皇帝私财另存内帑。一条鞭法把赋役合并、计亩征银，税基更稳定，却也更依赖白银与地方执行。</p>
        <div class="formula">季入 ≈ 税基 ÷ 4 × (1 − 腐败/220) × 控制系数 × (1 − 民变/300) × 制度系数</div>
        <div class="mini-grid"><div><span>税基</span><b>${dd.taxBase}万</b></div><div><span>季入</span><b>${dd.income}万</b></div><div><span>季出</span><b>${dd.expense}万</b></div><div><span>净额</span><b class="${dd.net >= 0 ? 'good' : 'danger'}">${dd.net >= 0 ? '+' : ''}${dd.net}万</b></div></div>
      </section>
      <section class="panel mechanism-card">
        <span class="mech-k">02</span><h2>考成：内阁稽查六科</h2>
        <p>张居正以“立限考成、误期抵罪”督责官僚：部院覆奏行抚按勘者，以大小缓急为限，误者抵罪。它提高了行政效率，也把内阁推到六部与言官的对立面。</p>
        <div class="state-line"><span>现行</span><b>${state.policies.kaocheng.active ? '考成法在行' : '考成法废弛'}</b><span>腐败</span><b>${Math.round(state.stats.corruption)}</b></div>
        <div class="formula">每季：腐败缓降、官心承压、皇权增强；张居正身后，是否续行成为政治选择。</div>
      </section>
      <section class="panel mechanism-card">
        <span class="mech-k">03</span><h2>监察：科道与三法司</h2>
        <p>都察院十三道监察御史、六科给事中、巡按御史构成监察网络；刑部、都察院、大理寺为三法司。品卑权重，既能澄清吏治，也能成为党争工具。</p>
        <div class="state-line"><span>都察院</span><b>${holder('censorate') ? holder('censorate').name : '缺'}</b><span>官心</span><b>${Math.round(state.stats.officialdom)}</b></div>
        <div class="formula">巡按：控制↑ 腐败↓ 官心↓；广开言路：清流↑ 内廷↓ 皇权短期↓。</div>
      </section>
      <section class="panel mechanism-card">
        <span class="mech-k">04</span><h2>派系：权力与态度</h2>
        <p>每个派系有“权力”（结构性影响）与“态度”（对你的好感）。任命、罢免、政策与事件都会改变二者；权力过高会形成尾大不掉，态度过低则阳奉阴违。</p>
        <div class="faction-list compact">${DB.factions.map(f => `<div class="faction-row"><span class="faction-dot" style="background:${f.color}"></span><div class="faction-name"><strong>${f.name}</strong></div><div class="faction-bars"><span>权 ${Math.round(state.factions[f.id].power)}</span><span>意 ${Math.round(state.factions[f.id].favor)}</span></div></div>`).join('')}</div>
      </section>
      <section class="panel mechanism-card">
        <span class="mech-k">05</span><h2>人事：廷推、中旨与京察</h2>
        <p>三品以上大员多经廷推，皇帝可从中点用，也可以中旨直接任命。京察六年一次，四品以上自陈，五品以下考察。每一次人事调整，都是派系力量的再分配。</p>
        <div class="formula">任命：−1 行动 −20 银；原任解职、派系力量消长、官心微升。</div>
      </section>
      <section class="panel mechanism-card">
        <span class="mech-k">06</span><h2>军事：九边、卫所与营兵</h2>
        <p>九边东起鸭绿、西抵嘉峪。卫所世兵渐废，募兵、营兵与家丁成为主力；总兵镇守，督抚节制，兵部调发。军饷与马市是财政与外交的交汇点。</p>
        <div class="state-line"><span>军心</span><b>${Math.round(state.stats.army)}</b><span>边患</span><b>${Math.round(state.stats.border)}</b><span>蓟镇</span><b>${holder('jizhen') ? holder('jizhen').name : '缺'}</b></div>
        <div class="formula">军议预览：增援、固垒、转饷、出塞；战果受兵力、粮秣、工事与随机扰动影响。</div>
      </section>
      <section class="panel mechanism-card wide">
        <span class="mech-k">07</span><h2>社会：士绅、宗族与里甲</h2>
        <p>皇权止于州县，赋役、治安、教化依赖里甲、粮长、士绅与宗族。清丈与均徭触动士绅隐田，赈济与蠲免则依赖地方执行。民心不是一条抽象进度条，而是无数州县的具体处境。</p>
        <div class="society-grid">
          <div><b>里甲</b><span>110户为一里，10户为一甲；催征、勾摄、治安。</span></div>
          <div><b>士绅</b><span>优免、隐田、包揽、乡评；既是治理伙伴，也是改革阻力。</span></div>
          <div><b>宗族</b><span>族田、义仓、祠堂、族规；基层救济与教化。</span></div>
          <div><b>流民</b><span>饥荒、逋赋、矿盗；流民聚集是民变的前奏。</span></div>
        </div>
      </section>
      <section class="panel mechanism-card wide">
        <span class="mech-k">08</span><h2>数值回路</h2>
        <div class="loop">
          <span>政策</span><i>→</i><span>财政 / 吏治</span><i>→</i><span>军备 / 民生</span><i>→</i><span>民心 / 边患</span><i>→</i><span>皇权 / 合法性</span><i>↺</i><span>再政策</span>
        </div>
        <p class="fine">本作把“制度”做成可操作的回路，而不是静态文本：每项政策都有成本、受益者、受损者与延迟效应；每个派系都有权力与态度两条曲线。</p>
      </section>
    </div>
    <section class="panel source-panel">
      <div class="panel-head"><h2>史实依据与架空边界</h2><span class="panel-note">点击可读原文</span></div>
      <p class="body-text">${esc(DB.meta.disclaimer)}</p>
      <div class="source-list">${DB.sources.map(s => `<a href="${s.url}" target="_blank" rel="noopener"><b>${esc(s.label)}</b><span>${esc(s.note)}</span></a>`).join('')}</div>
    </section>`;
  }

  /* ---------- slg ---------- */
  function slgView() {
    const f = state.slg.fronts[UI.slgFront] || state.slg.fronts.liaodong;
    return `<div class="page-head">
      <div><span class="eyebrow">STRATEGIC LAYER · PREVIEW</span><h1>九边军议 <em class="preview-badge">SLG 预览</em></h1><p>在政治地图上调配兵员、粮秣与工事；这是完整 SLG 战略层的试玩切片。</p></div>
      <div class="page-side-stats"><span>军令 <b>${state.slg.commands}/${DB.slg.commands}</b></span><span>边患 <b>${Math.round(state.stats.border)}</b></span><span>军心 <b>${Math.round(state.stats.army)}</b></span></div>
    </div>
    <div class="slg-layout">
      <section class="map-card slg-card">
        <div class="map-wrap">${mapSvg(true)}</div>
        <div class="map-foot"><div class="legend"><span><i class="sw token-sw"></i>军镇</span><span><i class="sw order"></i>控制稳固</span><span><i class="sw tense"></i>边警</span></div><p class="fine">点击军镇或政区切换军议对象；每季 3 道军令。</p></div>
      </section>
      <aside class="side slg-side">
        ${sealHead('军议 · ' + f.name, f.name, '主将 ' + f.commander + ' · ' + f.note, '军')}
        <div class="front-tabs">${Object.values(state.slg.fronts).map(x => `<button class="front-tab ${x.id === f.id ? 'active' : ''}" data-act="slg-front" data-front="${x.id}">${esc(x.name.replace('镇', ''))}<small>${x.troops.toFixed(1)}万</small></button>`).join('')}</div>
        <div class="front-meters">
          ${meter('我军', f.troops * 8)}
          ${meter('敌势', f.enemy * 8, { invert: true })}
          ${meter('粮秣', f.supply)}
          ${meter('工事', f.fort)}
        </div>
        <div class="front-numbers"><div><span>兵力</span><b>${f.troops.toFixed(1)}万</b></div><div><span>敌骑</span><b>${f.enemy.toFixed(1)}万</b></div><div><span>粮秣</span><b>${Math.round(f.supply)}</b></div><div><span>工事</span><b>${Math.round(f.fort)}</b></div></div>
        <div class="action-grid slg-actions">
          <button class="region-action" data-act="slg-op" data-op="reinforce" data-front="${f.id}" ${state.slg.commands < 1 || state.stats.silver < 40 || state.stats.grain < 30 ? 'disabled' : ''}><strong>增援</strong><small>40银 · 30粮</small></button>
          <button class="region-action" data-act="slg-op" data-op="fortify" data-front="${f.id}" ${state.slg.commands < 1 || state.stats.silver < 30 ? 'disabled' : ''}><strong>固垒</strong><small>30银</small></button>
          <button class="region-action" data-act="slg-op" data-op="resupply" data-front="${f.id}" ${state.slg.commands < 1 || state.stats.grain < 30 ? 'disabled' : ''}><strong>转饷</strong><small>30粮</small></button>
          <button class="region-action attack" data-act="slg-op" data-op="attack" data-front="${f.id}" ${state.slg.commands < 1 || state.stats.grain < 20 ? 'disabled' : ''}><strong>出塞</strong><small>20粮 · 有风险</small></button>
        </div>
        <p class="fine">预览版仅模拟“军镇—兵员—粮秣—工事”四要素。完整 SLG 将加入行军路线、补给线、攻城、季节窗口与多军团协同。</p>
        <div class="side-section"><h3>军报</h3>${state.slg.log.length ? `<ul class="log-list">${state.slg.log.slice(0, 4).map(x => `<li><p>${esc(x)}</p></li>`).join('')}</ul>` : '<p class="fine">尚无军报。</p>'}</div>
        <button class="end-turn" data-act="tab" data-tab="map">结束军议，返回疆域 <span>→</span></button>
      </aside>
    </div>`;
  }

  /* ---------- modals ---------- */
  function renderModal() {
    const root = $('modal-root');
    let html = '';
    if (state.pendingEvent) html = eventModal();
    else if (UI.modal) html = modalHTML(UI.modal);
    else if (state.ended && !UI.endDismissed) html = endModal();
    root.innerHTML = html;
    document.body.classList.toggle('modal-open', !!html);
  }

  function modalShell(title, body, opts) {
    opts = opts || {};
    return `<div class="modal-backdrop" data-modal-backdrop>
      <div class="modal ${opts.cls || ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="modal-head"><div><span class="eyebrow">${esc(opts.kicker || 'IMPERIAL DECISION')}</span><h2>${title}</h2></div>${opts.noClose ? '' : '<button class="modal-close" data-act="close-modal" aria-label="关闭">×</button>'}</div>
        ${body}
      </div>
    </div>`;
  }

  function modalHTML(m) {
    if (m.type === 'intro') return introModal();
    if (m.type === 'help') return helpModal();
    if (m.type === 'policy') return policyModal();
    if (m.type === 'appoint') return appointModal(m.officeId);
    if (m.type === 'official') return officialModal(m.officialId);
    if (m.type === 'local-official') return localOfficialModal(m.regionId, m.name);
    if (m.type === 'battle') return battleModal(m.data);
    if (m.type === 'confirm-new') return confirmNewModal();
    return '';
  }

  function introModal() {
    return modalShell('万历十年，春', `<div class="intro-body">
      <p class="lead">你是十九岁的朱翊钧。首辅张居正病重，考成法、清丈与一条鞭法正在改变帝国；内廷、言官、边将与宗藩都在等待你的第一次决断。</p>
      <div class="intro-grid">
        <div><span class="intro-k">批红</span><b>每季 3 点行动</b><p>颁诏、巡按、赈济、整军、召对，皆消耗行动点。</p></div>
        <div><span class="intro-k">用人</span><b>派系有权力与态度</b><p>任命与罢免会改变派系力量；官心太低，政令难行。</p></div>
        <div><span class="intro-k">军议</span><b>九边 SLG 预览</b><p>在疆域图上调配兵员、粮秣与工事，体验战略层。</p></div>
      </div>
      <div class="intro-warning"><b>历史基线 + 架空推演</b><p>${esc(DB.meta.disclaimer)}</p></div>
      <div class="modal-actions"><button class="btn primary" data-act="start">开始亲政</button><button class="btn ghost" data-act="help">查看史实依据</button></div>
    </div>`, { kicker: 'HISTORICAL POLITICAL SIMULATOR', cls: 'intro-modal' });
  }

  function helpModal() {
    return modalShell('玩法与史料', `<div class="help-body">
      <h3>怎么玩</h3>
      <ol class="plain-list">
        <li><b>看地图：</b>点击政区查看控制、民心、民变、武备与腐败，处理地方事务。</li>
        <li><b>用行动点：</b>每季 3 点。颁诏、巡按、赈济、督赋、整军、兴学、召对、任命都要花行动点。</li>
        <li><b>管派系：</b>改革派、内廷、清流、边军、宗藩各有权力与态度。权力过高会尾大不掉，态度过低会阳奉阴违。</li>
        <li><b>结束回合：</b>财政、灾异、派系、边患自动结算；御前事件会暂停回合，等待你的选择。</li>
        <li><b>军议预览：</b>在“军议”页签调配九边兵员、粮秣、工事，或出塞一击。</li>
      </ol>
      <h3>数值说明</h3>
      <p class="body-text">太仓银以万两计，漕粮以万石计；民心、皇权、官心、军心、边患、腐败为 0–100 的抽象指标。数值为试玩平衡服务，不等同史料统计。</p>
      <h3>史实依据</h3>
      <div class="source-list">${DB.sources.map(s => `<a href="${s.url}" target="_blank" rel="noopener"><b>${esc(s.label)}</b><span>${esc(s.note)}</span></a>`).join('')}</div>
      <p class="fine">人物、制度与地理取自《明史》等；部分基层官员标注为“架空补位”，剧情分支属架空推演。</p>
      <div class="modal-actions"><button class="btn primary" data-act="close-modal">知道了</button></div>
    </div>`, { kicker: 'MANUAL & SOURCES' });
  }

  function policyModal() {
    const available = DB.policies.filter(p => state.policies[p.id].level < p.maxLevel && (p.startLevel || 0) < p.maxLevel);
    return modalShell('颁布诏令', `<p class="modal-lead">诏令一旦颁行，立即结算成本与受益者；部分政策可续行多次。</p>
      <div class="policy-list">${available.length ? available.map(p => {
        const cost = [p.cost.ap ? p.cost.ap + ' 行动' : '', p.cost.silver ? p.cost.silver + ' 万两' : '', p.cost.grain ? p.cost.grain + ' 万石' : '', p.cost.inner ? p.cost.inner + ' 万两内帑' : ''].filter(Boolean).join(' · ') || '—';
        const disabled = state.ap < (p.cost.ap || 0) || state.stats.silver < (p.cost.silver || 0) || state.stats.grain < (p.cost.grain || 0) || state.stats.inner < (p.cost.inner || 0);
        return `<div class="policy-card ${disabled ? 'disabled' : ''}" role="button" tabindex="0" data-act="choose-policy" data-policy="${p.id}">
          <div class="policy-top"><span class="tag ${p.tone || ''}">${esc(p.category)}</span><strong>${esc(p.name)}</strong><span class="policy-cost">${cost}</span></div>
          <p>${esc(p.summary)}</p>
          <div class="policy-effect">${esc(p.effect)}</div>
          <blockquote>${esc(p.history)}</blockquote>
        </div>`;
      }).join('') : '<p class="fine">当前没有可颁行的新政。</p>'}</div>`, { kicker: 'IMPERIAL EDICT', cls: 'wide' });
  }

  function appointModal(officeId) {
    const off = office(officeId);
    if (!off) return '';
    const current = holder(officeId);
    const list = DB.officials.filter(o => state.officials[o.id].alive !== false && state.officials[o.id].officeId !== off.id && E.eligible(o, off))
      .slice().sort((a, b) => (b.ability + b.integrity + b.loyalty) - (a.ability + a.integrity + a.loyalty));
    return modalShell('更替 · ' + esc(off.name), `<div class="appoint-head">
        <div><span class="tag">${esc(off.org)}</span><span class="tag">${esc(off.rank)}</span><p>${esc(off.note)}</p></div>
        <div class="current-holder"><span>现任</span><b>${current ? esc(current.name) : '缺'}</b></div>
      </div>
      <p class="modal-lead">任命消耗 1 行动点、20 万两。原任解职待铨，派系力量随之消长。</p>
      <p class="fine">资格：文官、武职、内官分途。吏户礼刑工及科道用文臣，边镇用武将，司礼监用内官。</p>
      <div class="candidate-list">${list.map(o => {
        const cur = o.officeId ? office(o.officeId) : null;
        const dis = state.ap < 1 || state.stats.silver < 20;
        return `<div class="candidate ${dis ? 'disabled' : ''}">
          <div class="cand-main"><strong>${esc(o.name)}</strong><span class="tag small ${o.historical ? 'hist' : 'fic'}">${o.historical ? '史实' : '架空'}</span><small>${o.style !== '—' ? '字 ' + esc(o.style) + ' · ' : ''}${faction(o.faction).name}</small></div>
          <div class="cand-stats"><span>才 ${o.ability}</span><span>廉 ${o.integrity}</span><span>忠 ${state.officials[o.id].loyalty}</span></div>
          <div class="cand-cur">${cur ? '现任 ' + esc(cur.name) : '在野 / 待铨'}</div>
          <button class="btn small ${dis ? '' : 'primary'}" data-act="appoint" data-office="${off.id}" data-official="${o.id}" ${dis ? 'disabled' : ''}>任命</button>
        </div>`;
      }).join('')}</div>`, { kicker: 'PERSONNEL · TINGTUI', cls: 'wide' });
  }

  function localOfficialModal(regionId, name) {
    const row = E.localTeam(regionId).find(x => x.name === name);
    if (!row) return '';
    const region = DB.regions.find(x => x.id === regionId);
    return modalShell(esc(row.name), `<div class="official-head">
        <div class="official-seal">${esc(row.name.slice(0, 1))}</div>
        <div><span class="tag fic">地方班子 · 模拟补位</span><span class="tag">${esc(row.system || '地方')}</span>
          <p class="official-title">${esc(row.office)} · ${esc(row.rank)}</p></div>
      </div>
      <div class="official-stats">${meter('才具', row.ability || 60)}${meter('操守', row.integrity)}${meter('年龄', row.age, { invert: false })}${meter('绩效', row.performance)}</div>
      <p class="body-text">${esc(region ? region.name : '')}地方班子模拟人物。任职 ${row.tenure || '—'} 年，权能：${esc(row.power || '按分工负责')}；风格：${esc(row.style || '—')}。</p>
      <div class="process-actions">
        <button class="btn small primary" data-process-new="appointment" data-process-subject="${esc(row.name)}" data-process-title="${esc(row.name + ' · ' + row.office + '任用事项')}" data-process-org="${esc(region ? region.name : '地方')}党委组织部门">发起任用事项</button>
        <button class="btn small ghost" data-process-new="discipline" data-process-subject="${esc(row.name)}" data-process-title="${esc('有关' + row.name + '的举报')}" data-process-org="纪检监察机关">举报 / 监督</button>
        
      </div>
      <p class="fine">地方班子为制度模板生成，不对应现实个人或任职。</p>`, { kicker: 'LOCAL OFFICIAL DOSSIER', cls: 'wide' });
  }

  function officialModal(id) {
    const o = official(id);
    const st = state.officials[id];
    if (!o || !st) return '';
    const off = o.officeId ? office(o.officeId) : null;
    return modalShell(esc(o.name), `<div class="official-head">
        <div class="official-seal">${o.name.slice(0, 1)}</div>
        <div><span class="tag ${o.historical ? 'hist' : 'fic'}">${o.historical ? '史实人物' : '架空补位'}</span><span class="tag">${faction(o.faction).name}</span>
          <p class="official-title">${off ? esc(off.name) : '在野 / 待铨'} · ${o.titles.map(esc).join(' · ')}</p></div>
      </div>
      <div class="official-stats">
        ${meter('才具', o.ability)}${meter('操守', o.integrity)}${meter('忠诚', st.loyalty)}${meter('年龄', o.age, { invert: false })}
      </div>
      <p class="body-text">${esc(o.bio)}</p>
      <div class="trait-box"><span>性格 / 标签</span><b>${esc(o.trait)}</b></div>
      <div class="modal-actions">
        <button class="btn primary" data-act="audience" data-official="${id}" ${state.ap < 1 || state.ended ? 'disabled' : ''}>平台召对 · 1 行动点</button>
        ${off ? `<button class="btn" data-act="open-appoint" data-office="${off.id}">更替此职</button>` : ''}
        
        <button class="btn ghost" data-process-new="appointment" data-process-subject="${esc(o.name)}" data-process-title="${esc(o.name + (off ? ' · ' + off.name : '') + '任用事项')}" data-process-org="${esc(off ? off.org : '组织部门')}">发起任用事项</button>
        <button class="btn ghost" data-process-new="discipline" data-process-subject="${esc(o.name)}" data-process-title="${esc('有关' + o.name + '的举报')}" data-process-org="纪检监察机关">举报 / 监督</button>
        ${off ? `<button class="btn danger" data-act="dismiss" data-official="${id}" ${state.ap < 1 || state.ended ? 'disabled' : ''}>罢免</button>` : ''}
      </div>`, { kicker: 'OFFICIAL DOSSIER', cls: 'wide' });
  }

  function eventModal() {
    const ev = state.pendingEvent;
    return `<div class="modal-backdrop event-backdrop">
      <div class="modal event-modal" role="dialog" aria-modal="true" aria-label="${esc(ev.title)}">
        <div class="event-kicker">${esc(ev.kicker)}</div>
        <h2>${esc(ev.title)}</h2>
        <p class="event-body">${esc(ev.body)}</p>
        <div class="event-choices">${ev.choices.map((c, i) => `<button class="event-choice" data-act="event-choice" data-index="${i}"><span class="choice-index">${i + 1}</span><span>${esc(c.label)}</span><i>→</i></button>`).join('')}</div>
        <p class="event-foot">御裁将改变财政、派系、军备与后续事件。选择不可撤回。</p>
      </div>
    </div>`;
  }

  function battleModal(b) {
    if (!b) return '';
    return modalShell(b.win ? '捷报' : '败报', `<div class="battle ${b.win ? 'win' : 'lose'}">
      <div class="battle-seal">${b.win ? '捷' : '败'}</div>
      <p class="lead">${esc(b.text)}</p>
      <div class="modal-actions"><button class="btn primary" data-act="close-modal">收报</button></div>
    </div>`, { kicker: 'FRONTIER DISPATCH', cls: 'battle-modal' });
  }

  function endModal() {
    const sc = state.score || { value: 0, rank: '未定', summary: '', reason: '' };
    return `<div class="modal-backdrop">
      <div class="modal end-modal" role="dialog" aria-modal="true" aria-label="结局">
        <div class="end-top"><span class="eyebrow">ENDING · 万历十年—十二年</span><div class="end-rank">${esc(sc.rank)}</div></div>
        <p class="lead">${esc(sc.summary)}</p>
        <div class="end-score"><div class="score-ring" style="--score:${sc.value}"><span>${sc.value}</span><small>综合</small></div>
          <div class="end-grid">
            <div><span>民心</span><b>${Math.round(state.stats.minxin)}</b></div>
            <div><span>官心</span><b>${Math.round(state.stats.officialdom)}</b></div>
            <div><span>军心</span><b>${Math.round(state.stats.army)}</b></div>
            <div><span>皇权</span><b>${Math.round(state.stats.authority)}</b></div>
            <div><span>边患</span><b>${Math.round(state.stats.border)}</b></div>
            <div><span>腐败</span><b>${Math.round(state.stats.corruption)}</b></div>
          </div>
        </div>
        <p class="fine">${esc(sc.reason)}</p>
        <div class="modal-actions"><button class="btn primary" data-act="confirm-new">再开一局</button><button class="btn ghost" data-act="close-modal">查看终局</button></div>
      </div>
    </div>`;
  }

  function confirmNewModal() {
    return modalShell('重开一局？', `<p class="lead">当前进度将被新局覆盖。建议先存档。</p><div class="modal-actions"><button class="btn primary" data-act="confirm-new">确认重开</button><button class="btn ghost" data-act="close-modal">取消</button></div>`, { kicker: 'NEW GAME' });
  }

  /* ---------- events ---------- */
  function bind() {
    document.addEventListener('click', onClick);
    document.addEventListener('mousemove', onMapMove);
    document.addEventListener('keydown', onKey);
  }

  function onClick(e) {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const act = el.dataset.act;
    if (act !== 'tab') { /* keep scroll position where possible */ }
    switch (act) {
      case 'tab':
        UI.tab = el.dataset.tab;
        if (UI.tab !== 'map') UI.region = null;
        if (UI.tab === 'slg' && !state.slg.fronts[UI.slgFront]) UI.slgFront = 'liaodong';
        renderAll(); break;
      case 'region': {
        const id = el.dataset.region;
        if (UI.tab === 'slg') {
          const map = { liaodong: 'liaodong', beizhili: 'jizhen', shanxi: 'xuanfu', shaanxi: 'yulin' };
          if (map[id]) { UI.slgFront = map[id]; renderAll(); }
          else toast('此区域暂无军镇。', 'info');
        } else {
          UI.tab = 'map'; UI.region = id; renderAll();
          if (window.innerWidth <= 760) requestAnimationFrame(() => document.querySelector('.side')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
        }
        break;
      }
      case 'back': UI.region = null; renderAll(); break;
      case 'region-act': doRegionAct(el); break;
      case 'open-policy': UI.modal = { type: 'policy' }; renderModal(); break;
      case 'choose-policy': doPolicy(el.dataset.policy); break;
      case 'open-appoint': UI.modal = { type: 'appoint', officeId: el.dataset.office }; renderModal(); break;
      case 'appoint': doAppoint(el.dataset.office, el.dataset.official); break;
      case 'official': UI.modal = { type: 'official', officialId: el.dataset.official }; renderModal(); break;
      case 'local-official': UI.modal = { type: 'local-official', regionId: el.dataset.region, name: el.dataset.name }; renderModal(); break;
      case 'audience': doAudience(el.dataset.official); break;
      case 'dismiss': doDismiss(el.dataset.official); break;
      case 'event-choice': doEventChoice(Number(el.dataset.index)); break;
      case 'end-turn': doEndTurn(); break;
      case 'save': if (persist()) toast('已存档。', 'success'); break;
      case 'load': doLoad(); break;
      case 'new-game': UI.modal = { type: 'confirm-new' }; renderModal(); break;
      case 'confirm-new': doNewGame(); break;
      case 'close-modal': closeModal(); break;
      case 'help': UI.modal = { type: 'help' }; renderModal(); break;
      case 'start': UI.modal = null; renderModal(); break;
      case 'filter': UI.officeFilter = el.dataset.filter; renderAll(); break;
      case 'slg-front': UI.slgFront = el.dataset.front; renderAll(); break;
      case 'slg-op': doSlg(el.dataset.op, el.dataset.front); break;
      default: break;
    }
  }

  function doRegionAct(el) {
    const r = E.act(state, 'region', { regionId: el.dataset.region, op: el.dataset.op });
    if (!r.ok) { toast(r.message, 'warn'); return; }
    state = r.state; persist(); toast(r.message, 'success'); renderAll();
  }

  function doPolicy(id) {
    const r = E.act(state, 'policy', { id: id });
    if (!r.ok) { toast(r.message, 'warn'); return; }
    state = r.state; UI.modal = null; persist(); toast(r.message, 'success'); renderAll();
  }

  function doAppoint(officeId, officialId) {
    const r = E.act(state, 'appoint', { officeId: officeId, officialId: officialId });
    if (!r.ok) { toast(r.message, 'warn'); return; }
    state = r.state; UI.modal = null; persist(); toast(r.message, 'success'); renderAll();
  }

  function doAudience(id) {
    const r = E.act(state, 'audience', { officialId: id });
    if (!r.ok) { toast(r.message, 'warn'); return; }
    state = r.state; persist(); toast(r.message, 'success'); renderAll();
  }

  function doDismiss(id) {
    const r = E.act(state, 'dismiss', { officialId: id });
    if (!r.ok) { toast(r.message, 'warn'); return; }
    state = r.state; UI.modal = null; persist(); toast(r.message, 'warn'); renderAll();
  }

  function doEventChoice(i) {
    const r = E.act(state, 'event', { index: i });
    if (!r.ok) { toast(r.message, 'warn'); return; }
    state = r.state; persist(); toast(r.message, 'success'); renderAll();
  }

  function doEndTurn() {
    const r = E.endTurn(state);
    if (!r.ok) { toast(r.message, 'warn'); return; }
    state = r.state; UI.region = null; persist();
    if (!state.pendingEvent && !state.ended) toast(r.message, 'success');
    renderAll();
  }

  function doSlg(op, frontId) {
    const r = E.act(state, 'slg', { op: op, frontId: frontId });
    if (!r.ok) { toast(r.message, 'warn'); return; }
    state = r.state; persist();
    if (r.battle) UI.modal = { type: 'battle', data: r.battle };
    toast(r.message, r.battle && !r.battle.win ? 'warn' : 'success');
    renderAll();
  }

  function closeModal() {
    if (state.ended) UI.endDismissed = true;
    UI.modal = null;
    renderModal();
  }

  function doLoad() {
    try {
      const s = E.deserialize(localStorage.getItem(SAVE_KEY));
      if (!s) { toast('没有可读取的存档，或存档版本不兼容。', 'warn'); return; }
      state = s; UI.tab = 'map'; UI.region = null; UI.modal = null; UI.endDismissed = false;
      toast('已读取存档。', 'success'); renderAll();
    } catch (e) { toast('读档失败。', 'warn'); }
  }

  function doNewGame() {
    state = E.newGame();
    UI.tab = 'map'; UI.region = null; UI.modal = { type: 'intro' }; UI.endDismissed = false; UI.slgFront = 'liaodong';
    persist(); renderAll();
  }

  function onKey(e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-act]')) {
      const el = e.target.closest('[data-act]');
      if (el.tagName.toLowerCase() === 'button' || el.getAttribute('role') === 'button') {
        e.preventDefault();
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      }
    }
    if (e.key === 'Escape' && UI.modal && !state.pendingEvent) closeModal();
  }

  function onMapMove(e) {
    const tip = $('map-tip');
    if (!tip) return;
    const g = e.target.closest('.map-region');
    if (!g) { tip.hidden = true; return; }
    const r = state.regions[g.dataset.region];
    if (!r) { tip.hidden = true; return; }
    const meta = DB.regions.find(x => x.id === r.id);
    tip.innerHTML = `<div class="tip-head"><b>${esc(meta.name)}</b><span>${esc(meta.type)}</span></div>
      <div class="tip-grid"><span>控制 <b>${Math.round(r.control)}</b></span><span>民心 <b>${Math.round(r.welfare)}</b></span><span>民变 <b>${Math.round(r.unrest)}</b></span><span>武备 <b>${Math.round(r.defense)}</b></span><span>腐败 <b>${Math.round(r.corruption)}</b></span><span>税基 <b>${Math.round(r.taxBase)}</b></span></div>
      <p>${esc(meta.seat)} · ${esc(meta.divisions)}</p>`;
    tip.hidden = false;
    const x = Math.min(e.clientX + 16, window.innerWidth - 290);
    const y = Math.min(e.clientY + 16, window.innerHeight - 190);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }

  boot();
})();

