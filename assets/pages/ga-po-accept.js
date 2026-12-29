/* 台校 HCM v0.4 — ga/ga-po-accept.html 驗收與結案（規格 4.3 驗收人不可自驗、5.3-1 請購核銷拋轉）
 * 驗收完成 → 產生 PR_SETTLE（請購核銷）單並送簽；最後一關通過由 HCMStore 拋轉待覆核傳票。
 * ② 預支案：驗收後以「預支沖銷」（ga-advance.html）銷帳，不另產生請購核銷單。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;
  var selected = null;

  function settleOf(prNo) {
    const st = S.related(prNo,'PR_SETTLE') || S.related(prNo,'ADVANCE_CLEAR');
    return st && !S.canEdit(st) ? st : null;
  }
  function pendingPRs() {
    return S.listDocs({ type: 'PR', status: S.STATUS.APPROVED }).filter(function (d) { return !d.fields.fullInvoice; });
  }
  function accState(pr) {
    var s = settleOf(pr.docNo);
    if (s) return { done: true, html: esc([s.fields.acceptedAt,s.fields.acceptor,s.fields.result || s.fields.acceptResult].join(' '))+' 已送核銷 ' + P.docLink(s.docNo) + ' ' + P.statusHtml(s) };
    if (pr.fields.acceptance) return {done:false,html:'已登錄 '+esc(pr.fields.acceptance.acceptedAt)+' <a href="ga-advance.html?clear='+encodeURIComponent(pr.fields.acceptance.advanceDocNo)+'">前往沖銷</a>'};
    if (pr.fields.payMethod === 'ADVANCE') return { done: false, html: '<span class="status pending">待驗收</span><br><span class="note">② 預支案驗收後至 <a href="ga-advance.html?pr=' + encodeURIComponent(pr.docNo) + '">預支單沖銷</a></span>' };
    return { done: false, html: '<span class="status pending">待驗收</span>' };
  }
  function renderPending() {
    var list = pendingPRs();
    $('ac-pending').innerHTML = '<table class="mock data"><thead><tr><th>請購單號</th><th>請購人</th><th>事由</th><th>付款方式</th><th>指定驗收人</th><th>預算科目</th><th class="num">金額</th><th>驗收／核銷</th><th></th></tr></thead><tbody>' +
      (list.length ? list.map(function (d) {
        var st = accState(d), f = d.fields;
        return '<tr><td>' + P.docLink(d.docNo) + '</td><td>' + esc(d.requester) + '</td><td>' + esc(d.title) + (f.signed ? ' <span class="tag">已簽呈</span>' : '') + '</td><td>' + esc(S.PAY_METHODS[f.payMethod] || '') + '</td><td>' + esc(f.acceptor || '') + '</td>' +
          '<td>' + esc(f.budgetAccount + ' ' + S.accountName(f.budgetAccount)) + '</td><td class="num">' + (d.currency === 'USD' ? F.usd(d.amount) + ' USD' : F.vnd(d.amount) + ' VND') + '</td><td>' + st.html + P.printLink(d.docNo) + '</td>' +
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
    if (!pr) {
      $('ac-form').reset(); $('ac-flow').replaceChildren(); $('warning').hidden=true;
      $('saved-files').textContent=$('ac-pr-label').textContent=$('ac-cur').textContent='';
      return;
    }
    var f = pr.fields;
    $('ac-acceptor').value = f.acceptor || '';
    const adv = S.related(pr.docNo,'ADVANCE'), old = previous(pr.docNo);
    const saved = f.acceptance || old?.fields || {};
    const rate = saved.rate || pr.fxRate || S.resolveRate({}).rate;
    $('rate').value = rate;
    $('ac-amount').value = saved.vnd ?? (pr.currency==='USD' ? S.round(pr.amount*rate,0) : pr.amount);
    $('ac-cur').textContent = '（原幣 '+pr.currency+'）';
    $('ac-debit').value = saved.debitAccount || f.debitAccount || f.budgetAccount;
    $('ac-bank').value = saved.bankAccount || f.bankAccount || '';
    $('ac-date').value = saved.acceptedAt || S.today();
    $('ac-result').value = saved.result || saved.acceptResult || '';
    $('advanceDate').value = adv?.date || saved.advanceDate || '';
    $('advanceAmount').value = adv?.amount ?? saved.advanceAmount ?? '';
    $('advanceDate').readOnly = $('advanceAmount').readOnly = !!adv;
    $('expenseDate').value = saved.expenseDate || S.today();
    $('bookDate').value = saved.bookDate || S.today();
    $('files').value = '';
    savedFiles = saved.files || old?.attachments || [];
    $('saved-files').textContent = savedFiles.map(x=>x.name).join('、') + (savedFiles.length?'（重選可替換）':'');
    $('count').value = saved.count ?? savedFiles.length;
    $('ac-form').elements.payment.value = saved.payment || '銀行存款';
    calculate();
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
  let savedFiles = [];
  function previous(no) {
    return S.listDocs({type:'PR_SETTLE'}).reverse().find(x=>x.fields.prDocNo===no);
  }
  function calculate() {
    const pr = S.getDoc($('ac-pr').value);
    if (!pr) return;
    const vnd = +$('ac-amount').value, rate = +$('rate').value, usd = S.toUsd(vnd,rate);
    const amount = pr.currency === 'USD' ? usd : vnd;
    const advanceAmount = $('advanceAmount').value === '' ? null : +$('advanceAmount').value;
    const refund = advanceAmount == null ? null : S.round(advanceAmount-amount,2);
    $('usd').value = F.usd(usd);
    $('refund').value = refund == null ? '—' : (refund>0?'應繳回 ':refund<0?'應補付 ':'剛好 ')+F.num(Math.abs(refund),pr.currency==='USD'?2:0)+' '+pr.currency;
    const c = S.checkSpend(pr,usd);
    $('warning').hidden = c.ok && !c.extra;
    $('warning').textContent = c.error || '超出原占用 '+F.usd(c.extra)+' USD，送出時將加占差額。';
    const payment = $('ac-form').elements.payment.value;
    $('ac-bank').disabled = payment !== '銀行存款';
    const f = pr.fields, type = f.payMethod === 'ADVANCE' ? 'ADVANCE_CLEAR' : 'PR_SETTLE';
    const adv = f.payMethod === 'ADVANCE' ? S.related(pr.docNo,'ADVANCE') : null;
    const targetType = type === 'ADVANCE_CLEAR' && !adv ? 'PR_SETTLE' : type;
    const previewDoc = {type:targetType,currency:pr.currency,amountVnd:vnd,amount:amount,
      fields:{prDocNo:pr.docNo,signedPayment:!!f.signed,acceptor:f.acceptor,payment:payment,vnd:vnd,advanceDocNo:adv?.docNo}};
    let hint = '';
    if (payment === '零用金') {
      if (pr.currency !== 'VND') hint = '<p class="err">' + esc(S.PETTY_CURRENCY_ERROR) + '</p>';
      else if (f.signed) hint = '<p class="note">零用金限 VND。已簽呈案件由會計主任做最後一關。</p>';
      else hint = '<p class="note">零用金限 VND。' + esc(vnd > S.PETTY_THRESHOLD ? '超過 15,000,000 VND，最後一關為校長。' : '15,000,000 VND 以內；本單仍依驗收／核銷流程至校長。') + '</p>';
    }
    $('ac-flow').innerHTML = (f.signed?'已簽呈付款（會計主任為最後一關）：':'經辦送出 → ') + P.stepsHtml(S.previewSteps(previewDoc)) + P.printLink(pr.docNo) + hint;
    return {vnd,rate,usd,amount,advanceAmount,refund,payment};
  }
  function submit() {
    const pr = S.getDoc($('ac-pr').value);
    const fail = msg => { $('ac-error').textContent = msg; P.toast(msg); };
    const error = check(); if (error) return fail(error);
    if (settleOf(pr.docNo)) return fail('已送核銷，請重新整理。');
    if ($('ac-form').elements.payment.value === '零用金' && pr.currency !== 'VND') return fail(S.PETTY_CURRENCY_ERROR);
    const files = $('files').files.length ? Array.from($('files').files,S.attachmentMeta) : savedFiles;
    const f = {...calculate(),prDocNo:pr.docNo,acceptor:$('ac-acceptor').value,acceptedAt:$('ac-date').value,
      result:$('ac-result').value.trim(),advanceDate:$('advanceDate').value,bookDate:$('bookDate').value,
      expenseDate:$('expenseDate').value,count:$('count').valueAsNumber,bankAccount:$('ac-bank').disabled?'':$('ac-bank').value,
      debitAccount:$('ac-debit').value || pr.fields.budgetAccount,reason:pr.title,payMethod:pr.fields.payMethod,currency:pr.currency};
    if (f.advanceAmount != null && (f.advanceAmount < 0 || !f.advanceDate)) return fail('請確認預支日期及金額。');
    const problem = S.paymentError(f) || S.checkSpend(pr,f.usd).error;
    if (problem) return fail(problem);
    if (f.payMethod === 'ADVANCE') {
      f.advanceDocNo = S.related(pr.docNo,'ADVANCE')?.docNo;
      const r = S.recordAcceptance(pr.docNo,{...f,files});
      if (!r.ok) return fail(r.error);
      location.href = 'ga-advance.html?clear='+encodeURIComponent(f.advanceDocNo);
      return;
    }
    const data = {title:pr.title,requester:pr.requester,dept:pr.dept,date:f.bookDate,currency:pr.currency,
      amount:f.amount,fxRate:f.rate,fields:f,attachments:files};
    let old = previous(pr.docNo);
    if (S.canReopen(old)) old = S.reopen(old.docNo).doc;
    const c = S.canEdit(old) ? S.updateDoc(old.docNo,data) : S.createDoc('PR_SETTLE',data);
    if (!c.ok) return fail(c.error);
    const r = S.submit(c.doc.docNo,f.result);
    if (!r.ok) return fail(r.error);
    selected = r.doc.docNo;
    P.toast('已送出核銷單 '+selected);
    $('ac-form').reset(); $('ac-flow').replaceChildren(); $('warning').hidden = true;
    $('saved-files').textContent = $('ac-pr-label').textContent = $('ac-error').textContent = '';
    renderAll();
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
      extraKv: function (x) { return '<dt>請購單</dt><dd>' + P.docLink(x.fields.prDocNo) + '</dd><dt>驗收人</dt><dd>' + esc(x.fields.acceptor || '') + '（' + esc(x.fields.acceptedAt || '') + '）</dd><dt>驗收結果</dt><dd>' + esc(x.fields.result || x.fields.acceptResult || '—') + '</dd>'; },
      onReopen: nd => location.href='ga-po-accept.html?pr='+encodeURIComponent(nd.fields.prDocNo),
      onChange: function () { renderAll(); }
    });
  }
  function renderAll() { fillForm(); renderPending(); renderList(); renderDetail(); }

  document.addEventListener('DOMContentLoaded', function () {
    $('ac-date').value = S.today();
    renderAll();
    $('ac-form').oninput = calculate;
    $('files').onchange = () => $('count').value = $('files').files.length || savedFiles.length;
    $('ac-form').addEventListener('change', calculate);
    $('ac-pr').addEventListener('change', onPick);
    $('ac-acceptor').addEventListener('change', check);
    $('ac-submit').addEventListener('click', submit);
    $('ac-pending').addEventListener('click', function (e) {
      var b = e.target.closest('[data-pick]'); if (!b) return;
      $('ac-pr').value = b.getAttribute('data-pick'); onPick(); $('ac-form-card').scrollIntoView({ behavior: 'smooth' });
    });
    var pr = P.param('pr');
    if (pr) {
      fillForm(); $('ac-pr').value = pr; onPick();
      const st = settleOf(pr);
      if (st) { selected=st.docNo; renderDetail(); $('ac-detail-card').scrollIntoView(); }
      else if ($('ac-pr').value) $('ac-form-card').scrollIntoView();
    }
    var q = P.param('docNo'); if (q && S.getDoc(q)) { selected = q; renderList(); renderDetail(); }
    S.onChange(function () { renderPending(); renderList(); renderDetail(); });
  });
})();
