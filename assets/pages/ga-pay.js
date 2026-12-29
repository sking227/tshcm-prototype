/* 台校 HCM v0.4 — ga/ga-pay.html 付費管理：請購核銷與已簽呈案件付款階段（規格 2.2、5.3-1）
 * 已簽呈案件由會計主任確認附件（PR_SIGNED 關卡）後才可進入付款；付款階段校長是否確認 OPEN。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc;
  var selected = null;

  function settleOf(prNo) {
    return S.related(prNo,'PR_SETTLE') || S.related(prNo,'ADVANCE_CLEAR');
  }
  function stageOf(d) {
    var f = d.fields;
    if (d.status === S.STATUS.DRAFT) return { html: '<span class="status draft">草稿（未送出）</span>' };
    if (d.status === S.STATUS.IN_PROGRESS) return { html: '<span class="status pending">待會計確認附件，不可付款</span>' };
    if (d.status === S.STATUS.REJECTED) return { html: '<span class="status rejected">' + esc(S.statusLabel(d)) + '，不付款</span>' };
    if (d.accStatus===S.ACC_REJECTED) return {html:P.statusHtml(d)};
    if (f.fullInvoice) return { html: '<span class="status approved">會計已確認；全額發票同時送，已拋轉核銷傳票</span>' };
    var s = settleOf(d.docNo);
    if (s && S.canEdit(s)) return {html:P.statusHtml(s),canPay:true};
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
  function pay(no) {
    const pr = S.getDoc(no);
    if (stageOf(pr).canPay) location.href = (pr.fields.payMethod==='ADVANCE' && !S.related(no,'ADVANCE') ? 'ga-advance' : 'ga-po-accept')+'.html?pr='+encodeURIComponent(no);
  }
  function renderList() {
    var st = $('pay-filter').value;
    var list = S.listDocs({ type: ['PR_SETTLE','ADVANCE_CLEAR'] }).filter(function (d) { return d.fields.prDocNo && (!st || d.status === st); }).reverse();
    P.docTable('pay-list', list, [
      { label: '核銷單號', html: function (d) { return esc(d.docNo) + (d.prevDocNo ? '<br><span class="note">原單 ' + esc(d.prevDocNo) + '</span>' : ''); } },
      { label: '請購單號', html: function (d) { return P.docLink(d.fields.prDocNo); } },
      { label: '事由', html: function (d) { return esc(d.title) + (d.fields.signedPayment ? ' <span class="tag">已簽呈</span>' : ''); } },
      { label: '借方科目', html: function (d) { return esc(d.fields.debitAccount + ' ' + S.accountName(d.fields.debitAccount)); } },
      { label:'付款方式', html:d=>esc(d.fields.payment || '銀行存款') },
      { label:'附件張數', html:d=>String(d.fields.count ?? d.attachments.length) },
      { label:'預支還款', html:d=>d.fields.refund==null?'—':F.num(d.fields.refund,d.currency==='USD'?2:0)+' '+d.currency },
      { label:'列印', html:d=>P.printLink(d.docNo) },
      { label: '付款帳戶', html: function (d) { var b = S.paymentAccount(d.fields,d.currency); return esc(b + ' ' + S.accountName(b)); } },
      { label: '金額', cls: 'num', html: function (d) { return d.currency === 'USD' ? F.usd(d.amount) + ' USD' : F.vnd(d.amount) + ' VND'; } },
      { label: 'USD', cls: 'num', html: function (d) { return F.usd(d.amountUsd); } },
      { label: '狀態', html: function (d) { return P.statusHtml(d); } },
      { label: '已拋轉傳票', html: function (d) { return P.voucherHtml(d); } }
    ], selected, select);
  }
  function select(no) { selected = no; renderSigned(); renderList(); renderDetail(); $('pay-detail-card').scrollIntoView({ behavior: 'smooth' }); }
  function renderDetail() {
    var d = selected ? S.getDoc(selected) : null; $('pay-detail-card').hidden = !d; if (!d) return;
    const pr = d.type==='PR'?d:S.getDoc(d.fields.prDocNo);
    $('pay-chain').innerHTML = pr ? P.paperChain(pr) : '';
    if (d.type==='PR_SETTLE' && S.canEdit(d)) $('pay-chain').innerHTML += ' <a class="btn" href="ga-po-accept.html?pr='+encodeURIComponent(pr.docNo)+'">修改驗收與核銷草稿</a>';
    $('pay-detail-no').textContent = d.docNo;
    P.mountDocPanel('pay-detail', d.docNo, {
      extraKv: function (x) {
        var f = x.fields;
        if (x.type === 'PR') return '<dt>付款階段</dt><dd>' + stageOf(x).html + '</dd><dt>預算科目</dt><dd>' + esc(f.budgetAccount + ' ' + S.accountName(f.budgetAccount)) + '</dd><dt>會計確認</dt><dd>會計主任確認簽呈附件（最後確認關）；付款階段校長是否確認 <span class="open-note">OPEN</span></dd>';
        return '<dt>請購單</dt><dd>' + P.docLink(f.prDocNo) + '</dd><dt>借方科目</dt><dd>' + esc(f.debitAccount + ' ' + S.accountName(f.debitAccount)) + '</dd>';
      },
      onReopen: function (nd) {
        location.href = nd.type==='PR_SETTLE' ? 'ga-po-accept.html?pr='+encodeURIComponent(nd.fields.prDocNo) : P.docUrl(nd);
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
