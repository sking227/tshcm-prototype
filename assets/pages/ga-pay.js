/* 台校 HCM v0.3 — ga/ga-pay.html 付費管理：請購核銷與已簽呈案件付款階段（規格 2.2、5.3-1）
 * 已簽呈案件由會計主任確認附件（PR_SIGNED 關卡）後才可進入付款；付款階段校長是否確認 OPEN。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc;
  var selected = null;

  function settleOf(prNo) {
    return S.listDocs({ type: 'PR_SETTLE' }).filter(function (d) { return d.fields.prDocNo === prNo && d.status !== S.STATUS.REJECTED && d.accStatus !== S.ACC_REJECTED; })[0] || null;
  }
  function stageOf(d) {
    var f = d.fields;
    if (d.status === S.STATUS.DRAFT) return { html: '<span class="status draft">草稿（未送出）</span>' };
    if (d.status === S.STATUS.IN_PROGRESS) return { html: '<span class="status pending">待會計確認附件，不可付款</span>' };
    if (d.status === S.STATUS.REJECTED) return { html: '<span class="status rejected">' + esc(S.statusLabel(d)) + '，不付款</span>' };
    if (f.fullInvoice) return { html: '<span class="status approved">會計已確認；全額發票同時送，已拋轉核銷傳票</span>' };
    var s = settleOf(d.docNo);
    if (s) return { html: '付款中：核銷單 ' + P.docLink(s.docNo) + ' ' + P.statusHtml(s) };
    return { html: '<span class="status approved">會計已確認，可進入付款</span>', canPay: true };
  }
  function renderSigned() {
    var list = S.listDocs({ type: 'PR' }).filter(function (d) { return d.fields.signed; }).reverse();
    $('pay-signed').innerHTML = '<table class="mock data"><thead><tr><th>請購單號</th><th>請購人</th><th>事由</th><th>簽呈附件</th><th class="num">金額</th><th>會計確認</th><th>付款階段</th><th>已拋轉傳票</th><th></th></tr></thead><tbody>' +
      (list.length ? list.map(function (d) {
        var st = stageOf(d);
        return '<tr class="clickable' + (d.docNo === selected ? ' selected' : '') + '" data-doc="' + esc(d.docNo) + '"><td>' + esc(d.docNo) + '</td><td>' + esc(d.requester) + '</td><td>' + esc(d.title) + '</td>' +
          '<td>' + (d.attachments.map(function (a) { return '📎 ' + esc(a.name) + ' <span class="note">' + F.num((a.size || 0) / 1024, 1) + ' KB・' + esc(a.type) + '・' + esc(F.dateTime(a.time)) + '</span>'; }).join('<br>') || '—') + '</td>' +
          '<td class="num">' + (d.currency === 'USD' ? F.usd(d.amount) + ' USD' : F.vnd(d.amount) + ' VND') + '</td><td>' + P.statusHtml(d) + '</td><td>' + st.html + '</td><td>' + P.voucherHtml(d) + '</td>' +
          '<td>' + (st.canPay ? '<button type="button" class="btn sm primary" data-pay="' + esc(d.docNo) + '">進入付款</button>' : '') + '</td></tr>';
      }).join('') : '<tr><td colspan="9" class="note">目前沒有已簽呈案件（請於請購申請勾選「已有簽呈」並上傳附件）。</td></tr>') + '</tbody></table>';
  }
  /* 進入付款：建立請購核銷單並送簽 */
  function pay(no) {
    var pr = S.getDoc(no); if (!pr) return;
    if (stageOf(pr).canPay !== true) { P.toast('會計確認附件前不可付款。'); return; }
    var f = pr.fields;
    var c = S.createDoc('PR_SETTLE', {
      title: pr.title, requester: pr.requester, dept: pr.dept, date: S.today(), currency: pr.currency, amount: pr.amount, fxRate: pr.fxRate,
      fields: { prDocNo: pr.docNo, budgetAccount: f.budgetAccount, debitAccount: f.debitAccount || f.budgetAccount, acceptor: f.acceptor, reason: f.reason || pr.title, payMethod: f.payMethod, bankAccount: f.bankAccount, summary: pr.title, signedPayment: true }
    });
    if (!c.ok) { P.toast(c.error); return; }
    var r = S.submit(c.doc.docNo, '已簽呈案件進入付款階段');
    if (!r.ok) { P.toast(r.error); return; }
    P.toast('已建立核銷單 ' + c.doc.docNo + ' 進入付款簽核');
    selected = c.doc.docNo; renderAll();
  }
  function renderList() {
    var st = $('pay-filter').value;
    var list = S.listDocs({ type: 'PR_SETTLE' }).filter(function (d) { return !st || d.status === st; }).reverse();
    P.docTable('pay-list', list, [
      { label: '核銷單號', html: function (d) { return esc(d.docNo) + (d.prevDocNo ? '<br><span class="note">原單 ' + esc(d.prevDocNo) + '</span>' : ''); } },
      { label: '請購單號', html: function (d) { return P.docLink(d.fields.prDocNo); } },
      { label: '事由', html: function (d) { return esc(d.title) + (d.fields.signedPayment ? ' <span class="tag">已簽呈</span>' : ''); } },
      { label: '借方科目', html: function (d) { return esc(d.fields.debitAccount + ' ' + S.accountName(d.fields.debitAccount)); } },
      { label: '付款帳戶', html: function (d) { var b = d.fields.bankAccount || '112101'; return esc(b + ' ' + S.accountName(b)); } },
      { label: '金額', cls: 'num', html: function (d) { return d.currency === 'USD' ? F.usd(d.amount) + ' USD' : F.vnd(d.amount) + ' VND'; } },
      { label: 'USD', cls: 'num', html: function (d) { return F.usd(d.amountUsd); } },
      { label: '狀態', html: function (d) { return P.statusHtml(d); } },
      { label: '已拋轉傳票', html: function (d) { return P.voucherHtml(d); } }
    ], selected, select);
  }
  function select(no) { selected = no; renderSigned(); renderList(); renderDetail(); $('pay-detail-card').scrollIntoView({ behavior: 'smooth' }); }
  function renderDetail() {
    var d = selected ? S.getDoc(selected) : null; $('pay-detail-card').hidden = !d; if (!d) return;
    $('pay-detail-no').textContent = d.docNo;
    P.mountDocPanel('pay-detail', d.docNo, {
      extraKv: function (x) {
        var f = x.fields;
        if (x.type === 'PR') return '<dt>付款階段</dt><dd>' + stageOf(x).html + '</dd><dt>預算科目</dt><dd>' + esc(f.budgetAccount + ' ' + S.accountName(f.budgetAccount)) + '</dd><dt>會計確認</dt><dd>會計主任確認簽呈附件（最後確認關）；付款階段校長是否確認 <span class="open-note">OPEN</span></dd>';
        return '<dt>請購單</dt><dd>' + P.docLink(f.prDocNo) + '</dd><dt>借方科目</dt><dd>' + esc(f.debitAccount + ' ' + S.accountName(f.debitAccount)) + '</dd>';
      },
      onReopen: function (nd) {
        if (nd.type === 'PR_SETTLE') { var r = S.submit(nd.docNo, '重新開單送核銷'); if (!r.ok) P.toast(r.error); selected = nd.docNo; renderAll(); }
        else location.href = 'ga-pr-apply.html?docNo=' + encodeURIComponent(nd.docNo);
      },
      onChange: function () { renderAll(); }
    });
  }
  function renderAll() { renderSigned(); renderList(); renderDetail(); }

  document.addEventListener('DOMContentLoaded', function () {
    $('pay-filter').addEventListener('change', renderList);
    $('pay-signed').addEventListener('click', function (e) {
      var b = e.target.closest('[data-pay]'); if (b) { pay(b.getAttribute('data-pay')); return; }
      var tr = e.target.closest('tr[data-doc]'); if (tr && !e.target.closest('a')) select(tr.getAttribute('data-doc'));
    });
    var q = P.param('docNo'); if (q && S.getDoc(q)) selected = q;
    renderAll();
    S.onChange(renderAll);
  });
})();
