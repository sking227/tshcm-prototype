/* 台校 HCM v0.3 — ga/ga-cash-income.html 現金收入總表／明細表／備查簿（規格 3.4、4.8、5.3 #4）
 * 第 2 切片：基本渲染（總表、明細表彙總與原表核對、備查簿結存、收款明細）＋收入科目依編碼帶出預覽。
 * 第 3 切片：暫存、「出納確認收款」（建單＋送出＋出納確認 → 拋轉傳票 4）、Excel 匯入／匯出／範本、會計否決後重新開單。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;
  var CI = S.seedRef('cashIncome') || {};
  var LEDGER_SHEET = (CI.ledger && CI.ledger.sheet) || '';
  var CASH_ACCOUNTS = ['1113', '112101', '112104', '112105', '112106'];
  var COLS = ['日期', '收據流水帳', '編碼', '姓名', '事由', '金額（VND）'];
  var selected = null, editing = null;

  function docs() { return S.listDocs({ type: 'CASH_INCOME' }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (String(a.fields.receiptNo) < String(b.fields.receiptNo) ? -1 : 1); }); }
  function isLedgerOnly(d) { return d.fields && d.fields.sheet === LEDGER_SHEET; }
  function incomeOf(d) { var c = (d.fields && d.fields.incomeAccount) || S.incomeAccountFor(d.fields && d.fields.code); return c + ' ' + S.accountName(c); }
  function cashier() { var c = S.contactByTitle('出納組長'); return c ? c.name : ''; }

  function fillSelects() {
    var ia = $('ci-income-account'), v1 = ia.value;
    ia.innerHTML = opt('', '依編碼自動對應') + S.listAccounts().filter(function (a) { return a.category === '收入'; }).map(function (a) { return opt(a.code, a.code + ' ' + a.name); }).join('');
    if (v1) ia.value = v1;
    var ca = $('ci-cash-account'), v2 = ca.value;
    ca.innerHTML = CASH_ACCOUNTS.map(function (c) { return opt(c, c + ' ' + S.accountName(c)); }).join('');
    if (v2) ca.value = v2;
  }
  function preview() {
    var code = $('ci-code').value.trim();
    var hint = $('ci-income-account').closest('.field').querySelector('.hint');
    if (code && !$('ci-income-account').value) { var a = S.incomeAccountFor(code); hint.textContent = '依編碼「' + code + '」對應：' + a + ' ' + S.accountName(a) + '（INFERRED）'; }
    else hint.textContent = '依編碼帶出，可改選';
  }

  /* 總表：收據流水帳（不含只出現在備查簿的列） */
  function renderList() {
    var list = docs().filter(function (d) { return !isLedgerOnly(d); });
    $('ci-list').innerHTML = '<table class="mock data"><thead><tr><th>日期</th><th>收據流水帳</th><th>編碼</th><th>姓名</th><th>事由</th><th class="num">金額（VND）</th><th>收入科目</th><th>狀態</th><th>傳票</th></tr></thead><tbody>' +
      (list.map(function (d) {
        var f = d.fields || {};
        return '<tr class="clickable' + (d.docNo === selected ? ' selected' : '') + '" data-doc="' + esc(d.docNo) + '"><td>' + esc(F.date(d.date)) + '</td><td>' + esc(f.receiptNo) + '</td><td>' + esc(f.code) + '</td><td>' + esc(f.name || (d.seed ? '****' : '')) + '</td><td>' + esc(f.reason || d.title) + '</td>' +
          '<td class="num">' + F.vnd(d.amountVnd) + '</td><td>' + esc(incomeOf(d)) + '</td><td>' + P.statusHtml(d) + '</td><td>' + P.voucherHtml(d) + '</td></tr>';
      }).join('') || '<tr><td colspan="9" class="note">尚無資料</td></tr>') +
      '</tbody><tfoot><tr><td colspan="5">合計（' + list.length + ' 筆）</td><td class="num">' + F.vnd(P.sum(list, function (d) { return d.amountVnd; })) + '</td><td colspan="3"></td></tr></tfoot></table>' +
      '<p class="note">姓名欄原表已遮罩（****），雛型不轉錄。示範資料為校方原始資料（已收款、無簽核歷程），點列後可按「拋轉傳票」產生待覆核傳票。</p>';
  }

  /* 明細表：依「明細表歸類」彙總，期間同原表；與原表合計核對 */
  function renderDetailSheet() {
    var det = CI.detail || { totals: {}, grandTotalVnd: 0, title: '' };
    $('ci-detail-title').textContent = det.title || '';
    var cats = Object.keys(det.totals);
    var list = docs().filter(function (d) { return !isLedgerOnly(d) && d.status !== S.STATUS.REJECTED && d.date >= '2026-01-04' && d.date <= '2026-01-11'; });
    list.forEach(function (d) { var c = d.fields.category || '其他'; if (cats.indexOf(c) < 0) cats.push(c); });
    var calc = {}; cats.forEach(function (c) { calc[c] = 0; });
    list.forEach(function (d) { calc[d.fields.category || '其他'] += Number(d.amountVnd) || 0; });
    var grand = P.sum(cats, function (c) { return calc[c]; });
    $('ci-detail').innerHTML = '<table class="mock data"><thead><tr><th>項目</th>' + cats.map(function (c) { return '<th class="num">' + esc(c) + '</th>'; }).join('') + '<th class="num">越盾收入總額</th></tr></thead><tbody>' +
      '<tr><td>依總表彙總</td>' + cats.map(function (c) { return '<td class="num">' + F.vnd(calc[c]) + '</td>'; }).join('') + '<td class="num"><b>' + F.vnd(grand) + '</b></td></tr>' +
      '<tr><td>原表合計</td>' + cats.map(function (c) { return '<td class="num">' + (det.totals[c] != null ? F.vnd(det.totals[c]) : '—') + '</td>'; }).join('') + '<td class="num">' + F.vnd(det.grandTotalVnd) + '</td></tr></tbody></table>';
    var ok = grand === det.grandTotalVnd && Object.keys(det.totals).every(function (c) { return calc[c] === det.totals[c]; });
    $('ci-detail-check').innerHTML = ok ? '<span class="tag ok">一致</span> 依總表彙總與原表「明細表」合計相符（' + F.vnd(det.grandTotalVnd) + ' VND）。'
      : '<span class="tag warn">不一致</span> 期間內收款已異動，與原表「明細表」合計（' + F.vnd(det.grandTotalVnd) + ' VND）不同。';
  }

  /* 備查簿：逐筆收入與結存（雛型新增之收款也列入；草稿與已否決不計） */
  function renderLedger() {
    var list = docs().filter(function (d) { return (isLedgerOnly(d) || !d.seed) && d.status !== S.STATUS.DRAFT && d.status !== S.STATUS.REJECTED; });
    var bal = 0;
    $('ci-ledger').innerHTML = '<table class="mock data"><thead><tr><th>日期</th><th>收據</th><th>編碼</th><th>事由</th><th class="num">收入</th><th class="num">支出</th><th class="num">結存</th><th>狀態</th></tr></thead><tbody>' +
      (list.map(function (d) {
        var f = d.fields || {}; bal += Number(d.amountVnd) || 0;
        return '<tr class="clickable" data-doc="' + esc(d.docNo) + '"><td>' + esc(F.roc(d.date)) + '</td><td>' + esc(f.receiptNo) + '</td><td>' + esc(f.code) + '</td><td>' + esc(f.reason || d.title) + '</td><td class="num">' + F.vnd(d.amountVnd) + '</td><td class="num"></td><td class="num">' + F.vnd(bal) + '</td><td>' + P.statusHtml(d) + '</td></tr>';
      }).join('') || '<tr><td colspan="8" class="note">尚無資料</td></tr>') + '</tbody></table>';
  }
  function renderDocDetail() {
    var d = selected ? S.getDoc(selected) : null;
    $('ci-doc-detail').hidden = !d; if (!d) return;
    var f = d.fields || {};
    $('ci-doc-no').textContent = '收據 ' + (f.receiptNo || '') + '（' + d.docNo + '）';
    P.mountDocPanel('ci-doc-body', d.docNo, {
      extraKv: function (x) {
        var g = x.fields || {};
        return '<dt>收據／編碼</dt><dd>' + esc((g.receiptNo || '') + '／' + (g.code || '')) + '</dd><dt>擬拋轉分錄</dt><dd>借 ' + esc((g.cashAccount || '1113') + ' ' + S.accountName(g.cashAccount || '1113')) + '／貸 ' + esc(incomeOf(x)) + '</dd>' +
          '<dt>資料來源</dt><dd>' + esc(g.sheet ? '現金收入(共3個工作表).xlsx「' + g.sheet + '」' : '雛型登錄') + '</dd>';
      },
      onReopen: function (nd) { selected = nd.docNo; loadForm(nd); },
      onChange: function () { renderAll(); }
    });
    var body = $('ci-doc-body');
    if (d.status === S.STATUS.APPROVED && !(d.voucherIds || []).length) {
      body.insertAdjacentHTML('beforeend', '<div class="btns"><button type="button" class="btn primary" id="ci-post-seed">拋轉傳票</button><span class="note">已收款但尚未拋轉（校方原始資料）時使用</span></div>');
      $('ci-post-seed').addEventListener('click', function () { var r = S.postVoucherForDoc(d.docNo); P.toast(r.ok ? '已拋轉傳票 ' + r.voucher.voucherId + '（待會計覆核）' : r.error); renderAll(); });
    }
    if (S.canEdit(d)) body.insertAdjacentHTML('afterbegin', '<p class="note">草稿：已載入上方收款登錄表單，可修改後按「出納確認收款」。</p>');
  }
  function resetForm() { editing = null; $('ci-form').reset(); $('ci-date').value = S.today(); $('ci-docno').textContent = '（新單）'; $('ci-error').textContent = ''; preview(); }
  function loadForm(d) {
    editing = d.docNo; var f = d.fields || {};
    $('ci-date').value = d.date; $('ci-receipt').value = f.receiptNo || ''; $('ci-code').value = f.code || ''; $('ci-name').value = f.name || '';
    $('ci-reason').value = f.reason || d.title || ''; $('ci-amount').value = d.amount == null ? '' : d.amount; $('ci-category').value = f.category || '';
    $('ci-income-account').value = f.incomeAccountManual ? f.incomeAccount : ''; $('ci-cash-account').value = f.cashAccount || '1113';
    $('ci-docno').textContent = '（草稿 ' + d.docNo + (d.prevDocNo ? '，原單號 ' + d.prevDocNo : '') + '）';
    preview(); $('ci-form-card').scrollIntoView({ behavior: 'smooth' });
  }
  function err(m) { $('ci-error').textContent = m || ''; if (m) P.toast(m); }

  /* ---------- 登錄、出納確認 ---------- */
  function collect() {
    var raw = $('ci-amount').value, amt = Number(raw), rcp = $('ci-receipt').value.trim(), code = $('ci-code').value.trim().toUpperCase();
    if (!$('ci-date').value) return { error: '請輸入日期。' };
    if (!rcp) return { error: '請輸入收據流水帳。' };
    if (!code) return { error: '請輸入編碼。' };
    if (!$('ci-reason').value.trim()) return { error: '請輸入事由。' };
    if (raw === '' || !(amt > 0) || Math.floor(amt) !== amt) return { error: '金額（VND）須為大於 0 的整數。' };
    var dup = S.listDocs({ type: 'CASH_INCOME' }).filter(function (x) { return String(x.fields.receiptNo) === rcp && x.docNo !== editing && x.status !== S.STATUS.REJECTED && x.accStatus !== S.ACC_REJECTED; })[0];
    if (dup) return { error: '收據流水帳 ' + rcp + ' 已登錄（' + dup.docNo + '）。' };
    var manual = $('ci-income-account').value;
    return { date: $('ci-date').value, title: $('ci-reason').value.trim(), requester: cashier(), dept: '總務處（出納）', currency: 'VND', amount: amt,
      fields: { receiptNo: rcp, code: code, name: $('ci-name').value.trim(), reason: $('ci-reason').value.trim(), category: $('ci-category').value.trim(),
        incomeAccount: manual || S.incomeAccountFor(code), incomeAccountManual: !!manual, cashAccount: $('ci-cash-account').value || '1113', unit: '總務處（出納）' } };
  }
  /* 出納確認＝送出＋出納組長關通過（流程只有出納一關時即拋轉傳票 4） */
  function confirmDoc(no) {
    var r = S.submit(no); if (!r.ok) return r;
    var cs = S.currentStep(r.doc);
    if (cs && cs.role === '出納組長') return S.approve(no, '出納確認收款', cs.assignee);
    return r;
  }
  function save(andConfirm) {
    var v = collect(); if (v.error) { err(v.error); return; }
    var cur = editing ? S.getDoc(editing) : null;
    var res = cur && S.canEdit(cur) ? S.updateDoc(editing, v) : S.createDoc('CASH_INCOME', v);
    if (!res.ok) { err(res.error); return; }
    editing = res.doc.docNo; selected = res.doc.docNo;
    if (andConfirm) {
      var r = confirmDoc(res.doc.docNo); if (!r.ok) { err(r.error); return; }
      P.toast('已確認收款 ' + v.fields.receiptNo + (r.voucher ? '；已拋轉傳票 ' + r.voucher.voucherId + '（待會計覆核）' : ''));
      resetForm();
    } else { P.toast('已暫存草稿 ' + res.doc.docNo); $('ci-docno').textContent = '（草稿 ' + res.doc.docNo + '）'; $('ci-error').textContent = ''; }
    renderAll();
  }

  /* ---------- Excel ---------- */
  function toIsoDate(v) {
    if (typeof v === 'number' && isFinite(v)) { var d = new Date(Math.round((v - 25569) * 86400000)); return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2); }
    var s = String(v || '').trim().replace(/\//g, '-'); var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : S.today();
  }
  function importRows(rows) {
    var n = 0, errs = [];
    rows.forEach(function (r) {
      var code = String(r['編碼'] || '').trim().toUpperCase(), rcp = String(r['收據流水帳'] || '').trim();
      if (S.listDocs({ type: 'CASH_INCOME' }).some(function (x) { return String(x.fields.receiptNo) === rcp && x.status !== S.STATUS.REJECTED && x.accStatus !== S.ACC_REJECTED; })) { errs.push('收據流水帳 ' + rcp + ' 已登錄，略過'); return; }
      var c = S.createDoc('CASH_INCOME', { date: toIsoDate(r['日期']), title: String(r['事由'] || ''), requester: cashier(), dept: '總務處（出納）', currency: 'VND', amount: Number(r['金額（VND）']),
        fields: { receiptNo: String(r['收據流水帳'] || ''), code: code, name: String(r['姓名'] || ''), reason: String(r['事由'] || ''), category: '', incomeAccount: S.incomeAccountFor(code), cashAccount: '1113', unit: '總務處（出納）', imported: true } });
      if (!c.ok) { errs.push(c.error); return; }
      var x = confirmDoc(c.doc.docNo); if (x.ok) n++; else errs.push(x.error);
    });
    if (errs.length) P.toast('部分列失敗：' + errs[0]);
    return { ok: true, count: n };
  }
  function exportAll() {
    var rows = docs().map(function (d) { var f = d.fields || {}; return [F.date(d.date), f.receiptNo || '', f.code || '', f.name || (d.seed ? '****' : ''), f.reason || d.title || '', d.amountVnd]; });
    window.HCMExcel.exportXlsx('現金收入_' + P.stamp(), '現金收入', COLS, rows);
  }
  function exportTemplate() {
    var e = CI.ledger.entries[0];
    window.HCMExcel.exportXlsx('現金收入_匯入範本', '現金收入', COLS, [[e.date, e.receiptNo, e.code, '****', e.reason, e.amountVnd]]);
  }

  function renderAll() { fillSelects(); renderList(); renderDetailSheet(); renderLedger(); renderDocDetail(); preview(); }
  function pick(e) {
    var tr = e.target.closest('tr[data-doc]'); if (!tr || e.target.closest('a')) return;
    selected = tr.getAttribute('data-doc'); renderList(); renderDocDetail();
    var d = S.getDoc(selected);
    if (d && S.canEdit(d)) loadForm(d); else $('ci-doc-detail').scrollIntoView({ behavior: 'smooth' });
  }

  document.addEventListener('DOMContentLoaded', function () {
    fillSelects(); resetForm(); renderAll();
    ['ci-code', 'ci-income-account'].forEach(function (id) { $(id).addEventListener('input', preview); $(id).addEventListener('change', preview); });
    $('ci-clear').addEventListener('click', resetForm);
    $('ci-new').addEventListener('click', function () { resetForm(); $('ci-form-card').scrollIntoView({ behavior: 'smooth' }); });
    P.wire('ci-save', function () { save(false); }); P.wire('ci-submit', function () { save(true); });
    P.wire('ci-export', exportAll); P.wire('ci-template', exportTemplate);
    P.mountImport({ file: 'ci-import-file', preview: 'ci-import', confirm: 'ci-import-confirm', out: 'ci-import-preview', schema: window.HCMExcel.SCHEMAS.cashIncome, columns: COLS, onConfirm: importRows });
    $('ci-list').addEventListener('click', pick); $('ci-ledger').addEventListener('click', pick);
    var q = P.param('docNo'); if (q && S.getDoc(q)) { selected = q; renderList(); renderDocDetail(); }
    S.onChange(function () { renderList(); renderDetailSheet(); renderLedger(); renderDocDetail(); });
  });
})();
