/* 事项办理：任命、举报、巡视、立法、改革、决议的制度流程模拟。 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const STORE = 'wanli-process-cases-v1';
  const state = { data: null, filter: 'all', cases: [], current: null };

  function today() { return new Date().toISOString().slice(0, 10); }
  function loadCases() {
    try {
      const raw = localStorage.getItem(STORE);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return [
      { id: 'CASE-20261126-001', type: 'appointment', title: '某省发展改革委主任人选任用', subject: '某省发展改革委主任', org: '某省委组织部', channel: '党委（党组）提名', note: '演示事项：按职数审核、考察、公示、人大任免流程推进。', stage: 2, status: '办理中', created: '2026-11-20', history: [] },
      { id: 'CASE-20261126-002', type: 'discipline', title: '某单位违规使用公车问题举报', subject: '某单位有关人员', org: '某市纪委监委信访室', channel: '网络举报', note: '演示事项：匿名举报，按分级受理、初核、审理、处置推进。', stage: 1, status: '办理中', created: '2026-11-22', history: [] },
      { id: 'CASE-20261126-003', type: 'inspection', title: '某省直单位常规巡视', subject: '某省直单位', org: '某省委巡视办', channel: '常规巡视', note: '演示事项：巡视准备、进驻、了解情况、报告、反馈整改。', stage: 3, status: '办理中', created: '2026-11-18', history: [] },
      { id: 'CASE-20261126-004', type: 'legislation', title: '某市数据条例立法', subject: '某市数据条例', org: '某市人大常委会法工委', channel: '地方性法规', note: '演示事项：立项、起草、公开征求意见、专门委员会审议、常委会三审。', stage: 2, status: '办理中', created: '2026-11-15', history: [] }
    ];
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state.cases)); } catch (e) {}
  }
  function typeOf(id) { return (state.data && state.data.types || []).find(x => x.id === id); }
  function caseStep(c) { const t = typeOf(c.type); return t ? t.steps[Math.min(c.stage, t.steps.length - 1)] : null; }
  function progress(c) { const t = typeOf(c.type); return t ? Math.round((Math.min(c.stage, t.steps.length) / t.steps.length) * 100) : 0; }

  function renderTabs() {
    const el = $('process-tabs');
    if (!el || !state.data) return;
    el.innerHTML = `<button class="${state.filter === 'all' ? 'active' : ''}" data-process-filter="all">全部</button>` +
      state.data.types.map(t => `<button class="${state.filter === t.id ? 'active' : ''}" data-process-filter="${esc(t.id)}">${esc(t.icon)} ${esc(t.short)}</button>`).join('');
  }

  function renderStats() {
    const el = $('process-stats');
    if (!el) return;
    const active = state.cases.filter(x => x.status === '办理中').length;
    const done = state.cases.filter(x => x.status === '已办结').length;
    const stopped = state.cases.filter(x => x.status === '已终止').length;
    el.innerHTML = [['事项总数', state.cases.length], ['办理中', active], ['已办结', done], ['已终止', stopped]]
      .map(x => `<div class="process-stat"><span>${x[0]}</span><b>${x[1]}</b></div>`).join('');
  }

  function renderList() {
    const el = $('process-list');
    if (!el) return;
    const rows = state.cases.filter(c => state.filter === 'all' || c.type === state.filter)
      .slice().sort((a, b) => String(b.created).localeCompare(String(a.created)));
    el.innerHTML = rows.length ? rows.map(c => {
      const t = typeOf(c.type) || { name: c.type, short: '事项' };
      const step = caseStep(c);
      return `<button class="process-case" data-process-case="${esc(c.id)}">
        <div class="process-case-top"><b>${esc(c.title)}</b><em>${esc(c.status)}</em></div>
        <span class="process-case-meta">${esc(t.name)} · ${esc(c.org)} · ${esc(c.channel)}</span>
        <div class="process-case-stage"><i style="width:${progress(c)}%"></i></div>
        <div class="process-case-foot"><span>${step ? esc(step.name) : '已办结'}</span><span>${c.stage}/${t.steps ? t.steps.length : 0}</span></div>
      </button>`;
    }).join('') : '<div class="process-empty">当前分类暂无事项。点击“新建事项”开始一项办理。</div>';
  }

  function openCase(id) {
    const c = state.cases.find(x => x.id === id);
    const modal = $('process-modal');
    if (!c || !modal) return;
    const t = typeOf(c.type);
    if (!t) return;
    const step = caseStep(c);
    state.current = id;
    $('process-modal-body').innerHTML = `<div class="process-case-head">
      <div><span class="detail-k">PROCESS · ${esc(c.id)}</span><h3>${esc(c.title)}</h3><p>${esc(t.name)} · ${esc(c.org)} · ${esc(c.channel)}</p></div>
      <span class="process-status">${esc(c.status)}</span>
    </div>
    <div class="process-progress"><i style="width:${progress(c)}%"></i></div>
    <div class="process-note"><b>程序边界：</b>${esc(t.basis)} ${esc(t.redlines.join('；'))}。</div>
    <div class="process-current"><h4>当前环节：${esc(step ? step.name : '已办结')}</h4>
      ${step ? `<p><b>承办主体：</b>${esc(step.actor)}</p><p><b>主要动作：</b>${esc(step.actions.join('；'))}</p><p><b>校验要点：</b>${esc(step.checks.join('；'))}</p><p><b>形成文书：</b>${esc(step.documents.join('、'))}</p>` : '<p>该事项已完成全部流程。</p>'}
    </div>
    <div class="ratio-title">办理流程 <span>已完成 / 当前 / 后续</span></div>
    <div class="process-steps">${t.steps.map((s, i) => `<div class="process-step ${i < c.stage ? 'done' : i === c.stage && c.status !== '已办结' ? 'current' : ''}">
      <div class="process-step-no">${i + 1}</div><div><b>${esc(s.name)}</b><span>${esc(s.actor)}</span><small>${esc(s.actions.join('；'))}</small></div>
    </div>`).join('')}</div>
    <div class="process-note"><b>可用渠道：</b>${esc(t.channels.join(' / '))}</div>
    <div class="process-actions">
      ${c.status !== '已办结' && c.status !== '已终止' ? `<button class="btn small primary" data-process-advance="${esc(c.id)}">完成本环节并推进</button>` : ''}
      ${c.stage > 0 && c.status === '办理中' ? `<button class="btn small ghost" data-process-back="${esc(c.id)}">退回上一环节</button>` : ''}
      ${c.status !== '已办结' && c.status !== '已终止' ? `<button class="btn small danger" data-process-stop="${esc(c.id)}">终止事项</button>` : ''}
    </div>
    <p class="congress-note">本页是流程模拟，不产生真实法律或组织效力；具体程序、权限和文书以现行法规及机关正式规则为准。</p>`;
    modal.hidden = false;
    document.body.classList.add('modal-open');
  }

  function openNew(prefill) {
    prefill = prefill && typeof prefill === 'object' && !(prefill instanceof Event) ? prefill : {};
    const modal = $('process-modal');
    if (!modal || !state.data) return;
    const types = state.data.types;
    const initialType = types.find(t => t.id === prefill.type) || types[0];
    $('process-modal-body').innerHTML = `<div class="congress-modal-head"><span class="detail-k">NEW PROCESS</span><h3>新建事项</h3><p>选择一个流程模板，生成可推进的办理事项。</p></div>
      <div class="process-fields">
        <label for="process-type">事项类型</label><select id="process-type">${types.map(t => `<option value="${esc(t.id)}" ${t.id === initialType.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
        <label for="process-title">事项名称</label><input id="process-title" value="${esc(prefill.title || `某单位${initialType.short}事项`)}">
        <label for="process-subject">对象 / 标的</label><input id="process-subject" value="${esc(prefill.subject || '某岗位人选')}">
        <label for="process-org">提出 / 承办单位</label><input id="process-org" value="${esc(prefill.org || '某党委组织部')}">
        <label for="process-channel">办理渠道</label><select id="process-channel"></select>
        <label for="process-note">说明</label><textarea id="process-note" placeholder="可填写模拟背景、依据或需要特别说明的程序事项。">${esc(prefill.note || '')}</textarea>
      </div>
      <div class="process-actions"><button class="btn primary" id="process-create">创建事项</button><button class="btn ghost" data-process-close>取消</button></div>
      <p class="congress-note">所有事项与人物均为模拟，不提交任何真实机关，也不产生真实效力。</p>`;
    const type = $('process-type');
    const channel = $('process-channel');
    const fillChannels = () => {
      const t = typeOf(type.value);
      channel.innerHTML = (t ? t.channels : []).map(x => `<option>${esc(x)}</option>`).join('');
      const title = $('process-title');
      if (!title.dataset.edited) title.value = t ? `某单位${t.short}事项` : '某事项';
    };
    type.addEventListener('change', fillChannels);
    $('process-title').addEventListener('input', e => { e.target.dataset.edited = '1'; });
    if (prefill.title) $('process-title').dataset.edited = '1';
    fillChannels();
    if (prefill.channel) channel.value = prefill.channel;
    modal.hidden = false;
    document.body.classList.add('modal-open');
    $('process-create').addEventListener('click', () => {
      const t = typeOf(type.value);
      if (!t) return;
      const seq = String(state.cases.length + 1).padStart(3, '0');
      const c = {
        id: `CASE-${today().replace(/-/g, '')}-${seq}`,
        type: t.id, title: $('process-title').value.trim() || `某单位${t.short}事项`,
        subject: $('process-subject').value.trim(), org: $('process-org').value.trim(),
        channel: channel.value || t.channels[0], note: $('process-note').value.trim(),
        stage: 0, status: '办理中', created: today(), history: []
      };
      state.cases.push(c); save(); close(); render();
    });
  }

  function advance(id) {
    const c = state.cases.find(x => x.id === id);
    const t = c && typeOf(c.type);
    if (!c || !t) return;
    if (c.stage < t.steps.length) c.stage += 1;
    if (c.stage >= t.steps.length) c.status = '已办结';
    c.history.push({ at: today(), action: '推进', stage: c.stage });
    save(); openCase(id); render();
  }
  function back(id) {
    const c = state.cases.find(x => x.id === id);
    if (!c || c.stage <= 0) return;
    c.stage -= 1; c.status = '办理中';
    c.history.push({ at: today(), action: '退回', stage: c.stage });
    save(); openCase(id); render();
  }
  function stop(id) {
    const c = state.cases.find(x => x.id === id);
    if (!c) return;
    c.status = '已终止'; c.history.push({ at: today(), action: '终止', stage: c.stage });
    save(); openCase(id); render();
  }
  function close() { const m = $('process-modal'); if (m) m.hidden = true; if ($('org-modal')?.hidden !== false && $('unit-modal')?.hidden !== false && $('body-modal')?.hidden !== false && $('person-modal')?.hidden !== false) document.body.classList.remove('modal-open'); }
  function render() { renderTabs(); renderStats(); renderList(); }

  function init() {
    state.cases = loadCases();
    fetch('data/geo/processes.json').then(r => r.json()).then(d => {
      state.data = d; render();
    }).catch(() => {});
    $('process-new')?.addEventListener('click', () => openNew());
    document.addEventListener('click', e => {
      const quick = e.target.closest('[data-process-new]');
      if (quick) {
        openNew({
          type: quick.dataset.processNew,
          subject: quick.dataset.processSubject || '',
          org: quick.dataset.processOrg || '',
          title: quick.dataset.processTitle || ''
        });
        return;
      }
      const tab = e.target.closest('[data-process-filter]');
      if (tab) { state.filter = tab.dataset.processFilter; render(); return; }
      const c = e.target.closest('[data-process-case]');
      if (c) { openCase(c.dataset.processCase); return; }
      if (e.target.closest('[data-process-close]')) { close(); return; }
      const a = e.target.closest('[data-process-advance]');
      if (a) { advance(a.dataset.processAdvance); return; }
      const b = e.target.closest('[data-process-back]');
      if (b) { back(b.dataset.processBack); return; }
      const s = e.target.closest('[data-process-stop]');
      if (s) { stop(s.dataset.processStop); return; }
    });
    const modal = $('process-modal');
    if (modal) modal.addEventListener('click', e => { if (e.target === modal) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  }

  window.WanliProcess = { openNew, openCase };

  init();
})();
