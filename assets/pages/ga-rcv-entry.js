/* 台校 HCM v0.3 — ga/ga-rcv-entry.html 一般收款登錄（非學雜費）（規格 5.3 #4、4.8）
 * 寫入 CASH_INCOME 單據（與 ga-cash-income 共用）；「出納確認收款」＝建單＋送出＋出納組長關通過 → 拋轉傳票 4。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;
  var CASH_ACCOUNTS = ['1113', '112101', '112104', '112105', '112106'];
  /* 收款來源 → 預設收入科目（INFERRED） */
  var SOURCE_ACCT = { '場租': '419907', '押金': '4199', '賠償': '4199', '捐款': '4199', '華語文班': '412001', '水電費': '419909', '住宿費': '419301', '其他': '4199' };
  var selected = null, editing = null, manualIncome = false;

  function cashier() { var c = S.contactByTitle('出納組長'); return c ? c.name : ''; }
  function fill() {
    var ia = $('rc-income'), v = ia.value;
    ia.innerHTML = S.listAccounts().filter(function (a) { return a.category === '收入'; }).map(function (a) { return opt(a.code, a.code + ' ' + a.name); }).join('');
    if (v) ia.value = v;
    var ca = $('rc-cash'), v2 = ca.value;
    ca.innerHTML = CASH_ACCOUNTS.map(function (c) { return opt(c, c + ' ' + S.accountName(c)); }).join('');
    if (v2) ca.value = v2;
  }
  function syncIncome() {
    if (!manualIncome) {
      var code = $('rc-code').value.trim();
      $('rc-income').value = code ? S.incomeAccountFor(code) : (SOURCE_ACCT[$('rc-source').value] || '4199');
    }
    $('rc-income-hint').textContent = manualIncome ? '已手動選擇' : '依收款來源／編碼帶出（INFERRED），可改選';
  }
  function list() {
    var scope = $('rc-scope').value;
    return S.listDocs({ type: 'CASH_INCOME' }).filter(function (d) { return !scope || (d.fields && d.fields.entry === 'rcv-entry'); })
      .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.docNo < b.docNo ? 1 : -1); });
  }
  function renderList() {
    P.docTable('rc-list', list(), [
      { label: '日期', html: function (d) { return esc(F.date(d.date)); } },
      { label: '收據號碼', html: function (d) { return esc(d.fields.receiptNo || ''); } },
      { label: '收款來源', html: function (d) { return esc(d.fields.source || d.fields.category || ''); } },
      { label: '事由', html: function (d) { return esc(d.fields.reason || d.title || ''); } },
      { label: '付款人', html: function (d) { return esc(d.fields.name || (d.seed ? '****' : '')); } },
      { label: '對應業務單據', html: function (d) { return esc(d.fields.ref || ''); } },
      { label: '金額（VND）', cls: 'num', html: function (d) { return F.vnd(d.amountVnd); } },
      { label: '收入科目', html: function (d) { var c = d.fields.incomeAccount || S.incomeAccountFor(d.fields.code); return esc(c + ' ' + S.accountName(c)); } },
      { label: '狀態', html: function (d) { return P.statusHtml(d); } },
      { label: '傳票', html: function (d) { return P.voucherHtml(d); } }
    ], selected, select);
  }
  function renderDetail() {
    var d = selected ? S.getDoc(selected) : null;
    $('rc-detail').hidden = !d; if (!d) return;
    $('rc-detail-no').textContent = d.docNo;
    P.mountDocPanel('rc-detail-body', d.docNo, {
      extraKv: function (x) {
        var f = x.fields || {}, inc = f.incomeAccount || S.incomeAccountFor(f.code);
        return '<dt>收款來源</dt><dd>' + esc(f.source || f.category || '—') + '</dd><dt>收據號碼</dt><dd>' + esc(f.receiptNo || '') + '</dd><dt>對應業務單據</dt><dd>' + esc(f.ref || '—') + '</dd>' +
          '<dt>擬拋轉分錄</dt><dd>借 ' + esc((f.cashAccount || '1113') + ' ' + S.accountName(f.cashAccount || '1113')) + '／貸 ' + esc(inc + ' ' + S.accountName(inc)) + '</dd>';
      },
      onReopen: function (nd) { selected = nd.docNo; load(nd); },
      onChange: function () { renderList(); renderDetail(); }
    });
    if (S.canEdit(d)) $('rc-detail-body').insertAdjacentHTML('afterbegin', '<p class="note">草稿：已載入上方表單，可修改後按「出納確認收款」。</p>');
  }
  function select(no) {
    selected = no; renderList(); renderDetail();
    var d = S.getDoc(no); if (d && S.canEdit(d)) load(d); else $('rc-detail').scrollIntoView({ behavior: 'smooth' });
  }
  function reset() { editing = null; manualIncome = false; $('rc-form').reset(); $('rc-date').value = S.today(); $('rc-docno').textContent = '（新單）'; $('rc-error').textContent = ''; fill(); syncIncome(); }
  function load(d) {
    var f = d.fields || {}; editing = d.docNo;
    $('rc-date').value = d.date; $('rc-source').value = f.source || '其他'; $('rc-receipt').value = f.receiptNo || ''; $('rc-code').value = f.code || '';
    $('rc-payer').value = f.name || ''; $('rc-ref').value = f.ref || ''; $('rc-reason').value = f.reason || d.title || ''; $('rc-amount').value = d.amount == null ? '' : d.amount;
    manualIncome = true; $('rc-income').value = f.incomeAccount || '4199'; $('rc-cash').value = f.cashAccount || '1113'; syncIncome();
    $('rc-docno').textContent = '（草稿 ' + d.docNo + (d.prevDocNo ? '，原單號 ' + d.prevDocNo : '') + '）';
    $('rc-form-card').scrollIntoView({ behavior: 'smooth' });
  }
  function err(m) { $('rc-error').textContent = m || ''; if (m) P.toast(m); }
  function collect() {
    var raw = $('rc-amount').value, amt = Number(raw), rcp = $('rc-receipt').value.trim();
    if (!$('rc-date').value) return { error: '請輸入收款日期。' };
    if (!rcp) return { error: '請輸入收據號碼。' };
    if (!$('rc-reason').value.trim()) return { error: '請輸入事由。' };
    if (raw === '' || !(amt > 0) || Math.floor(amt) !== amt) return { error: '金額（VND）須為大於 0 的整數。' };
    if (!S.hasAccount($('rc-income').value)) return { error: '請選擇收入科目。' };
    var dup = S.listDocs({ type: 'CASH_INCOME' }).filter(function (x) { return String(x.fields.receiptNo) === rcp && x.docNo !== editing && x.status !== S.STATUS.REJECTED && x.accStatus !== S.ACC_REJECTED; })[0];
    if (dup) return { error: '收據號碼 ' + rcp + ' 已登錄（' + dup.docNo + '）。' };
    var src = $('rc-source').value;
    return { date: $('rc-date').value, title: $('rc-reason').value.trim(), requester: cashier(), dept: '總務處（出納）', currency: 'VND', amount: amt,
      fields: { entry: 'rcv-entry', source: src, category: src, receiptNo: rcp, code: $('rc-code').value.trim().toUpperCase(), name: $('rc-payer').value.trim(), ref: $('rc-ref').value.trim(),
        reason: $('rc-reason').value.trim(), incomeAccount: $('rc-income').value, incomeAccountManual: manualIncome, cashAccount: $('rc-cash').value || '1113', unit: '總務處（出納）' } };
  }
  function save(confirm) {
    var v = collect(); if (v.error) { err(v.error); return; }
    var cur = editing ? S.getDoc(editing) : null;
    var res = cur && S.canEdit(cur) ? S.updateDoc(editing, v) : S.createDoc('CASH_INCOME', v);
    if (!res.ok) { err(res.error); return; }
    editing = res.doc.docNo; selected = res.doc.docNo;
    if (confirm) {
      var r = S.submit(res.doc.docNo); if (!r.ok) { err(r.error); return; }
      var cs = S.currentStep(r.doc);
      if (cs && cs.role === '出納組長') r = S.approve(res.doc.docNo, '出納確認收款', cs.assignee);
      if (!r.ok) { err(r.error); return; }
      P.toast('已確認收款 ' + v.fields.receiptNo + (r.voucher ? '；已拋轉傳票 ' + r.voucher.voucherId + '（待會計覆核）' : ''));
      reset();
    } else { P.toast('已暫存草稿 ' + res.doc.docNo); $('rc-docno').textContent = '（草稿 ' + res.doc.docNo + '）'; $('rc-error').textContent = ''; }
    renderList(); renderDetail();
  }
  function exportList() {
    var rows = list().map(function (d) { var f = d.fields || {}; return [F.date(d.date), f.receiptNo || '', f.code || '', f.name || (d.seed ? '****' : ''), f.reason || d.title || '', d.amountVnd, f.source || f.category || '', f.ref || '', f.incomeAccount || S.incomeAccountFor(f.code), S.statusLabel(d)]; });
    window.HCMExcel.exportXlsx('一般收款_' + P.stamp(), '一般收款', ['日期', '收據流水帳', '編碼', '姓名', '事由', '金額（VND）', '收款來源', '對應業務單據', '收入科目', '狀態'], rows);
  }

  document.addEventListener('DOMContentLoaded', function () {
    reset(); renderList();
    $('rc-source').addEventListener('change', syncIncome); $('rc-code').addEventListener('input', syncIncome);
    $('rc-income').addEventListener('change', function () { manualIncome = true; syncIncome(); });
    $('rc-scope').addEventListener('change', renderList);
    $('rc-new').addEventListener('click', function () { reset(); $('rc-form-card').scrollIntoView({ behavior: 'smooth' }); });
    $('rc-clear').addEventListener('click', reset);
    P.wire('rc-save', function () { save(false); }); P.wire('rc-submit', function () { save(true); }); P.wire('rc-export', exportList);
    var q = P.param('docNo'); if (q && S.getDoc(q)) { $('rc-scope').value = ''; select(q); }
    S.onChange(function () { renderList(); renderDetail(); });
  });
})();
