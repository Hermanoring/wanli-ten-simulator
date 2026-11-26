/* 万历十年 · 状态机
 * 设计原则：史实数据静态化；动态状态可序列化；动作以纯函数方式结算。
 */
(function (root) {
  'use strict';
  const DB = root.DB || (typeof require !== 'undefined' ? require('./data.js') : null);

  const SEASONS = DB.meta.seasons;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const round = (n) => Math.round(n);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
  const avg = (arr, f) => (arr.length ? sum(arr, f) / arr.length : 0);

  function newGame() {
    const officials = {};
    DB.officials.forEach(o => {
      officials[o.id] = {
        officeId: o.officeId || null,
        alive: true,
        loyalty: o.loyalty,
        integrity: o.integrity
      };
    });
    const regions = {};
    DB.regions.forEach(r => {
      regions[r.id] = Object.assign({ id: r.id, name: r.name, short: r.short, type: r.type }, r.stats, {
        taxBase: r.stats.tax,
        officialsNote: '试玩版仅开放中央人事；地方官为制度位。'
      });
    });
    const policies = {};
    DB.policies.forEach(p => {
      policies[p.id] = { level: p.startLevel || 0, active: (p.startLevel || 0) > 0 };
    });
    const factions = {};
    DB.factions.forEach(f => { factions[f.id] = { power: f.power, favor: f.favor }; });
    const fronts = {};
    DB.slg.fronts.forEach(f => { fronts[f.id] = Object.assign({}, f); });

    const s = {
      version: DB.meta.version,
      turn: 1,
      year: DB.meta.startYear,
      season: 0,
      ap: DB.meta.maxAp,
      maxAp: DB.meta.maxAp,
      stats: {
        silver: 480, grain: 1200, inner: 120,
        minxin: 58, officialdom: 54, army: 52, border: 48,
        authority: 62, corruption: 44, legitimacy: 64, prestige: 55
      },
      factions: factions,
      regions: regions,
      officials: officials,
      policies: policies,
      flags: {},
      log: [],
      lastReport: null,
      pendingEvent: null,
      ended: false,
      score: null,
      seed: 1582,
      slg: { commands: DB.slg.commands, fronts: fronts, log: [] }
    };
    log(s, '万历十年春，你御平台召见首辅张居正。考成法、一条鞭法已行，太仓银四百八十万两、漕粮一千二百万石。', 'start');
    log(s, '司礼监掌印冯保仍提督东厂；戚继光镇蓟、李成梁镇辽。朝局表面安静，暗流已在张居正病榻旁汇聚。', 'start');
    return s;
  }

  function log(s, text, type) {
    s.log.unshift({
      turn: s.turn,
      year: s.year,
      season: SEASONS[s.season],
      text: text,
      type: type || 'normal'
    });
    if (s.log.length > 36) s.log.length = 36;
  }

  function rng(s) {
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
    return s.seed / 4294967296;
  }

  function pick(s, arr) { return arr[Math.floor(rng(s) * arr.length)]; }

  function clampStats(s) {
    const minmax = {
      silver: [0, 9999], grain: [0, 9999], inner: [0, 9999],
      minxin: [0, 100], officialdom: [0, 100], army: [0, 100],
      border: [0, 100], authority: [0, 100], corruption: [0, 100],
      legitimacy: [0, 100], prestige: [0, 100]
    };
    Object.keys(minmax).forEach(k => {
      if (typeof s.stats[k] === 'number') s.stats[k] = clamp(s.stats[k], minmax[k][0], minmax[k][1]);
    });
    Object.keys(s.factions).forEach(id => {
      s.factions[id].power = clamp(s.factions[id].power, 0, 100);
      s.factions[id].favor = clamp(s.factions[id].favor, 0, 100);
    });
    Object.keys(s.regions).forEach(id => {
      const r = s.regions[id];
      ['taxBase', 'control', 'unrest', 'defense', 'corruption', 'gentry', 'welfare', 'border', 'coastal'].forEach(k => {
        r[k] = Math.max(0, r[k]);
      });
      ['control', 'unrest', 'defense', 'corruption', 'gentry', 'welfare', 'border', 'coastal'].forEach(k => {
        r[k] = clamp(r[k], 0, 100);
      });
    });
  }

  function adjustFactionPower(s, id, delta) {
    if (s.factions[id]) s.factions[id].power = clamp(s.factions[id].power + delta, 0, 100);
  }

  function applyEffects(s, e) {
    if (!e) return;
    const statKeys = ['silver', 'grain', 'inner', 'minxin', 'officialdom', 'army', 'border', 'authority', 'corruption', 'legitimacy', 'prestige'];
    statKeys.forEach(k => { if (typeof e[k] === 'number') s.stats[k] += e[k]; });

    DB.factions.forEach(f => {
      if (typeof e[f.id] === 'number') {
        s.factions[f.id].favor = clamp(s.factions[f.id].favor + e[f.id], 0, 100);
        s.factions[f.id].power = clamp(s.factions[f.id].power + e[f.id] * 0.35, 0, 100);
      }
    });

    if (e.taxBasePct) {
      Object.values(s.regions).forEach(r => { r.taxBase *= (1 + e.taxBasePct); });
    }
    if (e.defenseAll) Object.values(s.regions).forEach(r => { r.defense += e.defenseAll; });
    if (e.unrestAll) Object.values(s.regions).forEach(r => { r.unrest += e.unrestAll; });
    if (e.regionAll) {
      Object.values(s.regions).forEach(r => {
        Object.keys(e.regionAll).forEach(k => {
          if (k === 'taxBasePct') r.taxBase *= (1 + e.regionAll[k]);
          else if (typeof r[k] === 'number') r[k] += e.regionAll[k];
        });
      });
    }
    if (Array.isArray(e.regionIds) && e.region) {
      e.regionIds.forEach(id => {
        const r = s.regions[id];
        if (!r) return;
        Object.keys(e.region).forEach(k => {
          if (k === 'taxBasePct') r.taxBase *= (1 + e.region[k]);
          else if (typeof r[k] === 'number') r[k] += e.region[k];
        });
      });
    }
    clampStats(s);
  }

  function holder(s, officeId) {
    const found = Object.keys(s.officials).find(id => s.officials[id].officeId === officeId && s.officials[id].alive !== false);
    return found ? Object.assign({ id: found }, DB.officials.find(o => o.id === found), s.officials[found]) : null;
  }

  function oil(id) {
    return DB.officials.find(o => o.id === id);
  }

  function office(id) {
    return DB.offices.find(o => o.id === id);
  }

  function calcEconomy(s) {
    const regions = Object.values(s.regions);
    const taxBase = sum(regions, r => r.taxBase);
    const cAvg = avg(regions, r => r.control);
    const uAvg = avg(regions, r => r.unrest);
    let taxMult = 1;
    DB.policies.forEach(p => {
      const st = s.policies[p.id];
      if (st && st.active && p.passive && p.passive.taxMult) taxMult *= p.passive.taxMult;
    });
    const income = round((taxBase / 4) * (1 - s.stats.corruption / 220) * (0.7 + cAvg / 330) * (1 - uAvg / 300) * taxMult);
    const expense = round(60 + s.stats.army * 0.55 + s.stats.border * 0.3 + s.stats.corruption * 0.18);
    const grainIncome = round(105 + avg(regions, r => r.welfare) * 0.25);
    const grainExpense = round(85 + s.stats.army * 0.35 + s.stats.border * 0.15);
    return {
      taxBase: round(taxBase), income, expense, net: income - expense,
      grainIncome, grainExpense, grainNet: grainIncome - grainExpense,
      cAvg: round(cAvg), uAvg: round(uAvg)
    };
  }

  function derive(s) {
    const eco = calcEconomy(s);
    const regions = Object.values(s.regions);
    const issues = regions.map(r => ({ id: r.id, issues: regionIssues(r) })).filter(x => x.issues.length);
    const unfilled = DB.offices.filter(o => !holder(s, o.id));
    return Object.assign({}, eco, {
      avgWelfare: round(avg(regions, r => r.welfare)),
      avgControl: eco.cAvg,
      avgUnrest: eco.uAvg,
      issues: issues,
      unfilled: unfilled,
      season: SEASONS[s.season],
      turnLabel: '万历' + cnNum(s.year - 1572) + '年 ' + SEASONS[s.season]
    });
  }

  function cnNum(n) {
    const map = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
    if (n <= 10) return map[n];
    if (n < 20) return '十' + map[n - 10];
    return String(n);
  }

  function regionIssues(r) {
    const out = [];
    if (r.unrest >= 45) out.push('民变风险');
    if (r.corruption >= 55) out.push('吏治废弛');
    if (r.defense <= 40) out.push('武备废弛');
    if (r.border >= 70) out.push('边警频仍');
    if (r.welfare <= 45) out.push('民生凋敝');
    if (r.coastal >= 80 && r.defense < 52) out.push('海防单薄');
    return out.slice(0, 3);
  }

  const LOCAL_SURNAMES = '林周陈许沈顾陆赵钱孙李王张刘黄吴徐胡朱高何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓傅';
  const LOCAL_GIVEN = '致远明远立诚怀瑾守正允中文澜景行清和慎之子安伯谦季平叔达元直公度若愚知白行舟望川岳嵩澜川宁毅衡朴晏朔';
  const LOCAL_STYLES = ['执行型', '协调型', '稳健型', '学者型', '强硬型', '技术型'];
  const LOCAL_TEAM_OFFICES = [
    { office: '巡抚（都御史衔）', rank: '正二品（差遣）', power: '统辖军政' },
    { office: '左布政使', rank: '从二品', power: '民政财赋' },
    { office: '按察使', rank: '正三品', power: '刑名监察' },
    { office: '都指挥使', rank: '正二品', power: '军政卫所' },
    { office: '巡按御史', rank: '正七品', power: '监察纠劾' }
  ];

  function hashText(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function localTeam(regionId) {
    return LOCAL_TEAM_OFFICES.map((meta, i) => {
      const office = meta.office;
      const seed = hashText(String(regionId) + ':' + i + ':' + office);
      return {
        office: office,
        rank: meta.rank,
        power: meta.power,
        name: LOCAL_SURNAMES[seed % LOCAL_SURNAMES.length] +
          LOCAL_GIVEN[(seed >>> 7) % LOCAL_GIVEN.length] +
          LOCAL_GIVEN[(seed >>> 13) % LOCAL_GIVEN.length],
        age: 44 + seed % 19,
        tenure: 1 + (seed >>> 3) % 8,
        performance: 48 + (seed >>> 5) % 48,
        integrity: 42 + (seed >>> 11) % 55,
        style: LOCAL_STYLES[(seed >>> 17) % LOCAL_STYLES.length],
        simulated: true
      };
    });
  }

  function spend(s, cost) {
    cost = cost || {};
    if (s.ap < (cost.ap || 0)) return '行动点不足，本季已无暇处理此事。';
    if (s.stats.silver < (cost.silver || 0)) return '太仓银不足。';
    if (s.stats.grain < (cost.grain || 0)) return '漕粮不足。';
    if (s.stats.inner < (cost.inner || 0)) return '内帑不足。';
    s.ap -= cost.ap || 0;
    s.stats.silver -= cost.silver || 0;
    s.stats.grain -= cost.grain || 0;
    s.stats.inner -= cost.inner || 0;
    return null;
  }

  function fail(message) { return { ok: false, message: message }; }

  const REGION_OPS = {
    xunan: { name: '遣巡按', ap: 1, silver: 20, hint: '查贪墨、清狱讼、振纲纪', run(s, r) {
      r.control += 4; r.corruption -= 4; r.unrest -= 2;
      s.stats.officialdom -= 1; s.stats.authority += 1;
      return '巡按御史入驻' + r.name + '，拿下两名贪墨佐贰官，士民称快，官场侧目。';
    } },
    zhenzai: { name: '开仓赈济', ap: 1, grain: 60, hint: '发常平、预备仓，安抚灾民', run(s, r) {
      r.welfare += 6; r.unrest -= 6; s.stats.minxin += 3;
      return r.name + '开仓放粮，粥厂延及四乡；饥民稍安，仓储为之一空。';
    } },
    dufu: { name: '督征赋税', ap: 1, silver: 0, hint: '限期完纳，充实太仓', run(s, r) {
      const gain = Math.max(6, round(r.taxBase * 0.22));
      s.stats.silver += gain; r.unrest += 4; s.stats.minxin -= 2;
      return '限期督征' + r.name + '逋赋，太仓得银' + gain + '万两；里甲怨声载道。';
    } },
    zhengjun: { name: '整饬营伍', ap: 1, silver: 40, hint: '补饷、阅操、修器械', run(s, r) {
      r.defense += 5; r.border -= 2; s.stats.army += 1; s.stats.border -= 1;
      return r.name + '营伍阅操，汰老弱、补军械；边将称便，户部心疼。';
    } },
    xingxue: { name: '兴学旌善', ap: 1, silver: 30, hint: '修学宫、表节义、收士心', run(s, r) {
      r.welfare += 1; s.stats.officialdom += 2; s.stats.legitimacy += 1;
      return r.name + '重修学宫，旌表孝节；士绅献匾，清议稍缓。';
    } },
    fuyi: { name: '均平徭役', ap: 1, silver: 25, hint: '核丁产、均里甲，抑豪强', run(s, r) {
      r.unrest -= 4; r.corruption -= 2; r.gentry -= 3; s.stats.minxin += 2;
      return r.name + '重新攒造鼠尾册，均平里甲徭役；豪右不便，小民稍苏。';
    } }
  };

  function doRegionAct(s, p) {
    const r = s.regions[p.regionId];
    const op = REGION_OPS[p.op];
    if (!r || !op) return fail('未知的地方事务。');
    const err = spend(s, { ap: op.ap, silver: op.silver || 0, grain: op.grain || 0 });
    if (err) return fail(err);
    const msg = op.run(s, r);
    clampStats(s);
    log(s, '【' + r.name + '】' + msg, 'region');
    return { message: msg };
  }

  function doPolicy(s, p) {
    const def = DB.policies.find(x => x.id === p.id);
    if (!def) return fail('未知新政。');
    const st = s.policies[def.id];
    if (st.level >= def.maxLevel) return fail('“' + def.name + '”已推行至当前上限。');
    const err = spend(s, def.cost);
    if (err) return fail(err);
    st.level += 1;
    st.active = true;
    applyEffects(s, def.adopt || {});
    const msg = '诏令颁行“' + def.name + '”：' + def.effect + '。';
    log(s, msg, 'policy');
    return { message: msg };
  }

  function eligible(info, off) {
    if (!info || !off) return false;
    if (off.group === 'inner') return info.faction === 'eunuch';
    if (off.group === 'military') return info.faction === 'military' || info.faction === 'clan';
    return info.faction === 'reform' || info.faction === 'scholar';
  }

  function doAppoint(s, p) {
    const off = office(p.officeId);
    const cand = s.officials[p.officialId];
    const info = oil(p.officialId);
    if (!off || !cand || !info) return fail('人选或职位不存在。');
    if (cand.alive === false) return fail('此人已故。');
    if (!eligible(info, off)) return fail('资格不合：文官、武职、内官分途，不能随意除授。');
    if (cand.officeId === off.id) return fail('此人已任此职。');
    if (s.ap < 1) return fail('行动点不足。');
    if (s.stats.silver < 20) return fail('太仓银不足。');
    s.ap -= 1; s.stats.silver -= 20;

    const old = holder(s, off.id);
    if (old) {
      s.officials[old.id].officeId = null;
      s.officials[old.id].loyalty = clamp(s.officials[old.id].loyalty - 6, 0, 100);
      adjustFactionPower(s, old.faction, -off.influence * 0.5);
    }
    if (cand.officeId) {
      const prev = office(cand.officeId);
      if (prev) adjustFactionPower(s, info.faction, -prev.influence * 0.4);
    }
    cand.officeId = off.id;
    cand.loyalty = clamp(cand.loyalty + 6, 0, 100);
    adjustFactionPower(s, info.faction, off.influence * 0.55);
    s.stats.officialdom += 1;
    const msg = '命' + info.name + '为' + off.name + '。' + (old ? '原任' + oil(old.id).name + '解职待铨。' : '');
    log(s, msg, 'appoint');
    return { message: msg };
  }

  function doDismiss(s, p) {
    const cand = s.officials[p.officialId];
    const info = oil(p.officialId);
    if (!cand || !info) return fail('人选不存在。');
    if (!cand.officeId) return fail('此人现无实职。');
    if (s.ap < 1) return fail('行动点不足。');
    const off = office(cand.officeId);
    s.ap -= 1;
    cand.officeId = null;
    cand.loyalty = clamp(cand.loyalty - 10, 0, 100);
    if (off) adjustFactionPower(s, info.faction, -off.influence * 0.5);
    s.stats.authority -= (off && off.influence >= 20) ? 2 : 0;
    s.stats.officialdom -= 1;
    const msg = '罢' + info.name + '职，令回籍听勘。朝议哗然。';
    log(s, msg, 'appoint');
    return { message: msg };
  }

  function doAudience(s, p) {
    const info = oil(p.officialId);
    const cand = s.officials[p.officialId];
    if (!info || !cand) return fail('人选不存在。');
    if (s.ap < 1) return fail('行动点不足。');
    s.ap -= 1;
    cand.loyalty = clamp(cand.loyalty + 4, 0, 100);
    s.factions[info.faction].favor = clamp(s.factions[info.faction].favor + 3, 0, 100);
    s.stats.authority += 1;
    const msg = '平台召对' + info.name + '。' + info.trait + '。其言虽未尽合圣意，然君臣之间稍见坦诚。';
    log(s, msg, 'audience');
    return { message: msg };
  }

  function doEventChoice(s, p) {
    if (!s.pendingEvent) return fail('当前没有待决事件。');
    const ev = s.pendingEvent;
    const ch = ev.choices[p.index];
    if (!ch) return fail('无效选项。');
    applyEffects(s, ch.effects || {});
    s.flags['event_' + ev.id] = true;
    s.pendingEvent = null;
    log(s, '【' + ev.title + '】' + ch.result, 'event');
    return { message: ch.result };
  }

  function advanceCalendar(s) {
    s.turn += 1;
    if (s.season === 3) { s.season = 0; s.year += 1; }
    else s.season += 1;
  }

  function regionTick(s) {
    let disaster = null;
    const order = Object.keys(s.regions);
    order.forEach(id => {
      const r = s.regions[id];
      r.unrest += (60 - r.welfare) * 0.03 + (r.corruption - 40) * 0.02 + (r.border > 70 ? 0.08 : 0) - r.control * 0.012 + (rng(s) - 0.5) * 0.5;
      r.control += (50 - r.unrest) * 0.008 + (s.stats.officialdom - 50) * 0.006 - 0.05;
      r.welfare += (55 - r.welfare) * 0.035 - 0.25;
      r.corruption += 0.22 - (s.policies.kaocheng.active ? 0.1 : 0);
      r.defense += (s.stats.army - 50) * 0.02 - 0.18;
      r.taxBase *= (1 + (r.control - 50) * 0.00012 - (r.unrest - 30) * 0.00008 + s.policies.qingzhang.level * 0.0005);
      clampStats(s);
    });
    if (rng(s) < 0.24) {
      const candidates = Object.values(s.regions).sort((a, b) => a.welfare - b.welfare);
      const r = candidates[Math.floor(rng(s) * Math.min(3, candidates.length))];
      const kind = pick(s, ['水灾', '旱灾', '蝗灾', '疫病']);
      r.welfare -= 5; r.unrest += 6; s.stats.minxin -= 1;
      disaster = r.name + kind + '：田庐受损，流民渐起。';
      log(s, '【灾异】' + disaster, 'disaster');
    }
    clampStats(s);
    return disaster;
  }

  function factionTick(s) {
    DB.factions.forEach(f => {
      const target = 12 + DB.offices.reduce((acc, off) => {
        if (off.group === 'central' || off.group === 'inner' || off.group === 'censor' || off.group === 'military' || off.group === 'local') {
          const h = holder(s, off.id);
          if (h && h.faction === f.id) return acc + off.influence * 0.55;
        }
        return acc;
      }, f.id === 'eunuch' ? 8 : 0);
      s.factions[f.id].power += (clamp(target, 0, 100) - s.factions[f.id].power) * 0.25;
      s.factions[f.id].favor += (50 - s.factions[f.id].favor) * 0.02;
    });
    clampStats(s);
  }

  function passiveTick(s) {
    DB.policies.forEach(p => {
      const st = s.policies[p.id];
      if (!st || !st.active || !p.passive) return;
      Object.keys(p.passive).forEach(k => {
        if (k === 'taxMult') return;
        if (typeof s.stats[k] === 'number') s.stats[k] += p.passive[k];
      });
    });
    s.stats.minxin += (avg(Object.values(s.regions), r => r.welfare) - 50) * 0.03;
    s.stats.officialdom += (avg(Object.values(s.regions), r => r.control) - 60) * 0.02 - (s.stats.corruption - 45) * 0.02;
    const avgFavor = avg(DB.factions, f => s.factions[f.id].favor);
    s.stats.officialdom += (avgFavor - 50) * 0.012;
    s.stats.corruption += (48 - avgFavor) * 0.006;
    const topPower = Math.max.apply(null, DB.factions.map(f => s.factions[f.id].power));
    s.stats.authority -= Math.max(0, topPower - 68) * 0.015;
    s.stats.corruption += 0.2 + (avg(Object.values(s.regions), r => r.corruption) - s.stats.corruption) * 0.035 - (s.policies.kaocheng.active ? 0.1 : 0);
    s.stats.army += (s.stats.silver > 100 ? 0.12 : -0.3) - (s.stats.border > 75 ? 0.15 : 0);
    s.stats.border += 0.45 - (s.stats.army - 50) * 0.018;
    s.stats.authority += (s.stats.legitimacy - 50) * 0.015 - (s.stats.corruption - 45) * 0.01;
    s.stats.minxin -= (s.stats.corruption - 45) * 0.02;
    clampStats(s);
  }

  function scheduledEvent(s) {
    return DB.events.find(e => e.turn === s.turn && !s.flags['event_' + e.id]) || null;
  }

  function endGame(s, reason) {
    s.ended = true;
    const regions = Object.values(s.regions);
    const fiscal = clamp(s.stats.silver / 8, 0, 100);
    const score = round(
      s.stats.minxin * 0.2 + s.stats.officialdom * 0.15 + s.stats.army * 0.15 +
      s.stats.authority * 0.2 + (100 - s.stats.border) * 0.1 +
      (100 - s.stats.corruption) * 0.1 + fiscal * 0.1
    );
    s.score = {
      value: clamp(score, 0, 100),
      reason: reason,
      rank: score >= 75 ? '中兴之主' : score >= 60 ? '守成令主' : score >= 45 ? '危局勉支' : '社稷倾覆',
      summary: score >= 75
        ? '考成有序，边圉无事，太仓稍充。史官称你“有祖宗之遗烈”。'
        : score >= 60
          ? '国势不至于倾，然积弊未除。后世称你“守成而多欲”，功过相抵。'
          : score >= 45
            ? '财政、边务、言路三者交困。你勉强维持住局面，却把更大的难题留给了后人。'
            : '天灾人祸并至，纲纪废弛，边烽四起。社稷倾覆，只在旦夕。',
      regions: regions.length
    };
    log(s, '【结局】' + reason + '。综合评分 ' + s.score.value + '，史评：' + s.score.rank + '。', 'end');
  }

  function checkEnd(s) {
    if (s.ended) return;
    if (s.stats.authority <= 5) return endGame(s, '权柄尽失：诏令不出宫门，内外大臣各行其是。');
    if (s.stats.minxin <= 8) return endGame(s, '民变四起：饥民揭竿，州县告急。');
    if (s.stats.border >= 96) return endGame(s, '边关失守：九边烽火连天，京畿戒严。');
    if (s.stats.silver <= 0 && s.stats.grain <= 0) return endGame(s, '财政崩溃：太仓如洗，军饷与赈济同时断供。');
    if (s.turn > DB.meta.maxTurn) return endGame(s, '三年考成：万历十年至十二年，你的第一次亲政试验告一段落。');
  }

  function endTurn(state) {
    if (!state || state.ended) return fail('本局已结束。');
    if (state.pendingEvent) return fail('尚有御前事件待决，先作出选择。');
    const s = clone(state);
    const before = Object.assign({}, s.stats);
    advanceCalendar(s);

    const eco = calcEconomy(s);
    s.stats.silver += eco.net;
    s.stats.grain += eco.grainNet;
    passiveTick(s);
    const disaster = regionTick(s);
    factionTick(s);
    s.ap = s.maxAp;
    s.slg.commands = DB.slg.commands;
    s.lastReport = {
      turn: s.turn, year: s.year, season: SEASONS[s.season],
      income: eco.income, expense: eco.expense, net: eco.net,
      grainIncome: eco.grainIncome, grainExpense: eco.grainExpense, grainNet: eco.grainNet,
      taxBase: eco.taxBase, disaster: disaster,
      changes: {
        silver: round(s.stats.silver - before.silver),
        grain: round(s.stats.grain - before.grain),
        minxin: round(s.stats.minxin - before.minxin),
        authority: round(s.stats.authority - before.authority),
        corruption: round(s.stats.corruption - before.corruption)
      }
    };
    log(s, '【季末】' + SEASONS[s.season] + '：太仓' + (eco.net >= 0 ? '入' : '亏') + Math.abs(eco.net) + '万两，漕粮' + (eco.grainNet >= 0 ? '增' : '减') + Math.abs(eco.grainNet) + '万石。', 'turn');

    const ev = scheduledEvent(s);
    if (ev) {
      s.pendingEvent = clone(ev);
      log(s, '【御前事件】' + ev.title + '。', 'event');
    } else {
      s.pendingEvent = null;
    }
    checkEnd(s);
    if (s.ended) s.pendingEvent = null;
    clampStats(s);
    return { ok: true, state: s, message: ev ? '本季结束。' + ev.title + '，请御裁。' : '本季结束。' };
  }

  function doSlg(s, p) {
    const f = s.slg.fronts[p.frontId];
    if (!f) return fail('未知军镇。');
    if (s.slg.commands < 1) return fail('本季军令已尽。');
    if (p.op === 'reinforce') {
      if (s.stats.silver < 40 || s.stats.grain < 30) return fail('银粮不足，无法增援。');
      s.stats.silver -= 40; s.stats.grain -= 30; s.slg.commands -= 1;
      f.troops += 1.2; f.supply += 8; f.enemy -= 0.1;
      return { message: '调兵增援' + f.name + '：兵员+1.2万，粮秣+8。' };
    }
    if (p.op === 'fortify') {
      if (s.stats.silver < 30) return fail('太仓银不足。');
      s.stats.silver -= 30; s.slg.commands -= 1;
      f.fort += 7; f.enemy -= 0.2; s.stats.border -= 1;
      return { message: f.name + '增筑敌台、深浚壕堑：工事+7，敌势稍抑。' };
    }
    if (p.op === 'resupply') {
      if (s.stats.grain < 30) return fail('漕粮不足。');
      s.stats.grain -= 30; s.slg.commands -= 1;
      f.supply += 15; f.troops += 0.1;
      return { message: '转饷' + f.name + '：粮秣+15，军心稍安。' };
    }
    if (p.op === 'attack') {
      if (s.stats.grain < 20) return fail('粮秣不足，难以出塞。');
      s.stats.grain -= 20; s.slg.commands -= 1;
      const power = f.troops * 8 + f.supply * 0.25 + f.fort * 0.12 + rng(s) * 12;
      const foe = f.enemy * 8 + rng(s) * 12;
      if (power >= foe) {
        f.enemy = Math.max(0.5, f.enemy - 1.1);
        f.troops = Math.max(0.5, f.troops - 0.25);
        f.supply = Math.max(0, f.supply - 8);
        s.stats.prestige += 2; s.stats.border -= 3; s.stats.army += 1;
        const msg = f.name + '出塞捣巢：斩获甚众，敌势-1.1万，我军折损0.25万。';
        s.slg.log.unshift(msg);
        return { message: msg, battle: { win: true, text: msg } };
      }
      f.troops = Math.max(0.5, f.troops - 0.75);
      f.supply = Math.max(0, f.supply - 12);
      s.stats.border += 4; s.stats.authority -= 1;
      const msg = f.name + '出塞受挫：我军折损0.75万，敌骑反扑，边警加剧。';
      s.slg.log.unshift(msg);
      return { message: msg, battle: { win: false, text: msg } };
    }
    return fail('未知军令。');
  }

  const ACTIONS = {
    policy: doPolicy,
    region: doRegionAct,
    appoint: doAppoint,
    dismiss: doDismiss,
    audience: doAudience,
    event: doEventChoice,
    slg: doSlg
  };

  function act(state, type, payload) {
    if (!state || state.ended) return fail('本局已结束。');
    if (state.pendingEvent && type !== 'event') return fail('尚有御前事件待决。');
    const fn = ACTIONS[type];
    if (!fn) return fail('未知动作：' + type);
    const s = clone(state);
    const result = fn(s, payload || {});
    if (!result || result.ok === false) return result || fail('行动失败。');
    clampStats(s);
    return { ok: true, state: s, message: result.message || '', battle: result.battle || null };
  }

  function serialize(s) { return JSON.stringify(s); }

  function deserialize(raw) {
    try {
      const s = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!s || s.version !== DB.meta.version || !s.stats || !s.regions) return null;
      const base = newGame();
      base.turn = s.turn; base.year = s.year; base.season = s.season;
      base.ap = s.ap; base.maxAp = s.maxAp; base.stats = Object.assign(base.stats, s.stats);
      base.factions = Object.assign(base.factions, s.factions);
      Object.keys(base.regions).forEach(id => {
        if (s.regions[id]) base.regions[id] = Object.assign(base.regions[id], s.regions[id]);
      });
      Object.keys(base.officials).forEach(id => {
        if (s.officials[id]) base.officials[id] = Object.assign(base.officials[id], s.officials[id]);
      });
      Object.keys(base.policies).forEach(id => {
        if (s.policies[id]) base.policies[id] = Object.assign(base.policies[id], s.policies[id]);
      });
      base.flags = s.flags || {};
      base.log = Array.isArray(s.log) ? s.log : [];
      base.lastReport = s.lastReport || null;
      base.pendingEvent = s.pendingEvent || null;
      base.ended = !!s.ended;
      base.score = s.score || null;
      base.seed = s.seed || 1582;
      base.slg.commands = s.slg && typeof s.slg.commands === 'number' ? s.slg.commands : DB.slg.commands;
      if (s.slg && s.slg.fronts) {
        Object.keys(base.slg.fronts).forEach(id => {
          if (s.slg.fronts[id]) base.slg.fronts[id] = Object.assign(base.slg.fronts[id], s.slg.fronts[id]);
        });
        base.slg.log = Array.isArray(s.slg.log) ? s.slg.log : [];
      }
      return base;
    } catch (e) {
      return null;
    }
  }

  const Engine = {
    DB, newGame, act, endTurn, derive, calcEconomy, regionIssues, localTeam,
    serialize, deserialize, holder, office, oil, cnNum, REGION_OPS,
    eligible, SEASONS, clamp
  };
  root.Engine = Engine;
  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
