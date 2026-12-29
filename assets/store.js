/* 台校 HCM 網頁雛型 v0.4 — 共用狀態儲存層 window.HCMStore
 * 規格依據：5.1 儲存層、5.2 PendingVoucher、5.3 七類拋轉、5.4 會計覆核、2.1 簽核規則、4.1～4.7 業務邏輯。
 * localStorage 鍵前綴 hcm.v03.（不動既有 hcm-side）。
 * 動作類函式一律回傳 { ok:true, ... } 或 { ok:false, error:'訊息' }；查詢類函式直接回傳資料（深拷貝）。
 */
(function () {
  'use strict';

  var PREFIX = 'hcm.v03.';
  var KEYS = ['meta', 'docs', 'approvals', 'budgets', 'vouchers', 'fx', 'accounts', 'tuition', 'depreciation', 'lang'];
  var DATA_KEYS = KEYS.filter(function (k) { return k !== 'lang'; });
  var SEED = window.HCM_SEED || null;

  /* ---------- 網站根目錄（供 sourceUrl 轉成可點連結） ---------- */
  var ROOT = (function () {
    try {
      var s = document.currentScript && document.currentScript.src;
      if (s) return s.replace(/assets\/store\.js(\?.*)?$/, '');
    } catch (e) { /* ignore */ }
    return '';
  })();

  /* ---------- 底層儲存（localStorage 不可用時退回記憶體） ---------- */
  var mem = {};
  var hasLS = (function () {
    try { var k = PREFIX + '__t'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (e) { return false; }
  })();
  function lsGet(k) { return hasLS ? localStorage.getItem(k) : (k in mem ? mem[k] : null); }
  function lsSet(k, v) { if (hasLS) localStorage.setItem(k, v); else mem[k] = v; }
  function lsDel(k) { if (hasLS) localStorage.removeItem(k); else delete mem[k]; }
  function lsKeys() {
    if (!hasLS) return Object.keys(mem);
    var out = []; for (var i = 0; i < localStorage.length; i++) out.push(localStorage.key(i)); return out;
  }

  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function read(key) {
    var raw = lsGet(PREFIX + key);
    if (raw == null) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  }
  function write(key, val, silent) {
    lsSet(PREFIX + key, JSON.stringify(val));
    if (!silent) notify({ key: key, external: false });
  }

  /* ---------- 訂閱（同分頁寫入＋跨分頁 storage 事件） ---------- */
  var subs = [];
  function notify(evt) {
    subs.slice().forEach(function (fn) { try { fn(evt); } catch (e) { if (window.console) console.error(e); } });
  }
  function onChange(fn) {
    if (typeof fn !== 'function') return function () {};
    subs.push(fn);
    return function off() { var i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); };
  }
  window.addEventListener('storage', function (e) {
    if (e.key === null) { notify({ key: '*', external: true }); return; }
    if (e.key && e.key.indexOf(PREFIX) === 0) notify({ key: e.key.slice(PREFIX.length), external: true });
  });

  /* ---------- 格式化與數值工具 ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function toDate(d) {
    if (d instanceof Date) return d;
    if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) { var p = d.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
    return d == null ? new Date() : new Date(d);
  }
  var fmt = {
    num: function (n, digits) {
      if (n === null || n === undefined || n === '' || isNaN(Number(n))) return '';
      var d = digits == null ? 0 : digits;
      return Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    },
    vnd: function (n) { return fmt.num(n, 0); },
    usd: function (n) { return fmt.num(n, 2); },
    date: function (d) { if (!d) return ''; var x = toDate(d); if (isNaN(x)) return String(d); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); },
    dateTime: function (d) { if (!d) return ''; var x = toDate(d); if (isNaN(x)) return String(d); return fmt.date(x) + ' ' + pad(x.getHours()) + ':' + pad(x.getMinutes()); },
    roc: function (d) { if (!d) return ''; var x = toDate(d); if (isNaN(x)) return String(d); return (x.getFullYear() - 1911) + '/' + pad(x.getMonth() + 1) + '/' + pad(x.getDate()); },
    rocMonth: function (ym) { var p = String(ym).split('-'); return (Number(p[0]) - 1911) + '年' + Number(p[1]) + '月'; },
    parseNum: function (v) {
      if (typeof v === 'number') return v;
      if (v === null || v === undefined) return NaN;
      var s = String(v).replace(/[,\s，]/g, '');
      if (s === '' || !/^-?\d+(\.\d+)?$/.test(s)) return NaN;
      return Number(s);
    }
  };
  /* Excel ROUND（四捨五入、遠離零） */
  function round(n, digits) {
    var d = digits == null ? 2 : digits, f = Math.pow(10, d), x = Number(n) * f;
    var r = Math.round(Math.abs(x) + 1e-8) * (x < 0 ? -1 : 1);
    return r / f;
  }
  /* USD ＝ ROUND(VND ÷ 匯率, 2)（S7 公式） */
  function toUsd(vnd, rate) {
    var v = Number(vnd), r = Number(rate);
    if (!isFinite(v) || !isFinite(r) || r <= 0) return null;
    return round(v / r, 2);
  }
  function nowIso() { return new Date().toISOString(); }
  function today() { return fmt.date(new Date()); }

  /* ---------- 單據類型 ---------- */
  var TYPES = {
    PR:              { label: '請購單',       prefix: 'PR', page: 'ga/ga-pr-apply.html' },
    PR_SETTLE:       { label: '請購核銷',     prefix: 'ST', page: 'ga/ga-pay.html' },
    ADVANCE:         { label: '預支單',       prefix: 'AD', page: 'ga/ga-advance.html' },
    ADVANCE_CLEAR:   { label: '預支沖銷',     prefix: 'AC', page: 'ga/ga-advance.html' },
    PETTY_EXPENSE:   { label: '零用金支出',   prefix: 'PE', page: 'ga/ga-petty.html' },
    PETTY_REPLENISH: { label: '零用金撥補',   prefix: 'PF', page: 'ga/ga-petty.html' },
    CASH_INCOME:     { label: '現金收入',     prefix: 'CI', page: 'ga/ga-cash-income.html' },
    AGENCY_RECEIPT:  { label: '代收款',       prefix: 'AR', page: 'ga/ga-agency.html' },
    AGENCY_PAY:      { label: '代付沖轉',     prefix: 'AP', page: 'ga/ga-agency.html' },
    BUDGET_TRANSFER: { label: '預算流用',     prefix: 'BT', page: 'ga/ga-bud-transfer.html' },
    TUITION_RECEIPT: { label: '學費預收',     prefix: 'TR', page: 'ga/ga-fee-tuition.html' }
  };
  var VOUCHER_TYPES = {
    PR_SETTLE: '請購核銷', ADVANCE: '預支申請', ADVANCE_CLEAR: '預支沖銷', PETTY_EXPENSE: '零用金支出',
    PETTY_REPLENISH: '零用金撥補', CASH_INCOME: '現金收入／雜項收入', AGENCY_RECEIPT: '代收款', AGENCY_PAY: '代付沖轉',
    DEPRECIATION: '財產月折舊', TUITION_RECEIPT: '學費預收', TUITION_RECOGNIZE: '學費按月認列'
  };
  var STATUS = { DRAFT: '草稿', IN_PROGRESS: '簽核中', APPROVED: '已通過', REJECTED: '已否決' };
  var V_STATUS = { PENDING: '待覆核', POSTED: '已過帳', REJECTED: '已否決' };
  var ACC_POSTED = '已入帳';
  var ACC_REJECTED = '會計否決，需重開單';
  var PETTY_THRESHOLD = 15000000;

  /* 簽核流程（INFERRED，可於簽核設定頁調整；資料結構不變）。角色以職稱對應 13 位窗口。 */
  function defaultFlows() {
    return {
      PR:              { steps: ['單位主管','總務主任','會計主任','校長'], note: '紙本請購單：校長為最後一關' },
      PR_SIGNED:       { steps: ['會計主任'], note: '已有簽呈：會計主任確認附件為最後確認關；付款階段最後一關亦為會計主任' },
      PR_SETTLE:       { steps: ['驗收','出納組長','總務主任','會計主任','校長'], note: '紙本驗收單' },
      SIGNED_PAYMENT:  { steps: ['出納組長','總務主任','會計主任'], note: '已簽呈付款：會計主任為最後一關' },
      PETTY_ADVANCE:   { steps: ['單位主管','出納組長','總務主任'], note: '零用金預支單，限 VND；≤ 15,000,000 VND 最後一關總務主任；> 15,000,000 VND 加校長' },
      ADVANCE:         { steps: ['單位主管','出納組長', '總務主任', '會計主任', '校長'], note: '依銀行預支單簽章欄（S9）' },
      ADVANCE_CLEAR:   { steps: ['出納組長', '總務主任', '會計主任'], note: '預支沖銷（INFERRED）' },
      PETTY_EXPENSE:   { steps: ['出納組長', '總務主任'], note: '≤ 15,000,000 VND 最後一關總務主任；> 15,000,000 VND 加校長（規則 4.2）' },
      PETTY_REPLENISH: { steps: ['出納組長', '總務主任', '會計主任', '校長'], note: '依「請款」簽核欄（出納組長、總務主任、主辦會計、校長）' },
      CASH_INCOME:     { steps: ['出納組長'], note: '出納登錄收款並確認（INFERRED）' },
      AGENCY_RECEIPT:  { steps: ['出納組長'], note: '出納登錄代收（INFERRED）' },
      AGENCY_PAY:      { steps: ['出納組長', '會計主任', '校長'], note: '依領據簽章欄（出納、會計、校長）' },
      BUDGET_TRANSFER: { steps: ['會計主任'], note: '申請單位 → 會計核准／否決（規格 4.4，INFERRED）' },
      TUITION_RECEIPT: { steps: ['出納組長'], note: '學費收款確認（INFERRED）' }
    };
  }

  /* ---------- 初始化與重設 ---------- */
  function buildSeedState() {
    var s = SEED;
    var meta = {
      seedVersion: s.version, seededAt: nowIso(), currentUser: null, counters: {},
      notes: {
        budget: s.budgets.openNote,
        weeks: s.tuition.weeks.note,
        fxListed: '各銀行掛牌買入／賣出：' + s.fx.listedNote,
        assets: s.depreciation.itemsNote,
        accReject: '會計覆核否決之權限待校方確認'
      }
    };
    var accounts = { list: clone(s.accounts), note: s.accountsNote };
    var budgets = {
      year: s.budgets.year, currency: s.budgets.currency, fxBudget: clone(s.budgets.fxBudget),
      rows: s.budgets.rows.map(function (r) {
        return { account: r.account, name: r.name, unit: r.unit, approved: r.approved, transfer: 0, occupied: 0, consumed: 0, purpose: r.purpose || '' };
      }),
      grandTotal: s.budgets.grandTotal, grandTotalNote: s.budgets.grandTotalNote, units: clone(s.budgets.units),
      openNote: s.budgets.openNote, holds: {}, log: []
    };
    var fx = { banks: clone(s.fx.banks), listedNote: s.fx.listedNote, rates: clone(s.fx.rates), defaultBookRate: s.fx.defaultBookRate, formula: s.fx.formula };
    var tuition = {
      term: s.tuition.term, currency: s.tuition.currency,
      receipts: s.tuition.receipts.map(function (r) { var x = clone(r); x.voucherId = null; x.accStatus = ''; return x; }),
      receiptsNote: s.tuition.receiptsNote, registrationSample: clone(s.tuition.registrationSample),
      basis: s.tuition.basis, basisNote: s.tuition.basisNote, weeks: clone(s.tuition.weeks), recognitions: {}
    };
    var depreciation = clone(s.depreciation);
    depreciation.posted = {};
    var approvals = { flows: defaultFlows(), pettyThreshold: PETTY_THRESHOLD, todoNote: '中間關卡只可「通過」＋備註；最後一關可「通過」或「否決」（規則 1）' };

    var docs = [];
    function seedDoc(type, docNo, date, amountVnd, fields, extra) {
      var d = {
        docNo: docNo, type: type, status: STATUS.APPROVED, title: fields.summary || fields.reason || '',
        requester: null, dept: fields.unit || '總務處', date: date, currency: 'VND', amount: amountVnd, amountVnd: amountVnd,
        fxRate: null, amountUsd: null, fields: fields, attachments: [], steps: [],
        history: [{ step: '資料匯入', action: '匯入', actor: '', note: '校方原始資料（無簽核歷程）', time: s.version }],
        prevDocNo: null, nextDocNo: null, voucherIds: [], accStatus: '', rejectedBy: null,
        createdAt: nowIso(), updatedAt: nowIso(), seed: true
      };
      if (extra) Object.keys(extra).forEach(function (k) { d[k] = extra[k]; });
      docs.push(d);
    }
    s.petty.expenses.concat(s.petty.daily.expenses).forEach(function (e) {
      seedDoc('PETTY_EXPENSE', e.code, e.date, e.expenseVnd, { code: e.code, unit: e.unit, deptCode: e.deptCode, debitAccount: e.debitAccount, debitName: e.debitName, summary: e.summary, sheet: e.sheet });
    });
    var fundings = [
      { date: s.petty.funding[0].date, amountVnd: s.petty.funding[0].amountVnd, sheet: '零' },
      { date: s.petty.daily.funding[0].date, amountVnd: s.petty.daily.funding[0].amountVnd, sheet: '每日報表' },
      { date: s.petty.claim.lines[1].date, amountVnd: s.petty.claim.lines[1].amountVnd, sheet: '請款' }
    ];
    fundings.forEach(function (f, i) {
      seedDoc('PETTY_REPLENISH', 'PF-' + f.date.replace(/-/g, '') + '-S' + (i + 1), f.date, f.amountVnd, { summary: '銀行領取', unit: '總務處（出納）', sheet: f.sheet });
    });
    s.cashIncome.receipts.concat(s.cashIncome.ledger.entries).forEach(function (r) {
      seedDoc('CASH_INCOME', 'CI-' + r.receiptNo, r.date, r.amountVnd, { receiptNo: r.receiptNo, code: r.code, reason: r.reason, category: r.category || '', unit: '總務處（出納）', sheet: r.sheet || s.cashIncome.ledger.sheet });
    });
    s.advances.forEach(function (a) {
      seedDoc('ADVANCE', a.docNo, a.date, a.amountVnd, { summary: a.summary, unit: '', reason: a.summary, sheet: 'S18 預借' }, { fxRate: a.fxRate, amountUsd: a.amountUsd, dept: '' });
    });

    return { meta: meta, docs: docs, approvals: approvals, budgets: budgets, vouchers: [], fx: fx, accounts: accounts, tuition: tuition, depreciation: depreciation };
  }

  function seedAll(silent) {
    if (!SEED) { if (window.console) console.warn('HCMStore：未載入 seed-data.js'); return false; }
    var st = buildSeedState();
    DATA_KEYS.forEach(function (k) { write(k, st[k], true); });
    if (!silent) notify({ key: '*', external: false });
    return true;
  }
  function init() {
    if (!read('meta')) seedAll(true);
    const a = read('approvals');
    if (!a) return;
    const defaults = defaultFlows();
    if (!a.paperVersion) {
      const old = {PR:'總務主任,會計主任,校長',PR_SETTLE:'總務主任,會計主任,校長',ADVANCE:'出納組長,總務主任,會計主任,校長'};
      for (const key of Object.keys(defaults)) {
        const saved = a.flows[key];
        if (!saved || saved.steps.join(',') === old[key]) {
          a.flows[key] = defaults[key];
          if (saved && saved.note && !/INFERRED|依銀行預支單簽章欄/.test(saved.note)) a.flows[key].note = saved.note;
        }
      }
      a.paperVersion = 4;
    }
    if (a.rulesVersion === '0.4.1') return;
    const previous = {
      PR: {steps:'單位主管,總務主任,會計主任,校長,董事長', notes:['紙本請購單']},
      PR_SIGNED: {steps:'會計主任', notes:['已有簽呈：會計確認附件為最後確認關；付款階段校長是否確認待定（OPEN）']},
      SIGNED_PAYMENT: {steps:'出納組長,總務主任,會計主任,校長', notes:['校長關 OPEN']},
      PETTY_ADVANCE: {steps:'單位主管,出納組長,總務主任', notes:['零用金預支單']}
    };
    const upgraded = {};
    for (const key of Object.keys(previous)) {
      const saved = a.flows[key], old = previous[key];
      if (!saved) { a.flows[key] = clone(defaults[key]); upgraded[key] = true; continue; }
      const seq = saved.steps.join(',');
      if (seq === old.steps || seq === defaults[key].steps.join(',')) {
        const next = clone(defaults[key]);
        if (saved.note && !old.notes.includes(saved.note) && saved.note !== next.note) next.note = saved.note;
        a.flows[key] = next;
        upgraded[key] = true;
      }
    }
    a.rulesVersion = '0.4.1';
    write('approvals', a, true);
    migratePending041(upgraded);
  }
  /* 尚未結案、且沿用 v0.4 預設流程的單據一併調整；已結案單據保留原歷程。自訂流程不動。 */
  function migratePending041(upgraded) {
    const list = read('docs') || [];
    const finish = [];
    let changed = false;
    list.forEach(function (d) {
      if (d.status !== STATUS.IN_PROGRESS || !d.steps || !d.steps.length) return;
      const f = d.fields || {};
      let key = '';
      if (d.type === 'PR' && !f.signed) key = 'PR';
      if ((d.type === 'PR_SETTLE' || (d.type === 'ADVANCE_CLEAR' && f.prDocNo)) && isSignedCase(d)) key = 'SIGNED_PAYMENT';
      let old = '', last = '';
      if (key === 'PR') { old = '單位主管,總務主任,會計主任,校長,董事長'; last = '董事長'; }
      if (key === 'SIGNED_PAYMENT') { old = '出納組長,總務主任,會計主任,校長'; last = '校長'; }
      let steps = d.steps;
      if (key && upgraded[key] && d.steps.map(x => x.role).join(',') === old && d.steps[d.steps.length-1].status === '待簽') {
        steps = d.steps.slice(0,-1);
      } else if (d.type === 'ADVANCE' && f.prDocNo && isSignedCase(d)) {
        const current = d.steps.map(x => x.role).join(',');
        const savedFlows = (read('approvals') || {}).flows || {};
        const petty = f.kind === '零用金預支單';
        const configured = (savedFlows[petty ? 'PETTY_ADVANCE' : 'ADVANCE'] || {steps:[]}).steps.join(',');
        if (!petty && configured === '單位主管,出納組長,總務主任,會計主任,校長' && current === configured && d.steps[d.steps.length-1].status === '待簽') {
          steps = d.steps.slice(0,-1);
        } else if (petty && configured === '單位主管,出納組長,總務主任' && current === configured) {
          const c = contactByTitle('會計主任');
          steps = d.steps.concat([{seq:d.steps.length+1,role:'會計主任',assignee:c?c.name:'',status:'待簽',note:'',time:null,isLast:true}]);
        } else return;
      } else return;
      steps.forEach(function (st,i) { st.isLast = i === steps.length-1; });
      d.steps = steps;
      d.history = d.history || [];
      d.history.push({step:'系統',action:'流程更新',actor:'系統',note:'依 v0.4.1 調整簽核關卡，最後一關為 ' + steps[steps.length-1].role,time:nowIso()});
      d.updatedAt = nowIso();
      changed = true;
      if (!steps.some(st => st.status === '待簽')) finish.push(d.docNo);
    });
    if (changed) write('docs', list, true);
    finish.forEach(function (no) { finalizeApproved(no); });
  }
  function reset() {
    lsKeys().forEach(function (k) { if (k && k.indexOf(PREFIX) === 0 && k !== PREFIX + 'lang') lsDel(k); });
    seedAll(false);
    return { ok: true };
  }

  /* ---------- meta、計數器、使用者 ---------- */
  function nextCounter(name) {
    var m = read('meta'); m.counters = m.counters || {};
    m.counters[name] = (m.counters[name] || 0) + 1;
    write('meta', m, true);
    return m.counters[name];
  }
  function newDocNo(type, date) {
    var t = TYPES[type]; var ymd = String(date || today()).replace(/-/g, '').slice(0, 8);
    var n = nextCounter('doc:' + t.prefix + ':' + ymd);
    return t.prefix + '-' + ymd + '-' + String(n).padStart(3, '0');
  }
  function newVoucherId(date) {
    var y = String(date || today()).slice(0, 4);
    var n = nextCounter('pv:' + y);
    return 'PV-' + y + '-' + String(n).padStart(4, '0');
  }
  function getMeta() { return clone(read('meta')); }
  function getCurrentUser() { var m = read('meta'); return (m && m.currentUser) || null; }
  function setCurrentUser(name) { var m = read('meta'); m.currentUser = name || null; write('meta', m); return { ok: true }; }

  /* ---------- 校方窗口（13 位） ---------- */
  function contacts() { return clone(SEED ? SEED.contacts : []); }
  function contactByTitle(title) {
    var t = title === '主辦會計' ? '會計主任' : title;
    var c = contacts().filter(function (x) { return x.title === t; })[0];
    return c || null;
  }
  function personLabel(title) { var c = contactByTitle(title); return c ? (c.title + ' ' + c.name) : title; }
  /* 驗收人候選：職稱含「主任」「組長」「校長」者（4.3，INFERRED） */
  function acceptorCandidates() { return contacts().filter(function (c) { return /主任|組長|校長/.test(c.title); }); }

  /* ---------- 會計科目 ---------- */
  function listAccounts() { var a = read('accounts'); return clone(a ? a.list : []); }
  function getAccount(code) { var c = String(code == null ? '' : code).trim(); return listAccounts().filter(function (a) { return a.code === c; })[0] || null; }
  function accountName(code) { var a = getAccount(code); return a ? a.name : ''; }
  function hasAccount(code) { return !!getAccount(code); }
  function saveAccounts(list) {
    var a = read('accounts') || {}; a.list = clone(list); write('accounts', a); return { ok: true };
  }
  function upsertAccount(acc) {
    if (!acc || !acc.code) return { ok: false, error: '科目編號必填。' };
    var a = read('accounts'); var i = a.list.findIndex(function (x) { return x.code === String(acc.code); });
    var row = { code: String(acc.code), name: acc.name || '', category: acc.category || '', src: acc.src || '匯入' };
    if (i >= 0) a.list[i] = Object.assign(a.list[i], row); else a.list.push(row);
    write('accounts', a); return { ok: true };
  }

  /* ---------- 匯率（4.7） ---------- */
  function getFx() { return clone(read('fx')); }
  function listFx(filter) {
    var f = filter || {};
    return getFx().rates.filter(function (r) {
      if (f.bank && r.bank !== f.bank) return false;
      if (f.date && String(r.date).indexOf(f.date) !== 0) return false;
      if (f.pair && r.pair !== f.pair) return false;
      if (f.kind && r.kind !== f.kind) return false;
      return true;
    });
  }
  function addFxRate(row) {
    var fx = read('fx');
    var r = {
      id: 'FX-' + Date.now() + '-' + Math.floor(Math.random() * 1000), date: row.date || today(), period: row.period || row.date || today(),
      pair: row.pair || 'VND/USD', bank: row.bank || null,
      buy: row.buy == null || row.buy === '' ? null : Number(row.buy), sell: row.sell == null || row.sell === '' ? null : Number(row.sell),
      book: row.book == null || row.book === '' ? null : Number(row.book), actual: row.actual == null || row.actual === '' ? null : Number(row.actual),
      kind: row.kind || '人工', source: row.source || '人工', note: row.note || ''
    };
    fx.rates.push(r); write('fx', fx); return { ok: true, rate: clone(r) };
  }
  function updateFxRate(id, patch) {
    var fx = read('fx'); var r = fx.rates.filter(function (x) { return x.id === id; })[0];
    if (!r) return { ok: false, error: '找不到匯率資料。' };
    Object.keys(patch || {}).forEach(function (k) { if (k !== 'id') r[k] = patch[k]; });
    write('fx', fx); return { ok: true, rate: clone(r) };
  }
  /* 「更新當日匯率」模擬：不連外部 API；掛牌買入／賣出留空（待校方提供），記帳匯率沿用最近一筆記帳匯率。 */
  function simulateDailyUpdate(date) {
    var d = date || today(); var fx = read('fx');
    var books = fx.rates.filter(function (r) { return r.kind === '記帳匯率' && r.pair === 'VND/USD' && r.book; });
    var book = books.length ? books[books.length - 1].book : fx.defaultBookRate;
    var added = 0;
    fx.banks.forEach(function (b) {
      var exists = fx.rates.some(function (r) { return r.date === d && r.bank === b.name && r.pair === 'VND/USD'; });
      if (exists) return;
      fx.rates.push({ id: 'FX-' + d + '-' + b.id, date: d, period: d, pair: 'VND/USD', bank: b.name, buy: null, sell: null, book: book, actual: null,
        kind: '每日匯率', source: '每日更新（雛型模擬）', note: '掛牌買入／賣出' + fx.listedNote + '；記帳匯率沿用最近一筆記帳匯率' });
      added++;
    });
    write('fx', fx); return { ok: true, added: added };
  }
  /* 取得換算匯率：實際交易匯率優先；否則該銀行該日記帳匯率；否則預設記帳匯率 26,500 */
  function resolveRate(opts) {
    var o = opts || {};
    var actual = Number(o.actualRate);
    if (actual > 0) return { rate: actual, source: '實際交易匯率' };
    var fx = read('fx');
    if (o.bank || o.date) {
      var hit = fx.rates.filter(function (r) {
        return r.pair === (o.pair || 'VND/USD') && (!o.bank || r.bank === o.bank) && (!o.date || r.date === o.date) && (r.book || r.actual);
      });
      if (hit.length) { var h = hit[hit.length - 1]; return { rate: h.book || h.actual, source: (h.bank || '') + ' ' + h.date + ' ' + h.kind }; }
    }
    return { rate: fx.defaultBookRate, source: '預設記帳匯率' };
  }

  /* ---------- 預算（4.1、4.4） ---------- */
  function calcRemaining(r) { return round(Number(r.approved || 0) + Number(r.transfer || 0) - Number(r.occupied || 0) - Number(r.consumed || 0), 2); }
  function decorateBudget(r) { var x = clone(r); x.remaining = calcRemaining(r); x.available = x.remaining; return x; }
  function getBudgets() { var b = clone(read('budgets')); b.rows = b.rows.map(decorateBudget); return b; }
  function listBudgets() { return getBudgets().rows; }
  function getBudget(account) { return listBudgets().filter(function (r) { return r.account === String(account); })[0] || null; }
  function budgetShortMessage(code, name, avail, amt) {
    return '預算不足：科目 ' + code + ' ' + name + ' 可用 ' + fmt.usd(avail) + ' USD，本次申請 ' + fmt.usd(amt) + ' USD。可先申請跨科目流用。';
  }
  /* 送單前檢核：金額（USD）＞ 可用數 → 阻擋（是否允許超支 OPEN，雛型預設阻擋） */
  function checkBudget(account, amountUsd) {
    var b = getBudget(account);
    if (!b) return { ok: false, error: '科目 ' + account + ' 無預算資料。', available: 0 };
    var amt = round(amountUsd, 2);
    if (!(amt >= 0)) return { ok: false, error: '金額格式錯誤。', available: b.available };
    if (amt > b.available) return { ok: false, error: budgetShortMessage(b.account, b.name, b.available, amt), available: b.available };
    return { ok: true, available: b.available, after: round(b.available - amt, 2) };
  }
  function budgetLog(bud, action, account, usd, docNo) {
    bud.log = bud.log || [];
    bud.log.push({ time: nowIso(), action: action, account: account, usd: usd, docNo: docNo || '' });
  }
  function holdBudget(docNo, account, usd) {
    var bud = read('budgets'); var r = bud.rows.filter(function (x) { return x.account === String(account); })[0];
    if (!r) return { ok: false, error: '科目 ' + account + ' 無預算資料。' };
    if (bud.holds[docNo]) return { ok: true };
    r.occupied = round(r.occupied + usd, 2);
    bud.holds[docNo] = { account: r.account, usd: round(usd, 2) };
    budgetLog(bud, '占用', r.account, usd, docNo);
    write('budgets', bud); return { ok: true };
  }
  function releaseBudget(docNo) {
    var bud = read('budgets'); var h = bud.holds[docNo];
    if (!h) return { ok: true, released: 0 };
    var r = bud.rows.filter(function (x) { return x.account === h.account; })[0];
    if (r) r.occupied = round(Math.max(0, r.occupied - h.usd), 2);
    delete bud.holds[docNo];
    budgetLog(bud, '釋放占用', h.account, h.usd, docNo);
    write('budgets', bud); return { ok: true, released: h.usd };
  }
  /* 核銷過帳：已占轉已核銷（holdDocNo 的占用釋放，實際金額記入已核銷） */
  function consumeBudget(holdDocNo, account, usd, refDocNo) {
    var bud = read('budgets'); var h = holdDocNo ? bud.holds[holdDocNo] : null;
    var acct = account || (h && h.account);
    var r = bud.rows.filter(function (x) { return x.account === String(acct); })[0];
    if (!r) return { ok: false, error: '科目 ' + acct + ' 無預算資料。' };
    if (h) { r.occupied = round(Math.max(0, r.occupied - h.usd), 2); delete bud.holds[holdDocNo]; }
    var amt = usd == null ? (h ? h.usd : 0) : round(usd, 2);
    r.consumed = round(r.consumed + amt, 2);
    budgetLog(bud, '已占轉已核銷', r.account, amt, refDocNo || holdDocNo);
    write('budgets', bud); return { ok: true };
  }
  function applyTransfer(fromAcct, toAcct, usd, docNo) {
    var bud = read('budgets');
    var f = bud.rows.filter(function (x) { return x.account === String(fromAcct); })[0];
    var t = bud.rows.filter(function (x) { return x.account === String(toAcct); })[0];
    if (!f || !t) return { ok: false, error: '流用科目無預算資料。' };
    if (round(usd, 2) > calcRemaining(f)) return { ok: false, error: '來源科目可用數不足，無法流用。' };
    f.transfer = round(f.transfer - usd, 2); t.transfer = round(t.transfer + usd, 2);
    budgetLog(bud, '流用轉出', f.account, -usd, docNo); budgetLog(bud, '流用轉入', t.account, usd, docNo);
    write('budgets', bud); return { ok: true };
  }
  function checkTransfer(fromAcct, toAcct, usd) {
    if (!fromAcct || !toAcct) return { ok: false, error: '請選擇來源科目與目的科目。' };
    if (String(fromAcct) === String(toAcct)) return { ok: false, error: '跨科目流用之來源與目的科目不可相同。' };
    var f = getBudget(fromAcct); if (!f) return { ok: false, error: '科目 ' + fromAcct + ' 無預算資料。' };
    if (!getBudget(toAcct)) return { ok: false, error: '科目 ' + toAcct + ' 無預算資料。' };
    var amt = round(usd, 2);
    if (!(amt > 0)) return { ok: false, error: '流用金額須大於 0。' };
    if (amt > f.available) return { ok: false, error: '來源科目可用數不足，無法流用。', available: f.available };
    return { ok: true, available: f.available };
  }
  function importBudgets(rows) {
    var bud = read('budgets');
    (rows || []).forEach(function (row) {
      var code = String(row.account).trim();
      var r = bud.rows.filter(function (x) { return x.account === code; })[0];
      if (r) { r.approved = Number(row.approved); if (row.name) r.name = row.name; if (row.unit) r.unit = row.unit; }
      else bud.rows.push({ account: code, name: row.name || accountName(code), unit: row.unit || '', approved: Number(row.approved), transfer: 0, occupied: 0, consumed: 0, purpose: row.purpose || '' });
    });
    write('budgets', bud); return { ok: true, count: (rows || []).length };
  }

  /* ---------- 零用金門檻（4.2） ---------- */
  function pettyFinalRole(amountVnd) { return Number(amountVnd) > PETTY_THRESHOLD ? '校長' : '總務主任'; }
  function pettyThresholdMessage(amountVnd) {
    return Number(amountVnd) > PETTY_THRESHOLD ? '本筆 > 15,000,000 VND：需校長核准' : '本筆 ≤ 15,000,000 VND：總務主任核准';
  }

  /* ---------- 請購驗收人（4.3） ---------- */
  var PAY_METHODS = { SELF: '自購（墊付）', ADVANCE: '預支', GA_BUY: '總務代買' };
  function validateAcceptor(payMethod, requester, acceptor) {
    if (payMethod === 'GA_BUY') return { ok: true, acceptor: requester };
    if (!acceptor) return { ok: false, error: '請選擇驗收人。' };
    if (requester && acceptor === requester) return { ok: false, error: '驗收人不可為請購人本人，請選擇其他一、二級主管／組長或校長。' };
    return { ok: true, acceptor: acceptor };
  }

  /* ---------- 學費認列（2.3、4.5） ---------- */
  /* months：[{month, weeks}]；當月認列＝總額×當月週數÷總週數，四捨五入；最後一個上課月＝總額−前面合計 */
  function computeRecognition(total, months, digits) {
    var d = digits == null ? 0 : digits;
    var list = (months || []).map(function (m) { return { month: m.month, weeks: Math.max(0, Number(m.weeks) || 0) }; });
    var totalWeeks = list.reduce(function (s, m) { return s + m.weeks; }, 0);
    if (!totalWeeks) return { totalWeeks: 0, rows: list.map(function (m) { return { month: m.month, weeks: m.weeks, amount: 0 }; }), sum: 0 };
    var lastIdx = -1; list.forEach(function (m, i) { if (m.weeks > 0) lastIdx = i; });
    var acc = 0;
    var rows = list.map(function (m, i) {
      var amt;
      if (m.weeks === 0) amt = 0;
      else if (i === lastIdx) amt = round(Number(total) - acc, d);
      else amt = round(Number(total) * m.weeks / totalWeeks, d);
      acc = round(acc + amt, d);
      return { month: m.month, weeks: m.weeks, amount: amt };
    });
    return { totalWeeks: totalWeeks, rows: rows, sum: acc };
  }
  function getTuition() { return clone(read('tuition')); }
  function tuitionRevenueAccount(klass) {
    var s = String(klass || '').trim();
    if (/^K/i.test(s) || /幼/.test(s)) return '411101';
    var g = parseInt(s, 10);
    if (g >= 1 && g <= 6) return '411102';
    if (g >= 7 && g <= 9) return '411103';
    if (g >= 10 && g <= 12) return '411104';
    return '4111';
  }
  function tuitionBasisAmount(r, basis) { return Number(r[basis || 'tuitionNet']) || 0; }
  function tuitionSchedule() {
    var t = read('tuition');
    var total = t.receipts.reduce(function (s, r) { return s + tuitionBasisAmount(r, t.basis); }, 0);
    var res = computeRecognition(total, t.weeks.months, 0);
    res.total = total; res.term = t.term; res.demo = !!t.weeks.demo; res.note = t.weeks.note;
    res.rows.forEach(function (row) { var rec = t.recognitions[row.month]; row.voucherId = rec ? rec.voucherId : null; row.accStatus = rec ? rec.accStatus : ''; });
    return res;
  }
  function setWeeks(month, weeks) {
    var t = read('tuition'); var w = Math.max(0, parseInt(weeks, 10) || 0);
    var m = t.weeks.months.filter(function (x) { return x.month === month; })[0];
    if (m) m.weeks = w; else { t.weeks.months.push({ month: month, weeks: w }); t.weeks.months.sort(function (a, b) { return a.month < b.month ? -1 : 1; }); }
    write('tuition', t); return { ok: true };
  }
  function removeWeekMonth(month) {
    var t = read('tuition'); t.weeks.months = t.weeks.months.filter(function (x) { return x.month !== month; });
    write('tuition', t); return { ok: true };
  }
  function setWeeksConfirmed(confirmed) {
    var t = read('tuition'); t.weeks.demo = !confirmed; t.weeks.note = confirmed ? '已依校方校曆確認' : SEED.tuition.weeks.note;
    write('tuition', t); return { ok: true };
  }

  /* ---------- 單據 CRUD 與簽核（2.1） ---------- */
  function loadDocs() { return read('docs') || []; }
  function saveDocs(list) { write('docs', list); }
  function findIdx(list, docNo) { for (var i = 0; i < list.length; i++) if (list[i].docNo === docNo) return i; return -1; }
  function getDoc(docNo) { var l = loadDocs(); var i = findIdx(l, docNo); return i >= 0 ? clone(l[i]) : null; }
  function listDocs(filter) {
    var f = filter || {};
    return clone(loadDocs().filter(function (d) {
      if (f.type && (Array.isArray(f.type) ? f.type.indexOf(d.type) < 0 : d.type !== f.type)) return false;
      if (f.status && d.status !== f.status) return false;
      if (f.requester && d.requester !== f.requester) return false;
      return true;
    }));
  }
  function computeAmounts(d) {
    var amt = Number(d.amount);
    if (d.currency === 'USD') { d.amountUsd = isFinite(amt) ? round(amt, 2) : null; d.amountVnd = null; }
    else {
      d.amountVnd = isFinite(amt) ? amt : null;
      if (!d.fxRate) d.fxRate = resolveRate({ actualRate: d.fields && d.fields.actualRate, bank: d.fields && d.fields.bank, date: d.fields && d.fields.rateDate }).rate;
      d.amountUsd = d.amountVnd == null ? null : toUsd(d.amountVnd, d.fxRate);
    }
  }
  function createDoc(type, data) {
    if (!TYPES[type]) return { ok: false, error: '未知的單據類型：' + type };
    var x = data || {};
    var currencyError = pettyCurrencyError({type:type,currency:x.currency || 'VND',fields:x.fields || {}});
    if (currencyError) return {ok:false,error:currencyError};
    var date = x.date || today();
    var d = {
      docNo: newDocNo(type, date), type: type, status: STATUS.DRAFT, title: x.title || '',
      requester: x.requester || getCurrentUser(), dept: x.dept || '', date: date,
      currency: x.currency || 'VND', amount: x.amount == null ? null : Number(x.amount), amountVnd: null, amountUsd: null,
      fxRate: x.fxRate ? Number(x.fxRate) : null, fields: clone(x.fields || {}), attachments: clone(x.attachments || []),
      steps: [], history: [], prevDocNo: x.prevDocNo || null, nextDocNo: null, prevHistory: x.prevHistory || null,
      voucherIds: [], accStatus: '', rejectedBy: null, createdAt: nowIso(), updatedAt: nowIso(), seed: false
    };
    computeAmounts(d);
    var l = loadDocs(); l.push(d); saveDocs(l);
    return { ok: true, doc: clone(d) };
  }
  function canEdit(doc) { return !!doc && doc.status === STATUS.DRAFT; }
  function updateDoc(docNo, patch) {
    var l = loadDocs(); var i = findIdx(l, docNo); if (i < 0) return { ok: false, error: '找不到單據 ' + docNo + '。' };
    var d = l[i];
    if (!canEdit(d)) return { ok: false, error: '單據狀態為「' + d.status + '」，不可編輯。' };
    var p = patch || {};
    var currencyError = pettyCurrencyError({type:d.type,currency:'currency' in p ? p.currency : d.currency,
      fields:p.fields ? Object.assign({},d.fields,p.fields) : d.fields});
    if (currencyError) return {ok:false,error:currencyError};
    ['title', 'requester', 'dept', 'date', 'currency', 'amount', 'fxRate'].forEach(function (k) { if (k in p) d[k] = p[k]; });
    if (p.attachments) d.attachments = clone(p.attachments);
    if (p.fields) d.fields = Object.assign({}, d.fields, clone(p.fields));
    if ('amount' in p) d.amount = p.amount == null || p.amount === '' ? null : Number(p.amount);
    if ('fxRate' in p) d.fxRate = p.fxRate ? Number(p.fxRate) : null;
    computeAmounts(d); d.updatedAt = nowIso();
    saveDocs(l); return { ok: true, doc: clone(d) };
  }
  function deleteDoc(docNo) {
    var l = loadDocs(); var i = findIdx(l, docNo); if (i < 0) return { ok: false, error: '找不到單據 ' + docNo + '。' };
    if (!canEdit(l[i])) return { ok: false, error: '只有草稿可以刪除。' };
    l.splice(i, 1); saveDocs(l); return { ok: true };
  }

  /* 附件：只存檔名、大小、型別、時間（不存內容）；預覽由頁面以 URL.createObjectURL 自行處理 */
  function attachmentMeta(file) {
    return { name: file && file.name || '', size: file && file.size || 0, type: file && file.type || '', time: nowIso() };
  }
  function addAttachment(docNo, fileOrMeta) {
    var l = loadDocs(); var i = findIdx(l, docNo); if (i < 0) return { ok: false, error: '找不到單據 ' + docNo + '。' };
    if (!canEdit(l[i])) return { ok: false, error: '單據已送出，不可再修改附件。' };
    var m = attachmentMeta(fileOrMeta); if (fileOrMeta && fileOrMeta.time) m.time = fileOrMeta.time;
    l[i].attachments.push(m); l[i].updatedAt = nowIso(); saveDocs(l);
    return { ok: true, attachment: m };
  }
  function removeAttachment(docNo, index) {
    var l = loadDocs(); var i = findIdx(l, docNo); if (i < 0) return { ok: false, error: '找不到單據 ' + docNo + '。' };
    if (!canEdit(l[i])) return { ok: false, error: '單據已送出，不可再修改附件。' };
    l[i].attachments.splice(index, 1); saveDocs(l); return { ok: true };
  }

  /* 以關聯請購單判斷是否為已簽呈案件，避免舊草稿缺少 signedPayment 而走錯流程 */
  function isSignedCase(doc) {
    const f = doc.fields || {};
    let no = f.prDocNo;
    if (!no && doc.type === 'ADVANCE_CLEAR' && f.advanceDocNo) {
      const adv = getDoc(f.advanceDocNo);
      no = adv && adv.fields.prDocNo;
    }
    if (no) {
      const pr = getDoc(no);
      if (pr && pr.type === 'PR') return !!pr.fields.signed;
    }
    return !!f.signedPayment;
  }
  function addPrincipal(steps) {
    if (steps[steps.length-1] !== '校長') {
      steps = steps.filter(function (s) { return s !== '校長'; });
      steps.push('校長');
    }
    return steps;
  }
  function flowFor(doc) {
    var flows = (read('approvals') || {}).flows || defaultFlows();
    var key = doc.type;
    const f = doc.fields || {};
    if (doc.type === 'PR' && f.signed) key = 'PR_SIGNED';
    if (key === 'ADVANCE' && f.kind === '零用金預支單') key = 'PETTY_ADVANCE';
    var signed = ['PR_SETTLE','ADVANCE','ADVANCE_CLEAR'].indexOf(doc.type) >= 0 &&
      (doc.type !== 'ADVANCE_CLEAR' || f.prDocNo || f.advanceDocNo || f.signedPayment) && isSignedCase(doc);
    if (key === 'PR_SETTLE' && signed) key = 'SIGNED_PAYMENT';
    if (key === 'ADVANCE_CLEAR' && (f.prDocNo || signed)) key = signed ? 'SIGNED_PAYMENT' : 'PR_SETTLE';
    var steps = clone((flows[key] || { steps: [] }).steps);
    var amount = doc.amountVnd != null ? doc.amountVnd : doc.amount;
    if (doc.type === 'PETTY_EXPENSE' || (doc.type === 'ADVANCE' && f.kind === '零用金預支單')) {
      steps = steps.filter(function (s) { return s !== '校長'; });
      if (pettyFinalRole(amount) === '校長') steps.push('校長');
    }
    if (doc.type === 'ADVANCE' && signed) {
      if (steps[steps.length-1] !== '會計主任') {
        steps = steps.filter(function (s) { return s !== '校長' && s !== '會計主任'; });
        steps.push('會計主任');
      }
    }
    if (doc.type === 'PR_SETTLE' || doc.type === 'ADVANCE_CLEAR') {
      if (signed) {
        /* 已簽呈案件優先：核銷與預支沖銷皆由會計主任做最後一關 */
        if (steps[steps.length-1] !== '會計主任') {
          steps = steps.filter(function (s) { return s !== '校長' && s !== '會計主任'; });
          steps.push('會計主任');
        }
      } else {
        const adv = doc.type === 'ADVANCE_CLEAR' && f.advanceDocNo ? getDoc(f.advanceDocNo) : null;
        const petty = f.payment === '零用金' || (adv && adv.fields.kind === '零用金預支單');
        const vnd = Math.max(Number(f.vnd != null ? f.vnd : amount) || 0,
          adv && adv.fields.kind === '零用金預支單' ? Number(adv.amountVnd || adv.amount) || 0 : 0);
        if (petty && vnd > PETTY_THRESHOLD) steps = addPrincipal(steps);
      }
    }
    return steps;
  }
  function previewSteps(doc) {
    return flowFor(doc).map(function (role) { var c = contactByTitle(role); return { role: role, assignee: role === '驗收' ? doc.fields.acceptor : c ? c.name : '' }; });
  }
  function getFlows() { return clone((read('approvals') || {}).flows || defaultFlows()); }
  function setFlow(key, steps, note) {
    var a = read('approvals'); a.flows[key] = { steps: clone(steps || []), note: note == null ? (a.flows[key] && a.flows[key].note) || '' : note };
    write('approvals', a); return { ok: true };
  }

  function live(d) { return d && d.status !== STATUS.REJECTED && d.accStatus !== ACC_REJECTED; }
  function related(no, type, except) {
    return listDocs({type}).find(d => d.docNo !== except && d.fields.prDocNo === no && live(d));
  }
  function totals(rows, vat, currency) {
    const digits = currency === 'USD' ? 2 : 0;
    const filled = n => n != null && n !== '';
    const valid = n => filled(n) && Number.isFinite(+n) && +n >= 0;
    if (!rows.length || !valid(vat) || +vat > 100) return {error:'請檢查明細及 VAT 稅率（0～100%）。'};
    let subtotal = 0;
    for (const r of rows) {
      if (!String(r.name || '').trim() || ![r.qty,r.price,r.actual,r.estimate].filter(filled).every(valid) ||
          !valid(filled(r.actual) ? r.actual : r.estimate)) return {error:'每列須填物品名稱及預估或實際付款金額，數值不可為負。'};
      subtotal += +(filled(r.actual) ? r.actual : r.estimate);
    }
    subtotal = round(subtotal,digits);
    const tax = round(subtotal * vat / 100,digits);
    return {subtotal,tax,total:round(subtotal+tax,digits),allActual:rows.every(r => filled(r.actual))};
  }
  function checkSpend(pr,usd) {
    const b = getBudget(pr.fields.budgetAccount);
    const held = read('budgets').holds[pr.docNo]?.usd || 0;
    if (!b || !Number.isFinite(usd) || usd > round(b.available + held,2)) return {ok:false,error:'核銷超過可用預算加本單占用，無法送出。'};
    return {ok:true,extra:round(Math.max(0,usd-held),2)};
  }
  var PETTY_CURRENCY_ERROR = '零用金只能使用越盾（VND），請改用越盾，或改以庫存現金、銀行存款支付。';
  function pettyCurrencyError(d) {
    if (!d) return null;
    const f = d.fields || {};
    let petty = d.type === 'PETTY_EXPENSE' || d.type === 'PETTY_REPLENISH';
    if (d.type === 'ADVANCE' && (f.kind === '零用金預支單' || f.payMethod === '零用金')) petty = true;
    if (['PR','PR_SETTLE','ADVANCE_CLEAR'].includes(d.type) && (f.payment === '零用金' || f.payMethod === '零用金')) petty = true;
    if (d.type === 'ADVANCE_CLEAR' && f.advanceDocNo) {
      const adv = getDoc(f.advanceDocNo);
      if (adv && adv.fields.kind === '零用金預支單') petty = true;
    }
    if (!petty) return null;
    const bad = c => c != null && c !== '' && c !== 'VND';
    if (bad(d.currency) || bad(f.currency) || bad(f.paymentCurrency)) return PETTY_CURRENCY_ERROR;
    return null;
  }
  function acceptanceCurrencyError(pr,f) {
    if (f.payment !== '零用金') return null;
    const bad = c => c != null && c !== '' && c !== 'VND';
    if ((pr && bad(pr.currency)) || bad(f.currency) || bad(f.paymentCurrency)) return PETTY_CURRENCY_ERROR;
    return null;
  }
  function paymentError(f) {
    if (f.payment === '零用金') {
      const pr = f.prDocNo ? getDoc(f.prDocNo) : null;
      const currencyError = acceptanceCurrencyError(pr,f);
      if (currencyError) return currencyError;
    }
    if (!(f.rate > 0 && f.vnd > 0) || !f.acceptedAt || !f.expenseDate || !f.bookDate || !f.result ||
        !Number.isInteger(f.count) || f.count < 0) return '請確認日期、驗收結果、金額、匯率及附件張數。';
    if (!['零用金','庫存現金','銀行存款'].includes(f.payment)) return '請選擇付款方式。';
    if (f.payment === '銀行存款' && getAccount(f.bankAccount)?.category !== '銀行') return '請選擇銀行帳戶。';
  }
  function recordAcceptance(no, data) {
    const list = loadDocs(), pr = list.find(d => d.docNo === no);
    const adv = related(no,'ADVANCE'), clear = related(no,'ADVANCE_CLEAR'), f = clone(data);
    if (!adv || adv.status !== STATUS.APPROVED || !pr || pr.status !== STATUS.APPROVED || pr.fields.payMethod !== 'ADVANCE' ||
        (clear && !canEdit(clear)))
      return {ok:false,error:'請確認預支已通過且尚未送沖銷。'};
    if (f.acceptor !== pr.fields.acceptor || f.advanceDocNo !== adv.docNo) return {ok:false,error:'驗收人或預支單不符。'};
    const currencyError = acceptanceCurrencyError(pr,f) || acceptanceCurrencyError(adv,f);
    if (currencyError) return {ok:false,error:currencyError};
    const error = paymentError(f);
    if (error) return {ok:false,error};
    const check = checkSpend(pr,toUsd(f.vnd,f.rate));
    if (!check.ok) return check;
    f.amount = adv.currency === 'USD' ? toUsd(f.vnd,f.rate) : f.vnd;
    f.refund = round(adv.amount-f.amount,2);
    pr.fields.acceptance = f;
    pr.updatedAt = nowIso();
    pr.history.push({step:'驗收',action:'登錄',actor:f.acceptor,note:f.result,time:pr.updatedAt});
    saveDocs(list);
    return {ok:true};
  }
  function validatePaper(d) {
    const f = d.fields;
    if (d.type === 'PR') {
      if (f.fullInvoice && f.payMethod === 'ADVANCE') return '預支案須經驗收沖銷，請取消全額發票同時送。';
      if (f.rows) {
        if (f.vat == null || f.vat === '') f.vat = 0;
        const t = totals(f.rows,f.vat,d.currency);
        if (t.error || t.total !== d.amount) return t.error || '請購合計不符。';
      }
      return;
    }
    if (!['ADVANCE','ADVANCE_CLEAR','PR_SETTLE'].includes(d.type)) return;
    let adv;
    if (d.type === 'ADVANCE_CLEAR') {
      if (!(d.amount > 0)) return '核銷金額須大於 0。';
      adv = getDoc(f.advanceDocNo);
      if (!live(adv) || adv.type !== 'ADVANCE' || adv.status !== STATUS.APPROVED || adv.currency !== d.currency) return '原預支單尚未通過或幣別不符。';
      if (listDocs({type:d.type}).some(x => live(x) && x.docNo !== d.docNo && x.fields.advanceDocNo === adv.docNo)) return '已有沖銷單。';
      f.prDocNo = adv.fields.prDocNo;
      f.advanceAmount = adv.amount;
      f.actualAmount = d.amount;
      f.refund = round(adv.amount-d.amount,2);
      if (!f.prDocNo) return;
    }
    const pr = getDoc(f.prDocNo);
    if (d.type === 'ADVANCE') {
      if (!(d.amount > 0)) return '預支金額須為正數。';
      if (f.payMethod === '匯款' && getAccount(f.bankAccount)?.category !== '銀行') return '請選擇匯款銀行帳戶。';
      if (f.kind === '零用金預支單' && f.payMethod !== '現金') return '零用金預支限越幣現金。';
      if (!f.prDocNo) return;
    }
    if (!live(pr) || pr.type !== 'PR' || pr.status !== STATUS.APPROVED || pr.fields.fullInvoice ||
        (pr.fields.payMethod === 'ADVANCE') !== (d.type !== 'PR_SETTLE')) return '請購單未通過或付款方式不符。';
    if (related(pr.docNo,d.type,d.docNo)) return '請購單已有有效預支或核銷單，不可重複。';
    if (d.type === 'ADVANCE') {
      if (pr.currency !== d.currency || d.amount > pr.amount) return '預支須與請購同幣別且不可超過請購金額。';
      return;
    }
    if (adv) {
      const a = pr.fields.acceptance;
      if (!a || a.advanceDocNo !== adv.docNo || a.amount !== d.amount) return '須先驗收且沖銷金額須與驗收一致。';
      Object.assign(f,a,{actualAccount:f.actualAccount || a.debitAccount,refundAccount:paymentAccount(a,d.currency)});
      d.attachments = (a.files || []).concat(f.extraFiles || []);
      f.count = a.count + (f.extraFiles || []).length;
      d.fxRate = a.rate;
      computeAmounts(d);
    }
    f.signedPayment = !!pr.fields.signed;
    f.budgetAccount = pr.fields.budgetAccount;
    if (f.acceptor !== pr.fields.acceptor || d.currency !== pr.currency || f.rate !== d.fxRate ||
        (d.currency === 'USD' ? toUsd(f.vnd,f.rate) : f.vnd) !== d.amount) return '請確認指定驗收人、金額及匯率。';
    const error = paymentError(f);
    if (error) return error;
    const c = checkSpend(pr,d.amountUsd);
    if (!c.ok) return c.error;
    f.extraHold = c.extra;
  }
  function validateForSubmit(d) {
    var f = d.fields || {};
    const currencyError = pettyCurrencyError(d); if (currencyError) return currencyError;
    if (d.amount == null || !isFinite(Number(d.amount)) || Number(d.amount) < 0) return '金額須為非負數字。';
    const paperError = validatePaper(d); if (paperError) return paperError;
    if (d.type === 'PR') {
      if (f.signed && !(d.attachments && d.attachments.length)) return '已勾選「已有簽呈」，請先上傳簽呈掃描檔。';
      if (f.payMethod) { var a = validateAcceptor(f.payMethod, d.requester, f.acceptor); if (!a.ok) return a.error; }
      if (f.budgetAccount) { var c = checkBudget(f.budgetAccount, d.amountUsd); if (!c.ok) return c.error; }
      else return '請選擇預算科目。';
    }
    if (d.type === 'BUDGET_TRANSFER') { var t = checkTransfer(f.fromAccount, f.toAccount, d.amountUsd); if (!t.ok) return t.error; }
    return null;
  }
  function submit(docNo, note) {
    var l = loadDocs(); var i = findIdx(l, docNo); if (i < 0) return { ok: false, error: '找不到單據 ' + docNo + '。' };
    var d = l[i];
    if (d.status !== STATUS.DRAFT) return { ok: false, error: '只有草稿可以送出。' };
    computeAmounts(d);
    var err = validateForSubmit(d); if (err) return { ok: false, error: err };
    var roles = flowFor(d);
    d.steps = roles.map(function (role, idx) {
      var c = contactByTitle(role);
      return { seq: idx + 1, role: role, assignee: role === '驗收' ? d.fields.acceptor : c ? c.name : '', status: '待簽', note: '', time: null, isLast: idx === roles.length - 1 };
    });
    d.history.push({ step: '申請', action: '送出', actor: d.requester || '', note: note || '', time: nowIso() });
    d.status = STATUS.IN_PROGRESS; d.updatedAt = nowIso();
    saveDocs(l);
    if (d.type === 'PR' && d.fields.budgetAccount) {
      var h = holdBudget(d.docNo, d.fields.budgetAccount, d.amountUsd || 0);
      if (!h.ok) return h;
    }
    if (['PR_SETTLE','ADVANCE_CLEAR'].includes(d.type) && d.fields.extraHold) holdBudget(d.docNo,d.fields.budgetAccount,d.fields.extraHold);
    if (!d.steps.length) return finalizeApproved(d.docNo);
    return { ok: true, doc: getDoc(docNo) };
  }
  function currentStep(doc) {
    if (!doc || doc.status !== STATUS.IN_PROGRESS) return null;
    return (doc.steps || []).filter(function (s) { return s.status === '待簽'; })[0] || null;
  }
  /* 中間關卡只有「通過」；最後一關可「通過」或「否決」 */
  function allowedActions(doc) {
    var s = currentStep(doc); if (!s) return [];
    return s.isLast ? ['通過', '否決'] : ['通過'];
  }
  function canReject(doc) { return allowedActions(doc).indexOf('否決') >= 0; }

  function approve(docNo, note, actor) {
    var l = loadDocs(); var i = findIdx(l, docNo); if (i < 0) return { ok: false, error: '找不到單據 ' + docNo + '。' };
    var d = l[i]; var s = currentStep(d);
    if (!s) return { ok: false, error: '單據不在簽核中。' };
    var currencyError = pettyCurrencyError(d);
    if (currencyError) return {ok:false,error:currencyError};
    if (s.isLast && d.type === 'BUDGET_TRANSFER') {
      var t = checkTransfer(d.fields.fromAccount, d.fields.toAccount, d.amountUsd); if (!t.ok) return t;
    }
    s.status = '通過'; s.note = note || ''; s.time = nowIso(); s.actor = actor || s.assignee;
    d.history.push({ step: s.role, action: '通過', actor: s.actor, note: s.note, time: s.time });
    d.updatedAt = nowIso();
    saveDocs(l);
    if (s.isLast) return finalizeApproved(docNo);
    return { ok: true, doc: getDoc(docNo) };
  }
  function finalizeApproved(docNo) {
    var l = loadDocs(); var i = findIdx(l, docNo); var d = l[i];
    if (d.type === 'ADVANCE_CLEAR') {
      const adv = l.find(x => x.docNo === d.fields.advanceDocNo);
      if (adv) Object.assign(adv.fields,{clearDate:d.fields.clearDate || d.date,clearAmount:d.amount});
    }
    d.status = STATUS.APPROVED; d.updatedAt = nowIso(); saveDocs(l);
    var res = { ok: true };
    if (d.type === 'BUDGET_TRANSFER') {
      var t = applyTransfer(d.fields.fromAccount, d.fields.toAccount, d.amountUsd, d.docNo); if (!t.ok) return t;
    } else if (d.type === 'PR') {
      if (d.fields.fullInvoice) res.voucher = postVoucher('PR_SETTLE', d).voucher;
    } else if (VOUCHER_TYPES[d.type]) {
      var v = postVoucher(d.type, d); if (!v.ok) { res.warning = v.error; } else res.voucher = v.voucher;
    }
    res.doc = getDoc(docNo);
    return res;
  }
  function reject(docNo, note, actor) {
    var l = loadDocs(); var i = findIdx(l, docNo); if (i < 0) return { ok: false, error: '找不到單據 ' + docNo + '。' };
    var d = l[i]; var s = currentStep(d);
    if (!s) return { ok: false, error: '單據不在簽核中。' };
    if (!s.isLast) return { ok: false, error: '中間關卡只能「通過」並填寫備註；否決限最後一關（' + d.steps[d.steps.length - 1].role + '）。' };
    if (!String(note || '').trim()) return {ok:false,error:'否決必須填寫備註。'};
    s.status = '否決'; s.note = note || ''; s.time = nowIso(); s.actor = actor || s.assignee;
    d.history.push({ step: s.role, action: '否決', actor: s.actor, note: s.note, time: s.time });
    d.status = STATUS.REJECTED; d.rejectedBy = s.role; d.updatedAt = nowIso();
    saveDocs(l);
    releaseBudget(docNo);
    return { ok: true, doc: getDoc(docNo) };
  }
  function canReopen(doc) { return !!doc && !doc.nextDocNo && (doc.status === STATUS.REJECTED || doc.accStatus === ACC_REJECTED); }
  /* 重新開單：複製內容產生新單號（草稿），prevDocNo 指向原單 */
  function reopen(docNo) {
    var o = getDoc(docNo); if (!o) return { ok: false, error: '找不到單據 ' + docNo + '。' };
    if (!canReopen(o)) return { ok: false, error: o.nextDocNo ? '此單已重新開單：' + o.nextDocNo : '只有已否決（或會計否決）的單據可以重新開單。' };
    var r = createDoc(o.type, {
      title: o.title, requester: o.requester, dept: o.dept, date: today(), currency: o.currency, amount: o.amount,
      fxRate: o.fxRate, fields: o.fields, attachments: o.attachments, prevDocNo: o.docNo,
      prevHistory: { docNo: o.docNo, status: statusLabel(o), history: o.history }
    });
    if (!r.ok) return r;
    var l = loadDocs(); var i = findIdx(l, docNo); l[i].nextDocNo = r.doc.docNo; saveDocs(l);
    return { ok: true, doc: r.doc };
  }
  function statusLabel(doc) {
    if (!doc) return '';
    if (doc.accStatus === ACC_REJECTED) return ACC_REJECTED;
    if (doc.status === STATUS.REJECTED) return '已否決（' + (doc.rejectedBy || '') + '否決）';
    if (doc.status === STATUS.APPROVED && doc.accStatus === ACC_POSTED) return '已通過・已入帳';
    if (doc.status === STATUS.IN_PROGRESS) { var s = currentStep(doc); return '簽核中' + (s ? '（' + s.role + '）' : ''); }
    return doc.status;
  }
  /* 待辦：依職稱列出目前停在該關的單據 */
  function listTodo(role) {
    return listDocs({ status: STATUS.IN_PROGRESS }).filter(function (d) { var s = currentStep(d); return s && (!role || s.role === role); });
  }

  /* ---------- 傳票（5.2、5.3） ---------- */
  function loadVouchers() { return read('vouchers') || []; }
  function saveVouchers(l) { write('vouchers', l); }
  function getVoucher(id) { return clone(loadVouchers().filter(function (v) { return v.voucherId === id; })[0] || null); }
  function listVouchers(filter) {
    var f = filter || {};
    return clone(loadVouchers().filter(function (v) {
      if (f.status && v.status !== f.status) return false;
      if (f.sourceType && v.sourceType !== f.sourceType) return false;
      if (f.sourceDocNo && v.sourceDocNo !== f.sourceDocNo) return false;
      return true;
    }));
  }
  function mkLine(dc, code, vnd, usd, dept) {
    var line = { dc: dc, account: code || '', accountName: code ? accountName(code) : '（科目待會計確認）', amountVnd: vnd == null ? null : Number(vnd), amountUsd: usd == null ? null : round(usd, 2) };
    if (dept) line.dept = dept;
    return line;
  }
  function sumSide(lines, dc, field) {
    return round(lines.filter(function (l) { return l.dc === dc; }).reduce(function (s, l) { return s + (Number(l[field]) || 0); }, 0), 2);
  }
  /* VND 平衡但 USD 因逐行四捨五入差 0.01 時，調整貸（或借）方最後一行使 USD 也平衡 */
  function balanceUsd(lines) {
    var d = sumSide(lines, 'D', 'amountUsd'), c = sumSide(lines, 'C', 'amountUsd');
    var diff = round(d - c, 2);
    if (diff !== 0 && Math.abs(diff) <= 0.05) {
      var side = lines.filter(function (l) { return l.dc === (diff > 0 ? 'C' : 'D'); });
      var last = side[side.length - 1]; if (last) last.amountUsd = round(last.amountUsd + Math.abs(diff), 2);
    }
    return lines;
  }
  function checkBalance(v) {
    var lines = v.lines || [];
    if (!lines.length) return { ok: false, error: '傳票無分錄。' };
    var dU = sumSide(lines, 'D', 'amountUsd'), cU = sumSide(lines, 'C', 'amountUsd');
    var hasVnd = lines.every(function (l) { return l.amountVnd != null; });
    var dV = hasVnd ? sumSide(lines, 'D', 'amountVnd') : null, cV = hasVnd ? sumSide(lines, 'C', 'amountVnd') : null;
    var ok = dU === cU && (!hasVnd || dV === cV);
    return { ok: ok, debitUsd: dU, creditUsd: cU, debitVnd: dV, creditVnd: cV, error: ok ? null : '借貸不平衡，不可過帳。' };
  }
  function bankAcct(f) { return (f && f.bankAccount) || '112101'; }
  function paymentAccount(f,currency) {
    if (f.payment === '零用金') return '1111';
    if (f.payment === '庫存現金') return currency === 'USD' ? '1112' : '1113';
    return bankAcct(f);
  }
  function payAcct(f) { return f && f.payMethod === '現金' ? (f.bankAccount || '1111') : bankAcct(f); }
  function incomeAccountFor(code) {
    var map = (SEED && SEED.cashIncome.codeMap) || [];
    var c = String(code || '').toUpperCase();
    for (var i = 0; i < map.length; i++) if (c.indexOf(map[i].prefix) === 0) return map[i].account;
    return (SEED && SEED.cashIncome.defaultAccount) || '4199';
  }
  function sourceUrlFor(type, docNo) {
    var t = TYPES[type]; var base = t ? t.page : '';
    if (type === 'DEPRECIATION') base = 'ga/ga-ast-report.html';
    if (type === 'TUITION_RECOGNIZE') base = 'acc/acc-tuition-defer.html';
    if (type === 'TUITION_RECEIPT') base = 'ga/ga-fee-tuition.html';
    return base + (docNo ? (base.indexOf('?') >= 0 ? '&' : '?') + 'docNo=' + encodeURIComponent(docNo) : '');
  }

  /* 依 5.3 產生分錄。src：單據（或折舊／學費之虛擬來源） */
  function buildVoucher(sourceType, src) {
    var f = src.fields || {};
    var rate = Number(src.fxRate) || resolveRate({ actualRate: f.actualRate, bank: f.bank, date: f.rateDate }).rate;
    var isUsd = src.currency === 'USD';
    function L(dc, code, vnd, dept) { return isUsd ? mkLine(dc, code, null, vnd, dept) : mkLine(dc, code, vnd, toUsd(vnd, rate), dept); }
    var amt = isUsd ? Number(src.amountUsd != null ? src.amountUsd : src.amount) : Number(src.amountVnd != null ? src.amountVnd : src.amount);
    var lines = [], summary = src.title || f.summary || '', dept = src.dept || f.unit || '';
    switch (sourceType) {
      case 'PR_SETTLE': /* 1 借 支出科目或 2120，貸 銀行存款 */
        lines = [L('D', f.debitAccount || f.budgetAccount || '2120', amt, f.deptCode), L('C', paymentAccount(f,src.currency), amt)];
        summary = (f.reason || src.title || '') + ' ' + (f.prDocNo || src.docNo);
        break;
      case 'ADVANCE': /* 2a 借 116201，貸 銀行／零用金 */
        lines = [L('D', '116201', amt, f.deptCode), L('C', payAcct(f), amt)];
        summary = '預借-' + (f.reason || src.title || '');
        break;
      case 'ADVANCE_CLEAR': { /* 2b 借 實際支用科目；多退少補；貸 116201 */
        var actual = Number(f.actualAmount != null ? f.actualAmount : amt);
        var adv = Number(f.advanceAmount != null ? f.advanceAmount : amt);
        lines.push(L('D', f.actualAccount || f.debitAccount, actual, f.deptCode));
        if (actual < adv) lines.push(L('D', f.refundAccount || payAcct(f), adv - actual));
        lines.push(L('C', '116201', adv));
        if (actual > adv) lines.push(L('C', f.refundAccount || payAcct(f), actual - adv));
        summary = '沖預借-' + (f.advanceDocNo || '');
        break;
      }
      case 'PETTY_EXPENSE': /* 3a 借 借方代號，貸 1111 */
        lines = [L('D', f.debitAccount, amt, f.deptCode), L('C', '1111', amt)];
        summary = f.summary || src.title;
        break;
      case 'PETTY_REPLENISH': /* 3b 借 1111，貸 銀行存款 */
        lines = [L('D', '1111', amt), L('C', bankAcct(f), amt)];
        summary = '銀行領取撥補零用金';
        break;
      case 'CASH_INCOME': /* 4 借 1113 或銀行，貸 收入科目 */
        lines = [L('D', f.cashAccount || '1113', amt), L('C', f.incomeAccount || incomeAccountFor(f.code), amt)];
        summary = (f.reason || src.title || '') + ' ' + (f.receiptNo || '');
        break;
      case 'AGENCY_RECEIPT': /* 5a 借 庫存越幣／銀行，貸 代收科目 */
        lines = [L('D', f.cashAccount || '1113', amt), L('C', f.agencyAccount || '2140', amt)];
        summary = '代收-' + (f.reason || src.title || '');
        break;
      case 'AGENCY_PAY': /* 5b 借 原代收科目，貸 銀行／庫存 */
        lines = [L('D', f.agencyAccount || '2140', amt), L('C', f.cashAccount || bankAcct(f), amt)];
        summary = '代付-' + (f.receiptDocNo || '');
        break;
      case 'DEPRECIATION': /* 6 借 513501，貸 累計折舊（USD） */
        lines = [mkLine('D', '513501', null, amt), mkLine('C', f.accumAccount || '', null, amt)];
        summary = fmt.rocMonth(f.month) + '折舊-' + f.category;
        break;
      case 'TUITION_RECEIPT': /* 7a 借 銀行，貸 2131 */
        lines = [L('D', bankAcct(f), amt), L('C', '2131', amt)];
        summary = (f.term || '') + ' 學費-' + (f.no || src.docNo);
        break;
      case 'TUITION_RECOGNIZE': { /* 7b 借 2131，貸 411101～411104（依部別） */
        var parts = f.parts && f.parts.length ? f.parts : [{ account: f.revenueAccount || '4111', amount: amt }];
        lines.push(L('D', '2131', amt));
        parts.forEach(function (p) { lines.push(L('C', p.account, p.amount)); });
        summary = (f.term || '') + ' 學費認列-' + fmt.rocMonth(f.month);
        break;
      }
      default:
        return null;
    }
    if (!isUsd) balanceUsd(lines);
    return { lines: lines, summary: String(summary).trim(), fxRate: isUsd ? null : rate, currency: isUsd ? 'USD' : 'VND', dept: dept };
  }

  function activeVoucherFor(sourceType, sourceDocNo) {
    return loadVouchers().filter(function (v) { return v.sourceType === sourceType && v.sourceDocNo === sourceDocNo && v.status !== V_STATUS.REJECTED; })[0] || null;
  }
  /* 產生待覆核傳票。doc 可為單據物件或 docNo；opts.sourceKind：doc｜depreciation｜tuitionReceipt｜tuitionRecognize */
  function postVoucher(sourceType, doc, opts) {
    var o = opts || {};
    if (!VOUCHER_TYPES[sourceType]) return { ok: false, error: '未知的拋轉類型：' + sourceType };
    var src = typeof doc === 'string' ? getDoc(doc) : doc;
    if (['PR_SETTLE','ADVANCE','ADVANCE_CLEAR'].includes(sourceType)) {
      src = src && getDoc(src.docNo);
      if (!src || src.status !== STATUS.APPROVED || (src.type !== sourceType && !(sourceType==='PR_SETTLE' && src.type==='PR' && src.fields.fullInvoice)))
        return {ok:false,error:'請先完成來源單簽核。'};
    }
    if (!src) return { ok: false, error: '找不到來源單據。' };
    if (src.accStatus === ACC_REJECTED || src.status === STATUS.REJECTED) return {ok:false,error:'否決後須重新開單。'};
    var exist = activeVoucherFor(sourceType, src.docNo);
    if (exist) return { ok: false, error: '來源單據已拋轉傳票：' + exist.voucherId, voucher: clone(exist) };
    var b = buildVoucher(sourceType, src); if (!b) return { ok: false, error: '無法產生分錄。' };
    var v = {
      voucherId: newVoucherId(src.date), sourceType: sourceType, sourceKind: o.sourceKind || 'doc',
      sourceDocNo: src.docNo, sourceUrl: o.sourceUrl || sourceUrlFor(sourceType === 'PR_SETTLE' && src.type === 'PR' ? 'PR' : (src.type || sourceType), src.docNo),
      sourceDept: b.dept || src.dept || '', date: src.date || today(), currency: b.currency, fxRate: b.fxRate,
      lines: b.lines, summary: b.summary, status: V_STATUS.PENDING, accNote: '',
      history: [{ step: '拋轉', action: '產生待覆核傳票', note: '', time: nowIso() }],
      createdAt: nowIso()
    };
    if (o.sourceKey) v.sourceKey = o.sourceKey;
    var l = loadVouchers(); l.push(v); saveVouchers(l);
    if (v.sourceKind === 'doc') {
      var dl = loadDocs(); var i = findIdx(dl, src.docNo);
      if (i >= 0) { dl[i].voucherIds = dl[i].voucherIds || []; dl[i].voucherIds.push(v.voucherId); dl[i].accStatus = '待會計覆核'; saveDocs(dl); }
    }
    return { ok: true, voucher: clone(v) };
  }
  /* 手動拋轉（例如示範資料中已通過但尚未拋轉的單據） */
  function postVoucherForDoc(docNo) {
    var d = getDoc(docNo); if (!d) return { ok: false, error: '找不到單據 ' + docNo + '。' };
    if (d.status !== STATUS.APPROVED) return { ok: false, error: '單據尚未通過最後一關，不可拋轉。' };
    var t = d.type === 'PR' ? (d.fields.fullInvoice ? 'PR_SETTLE' : null) : d.type;
    if (!t || !VOUCHER_TYPES[t]) return { ok: false, error: '此類單據不產生傳票。' };
    return postVoucher(t, d);
  }
  function setVoucherNote(id, note) {
    var l = loadVouchers(); var v = l.filter(function (x) { return x.voucherId === id; })[0];
    if (!v) return { ok: false, error: '找不到傳票。' };
    v.accNote = note || ''; saveVouchers(l); return { ok: true };
  }
  /* 會計補正科目（例如攤銷類貸方科目待確認） */
  function setVoucherLineAccount(id, lineIndex, code) {
    var l = loadVouchers(); var v = l.filter(function (x) { return x.voucherId === id; })[0];
    if (!v) return { ok: false, error: '找不到傳票。' };
    if (v.status !== V_STATUS.PENDING) return { ok: false, error: '只有待覆核傳票可以修改。' };
    if (!hasAccount(code)) return { ok: false, error: '科目編號 ' + code + ' 不在科目表。' };
    var ln = v.lines[lineIndex]; if (!ln) return { ok: false, error: '找不到分錄行。' };
    ln.account = String(code); ln.accountName = accountName(code);
    v.history.push({ step: '會計覆核', action: '補正科目', note: '第 ' + (lineIndex + 1) + ' 行改為 ' + code, time: nowIso() });
    saveVouchers(l); return { ok: true };
  }
  function canPost(v) {
    if (!v) return { ok: false, error: '找不到傳票。' };
    if (v.status !== V_STATUS.PENDING) return { ok: false, error: '只有待覆核傳票可以過帳。' };
    var b = checkBalance(v); if (!b.ok) return b;
    if (v.lines.some(function (l) { return !l.account; })) return { ok: false, error: '分錄有科目待會計確認，請先補正科目。' };
    return { ok: true };
  }
  function writeBack(v, accStatus) {
    if (v.sourceKind === 'doc') {
      var dl = loadDocs(); var i = findIdx(dl, v.sourceDocNo);
      if (i >= 0) { dl[i].accStatus = accStatus; dl[i].updatedAt = nowIso(); saveDocs(dl); }
    } else if (v.sourceKind === 'tuitionReceipt') {
      var t = read('tuition'); var r = t.receipts.filter(function (x) { return x.no === v.sourceDocNo; })[0];
      if (r) { r.accStatus = accStatus; write('tuition', t); }
    } else if (v.sourceKind === 'tuitionRecognize') {
      var t2 = read('tuition'); var rec = t2.recognitions[v.sourceKey];
      if (rec) { rec.accStatus = accStatus; write('tuition', t2); }
    } else if (v.sourceKind === 'depreciation') {
      var dp = read('depreciation'); var p = dp.posted[v.sourceKey];
      if (p) { p.accStatus = accStatus; write('depreciation', dp); }
    }
  }
  /* 會計確認過帳（5.4-4） */
  function postToLedger(id, note) {
    var l = loadVouchers(); var v = l.filter(function (x) { return x.voucherId === id; })[0];
    var c = canPost(v); if (!c.ok) return c;
    v.status = V_STATUS.POSTED; if (note != null) v.accNote = note;
    v.postedAt = nowIso();
    v.history.push({ step: '會計覆核', action: '過帳', note: note || '', time: v.postedAt });
    saveVouchers(l);
    writeBack(v, ACC_POSTED);
    if (['PR_SETTLE','ADVANCE_CLEAR'].includes(v.sourceType) && getDoc(v.sourceDocNo)?.fields.extraHold) releaseBudget(v.sourceDocNo);
    /* 預算：已占轉已核銷 */
    if (v.sourceKind === 'doc' && v.sourceType === 'PR_SETTLE') {
      var d = getDoc(v.sourceDocNo);
      if (d) {
        var usd = d.amountUsd != null ? d.amountUsd : sumSide(v.lines, 'D', 'amountUsd');
        var holdNo = d.type === 'PR' ? d.docNo : (d.fields.prDocNo || null);
        var pr = holdNo && holdNo !== d.docNo ? getDoc(holdNo) : null;
        var acct = d.fields.budgetAccount || (pr && pr.fields && pr.fields.budgetAccount) || null;
        if (acct && getBudget(acct)) consumeBudget(holdNo, acct, usd, d.docNo);
      }
    }
    /* 請購方式②預支：沖銷過帳時，關聯請購單之已占預算轉已核銷（以實際支用金額） */
    if (v.sourceKind === 'doc' && v.sourceType === 'ADVANCE_CLEAR') {
      var c = getDoc(v.sourceDocNo);
      var adv = c && c.fields && c.fields.advanceDocNo ? getDoc(c.fields.advanceDocNo) : null;
      var prNo = (c && c.fields && c.fields.prDocNo) || (adv && adv.fields && adv.fields.prDocNo) || null;
      var prd = prNo ? getDoc(prNo) : null;
      if (prd && prd.type === 'PR' && prd.fields && prd.fields.budgetAccount && getBudget(prd.fields.budgetAccount)) {
        var actualVnd = Number(c.fields.actualAmount != null ? c.fields.actualAmount : c.amountVnd);
        var u = c.currency === 'USD' ? round(actualVnd, 2) : toUsd(actualVnd, c.fxRate || prd.fxRate);
        consumeBudget(prNo, prd.fields.budgetAccount, u == null ? null : u, c.docNo);
      }
    }
    return { ok: true, voucher: getVoucher(id) };
  }
  /* 會計否決（5.4-5）：必填備註；來源單據標記「會計否決，需重開單」 */
  function rejectVoucher(id, note) {
    if (!note || !String(note).trim()) return { ok: false, error: '否決必須填寫備註。' };
    var l = loadVouchers(); var v = l.filter(function (x) { return x.voucherId === id; })[0];
    if (!v) return { ok: false, error: '找不到傳票。' };
    if (v.status !== V_STATUS.PENDING) return { ok: false, error: '只有待覆核傳票可以否決。' };
    v.status = V_STATUS.REJECTED; v.accNote = String(note);
    v.history.push({ step: '會計覆核', action: '否決', note: String(note), time: nowIso() });
    saveVouchers(l);
    writeBack(v, ACC_REJECTED);
    if (v.sourceType === 'ADVANCE_CLEAR') {
      const list = loadDocs(), clear = getDoc(v.sourceDocNo);
      const adv = list.find(x => x.docNo === clear.fields.advanceDocNo);
      if (adv) { delete adv.fields.clearDate; delete adv.fields.clearAmount; saveDocs(list); }
    }
    if (v.sourceKind === 'doc') releaseBudget(v.sourceDocNo);
    return { ok: true, voucher: getVoucher(id) };
  }

  /* ---------- 折舊（3.5、4.6、5.3-6） ---------- */
  function getDepreciation() { return clone(read('depreciation')); }
  function depreciationRows(month, accumAccount) {
    var dp = read('depreciation');
    if (month && dp.month !== month) return [];
    /* cat 可為累計折舊科目代碼，或類別名稱（攤銷類無科目時以類別名稱篩選） */
    return clone(dp.rows.filter(function (r) { return !accumAccount || r.accumAccount === String(accumAccount) || r.category === String(accumAccount); }).map(function (r) {
      var key = dp.month + '|' + r.category; var p = dp.posted[key];
      var x = clone(r); x.month = dp.month; x.voucherId = p ? p.voucherId : null; x.accStatus = p ? p.accStatus : ''; return x;
    }));
  }
  function depreciationTotal(month) {
    return round(depreciationRows(month).reduce(function (s, r) { return s + r.monthDep; }, 0), 2);
  }
  /* 月折舊結算並拋轉：每類一張待覆核傳票（重複執行時略過已有有效傳票之類別） */
  function runDepreciation(month) {
    var dp = read('depreciation');
    var m = month || dp.month;
    if (m !== dp.month) return { ok: false, error: '該月份無折舊資料（目前僅有 ' + dp.month + ' 校方月報資料）。' };
    var made = [], skipped = [];
    dp.rows.forEach(function (r, idx) {
      var key = m + '|' + r.category;
      var docNo = 'DEP-' + m.replace('-', '') + '-' + String(idx + 1).padStart(2, '0');
      var res = postVoucher('DEPRECIATION', {
        docNo: docNo, date: m + '-' + String(new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate()).padStart(2, '0'),
        currency: 'USD', amountUsd: r.monthDep, dept: '總務處', fields: { month: m, category: r.category, accumAccount: r.accumAccount }
      }, { sourceKind: 'depreciation', sourceKey: key, sourceUrl: 'ga/ga-ast-report.html?month=' + m + '&cat=' + encodeURIComponent(r.accumAccount || r.category) });
      if (res.ok) { var d2 = read('depreciation'); d2.posted[key] = { voucherId: res.voucher.voucherId, accStatus: '待會計覆核' }; write('depreciation', d2); made.push(res.voucher); }
      else skipped.push({ category: r.category, reason: res.error });
    });
    return { ok: true, vouchers: made, skipped: skipped };
  }

  /* ---------- 學費拋轉（5.3-7a／7b） ---------- */
  function confirmTuitionReceipt(no, opts) {
    var t = read('tuition'); var r = t.receipts.filter(function (x) { return x.no === String(no); })[0];
    if (!r) return { ok: false, error: '找不到學費資料 ' + no + '。' };
    var o = opts || {};
    var res = postVoucher('TUITION_RECEIPT', {
      docNo: r.no, date: r.paidDate, currency: 'VND', amountVnd: tuitionBasisAmount(r, t.basis), fxRate: o.fxRate || null, dept: '總務處（出納）',
      fields: { term: t.term, no: r.no, bankAccount: o.bankAccount, actualRate: o.actualRate }
    }, { sourceKind: 'tuitionReceipt', sourceUrl: 'ga/ga-fee-tuition.html?no=' + r.no });
    if (res.ok) { var t2 = read('tuition'); var r2 = t2.receipts.filter(function (x) { return x.no === r.no; })[0]; r2.voucherId = res.voucher.voucherId; r2.accStatus = '待會計覆核'; write('tuition', t2); }
    return res;
  }
  function generateTuitionRecognition(month, opts) {
    var t = read('tuition'); var o = opts || {};
    var sch = tuitionSchedule(); var row = sch.rows.filter(function (x) { return x.month === month; })[0];
    if (!row) return { ok: false, error: '週數設定中沒有 ' + month + '。' };
    if (!row.amount) return { ok: false, error: month + ' 上課週數為 0，無認列金額。' };
    /* 依部別拆分貸方：各部別按其預收占比分配，最後一個部別吸收尾差 */
    var groups = {}; t.receipts.forEach(function (r) { var a = tuitionRevenueAccount(r.klass); groups[a] = (groups[a] || 0) + tuitionBasisAmount(r, t.basis); });
    var accts = Object.keys(groups); var acc = 0;
    var parts = accts.map(function (a, i) {
      var amt = i === accts.length - 1 ? row.amount - acc : round(row.amount * groups[a] / sch.total, 0);
      acc += amt; return { account: a, amount: amt };
    });
    var key = t.term + '|' + month;
    var res = postVoucher('TUITION_RECOGNIZE', {
      docNo: 'TUI-' + t.term + '-' + month, date: month + '-' + String(new Date(+month.slice(0, 4), +month.slice(5, 7), 0).getDate()).padStart(2, '0'),
      currency: 'VND', amountVnd: row.amount, fxRate: o.fxRate || null, dept: '會計室', fields: { term: t.term, month: month, parts: parts, actualRate: o.actualRate }
    }, { sourceKind: 'tuitionRecognize', sourceKey: month, sourceUrl: 'acc/acc-tuition-defer.html?month=' + month });
    if (res.ok) { var t2 = read('tuition'); t2.recognitions[month] = { key: key, amount: row.amount, voucherId: res.voucher.voucherId, accStatus: '待會計覆核', time: nowIso() }; write('tuition', t2); }
    return res;
  }

  /* ---------- 其他資料（唯讀參考） ---------- */
  function seedRef(name) { return clone(SEED ? SEED[name] : null); }
  function url(path) { return ROOT + String(path || '').replace(/^\//, ''); }
  function raw(key) { return clone(read(key)); }

  init();

  window.HCMStore = {
    related, totals, checkSpend, recordAcceptance, paymentError, paymentAccount,
    PREFIX: PREFIX, KEYS: KEYS.slice(), TYPES: clone(TYPES), VOUCHER_TYPES: clone(VOUCHER_TYPES), STATUS: clone(STATUS), V_STATUS: clone(V_STATUS),
    ACC_POSTED: ACC_POSTED, ACC_REJECTED: ACC_REJECTED, PETTY_THRESHOLD: PETTY_THRESHOLD, PAY_METHODS: clone(PAY_METHODS),
    /* 基礎 */
    reset: reset, onChange: onChange, raw: raw, url: url, seedRef: seedRef, getMeta: getMeta,
    getCurrentUser: getCurrentUser, setCurrentUser: setCurrentUser,
    /* 工具 */
    fmt: fmt, round: round, toUsd: toUsd, today: today,
    /* 窗口與科目 */
    contacts: contacts, contactByTitle: contactByTitle, personLabel: personLabel, acceptorCandidates: acceptorCandidates,
    listAccounts: listAccounts, getAccount: getAccount, accountName: accountName, hasAccount: hasAccount, saveAccounts: saveAccounts, upsertAccount: upsertAccount,
    /* 匯率 */
    getFx: getFx, listFx: listFx, addFxRate: addFxRate, updateFxRate: updateFxRate, simulateDailyUpdate: simulateDailyUpdate, resolveRate: resolveRate,
    /* 預算 */
    getBudgets: getBudgets, listBudgets: listBudgets, getBudget: getBudget, checkBudget: checkBudget, checkTransfer: checkTransfer,
    holdBudget: holdBudget, releaseBudget: releaseBudget, consumeBudget: consumeBudget, applyTransfer: applyTransfer, importBudgets: importBudgets,
    /* 零用金、驗收 */
    pettyFinalRole: pettyFinalRole, pettyCurrencyError: pettyCurrencyError, PETTY_CURRENCY_ERROR: PETTY_CURRENCY_ERROR, pettyThresholdMessage: pettyThresholdMessage, validateAcceptor: validateAcceptor,
    /* 單據與簽核 */
    createDoc: createDoc, getDoc: getDoc, listDocs: listDocs, updateDoc: updateDoc, deleteDoc: deleteDoc, canEdit: canEdit,
    attachmentMeta: attachmentMeta, addAttachment: addAttachment, removeAttachment: removeAttachment,
    getFlows: getFlows, setFlow: setFlow, previewSteps: previewSteps,
    submit: submit, currentStep: currentStep, allowedActions: allowedActions, canReject: canReject,
    approve: approve, reject: reject, canReopen: canReopen, reopen: reopen, statusLabel: statusLabel, listTodo: listTodo,
    /* 傳票 */
    postVoucher: postVoucher, postVoucherForDoc: postVoucherForDoc, getVoucher: getVoucher, listVouchers: listVouchers,
    checkBalance: checkBalance, canPost: canPost, setVoucherNote: setVoucherNote, setVoucherLineAccount: setVoucherLineAccount,
    postToLedger: postToLedger, rejectVoucher: rejectVoucher, incomeAccountFor: incomeAccountFor,
    /* 折舊 */
    getDepreciation: getDepreciation, depreciationRows: depreciationRows, depreciationTotal: depreciationTotal, runDepreciation: runDepreciation,
    /* 學費 */
    getTuition: getTuition, computeRecognition: computeRecognition, tuitionSchedule: tuitionSchedule, setWeeks: setWeeks,
    removeWeekMonth: removeWeekMonth, setWeeksConfirmed: setWeeksConfirmed, tuitionRevenueAccount: tuitionRevenueAccount,
    confirmTuitionReceipt: confirmTuitionReceipt, generateTuitionRecognition: generateTuitionRecognition
  };
})();
