/* 台校 HCM 網頁雛型 v0.3 — 介面語系切換 window.HCMI18N（規格 6.0 B3、2.6）
 * 只在 index.html、flows.html、coverage.html、acc/、ga/、cmn/、flows/fl-acc|ga|cmn-* 生效；
 * 路徑含 /app/ 或 /sa/ 時完全不動作、不加按鈕。
 * 只翻譯核心 UI 文案（導覽列、按鈕、狀態標籤、常用欄位標題）；業務資料內容不翻譯。
 * 用法：
 *   HCMI18N.setLang('en' | 'zh-Hant')、HCMI18N.getLang()、HCMI18N.apply()
 *   HCMI18N.t('通過') → 依目前語系回傳文字；HCMI18N.register({ '中文': 'English' }) 增加頁面專用詞彙
 *   HTML：<span data-i18n="自訂鍵">中文</span>（以鍵查表）；data-i18n-skip 的子樹不翻譯
 */
(function () {
  'use strict';

  var path = '';
  try { path = decodeURIComponent(location.pathname || ''); } catch (e) { path = location.pathname || ''; }
  path = path.replace(/\\/g, '/');
  if (/\/(app|sa)\//i.test(path)) return; /* 不在 APP、學務後台作用 */
  var inScope = /\/(acc|ga|cmn)\/[^\/]*$/i.test(path) ||
    /\/flows\/fl-(acc|ga|cmn)-[^\/]*$/i.test(path) ||
    /\/(index|flows|coverage)\.html$/i.test(path) ||
    /\/$/.test(path);
  if (!inScope) return;

  var KEY = 'hcm.v03.lang';
  var LANGS = ['zh-Hant', 'en'];

  /* 一般 UI 文案（不套用在表格資料儲存格 td 內，避免翻到業務資料） */
  var UI = {
    /* 頂部列 */
    '臺校 校務行政平台': 'TSHCM Admin Platform', '人會總系統 雛型': 'HR·ACC·GA Prototype', '入口': 'Home', 'APP': 'APP', '學務後台': 'Student Affairs',
    '會計': 'Accounting', '總務': 'General Affairs', '共用平台': 'Common Platform', '流程總覽': 'Process Overview', '需求覆蓋': 'Requirement Coverage',
    '示範使用者': 'Demo User', '雛型／無功能': 'Prototype only', '收合／展開選單': 'Collapse / expand menu',
    /* 側欄標題與群組 */
    '會計系統': 'Accounting System', '總務系統': 'General Affairs System',
    /* v0.3 新增側欄與頁面標題 */
    '出納備查簿': 'Cashier Registers', '折舊與學費認列': 'Depreciation & Tuition Recognition', '預支單': 'Advance Request', '預支單與沖銷': 'Advance Requests & Clearing',
    '預算流用表': 'Budget Transfer Form', '預算流用表（跨科目）': 'Budget Transfer Form (Cross-account)', '零用金備查簿': 'Petty Cash Register', '零用金備查簿（門檻分流）': 'Petty Cash Register (Threshold Routing)',
    '現金收入': 'Cash Receipts', '現金收入（總表／明細／備查簿）': 'Cash Receipts (Summary / Detail / Register)', '折舊月匯總': 'Monthly Depreciation Summary', '折舊月匯總（會計視角）': 'Monthly Depreciation Summary (Accounting)',
    '學費預收與按月認列': 'Tuition Deferral & Monthly Recognition', '代收款項（2140）': 'Agency Receipts (2140)', '代收款項（2104）': 'Agency Receipts (2140)',
    '補正科目': 'Fix Account', '儲存備註': 'Save Note', '清除': 'Clear',
    '⬆ 匯入預覽': '⬆ Import Preview', '⬇ 匯出 Excel': '⬇ Export Excel', '月折舊結算並拋轉': 'Close Monthly Depreciation & Post', '產生學費認列': 'Generate Tuition Recognition',
    '回會計月匯總': 'Back to Accounting Summary',
    '已拋轉傳票': 'Voucher Generated', '待辦清單': 'To-do List', '請購申請': 'Purchase Request', '驗收與結案': 'Inspection & Closing', '會計覆核否決之權限待校方確認': 'Accounting reject authority pending school confirmation',
    '語系設定': 'Language Settings', '繁中': 'Traditional Chinese', '逐筆財產資料待校方提供': 'Itemized asset data pending from school',
    '會計基本資料': 'Accounting Master Data', '總帳架構設定': 'General Ledger Setup', '科目資料管理': 'Chart of Accounts', '傳票單別與幣別': 'Voucher Types & Currencies',
    '日常傳票': 'Daily Vouchers', '傳票建立與複製': 'Create & Copy Vouchers', '會計覆核（中介交換）': 'Accounting Review (Exchange)', '過帳與結帳': 'Posting & Closing',
    '傳票異常處理': 'Voucher Exceptions', '立沖帳目': 'Open Items', '立沖設定與維護': 'Open Item Setup', '立沖帳目報表': 'Open Item Reports',
    '帳冊報表': 'Ledger Reports', '序時帳冊': 'Journals', '現金帳冊': 'Cash Books', '各科目明細表': 'Account Detail Reports', '傳票明細清單': 'Voucher Lists',
    '財務報表': 'Financial Statements', '標準財務報表': 'Standard Statements', '報表格式設定': 'Report Layouts', '現金流量表設定': 'Cash Flow Setup',
    '現金流量表產生與列印': 'Cash Flow Statement', '部門別損益報表': 'Departmental P&L', '分攤與部門損益': 'Allocation & Dept. P&L', '分攤設定與執行': 'Allocation Setup & Run',
    '預算管理': 'Budget Management', '預算編列作業': 'Budget Preparation', '預算主控管理': 'Budget Control', '預算控管與報表': 'Budget Control & Reports', '追加與挪用': 'Supplements & Transfers',
    '預算書表單': 'Budget Forms', '預算書（法規表單 7 張）': 'Budget Book (7 statutory forms)', '總說明': 'General Notes', '主要表（5 張）': 'Main Statements (5)',
    '個案預算書（待會計室確認）': 'Case Budget (pending Accounting Office)', '決算書（法規表單）': 'Final Accounts (statutory)',
    '系統管理': 'System Admin', '共用設定': 'Shared Settings', '前後端整合': 'Front/Back-end Integration', '人事總務資料接收': 'HR/GA Data Intake',
    '預算與經費': 'Budget & Funds', '預算與經費管理': 'Budget & Funds', '經費管理': 'Fund Management', '請購與採購': 'Requisition & Purchasing', '請採購作業': 'Purchasing',
    '付費管理': 'Payments', '收費管理': 'Fee Collection', '收付費': 'Receipts & Payments', '一般收款與對帳': 'General Receipts & Reconciliation', '代收款與保證金': 'Agency Receipts & Deposits',
    '資產管理': 'Asset Management', '財產與盤點': 'Property & Stocktake', '物品與庶務': 'Supplies & General Services', '庫存與庶務': 'Inventory & General Services',
    '宿舍與教室': 'Dorms & Classrooms', '宿舍與場地': 'Dorms & Venues', '場地租借與使用': 'Venue Booking', '派車與調閱': 'Vehicles & CCTV Requests', '派車與監視器': 'Vehicles & CCTV',
    '水電管理': 'Utilities', '校園設備': 'Campus Equipment', '設備維護': 'Equipment Maintenance', '報修與修繕': 'Repairs', '報修修繕': 'Repairs',
    '帳號與登入': 'Accounts & Login', '帳號與權限': 'Accounts & Permissions', '群組與權限': 'Groups & Permissions', '系統與程式': 'Systems & Programs', '系統基本資料': 'System Master Data',
    '流程設定': 'Workflow Setup', '流程與簽核': 'Workflow & Approval', '待辦': 'To-do', '通知': 'Notifications', '通知中心': 'Notification Center', '稽核': 'Audit',
    '多公司（帳別）': 'Multi-company (Books)', '代碼、幣別與語系': 'Codes, Currencies & Languages', '交換、移轉與稽核': 'Exchange, Migration & Audit', '中介交換與移轉': 'Exchange & Migration',
    /* 頁面區塊標題 */
    '功能說明': 'Description', '對應需求編號': 'Requirement IDs', '主要按鈕': 'Main Buttons', '主要步驟': 'Main Steps', '相關流程': 'Related Processes', '畫面示意': 'Screen Mockup',
    '本流程對應需求': 'Requirements of this Process', '簽核歷程': 'Approval History', '簽核關卡': 'Approval Steps', '附件': 'Attachments', '查詢條件': 'Filters', '匯入預覽': 'Import Preview',
    '錯誤清單': 'Error List', '待覆核傳票': 'Vouchers Pending Review', '分錄': 'Entries', '來源單據': 'Source Document',
    /* 按鈕 */
    '新增': 'New', '查詢': 'Search', '修改': 'Edit', '儲存': 'Save', '暫存': 'Save Draft', '刪除': 'Delete', '停用／刪除': 'Disable / Delete', '送出': 'Submit', '送審': 'Submit for Approval',
    '通過': 'Approve', '否決': 'Reject', '重新開單': 'Reopen as New', '核准': 'Approve', '取消': 'Cancel', '確認': 'Confirm', '關閉': 'Close', '返回': 'Back', '預覽': 'Preview',
    '列印': 'Print', '匯出': 'Export', '匯出 Excel': 'Export Excel', '匯出 PDF': 'Export PDF', '匯入': 'Import', '匯入 Excel': 'Import Excel', '確認匯入': 'Confirm Import',
    '下載範本': 'Download Template', '上傳附件': 'Upload Attachment', '確認過帳': 'Confirm & Post', '拋轉傳票': 'Generate Voucher', '重設為示範資料': 'Reset Demo Data',
    '更新當日匯率': "Update Today's Rates", '執行': 'Run', '設定': 'Settings', '儲存設定': 'Save Settings', '新增申請': 'New Request', '‹ 上一步': '‹ Previous', '下一步 ›': 'Next ›',
    '退回': 'Return',
    /* 常用欄位標題 */
    '編號': 'No.', '名稱': 'Name', '名稱／摘要': 'Name / Summary', '狀態': 'Status', '建立人': 'Created by', '最後異動': 'Last Modified', '需求名稱': 'Requirement', '模組': 'Module',
    '欄位': 'Field', '內容': 'Content', '項目': 'Item', '備註': 'Note', '本期': 'Current Period', '差異': 'Difference', '結果': 'Result', '範圍': 'Scope', '筆數': 'Records',
    '批次編號': 'Batch No.', '批次作業': 'Batch Job', '執行時間': 'Run Time', '目前關卡': 'Current Step', '動作': 'Action', '申請人': 'Applicant', '流程表單': 'Process Form',
    '摘要': 'Summary', '單號': 'Doc No.', '原單號': 'Original Doc No.', '設定值': 'Value', '異動人': 'Modified by', '生效日': 'Effective Date', '代碼': 'Code', '日期': 'Date',
    '金額': 'Amount', '幣別': 'Currency', '匯率': 'Exchange Rate', '科目': 'Account', '科目編號': 'Account No.', '科目名稱': 'Account Name', '借方': 'Debit', '貸方': 'Credit',
    '借貸': 'Dr/Cr', '處室': 'Department', '部門代號': 'Dept. Code', '承辦單位': 'Handling Unit', '業務單位': 'Business Unit', '預算數': 'Budget', '核定預算': 'Approved Budget',
    '流用增減': 'Transfers +/-', '已占': 'Committed', '已占預算': 'Committed', '已核銷': 'Settled', '剩餘數': 'Remaining', '可用數': 'Available', '銀行': 'Bank',
    '掛牌買入': 'Listed Buy', '掛牌賣出': 'Listed Sell', '記帳匯率': 'Book Rate', '實際交易匯率': 'Actual Rate', '來源': 'Source', '傳票編號': 'Voucher No.',
    '來源類型': 'Source Type', '來源單號': 'Source Doc No.', '關卡': 'Step', '簽核人': 'Approver', '時間': 'Time', '驗收人': 'Inspector', '付款方式': 'Payment Method',
    '月份': 'Month', '學期': 'Term', '上課週數': 'Teaching Weeks', '認列金額': 'Recognized Amount', '類別': 'Category', '本月折舊': 'Depreciation (Month)', '累計折舊': 'Accum. Depreciation',
    '檢核': 'Check', '列': 'Row', '作業': 'Function', '報表': 'Report', '共用': 'Shared', 'v0.2 新增': 'New in v0.2', 'v0.3 新增': 'New in v0.3',
    '執行角色：': 'Role: ', '待校方提供': 'Pending from school', '示範週數，待校方校曆確認': 'Demo weeks — pending school calendar'
  };
  /* 狀態標籤（可出現在表格儲存格內，一律翻譯） */
  var STATUS = {
    '草稿': 'Draft', '簽核中': 'In Approval', '已通過': 'Approved', '已否決': 'Rejected', '待簽': 'Pending', '待覆核': 'Pending Review', '已過帳': 'Posted',
    '已入帳': 'Booked', '待會計覆核': 'Pending Accounting Review', '會計否決，需重開單': 'Rejected by Accounting — reopen required', '已通過・已入帳': 'Approved · Booked',
    '校長否決': 'Rejected by Principal', '已拋轉': 'Voucher Generated', '未拋轉': 'Not Generated', 'OK': 'OK'
  };
  /* 前綴樣式（例如「下一項：XXX ›」、toast 訊息、狀態含關卡） */
  var PATTERNS = [
    [/^下一項：(.*)$/, 'Next: $1'],
    [/^上一項：(.*)$/, 'Previous: $1'],
    [/^開啟對應畫面：(.*)$/, 'Open screen: $1'],
    [/^步驟 (\d+) \/ (\d+)：(.*)$/, 'Step $1 / $2: $3'],
    [/^雛型／無功能：「(.*)」僅示意$/, 'Prototype only: "$1" is illustrative'],
    [/^雛型／無功能：此按鈕僅示意操作位置$/, 'Prototype only: this button only shows where the action would be'],
    [/^簽核中（(.*)）$/, 'In Approval ($1)'],
    [/^已否決（(.*)否決）$/, 'Rejected (by $1)']
  ];
  var EXTRA = {};

  function getLang() {
    var v = null;
    try { v = localStorage.getItem(KEY); } catch (e) { /* ignore */ }
    return LANGS.indexOf(v) >= 0 ? v : 'zh-Hant';
  }
  function lookup(zh, allowUi) {
    var k = String(zh).trim(); if (!k) return null;
    if (EXTRA[k]) return EXTRA[k];
    if (STATUS[k]) return STATUS[k];
    if (allowUi && UI[k]) return UI[k];
    for (var i = 0; i < PATTERNS.length; i++) {
      if (PATTERNS[i][0].test(k)) {
        var out = k.replace(PATTERNS[i][0], PATTERNS[i][1]);
        return out;
      }
    }
    return null;
  }
  function t(zh, lang) {
    var l = lang || getLang();
    if (l !== 'en') return zh;
    return lookup(zh, true) || zh;
  }

  /* ---------- DOM 套用 ---------- */
  var orig = new WeakMap();      /* 文字節點 → 原始中文 */
  var mine = new WeakMap();      /* 文字節點 → 本模組寫入的譯文（用來辨識自己造成的 mutation） */
  var origAttr = new WeakMap();  /* 元素 → { attr: 原始中文 } */
  var applying = false;
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1, CODE: 1, PRE: 1 };

  function inSkip(el) {
    for (var p = el; p && p.nodeType === 1; p = p.parentNode) {
      if (SKIP_TAGS[p.tagName]) return true;
      if (p.hasAttribute('data-i18n-skip')) return true;
      if (p.isContentEditable) return true;
    }
    return false;
  }
  /* td 內只翻狀態標籤，避免翻到業務資料（例如業務單位「總務」） */
  function allowUiFor(el) {
    for (var p = el; p && p.nodeType === 1; p = p.parentNode) {
      if (p.hasAttribute('data-i18n-ui')) return true;
      if (p.tagName === 'TD') {
        /* 表格儲存格內的按鈕、狀態標籤允許 UI 詞彙 */
        return !!(el.closest && el.closest('button, .btn, .tag, .status, .badge'));
      }
    }
    return true;
  }
  function translateText(node, lang) {
    var parent = node.parentNode; if (!parent || parent.nodeType !== 1) return;
    if (inSkip(parent)) return;
    var cur = node.nodeValue;
    var base = orig.has(node) ? orig.get(node) : cur;
    if (lang === 'en') {
      var key = parent.closest && parent.closest('[data-i18n]');
      var tr = null;
      if (key && key.childNodes.length === 1 && key.getAttribute('data-i18n')) tr = lookup(key.getAttribute('data-i18n'), true);
      if (!tr) tr = lookup(base, allowUiFor(parent));
      if (tr) {
        if (!orig.has(node)) orig.set(node, base);
        var lead = base.match(/^\s*/)[0], trail = base.match(/\s*$/)[0];
        var val = lead + tr + trail;
        if (node.nodeValue !== val) node.nodeValue = val;
        mine.set(node, val);
      }
    } else if (orig.has(node)) {
      if (node.nodeValue !== orig.get(node)) node.nodeValue = orig.get(node);
      orig.delete(node); mine.delete(node);
    }
  }
  var ATTRS = ['title', 'placeholder', 'aria-label'];
  function translateAttrs(el, lang) {
    if (inSkip(el)) return;
    var store = origAttr.get(el);
    ATTRS.forEach(function (a) {
      if (!el.hasAttribute(a)) return;
      var base = store && store[a] != null ? store[a] : el.getAttribute(a);
      if (lang === 'en') {
        var tr = lookup(base, true);
        if (tr) { if (!store) { store = {}; origAttr.set(el, store); } store[a] = base; el.setAttribute(a, tr); }
      } else if (store && store[a] != null) { el.setAttribute(a, store[a]); delete store[a]; }
    });
    if (el.tagName === 'INPUT' && /^(button|submit|reset)$/i.test(el.type) && el.value) {
      var b = store && store.value != null ? store.value : el.value;
      if (lang === 'en') { var tv = lookup(b, true); if (tv) { if (!store) { store = {}; origAttr.set(el, store); } store.value = b; el.value = tv; } }
      else if (store && store.value != null) { el.value = store.value; delete store.value; }
    }
  }
  function walk(root, lang) {
    if (!root) return;
    if (root.nodeType === 3) { translateText(root, lang); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) { if (inSkip(root)) return; translateAttrs(root, lang); }
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null, false);
    var n, texts = [], els = [];
    while ((n = tw.nextNode())) { if (n.nodeType === 3) texts.push(n); else els.push(n); }
    els.forEach(function (e) { translateAttrs(e, lang); });
    texts.forEach(function (x) { translateText(x, lang); });
  }
  function apply(lang) {
    var l = lang || getLang();
    applying = true;
    try {
      document.documentElement.setAttribute('lang', l === 'en' ? 'en' : 'zh-Hant');
      walk(document.body, l);
      updateToggle(l);
    } finally { mo.takeRecords(); applying = false; }
    try { document.dispatchEvent(new CustomEvent('hcm:langchange', { detail: { lang: l } })); } catch (e) { /* ignore */ }
    return l;
  }
  function setLang(lang) {
    var l = LANGS.indexOf(lang) >= 0 ? lang : (lang === 'zh' || lang === 'zh-TW' ? 'zh-Hant' : 'zh-Hant');
    try { localStorage.setItem(KEY, l); } catch (e) { /* ignore */ }
    apply(l);
    return l;
  }
  function register(dict) { Object.keys(dict || {}).forEach(function (k) { EXTRA[k] = dict[k]; }); if (getLang() === 'en') apply('en'); }

  /* ---------- 頂部列切換鈕 ---------- */
  function updateToggle(l) {
    var b = document.getElementById('hcm-lang-toggle'); if (!b) return;
    var spans = b.querySelectorAll('[data-l]');
    for (var i = 0; i < spans.length; i++) spans[i].classList.toggle('on', spans[i].getAttribute('data-l') === l);
    b.setAttribute('aria-pressed', l === 'en' ? 'true' : 'false');
  }
  function addToggle() {
    var bar = document.querySelector('header.topbar');
    if (!bar || document.getElementById('hcm-lang-toggle')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'hcm-lang-toggle'; b.className = 'lang-toggle';
    b.setAttribute('data-i18n-skip', ''); b.setAttribute('title', '切換語言 / Switch language');
    b.innerHTML = '<span data-l="zh-Hant">繁中</span><i>/</i><span data-l="en">EN</span>';
    b.addEventListener('click', function (e) {
      var s = e.target.closest ? e.target.closest('[data-l]') : null;
      var target = s ? s.getAttribute('data-l') : (getLang() === 'en' ? 'zh-Hant' : 'en');
      setLang(target);
    });
    var user = bar.querySelector('.user');
    if (user) bar.insertBefore(b, user); else bar.appendChild(b);
  }

  /* ---------- 動態內容：MutationObserver ---------- */
  var mo = new MutationObserver(function (muts) {
    if (applying || getLang() !== 'en') return;
    applying = true;
    try {
      muts.forEach(function (m) {
        if (m.type === 'childList') { for (var i = 0; i < m.addedNodes.length; i++) walk(m.addedNodes[i], 'en'); }
        else if (m.type === 'characterData') {
          var n = m.target;
          if (mine.has(n) && mine.get(n) === n.nodeValue) return; /* 自己寫入的譯文 */
          /* 頁面自行改寫文字：以新值為原文重新翻譯 */
          orig.delete(n); mine.delete(n);
          translateText(n, 'en');
        }
      });
    } finally { mo.takeRecords(); applying = false; }
  });

  /* 跨分頁同步 */
  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(getLang()); });

  function start() {
    addToggle();
    apply(getLang());
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.HCMI18N = { KEY: KEY, LANGS: LANGS.slice(), getLang: getLang, setLang: setLang, apply: apply, t: t, register: register };
})();
