/* 台校 HCM v0.3 — ga/ga-po-accept.html 驗收與結案（規格 4.3 驗收人不可自驗、5.3-1 請購核銷拋轉）
 * 驗收完成 → 產生 PR_SETTLE（請購核銷）單並送簽；最後一關通過由 HCMStore 拋轉待覆核傳票。
 * ② 預支案：驗收後以「預支沖銷」（ga-advance.html）銷帳，不另產生請購核銷單。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;
  var selected = null;

  function settleOf(prNo) {
    return S.listDocs({ type: 'PR_SETTLE' }).filter(function (d) { return d.fields.prDocNo === prNo && d.status !== S.STATUS.REJECTED && d.accStatus !== S.ACC_REJECTED; })[0] || null;
  }
  function pendingPRs() {
    return S.listDocs({ type: 'PR', status: S.STATUS.APPROVED }).filter(function (d) { return !d.fields.fullInvoice; });
  }
  function accState(pr) {
    var s = settleOf(pr.docNo);
    if (s) return { done: true, html: '已送核銷 ' + P.docLink(s.docNo) + ' ' + P.statusHtml(s) };
    if (pr.fields.payMethod === 'ADVANCE') return { done: false, html: '<span class="status pending">待驗收</span><br><span class="note">② 預支案驗收後至 <a href="ga-advance.html?pr=' + encodeURIComponent(pr.docNo) + '">預支單沖銷</a></span>' };
    return { done: false, html: '<span class="status pending">待驗收</span>' };
  }
  function renderPending() {
    var list = pendingPRs();
    $('ac-pending').innerHTML = '<table class="mock data"><thead><tr><th>請購單號</th><th>請購人</th><th>事由</th><th>付款方式</th><th>指定驗收人</th><th>預算科目</th><th class="num">金額</th><th>驗收／核銷</th><th></th></tr></thead><tbody>' +
      (list.length ? list.map(function (d) {
        var st = accState(d), f = d.fields;
        return '<tr><td>' + P.docLink(d.docNo) + '</td><td>' + esc(d.requester) + '</td><td>' + esc(d.title) + (f.signed ? ' <span class="tag">已簽呈</span>' : '') + '</td><td>' + esc(S.PAY_METHODS[f.payMethod] || '') + '</td><td>' + esc(f.acceptor || '') + '</td>' +
          '<td>' + esc(f.budgetAccount + ' ' + S.accountName(f.budgetAccount)) + '</td><td class="num">' + (d.currency === 'USD' ? F.usd(d.amount) + ' USD' : F.vnd(d.amount) + ' VND') + '</td><td>' + st.html + '</td>' +
          '<td>' + (st.done ? '' : '<button type="button" class="btn sm" data-pick="' + esc(d.docNo) + '">驗收</button>') + '</td></tr>';
      }).join('') : '<tr><td colspan="9" class="note">目前沒有待驗收的請購單（請購單通過最後一關後出現於此）。</td></tr>') + '</tbody></table>';
  }
  function fillForm() {
    var el = $('ac-pr'), v = el.value;
    var list = pendingPRs().filter(function (d) { return !accState(d).done; });
    el.innerHTML = opt('', '請選擇') + list.map(function (d) { return opt(d.docNo, d.docNo + ' ' + d.title); }).join('');
    if (v && [].some.call(el.options, function (o) { return o.value === v; })) el.value = v;
    var a = $('ac-acceptor'), av = a.value;
    a.innerHTML = P.contactOptions(); if (av) a.value = av;
    var dbt = $('ac-debit'), dv = dbt.value;
    dbt.innerHTML = P.accountOptions(function (x) { return x.category === '支出' || x.code === '2120'; });
    if (dv) dbt.value = dv;
    var b = $('ac-bank'), bv = b.value; b.innerHTML = P.bankOptions(false); if (bv) b.value = bv;
  }
  function onPick() {
    var pr = $('ac-pr').value ? S.getDoc($('ac-pr').value) : null;
    $('ac-error').textContent = '';
    if (!pr) { $('ac-pr-label').textContent = ''; $('ac-cur').textContent = ''; return; }
    var f = pr.fields;
    $('ac-acceptor').value = f.acceptor || '';
    $('ac-amount').value = pr.amount; $('ac-cur').textContent = '（' + pr.currency + '）';
    $('ac-debit').value = f.debitAccount || f.budgetAccount || '';
    if (f.bankAccount) $('ac-bank').value = f.bankAccount;
    $('ac-pr-label').textContent = pr.docNo + '・' + (S.PAY_METHODS[f.payMethod] || '') + '・請購人 ' + pr.requester + '・指定驗收人 ' + (f.acceptor || '');
    $('ac-submit').textContent = f.payMethod === 'ADVANCE' ? '驗收完成（轉預支沖銷）' : '驗收完成並送核銷';
    check();
  }
  /* 驗收人檢核：須為請購單指定之驗收人；①② 不可為請購人；③ 為請購人 */
  function check() {
    var pr = $('ac-pr').value ? S.getDoc($('ac-pr').value) : null; if (!pr) return '請選擇請購單。';
    var f = pr.fields, who = $('ac-acceptor').value, hint = $('ac-acceptor-hint'), e = null;
    var v = S.validateAcceptor(f.payMethod, pr.requester, who);
    if (f.payMethod === 'GA_BUY' && who !== pr.requester) e = '③ 總務代買由請購人（' + pr.requester + '）驗收。';
    else if (!v.ok) e = v.error;
    else if (f.acceptor && who !== f.acceptor) e = '驗收人須為請購單指定之驗收人：' + f.acceptor + '。';
    hint.className = e ? 'err' : 'hint'; hint.textContent = e || '驗收人檢核通過。';
    $('ac-acceptor').closest('.field').classList.toggle('invalid', !!e);
    return e;
  }
  function submit() {
    var e = check(); var pr = $('ac-pr').value ? S.getDoc($('ac-pr').value) : null;
    var amt = $('ac-amount').value;
    if (!e && (amt === '' || !(Number(amt) >= 0))) e = '請輸入實際金額。';
    if (!e && !$('ac-date').value) e = '請輸入驗收日期。';
    if (!e && settleOf(pr.docNo)) e = '此請購單已驗收並送核銷：' + settleOf(pr.docNo).docNo + '。';
    if (e) { $('ac-error').textContent = e; P.toast(e); return; }
    var f = pr.fields;
    if (f.payMethod === 'ADVANCE') {
      P.toast('驗收完成：② 預支案請至預支單辦理沖銷（交單據銷帳）');
      location.href = 'ga-advance.html?pr=' + encodeURIComponent(pr.docNo) + '&accepted=' + encodeURIComponent($('ac-date').value);
      return;
    }
    var c = S.createDoc('PR_SETTLE', {
      title: pr.title, requester: pr.requester, dept: pr.dept, date: $('ac-date').value, currency: pr.currency, amount: Number(amt), fxRate: pr.fxRate,
      fields: { prDocNo: pr.docNo, budgetAccount: f.budgetAccount, debitAccount: $('ac-debit').value || f.budgetAccount, acceptor: $('ac-acceptor').value, acceptedAt: $('ac-date').value,
        acceptResult: $('ac-result').value.trim(), reason: f.reason || pr.title, payMethod: f.payMethod, bankAccount: $('ac-bank').value, summary: pr.title }
    });
    if (!c.ok) { $('ac-error').textContent = c.error; return; }
    var r = S.submit(c.doc.docNo, '驗收完成：' + ($('ac-result').value.trim() || '驗收合格'));
    if (!r.ok) { $('ac-error').textContent = r.error; return; }
    P.toast('驗收完成，已送出請購核銷單 ' + c.doc.docNo);
    selected = c.doc.docNo; $('ac-form').reset(); $('ac-date').value = S.today(); renderAll();
  }
  function renderList() {
    var list = S.listDocs({ type: 'PR_SETTLE' }).reverse();
    P.docTable('ac-list', list, [
      { label: '核銷單號', html: function (d) { return esc(d.docNo) + (d.prevDocNo ? '<br><span class="note">原單 ' + esc(d.prevDocNo) + '</span>' : ''); } },
      { label: '請購單號', html: function (d) { return P.docLink(d.fields.prDocNo); } },
      { label: '驗收日期', html: function (d) { return esc(d.fields.acceptedAt || d.date); } },
      { label: '驗收人', html: function (d) { return esc(d.fields.acceptor || ''); } },
      { label: '借方科目', html: function (d) { return esc(d.fields.debitAccount + ' ' + S.accountName(d.fields.debitAccount)); } },
      { label: '實際金額', cls: 'num', html: function (d) { return d.currency === 'USD' ? F.usd(d.amount) + ' USD' : F.vnd(d.amount) + ' VND'; } },
      { label: '狀態', html: function (d) { return P.statusHtml(d); } },
      { label: '已拋轉傳票', html: function (d) { return P.voucherHtml(d); } }
    ], selected, function (no) { selected = no; renderList(); renderDetail(); $('ac-detail-card').scrollIntoView({ behavior: 'smooth' }); });
  }
  function renderDetail() {
    var d = selected ? S.getDoc(selected) : null; $('ac-detail-card').hidden = !d; if (!d) return;
    P.mountDocPanel('ac-detail', d.docNo, {
      extraKv: function (x) { return '<dt>請購單</dt><dd>' + P.docLink(x.fields.prDocNo) + '</dd><dt>驗收人</dt><dd>' + esc(x.fields.acceptor || '') + '（' + esc(x.fields.acceptedAt || '') + '）</dd><dt>驗收結果</dt><dd>' + esc(x.fields.acceptResult || '—') + '</dd>'; },
      onReopen: function (nd) { var r = S.submit(nd.docNo, '重新開單送核銷'); selected = nd.docNo; if (!r.ok) P.toast(r.error); renderAll(); },
      onChange: function () { renderAll(); }
    });
  }
  function renderAll() { fillForm(); renderPending(); renderList(); renderDetail(); }

  document.addEventListener('DOMContentLoaded', function () {
    $('ac-date').value = S.today();
    renderAll();
    $('ac-pr').addEventListener('change', onPick);
    $('ac-acceptor').addEventListener('change', check);
    $('ac-submit').addEventListener('click', submit);
    $('ac-pending').addEventListener('click', function (e) {
      var b = e.target.closest('[data-pick]'); if (!b) return;
      $('ac-pr').value = b.getAttribute('data-pick'); onPick(); $('ac-form-card').scrollIntoView({ behavior: 'smooth' });
    });
    var pr = P.param('pr'); if (pr) { fillForm(); $('ac-pr').value = pr; onPick(); }
    var q = P.param('docNo'); if (q && S.getDoc(q)) { selected = q; renderList(); renderDetail(); }
    S.onChange(function () { renderPending(); renderList(); renderDetail(); });
  });
})();
