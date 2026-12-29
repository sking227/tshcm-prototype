/* 台校 HCM v0.4 — ga/ga-advance.html 預支單與沖銷（規格 4.3、5.3 2a/2b）
 * 第 2 切片：基本渲染（清單、明細、下拉選單、匯率換算預覽、簽核關卡預覽）。
 * 第 3 切片：預支單暫存／送出、通過／否決（每關備註）、最後一關「通過並付款」→ 拋轉 2a；
 *            沖銷單（交單據銷帳）送出 → 通過最後一關 → 拋轉 2b（多退少補）；重新開單；?pr= 由請購帶入。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;
  var PAY_ACCOUNTS = ['1111', '1112', '1113', '112101', '112104', '112105', '112106', '1122'];
  var selected = null, editing = null, editingClr = null;

  function fillSelects() {
    keep('adv-pr', el => {
      el.innerHTML = opt('','獨立預支（無請購單）') + S.listDocs({type:'PR',status:S.STATUS.APPROVED})
        .filter(pr => pr.fields.payMethod==='ADVANCE' && !pr.fields.fullInvoice)
        .map(pr => opt(pr.docNo,pr.docNo+' '+pr.title+(S.related(pr.docNo,'ADVANCE')?'（已有預支）':''))).join('');
    });
    keep('adv-requester', function (el) { el.innerHTML = opt('', '請選擇') + S.contacts().map(function (c) { return opt(c.name, c.title + ' ' + c.name); }).join(''); });
    keep('adv-bank', function (el) { el.innerHTML = opt('', '預設記帳匯率') + S.getFx().banks.map(function (b) { return opt(b.name, b.name); }).join(''); });
    var payOpts = PAY_ACCOUNTS.map(function (c) { return opt(c, c + ' ' + S.accountName(c)); }).join('');
    keep('adv-pay-account', el => { el.innerHTML = P.bankOptions('請選擇'); });
    keep('clr-refund-account', function (el) { el.innerHTML = opt('', '同預支付款帳戶') + payOpts; });
    keep('clr-account', function (el) {
      el.innerHTML = opt('', '請選擇') + S.listAccounts().filter(function (a) { return a.category === '支出' || a.code === '2120'; })
        .map(function (a) { return opt(a.code, a.code + ' ' + a.name); }).join('');
    });
    keep('clr-advance', function (el) {
      el.innerHTML = opt('', '請選擇已通過的預支單') + S.listDocs({ type: 'ADVANCE', status: S.STATUS.APPROVED }).filter(function (d) { return d.accStatus !== S.ACC_REJECTED && (!activeClear(d.docNo) || activeClear(d.docNo).docNo === editingClr); })
        .map(function (d) { return opt(d.docNo, d.docNo + '｜' + (d.title || '') + '｜' + (d.currency === 'USD' ? F.usd(d.amountUsd) + ' USD' : F.vnd(d.amountVnd) + ' VND')); }).join('');
    });
  }
  /* 已有有效（未否決）沖銷單者不可重複沖銷 */
  function activeClear(advNo) {
    return S.listDocs({ type: 'ADVANCE_CLEAR' }).filter(function (c) { return c.fields && c.fields.advanceDocNo === advNo && c.status !== S.STATUS.REJECTED && c.accStatus !== S.ACC_REJECTED; })[0] || null;
  }
  /* 重繪下拉時保留已選值 */
  function keep(id, fill) { var el = $(id), v = el.value; fill(el); if (v && [].some.call(el.options, function (o) { return o.value === v; })) el.value = v; }

  function preview() {
    const petty = $('adv-kind').value === '零用金預支單';
    $('adv-paymethod').disabled = $('adv-currency').disabled = petty;
    if (petty) { $('adv-paymethod').value='現金'; $('adv-currency').value='VND'; }
    $('adv-pay-account').disabled = $('adv-paymethod').value==='現金';
    var cur = $('adv-currency').value, raw = $('adv-amount').value, amt = Number(raw);
    var r = S.resolveRate({ actualRate: $('adv-actual-rate').value, bank: $('adv-bank').value, date: $('adv-date').value });
    $('adv-rate').value = cur === 'USD' ? '—（美金不換算）' : F.num(r.rate, 0) + '（' + r.source + '）';
    $('adv-usd').value = raw === '' || !(amt >= 0) ? '' : (cur === 'USD' ? F.usd(amt) : F.usd(S.toUsd(amt, r.rate)));
    $('adv-steps').innerHTML = P.stepsHtml(S.previewSteps({ type: 'ADVANCE', currency:cur,
      amount:raw === '' ? null : amt, amountVnd:raw === '' ? null : amt,
      fields: {kind:$('adv-kind').value,prDocNo:$('adv-pr').value} }));
  }
  function previewClear() {
    var d = $('clr-advance').value ? S.getDoc($('clr-advance').value) : null;
    const pr = d?.fields.prDocNo && S.getDoc(d.fields.prDocNo);
    const a = pr?.fields.acceptance;
    $('clr-actual').readOnly = $('clr-refund-account').disabled = !!pr;
    $('clr-link').innerHTML = pr ? '<a href="ga-po-accept.html?pr='+encodeURIComponent(pr.docNo)+'">'+
      (a ? '驗收紀錄 '+esc(a.acceptedAt+' '+a.acceptor+' '+a.result+' · '+a.payment) : '未驗收，請先登錄驗收')+'</a> '+P.printLink(pr.docNo) : '';
    if (pr) {
      if (!Array.from($('clr-account').options).some(o=>o.value===pr.fields.budgetAccount))
        $('clr-account').add(new Option(pr.fields.budgetAccount+' '+S.accountName(pr.fields.budgetAccount),pr.fields.budgetAccount));
      $('clr-actual').value = a?.amount ?? '';
      $('clr-account').value = a?.debitAccount || pr.fields.budgetAccount;
      if (a && S.checkSpend(pr,a.usd).extra) $('clr-link').innerHTML += '　注意：實際支用超出原占用。';
    }
    if (pr && a) $('clr-refund-account').value=S.paymentAccount(a,d.currency);
    $('clr-adv-amount').value = d ? (d.currency === 'USD' ? F.usd(d.amountUsd) + ' USD' : F.vnd(d.amountVnd) + ' VND') : '';
    var raw = $('clr-actual').value, act = Number(raw);
    if (d && raw !== '' && act >= 0) {
      var adv = d.currency === 'USD' ? d.amountUsd : d.amountVnd, diff = adv - act;
      $('clr-diff').value = (diff > 0 ? '退還 ' : diff < 0 ? '補付 ' : '無差額 ') + F.num(Math.abs(diff), d.currency === 'USD' ? 2 : 0) + ' ' + d.currency;
    } else $('clr-diff').value = '';
  }

  function renderList() {
    var list = S.listDocs({ type: 'ADVANCE' }), clears = S.listDocs({ type: 'ADVANCE_CLEAR' });
    var rows = list.map(function (d) {
      var f = d.fields || {};
      var clr = clears.filter(function (c) { return c.fields && c.fields.advanceDocNo === d.docNo; });
      return '<tr class="clickable' + (d.docNo === selected ? ' selected' : '') + '" data-doc="' + esc(d.docNo) + '"><td>' + esc(d.docNo) + (d.prevDocNo ? '<br><span class="note">原單 ' + esc(d.prevDocNo) + '</span>' : '') + '</td>' +
        '<td>' + esc(F.date(d.date)) + '</td><td>' + esc(d.title || f.reason || '') + '</td>' +
        '<td class="num">' + (d.amountVnd != null ? F.vnd(d.amountVnd) : '') + '</td><td class="num">' + (d.fxRate ? F.num(d.fxRate, 0) : '') + '</td><td class="num">' + (d.amountUsd != null ? F.usd(d.amountUsd) : '') + '</td>' +
        '<td>' + esc(f.payMethod || '—') + '</td><td>' + P.statusHtml(d) + '</td>' +
        '<td>' + (clr.length ? clr.map(function (c) { return esc(c.docNo) + ' ' + esc(S.statusLabel(c)); }).join('<br>') : '<span class="note">未沖銷</span>') + '</td><td>' + P.voucherHtml(d) + '</td></tr>';
    }).join('');
    $('adv-list').innerHTML = '<table class="mock data"><thead><tr><th>單號</th><th>日期</th><th>預支理由</th><th class="num">金額(VND)</th><th class="num">匯率</th><th class="num">USD</th><th>預支方式</th><th>狀態</th><th>沖銷</th><th>傳票</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="10" class="note">尚無預支單</td></tr>') + '</tbody><tfoot><tr><td colspan="3">合計（' + list.length + ' 筆）</td><td class="num">' + F.vnd(P.sum(list, function (d) { return d.amountVnd; })) + '</td><td></td><td class="num">' + F.usd(S.round(P.sum(list, function (d) { return d.amountUsd; }), 2)) + '</td><td colspan="4"></td></tr></tfoot></table>';
  }
  function renderClrList() {
    var list = S.listDocs({ type: 'ADVANCE_CLEAR' });
    $('clr-list').innerHTML = '<table class="mock data"><thead><tr><th>沖銷單號</th><th>核銷日期</th><th>原預支單號</th><th>實際支用科目</th><th class="num">預支金額</th><th class="num">核銷金額</th><th>狀態</th><th>傳票</th></tr></thead><tbody>' +
      (list.map(function (d) {
        var f = d.fields || {};
        return '<tr class="clickable' + (d.docNo === selected ? ' selected' : '') + '" data-doc="' + esc(d.docNo) + '"><td>' + esc(d.docNo) + (d.prevDocNo ? '<br><span class="note">原單 ' + esc(d.prevDocNo) + '</span>' : '') + '</td><td>' + esc(F.date(f.clearDate || d.date)) + '</td><td>' + esc(f.advanceDocNo || '') + '</td><td>' + esc((f.actualAccount || '') + ' ' + S.accountName(f.actualAccount)) + '</td>' +
          '<td class="num">' + F.num(f.advanceAmount, d.currency === 'USD' ? 2 : 0) + '</td><td class="num">' + F.num(f.actualAmount, d.currency === 'USD' ? 2 : 0) + '</td><td>' + P.statusHtml(d) + '</td><td>' + P.voucherHtml(d) + '</td></tr>';
      }).join('') || '<tr><td colspan="8" class="note">尚無沖銷單（校方未提供沖銷實例，請於畫面登錄驗證）</td></tr>') + '</tbody></table>';
  }
  function renderDetail() {
    var d = selected ? S.getDoc(selected) : null;
    $('adv-detail').hidden = !d; if (!d) return;
    var f = d.fields || {}, isClr = d.type === 'ADVANCE_CLEAR';
    $('adv-detail-no').textContent = d.docNo + '（' + S.TYPES[d.type].label + '）';
    var amt = (d.amountVnd != null ? F.vnd(d.amountVnd) + ' VND' : '') + (d.amountUsd != null ? '（USD ' + F.usd(d.amountUsd) + (d.fxRate ? '，匯率 ' + F.num(d.fxRate, 0) : '') + '）' : '');
    var att = (d.attachments || []).map(function (a) { return esc(a.name) + '（' + F.num(Math.round(a.size / 102.4) / 10, 1) + ' KB・' + esc(a.type || '未知') + '・' + esc(F.dateTime(a.time)) + '）'; }).join('<br>');
    $('adv-detail-body').innerHTML = '<dl class="kv"><dt>單號</dt><dd>' + esc(d.docNo) + '</dd><dt>狀態</dt><dd>' + P.statusHtml(d) + (d.accStatus ? ' ' + P.accStatusHtml(d.accStatus) : '') + '</dd>' +
      (d.prevDocNo ? '<dt>原單號</dt><dd>' + P.docLink(d.prevDocNo) + '（重新開單，原單歷程見下方）</dd>' : '') + (d.nextDocNo ? '<dt>重新開單</dt><dd>新單 ' + P.docLink(d.nextDocNo) + '</dd>' : '') +
      '<dt>日期</dt><dd>' + esc(F.date(d.date)) + '</dd><dt>申請人</dt><dd>' + esc(d.requester || '—') + '</dd>' +
      (isClr ? '<dt>原預支單號</dt><dd>' + P.docLink(f.advanceDocNo) + '</dd><dt>實際支用科目</dt><dd>' + esc((f.actualAccount || '') + ' ' + S.accountName(f.actualAccount)) + '</dd>' +
        '<dt>預支金額</dt><dd>' + F.num(f.advanceAmount, d.currency === 'USD' ? 2 : 0) + ' ' + d.currency + '</dd><dt>核銷金額</dt><dd>' + F.num(f.actualAmount, d.currency === 'USD' ? 2 : 0) + ' ' + d.currency + '</dd><dt>備註</dt><dd>' + esc(f.note || '—') + '</dd>'
        : '<dt>預支理由</dt><dd>' + esc(d.title || f.reason || '') + '</dd><dt>預支依據／經費來源</dt><dd>' + esc(f.basis || '—') + '</dd>' +
        (f.prDocNo ? '<dt>關聯請購單</dt><dd>' + P.docLink(f.prDocNo) + '</dd>' : '') + '<dt>預支方式</dt><dd>' + esc(f.payMethod || '—') + '</dd>' +
        '<dt>付款帳戶</dt><dd>' + esc((f.bankAccount ? f.bankAccount + ' ' + S.accountName(f.bankAccount) : '—')) + '</dd><dt>金額</dt><dd>' + amt + '</dd>') +
      (att ? '<dt>附件</dt><dd>' + att + '</dd>' : '') +
      '<dt>資料來源</dt><dd>' + esc(f.sheet || '雛型登錄') + '</dd><dt>已拋轉傳票</dt><dd>' + P.voucherBadges(d.docNo) + '</dd></dl>' +
      (d.steps && d.steps.length ? '<div class="approval-steps">' + P.stepsHtml(d.steps) + '</div>' : '') +
      (d.status === S.STATUS.REJECTED || d.accStatus === S.ACC_REJECTED ? '<div class="banner bad"><b>' + esc(S.statusLabel(d)) + '</b>：原單已結案，不可編輯' + (d.nextDocNo ? '；已重新開單 ' + P.docLink(d.nextDocNo) : '，請按「重新開單」') + '。</div>' : '') +
      (S.canEdit(d) ? '<p class="note">草稿：已載入表單，可修改後送出。</p>' : '');
    const prNo = f.prDocNo || (isClr && S.getDoc(f.advanceDocNo)?.fields.prDocNo);
    $('adv-detail-body').innerHTML += (!isClr ? '<p>'+esc(f.kind || '預支單')+'　核銷日期 '+esc(f.clearDate || '—')+'　核銷金額 '+(F.num(f.clearAmount,d.currency==='USD'?2:0)||'—')+'</p>' : '') +
      P.printLink(isClr?f.advanceDocNo:d.docNo,'列印預支單') +
      (prNo ? ' <a class="btn sm" href="ga-po-accept.html?pr='+encodeURIComponent(prNo)+'">驗收紀錄</a> '+P.printLink(isClr?d.docNo:prNo) : '');
    P.setupApproveBox(d, { box: 'adv-approve-box', label: 'adv-approve-step', reject: 'adv-reject', reopen: 'adv-reopen' });
    var cs = S.currentStep(d);
    $('adv-approve').textContent = cs && cs.isLast && d.type === 'ADVANCE' ? '通過並付款' : '通過';
    $('adv-history').innerHTML = P.historyHtml(d);
  }

  function resetForm() {
    editing = null; $('adv-form').reset();
    $('adv-date').value = S.today();
    $('adv-docno').textContent = '（新單）'; $('adv-error').textContent = '';
    preview();
  }
  function resetClr() { editingClr = null; $('clr-form').reset(); $('clr-date').value = S.today(); $('clr-error').textContent = ''; fillSelects(); previewClear(); }
  function err(id, m) { $(id).textContent = m || ''; if (m) P.toast(m); }

  /* ---------- 預支單：暫存／送出 ---------- */
  function collectAdv() {
    var raw = $('adv-amount').value, amt = Number(raw), cur = $('adv-currency').value, pm = $('adv-paymethod').value;
    if (!$('adv-date').value) return { error: '請輸入日期。' };
    if (!$('adv-requester').value) return { error: '請選擇申請人。' };
    if (!$('adv-reason').value.trim()) return { error: '請輸入預支理由。' };
    if (raw === '' || !(amt > 0)) return { error: '預支金額須大於 0。' };
    if ($('adv-kind').value === '零用金預支單' && cur !== 'VND') return {error:S.PETTY_CURRENCY_ERROR};
    if (pm === '匯款' && !$('adv-pay-account').value) return { error: '預支方式為匯款時，請選擇付款帳戶（貸方）。' };
    const no = $('adv-pr').value, pr = no && S.getDoc(no);
    if (pr && S.related(no,'ADVANCE',editing)) return {error:'本請購已有預支，請由原單辦理。'};
    if (pr && (pr.currency!==cur || amt>pr.amount)) return {error:'須與請購同幣別，且不可超過請購金額。'};
    var actual = Number($('adv-actual-rate').value) || null;
    var rate = cur === 'USD' ? null : S.resolveRate({ actualRate: actual, bank: $('adv-bank').value, date: $('adv-date').value }).rate;
    var c = S.contacts().filter(function (x) { return x.name === $('adv-requester').value; })[0];
    return { date: $('adv-date').value, title: $('adv-reason').value.trim(), requester: $('adv-requester').value, dept: $('adv-dept').value.trim() || (c ? c.dept : ''),
      currency: cur, amount: amt, fxRate: rate,
      fields: { kind:$('adv-kind').value,recipient:$('adv-recipient').value.trim(),reason: $('adv-reason').value.trim(), basis: $('adv-basis').value.trim(), prDocNo: $('adv-pr').value.trim(), payMethod: pm,
        bankAccount: pm === '現金' ? ($('adv-kind').value==='零用金預支單'?'1111':cur==='USD'?'1112':'1113') : $('adv-pay-account').value, bank: $('adv-bank').value, actualRate: actual, rateDate: $('adv-date').value } };
  }
  function saveAdv(andSubmit) {
    var v = collectAdv(); if (v.error) { err('adv-error', v.error); return; }
    var cur = editing ? S.getDoc(editing) : null;
    if (!cur && v.fields.prDocNo) {
      const prior = S.listDocs({type:'ADVANCE'}).reverse().find(x=>x.fields.prDocNo===v.fields.prDocNo);
      if (S.canReopen(prior)) { cur=S.reopen(prior.docNo).doc; editing=cur.docNo; }
    }
    var res = cur && S.canEdit(cur) ? S.updateDoc(editing, v) : S.createDoc('ADVANCE', v);
    if (!res.ok) { err('adv-error', res.error); return; }
    editing = res.doc.docNo; selected = res.doc.docNo;
    if (andSubmit) {
      var r = S.submit(res.doc.docNo); if (!r.ok) { err('adv-error', r.error); return; }
      P.toast('已送出預支單 ' + res.doc.docNo + '（'+r.doc.steps.map(x=>x.role).join(' → ')+'）'); resetForm();
    } else { P.toast('已暫存草稿 ' + res.doc.docNo); $('adv-docno').textContent = '（草稿 ' + res.doc.docNo + '）'; $('adv-error').textContent = ''; }
    renderAll();
  }
  function loadAdv(d) {
    editing = d.docNo; var f = d.fields || {};
    $('adv-kind').value=f.kind || '銀行預支單'; $('adv-recipient').value=f.recipient || '';
    $('adv-date').value = d.date; $('adv-requester').value = d.requester || ''; $('adv-dept').value = d.dept || ''; $('adv-reason').value = f.reason || d.title || '';
    $('adv-basis').value = f.basis || ''; $('adv-pr').value = f.prDocNo || ''; $('adv-paymethod').value = f.payMethod || '匯款'; $('adv-currency').value = d.currency;
    $('adv-amount').value = d.amount == null ? '' : d.amount; $('adv-bank').value = f.bank || ''; $('adv-actual-rate').value = f.actualRate || '';
    $('adv-pay-account').value = f.payMethod === '現金' ? '' : (f.bankAccount || '');
    $('adv-docno').textContent = '（草稿 ' + d.docNo + (d.prevDocNo ? '，原單號 ' + d.prevDocNo : '') + '）';
    preview(); $('adv-form-card').scrollIntoView({ behavior: 'smooth' });
  }
  /* ---------- 沖銷單 ---------- */
  function collectClr() {
    var adv = $('clr-advance').value ? S.getDoc($('clr-advance').value) : null;
    if (!adv) return { error: '請選擇已通過的原預支單。' };
    if (adv.fields.prDocNo && !S.getDoc(adv.fields.prDocNo)?.fields.acceptance) return {error:'請先完成驗收。'};
    if (!$('clr-date').value) return { error: '請輸入核銷日期。' };
    if (!$('clr-account').value) return { error: '請選擇實際支用科目（借方）。' };
    var raw = $('clr-actual').value, act = Number(raw);
    if (raw === '' || !(act > 0)) return { error: '核銷金額須大於 0。' };
    var advAmt = adv.currency === 'USD' ? adv.amountUsd : adv.amountVnd;
    var files = [].slice.call(($('clr-file').files) || []).map(function (f) { return S.attachmentMeta(f); });
    return { date: $('clr-date').value, title: '沖預借-' + adv.docNo, requester: adv.requester || '', dept: adv.dept || '', currency: adv.currency, amount: act,
      fxRate: adv.currency === 'USD' ? null : (adv.fxRate || S.resolveRate({}).rate), attachments: files,
      fields: { extraFiles:files.length?files:S.getDoc(editingClr)?.fields.extraFiles || [], prDocNo:adv.fields.prDocNo, advanceDocNo: adv.docNo, advanceAmount: advAmt, actualAmount: act, actualAccount: $('clr-account').value, refundAccount: $('clr-refund-account').value || '',
        payMethod: (adv.fields && adv.fields.payMethod) || '', bankAccount: (adv.fields && adv.fields.bankAccount) || '', deptCode: (adv.fields && adv.fields.deptCode) || '',
        clearDate: $('clr-date').value, note: $('clr-note').value.trim() } };
  }
  function saveClr(andSubmit) {
    var v = collectClr(); if (v.error) { err('clr-error', v.error); return; }
    var cur = editingClr ? S.getDoc(editingClr) : null, res;
    if (cur && S.canEdit(cur)) { if (!v.attachments.length) delete v.attachments; res = S.updateDoc(editingClr, v); }
    else {
      const last = S.listDocs({type:'ADVANCE_CLEAR'}).reverse().find(x=>x.fields.advanceDocNo===v.fields.advanceDocNo);
      if (S.canReopen(last)) {
        const draft = S.reopen(last.docNo);
        res = draft.ok ? S.updateDoc(draft.doc.docNo,v) : draft;
      } else res = S.createDoc('ADVANCE_CLEAR', v);
    }
    if (!res.ok) { err('clr-error', res.error); return; }
    editingClr = res.doc.docNo; selected = res.doc.docNo;
    if (andSubmit) {
      var r = S.submit(res.doc.docNo); if (!r.ok) { err('clr-error', r.error); return; }
      P.toast('已送出沖銷單 ' + res.doc.docNo + '（'+r.doc.steps.map(x=>x.role).join(' → ')+'）'); resetClr();
    } else { P.toast('已暫存沖銷草稿 ' + res.doc.docNo); $('clr-error').textContent = ''; }
    renderAll();
  }
  function loadClr(d) {
    editingClr = d.docNo; fillSelects(); var f = d.fields || {};
    $('clr-advance').value = f.advanceDocNo || ''; $('clr-date').value = f.clearDate || d.date; $('clr-account').value = f.actualAccount || '';
    $('clr-actual').value = f.actualAmount == null ? '' : f.actualAmount; $('clr-refund-account').value = f.refundAccount || ''; $('clr-note').value = f.note || '';
    previewClear(); $('clr-form-card').scrollIntoView({ behavior: 'smooth' });
  }
  /* ---------- 簽核 ---------- */
  function act(kind) {
    if (!selected) return;
    var note = $('adv-approve-note').value.trim(), res;
    if (kind === 'reject') { if (!note) { P.toast('否決請填寫備註。'); $('adv-approve-note').focus(); return; } res = S.reject(selected, note); }
    else if (kind === 'approve') res = S.approve(selected, note);
    else res = S.reopen(selected);
    if (!res.ok) { P.toast(res.error); return; }
    $('adv-approve-note').value = '';
    if (kind === 'reopen') {
      selected = res.doc.docNo;
      if (res.doc.type === 'ADVANCE') loadAdv(res.doc); else loadClr(res.doc);
      P.toast('已重新開單 ' + res.doc.docNo + '（原單號 ' + res.doc.prevDocNo + '），請修改後送出');
    } else P.toast((kind === 'approve' ? '已通過' : '已否決（原單結案，可重新開單）') + (res.voucher ? '；已付款並拋轉傳票 ' + res.voucher.voucherId + '（待會計覆核）' : ''));
    renderAll();
  }
  function select(no) {
    selected = no; renderList(); renderClrList(); renderDetail();
    var d = S.getDoc(no);
    if (d && S.canEdit(d)) { if (d.type === 'ADVANCE') loadAdv(d); else loadClr(d); }
    else $('adv-detail').scrollIntoView({ behavior: 'smooth' });
  }
  function renderAll() { fillSelects(); renderList(); renderClrList(); renderDetail(); preview(); previewClear(); }

  document.addEventListener('DOMContentLoaded', function () {
    fillSelects(); resetForm(); resetClr(); renderAll();
    ['adv-currency', 'adv-amount', 'adv-bank', 'adv-actual-rate', 'adv-date'].forEach(function (id) { $(id).addEventListener('input', preview); $(id).addEventListener('change', preview); });
    ['clr-advance', 'clr-actual'].forEach(function (id) { $(id).addEventListener('input', previewClear); $(id).addEventListener('change', previewClear); });
    $('adv-requester').addEventListener('change', function () { var c = S.contacts().filter(function (x) { return x.name === $('adv-requester').value; })[0]; if (c && !$('adv-dept').value) $('adv-dept').value = c.dept; });
    $('adv-clear').addEventListener('click', resetForm);
    $('adv-new').addEventListener('click', function () { resetForm(); $('adv-form-card').scrollIntoView({ behavior: 'smooth' }); });
    $('clr-new').addEventListener('click', function () { resetClr(); $('clr-form-card').scrollIntoView({ behavior: 'smooth' }); });
    P.wire('adv-save', function () { saveAdv(false); }); P.wire('adv-submit', function () { saveAdv(true); });
    P.wire('clr-save', function () { saveClr(false); }); P.wire('clr-submit', function () { saveClr(true); });
    P.wire('adv-approve', function () { act('approve'); }); P.wire('adv-reject', function () { act('reject'); }); P.wire('adv-reopen', function () { act('reopen'); });
    [$('adv-list'), $('clr-list')].forEach(function (el) {
      el.addEventListener('click', function (e) { var tr = e.target.closest('tr[data-doc]'); if (!tr || e.target.closest('a')) return; select(tr.getAttribute('data-doc')); });
    });
    /* 由請購單（付款方式②預支）帶入 */
    $('clr-advance').onchange = () => {
      $('clr-actual').value = $('clr-account').value = $('clr-refund-account').value = '';
      previewClear();
    };
    $('adv-kind').onchange = preview;
    $('adv-paymethod').onchange = preview;

    $('adv-pr').onchange = () => {
      const d = S.getDoc($('adv-pr').value);
      if (!d) return;
      $('adv-requester').value=d.requester; $('adv-dept').value=d.dept; $('adv-reason').value=d.title;
      $('adv-amount').value=d.amount; $('adv-currency').value=d.currency; $('adv-basis').value=d.fields.purpose || d.fields.budgetAccount;
      preview();
    };
    const clear = P.param('clear');
    if (clear) {
      const existing = activeClear(clear);
      if (existing) select(existing.docNo);
      else { $('clr-advance').value=clear; previewClear(); $('clr-form-card').scrollIntoView(); }
    }
    var pr = P.param('pr');
    if (pr && S.related(pr,'ADVANCE')) select(S.related(pr,'ADVANCE').docNo);
    else if (pr && Array.from($('adv-pr').options).some(o=>o.value===pr)) {
      var pd = S.getDoc(pr); $('adv-pr').value = pr;
      if (pd) {
        $('adv-reason').value = pd.title || (pd.fields && pd.fields.reason) || ''; if (pd.requester) $('adv-requester').value = pd.requester; $('adv-dept').value = pd.dept || '';
        $('adv-currency').value = pd.currency || 'VND'; if (pd.amount != null) $('adv-amount').value = pd.amount;
        if (pd.fields && pd.fields.budgetAccount) $('adv-basis').value = '預算科目 ' + pd.fields.budgetAccount + ' ' + S.accountName(pd.fields.budgetAccount) + '（請購 ' + pr + '）';
      }
      preview(); P.toast('已由請購單 ' + pr + ' 帶入預支單');
    }
    var q = P.param('docNo'); if (q && S.getDoc(q)) select(q);
    S.onChange(function () { fillSelects(); renderList(); renderClrList(); renderDetail(); });
  });
})();
