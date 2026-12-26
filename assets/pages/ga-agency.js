/* 台校 HCM v0.3 — ga/ga-agency.html 代收款項（2140）（規格 3.2 CONFLICT、3.4、5.3 5a/5b）
 * 代收 AGENCY_RECEIPT：出納確認（建單＋送出＋出納組長關通過）→ 拋轉 5a。
 * 代付 AGENCY_PAY：出納組長 → 會計主任 → 校長，最後一關通過 → 拋轉 5b。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;
  var AGENCY = ['2140', '2140071', '214008', '214014'];
  var CASH = ['1113', '112101', '112104', '112105', '112106'];
  var selected = null, editR = null, editP = null;

  function cashier() { var c = S.contactByTitle('出納組長'); return c ? c.name : ''; }
  function acctOpts(codes, empty) { return (empty ? opt('', empty) : '') + codes.map(function (c) { return opt(c, c + ' ' + S.accountName(c)); }).join(''); }
  function keep(id, html) { var el = $(id), v = el.value; el.innerHTML = html; if (v && [].some.call(el.options, function (o) { return o.value === v; })) el.value = v; }
  function live(d) { return d.status !== S.STATUS.REJECTED && d.accStatus !== S.ACC_REJECTED; }
  /* 某代收單已代付（未否決）金額 */
  function paidOf(receiptNo, exceptNo) {
    return P.sum(S.listDocs({ type: 'AGENCY_PAY' }).filter(function (d) { return d.fields.receiptDocNo === receiptNo && d.docNo !== exceptNo && live(d); }), function (d) { return d.amountVnd; });
  }
  function fill() {
    keep('ag-r-account', acctOpts(AGENCY)); keep('ag-p-account', acctOpts(AGENCY));
    keep('ag-r-cash', acctOpts(CASH)); keep('ag-p-cash', acctOpts(CASH));
    keep('ag-p-receipt', opt('', '（不指定，直接由代收科目代付）') + S.listDocs({ type: 'AGENCY_RECEIPT', status: S.STATUS.APPROVED }).filter(live).map(function (d) {
      return opt(d.docNo, d.docNo + '｜' + d.fields.agencyAccount + '｜' + (d.title || '') + '｜可代付 ' + F.vnd(d.amountVnd - paidOf(d.docNo, editP)));
    }).join(''));
  }
  function payHint() {
    var r = $('ag-p-receipt').value ? S.getDoc($('ag-p-receipt').value) : null;
    if (r) { $('ag-p-account').value = r.fields.agencyAccount; $('ag-p-account').disabled = true; $('ag-p-hint').textContent = '原代收 ' + F.vnd(r.amountVnd) + '，已代付 ' + F.vnd(paidOf(r.docNo, editP)) + '，可代付 ' + F.vnd(r.amountVnd - paidOf(r.docNo, editP)) + ' VND'; }
    else { $('ag-p-account').disabled = false; $('ag-p-hint').textContent = ''; }
  }

  function renderBalance() {
    var docs = S.listDocs({ type: ['AGENCY_RECEIPT', 'AGENCY_PAY'], status: S.STATUS.APPROVED }).filter(live);
    var rows = AGENCY.map(function (a) {
      var rc = P.sum(docs.filter(function (d) { return d.type === 'AGENCY_RECEIPT' && d.fields.agencyAccount === a; }), function (d) { return d.amountVnd; });
      var py = P.sum(docs.filter(function (d) { return d.type === 'AGENCY_PAY' && d.fields.agencyAccount === a; }), function (d) { return d.amountVnd; });
      return '<tr><td>' + esc(a) + '</td><td>' + esc(S.accountName(a)) + '</td><td class="num">' + F.vnd(rc) + '</td><td class="num">' + F.vnd(py) + '</td><td class="num">' + F.vnd(rc - py) + '</td></tr>';
    }).join('');
    $('ag-balance').innerHTML = '<table class="mock data"><thead><tr><th>科目</th><th>名稱</th><th class="num">代收（VND）</th><th class="num">代付（VND）</th><th class="num">餘額（VND）</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }
  function listDocs() {
    var t = $('ag-type').value;
    return S.listDocs({ type: t || ['AGENCY_RECEIPT', 'AGENCY_PAY'] }).sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });
  }
  function renderList() {
    P.docTable('ag-list', listDocs(), [
      { label: '單號', html: function (d) { return esc(d.docNo) + (d.prevDocNo ? '<br><span class="note">原單 ' + esc(d.prevDocNo) + '</span>' : ''); } },
      { label: '類型', html: function (d) { return esc(S.TYPES[d.type].label); } },
      { label: '日期', html: function (d) { return esc(F.date(d.date)); } },
      { label: '代收科目', html: function (d) { return esc(d.fields.agencyAccount + ' ' + S.accountName(d.fields.agencyAccount)); } },
      { label: '事由', html: function (d) { return esc(d.title || ''); } },
      { label: '原代收單', html: function (d) { return d.fields.receiptDocNo ? P.docLink(d.fields.receiptDocNo) : ''; } },
      { label: '金額（VND）', cls: 'num', html: function (d) { return F.vnd(d.amountVnd); } },
      { label: '狀態', html: function (d) { return P.statusHtml(d); } },
      { label: '傳票', html: function (d) { return P.voucherHtml(d); } }
    ], selected, select);
  }
  function renderRef() {
    var ag = S.seedRef('agency') || { items: [], samples: [] };
    $('ag-ref').innerHTML = '<table class="mock data"><thead><tr><th>編碼</th><th>日期</th><th>代收科目</th><th>摘要</th><th class="num">金額（VND）</th><th>說明</th></tr></thead><tbody>' +
      ag.items.map(function (i) {
        var d = S.getDoc(i.ref);
        return '<tr><td>' + (d ? P.docLink(i.ref) : esc(i.ref)) + '</td><td>' + esc(i.date) + '</td><td>' + esc(i.account + ' ' + i.name) + '</td><td>' + esc(i.summary) + '</td><td class="num">' + F.vnd(i.amountVnd) + '</td><td class="note">' + esc(i.note) + '</td></tr>';
      }).join('') +
      ag.samples.map(function (x) { return '<tr><td><span class="tag">格式參考</span></td><td>—</td><td>—</td><td>' + esc(x.kind + '：' + x.summary) + '</td><td class="num">' + F.vnd(x.amountVnd) + '</td><td class="note">' + esc(x.note) + '</td></tr>'; }).join('') +
      '</tbody></table>';
  }
  function renderDetail() {
    var d = selected ? S.getDoc(selected) : null;
    $('ag-detail').hidden = !d; if (!d) return;
    $('ag-detail-no').textContent = d.docNo + '（' + S.TYPES[d.type].label + '）';
    P.mountDocPanel('ag-detail-body', d.docNo, {
      extraKv: function (x) {
        var f = x.fields || {};
        var line = x.type === 'AGENCY_RECEIPT' ? '借 ' + (f.cashAccount || '1113') + ' ' + S.accountName(f.cashAccount || '1113') + '／貸 ' + f.agencyAccount + ' ' + S.accountName(f.agencyAccount)
          : '借 ' + f.agencyAccount + ' ' + S.accountName(f.agencyAccount) + '／貸 ' + (f.cashAccount || '112101') + ' ' + S.accountName(f.cashAccount || '112101');
        return '<dt>代收科目</dt><dd>' + esc(f.agencyAccount + ' ' + S.accountName(f.agencyAccount)) + '</dd>' + (f.receiptDocNo ? '<dt>原代收單</dt><dd>' + P.docLink(f.receiptDocNo) + '</dd>' : '') +
          (f.receiptNo ? '<dt>收據／領據號碼</dt><dd>' + esc(f.receiptNo) + '</dd>' : '') + '<dt>擬拋轉分錄</dt><dd>' + esc(line) + '</dd>';
      },
      onReopen: function (nd) { selected = nd.docNo; load(nd); },
      onChange: function () { renderAll(); }
    });
  }
  function select(no) {
    selected = no; renderList(); renderDetail();
    var d = S.getDoc(no); if (d && S.canEdit(d)) load(d); else $('ag-detail').scrollIntoView({ behavior: 'smooth' });
  }
  function load(d) {
    var f = d.fields || {};
    if (d.type === 'AGENCY_RECEIPT') {
      editR = d.docNo; $('ag-r-date').value = d.date; $('ag-r-account').value = f.agencyAccount; $('ag-r-unit').value = f.unit || ''; $('ag-r-receipt').value = f.receiptNo || '';
      $('ag-r-reason').value = f.reason || d.title || ''; $('ag-r-amount').value = d.amount; $('ag-r-cash').value = f.cashAccount || '1113';
      $('ag-r-docno').textContent = '（草稿 ' + d.docNo + (d.prevDocNo ? '，原單號 ' + d.prevDocNo : '') + '）'; $('ag-r-card').scrollIntoView({ behavior: 'smooth' });
    } else {
      editP = d.docNo; fill(); $('ag-p-date').value = d.date; $('ag-p-receipt').value = f.receiptDocNo || ''; $('ag-p-account').value = f.agencyAccount; $('ag-p-cash').value = f.cashAccount || '112101';
      $('ag-p-reason').value = f.reason || d.title || ''; $('ag-p-amount').value = d.amount; payHint();
      $('ag-p-docno').textContent = '（草稿 ' + d.docNo + (d.prevDocNo ? '，原單號 ' + d.prevDocNo : '') + '）'; $('ag-p-card').scrollIntoView({ behavior: 'smooth' });
    }
  }
  function resetR() { editR = null; $('ag-r-form').reset(); fill(); $('ag-r-date').value = S.today(); $('ag-r-cash').value = '1113'; $('ag-r-docno').textContent = '（新單）'; $('ag-r-error').textContent = ''; }
  function resetP() { editP = null; $('ag-p-form').reset(); fill(); $('ag-p-date').value = S.today(); $('ag-p-cash').value = '112101'; $('ag-p-docno').textContent = '（新單）'; $('ag-p-error').textContent = ''; payHint(); }
  function err(id, m) { $(id).textContent = m || ''; if (m) P.toast(m); }
  function amt(id) { var raw = $(id).value, n = Number(raw); return raw === '' || !(n > 0) || Math.floor(n) !== n ? null : n; }

  function saveR(confirm) {
    var a = amt('ag-r-amount');
    if (!$('ag-r-date').value) return err('ag-r-error', '請輸入日期。');
    if (!$('ag-r-reason').value.trim()) return err('ag-r-error', '請輸入代收事由。');
    if (a == null) return err('ag-r-error', '代收金額（VND）須為大於 0 的整數。');
    var v = { date: $('ag-r-date').value, title: $('ag-r-reason').value.trim(), requester: cashier(), dept: $('ag-r-unit').value.trim() || '總務處（出納）', currency: 'VND', amount: a,
      fields: { agencyAccount: $('ag-r-account').value, cashAccount: $('ag-r-cash').value, reason: $('ag-r-reason').value.trim(), unit: $('ag-r-unit').value.trim(), receiptNo: $('ag-r-receipt').value.trim() } };
    var cur = editR ? S.getDoc(editR) : null;
    var res = cur && S.canEdit(cur) ? S.updateDoc(editR, v) : S.createDoc('AGENCY_RECEIPT', v);
    if (!res.ok) return err('ag-r-error', res.error);
    editR = res.doc.docNo; selected = res.doc.docNo;
    if (confirm) {
      var r = S.submit(res.doc.docNo); if (!r.ok) return err('ag-r-error', r.error);
      var cs = S.currentStep(r.doc); if (cs && cs.role === '出納組長') r = S.approve(res.doc.docNo, '出納確認代收', cs.assignee);
      if (!r.ok) return err('ag-r-error', r.error);
      P.toast('已確認代收 ' + res.doc.docNo + (r.voucher ? '；已拋轉傳票 ' + r.voucher.voucherId + '（待會計覆核）' : '')); resetR();
    } else { P.toast('已暫存代收草稿 ' + res.doc.docNo); $('ag-r-docno').textContent = '（草稿 ' + res.doc.docNo + '）'; $('ag-r-error').textContent = ''; }
    renderAll();
  }
  function saveP(submit) {
    var a = amt('ag-p-amount'), rno = $('ag-p-receipt').value, r0 = rno ? S.getDoc(rno) : null;
    if (!$('ag-p-date').value) return err('ag-p-error', '請輸入日期。');
    if (!$('ag-p-reason').value.trim()) return err('ag-p-error', '請輸入代付事由。');
    if (a == null) return err('ag-p-error', '代付金額（VND）須為大於 0 的整數。');
    if (r0 && a > r0.amountVnd - paidOf(rno, editP)) return err('ag-p-error', '代付金額超過原代收單可代付餘額 ' + F.vnd(r0.amountVnd - paidOf(rno, editP)) + ' VND。');
    var acct = r0 ? r0.fields.agencyAccount : $('ag-p-account').value;
    var v = { date: $('ag-p-date').value, title: $('ag-p-reason').value.trim(), requester: cashier(), dept: '總務處（出納）', currency: 'VND', amount: a,
      fields: { agencyAccount: acct, cashAccount: $('ag-p-cash').value, receiptDocNo: rno || '', reason: $('ag-p-reason').value.trim(), unit: '總務處（出納）' } };
    var cur = editP ? S.getDoc(editP) : null;
    var res = cur && S.canEdit(cur) ? S.updateDoc(editP, v) : S.createDoc('AGENCY_PAY', v);
    if (!res.ok) return err('ag-p-error', res.error);
    editP = res.doc.docNo; selected = res.doc.docNo;
    if (submit) {
      var r = S.submit(res.doc.docNo); if (!r.ok) return err('ag-p-error', r.error);
      P.toast('已送出代付 ' + res.doc.docNo + '（出納組長 → 會計主任 → 校長）'); resetP();
    } else { P.toast('已暫存代付草稿 ' + res.doc.docNo); $('ag-p-docno').textContent = '（草稿 ' + res.doc.docNo + '）'; $('ag-p-error').textContent = ''; }
    renderAll();
  }
  function exportList() {
    var rows = listDocs().map(function (d) { var f = d.fields || {}; return [d.docNo, S.TYPES[d.type].label, F.date(d.date), f.agencyAccount, S.accountName(f.agencyAccount), d.title || '', f.receiptDocNo || '', d.amountVnd, S.statusLabel(d), (d.voucherIds || []).join(' ')]; });
    window.HCMExcel.exportXlsx('代收代付_' + P.stamp(), '代收代付', ['單號', '類型', '日期', '代收科目', '科目名稱', '事由', '原代收單', '金額（VND）', '狀態', '傳票'], rows);
  }
  function renderAll() { fill(); payHint(); renderBalance(); renderList(); renderDetail(); }

  document.addEventListener('DOMContentLoaded', function () {
    resetR(); resetP(); renderAll(); renderRef();
    $('ag-p-receipt').addEventListener('change', payHint);
    $('ag-type').addEventListener('change', renderList);
    $('ag-new-r').addEventListener('click', function () { resetR(); $('ag-r-card').scrollIntoView({ behavior: 'smooth' }); });
    $('ag-new-p').addEventListener('click', function () { resetP(); $('ag-p-card').scrollIntoView({ behavior: 'smooth' }); });
    P.wire('ag-r-save', function () { saveR(false); }); P.wire('ag-r-submit', function () { saveR(true); });
    P.wire('ag-p-save', function () { saveP(false); }); P.wire('ag-p-submit', function () { saveP(true); });
    P.wire('ag-export', exportList);
    var q = P.param('docNo'); if (q && S.getDoc(q)) select(q);
    S.onChange(function () { renderBalance(); renderList(); renderDetail(); });
  });
})();
