/* 台校 HCM v0.3 — ga/ga-pr-apply.html 請購申請（規格 2.2 已簽呈、4.1 預算、4.3 付款方式與驗收人、5.3-1 全額發票同時送）
 * 第 3 切片：表單、預算即時檢核、驗收人檢核、簽呈附件（模擬上傳）、送出占用預算、簽核（通過／否決／重新開單）。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;
  var draftNo = null, selected = null;
  var blobs = {}; /* 附件預覽暫存（只在本頁記憶體）：key = name|time */

  function payMethod() { var r = document.querySelector('input[name="pr-pay"]:checked'); return r ? r.value : 'SELF'; }
  function setPayMethod(v) { var r = document.querySelector('input[name="pr-pay"][value="' + (v || 'SELF') + '"]'); if (r) r.checked = true; }

  function fillSelects() {
    function keep(id, html) { var el = $(id), v = el.value; el.innerHTML = html; if (v && [].some.call(el.options, function (o) { return o.value === v; })) el.value = v; }
    keep('pr-requester', P.contactOptions());
    keep('pr-budget', opt('', '請選擇') + S.listBudgets().map(function (b) { return opt(b.account, b.account + ' ' + b.name + '（' + b.unit + '）'); }).join(''));
    keep('pr-bank', opt('', '不指定（預設記帳匯率）') + S.getFx().banks.map(function (b) { return opt(b.name, b.name + (b.alias ? '（' + b.alias + '）' : '')); }).join(''));
    keep('pr-pay-account', P.bankOptions(false));
    fillAcceptor();
  }
  function fillAcceptor() {
    var el = $('pr-acceptor'), v = el.value, req = $('pr-requester').value;
    var list = S.acceptorCandidates();
    if (req && !list.some(function (c) { return c.name === req; })) { var rc = S.contacts().filter(function (c) { return c.name === req; })[0]; if (rc) list.push(rc); }
    el.innerHTML = opt('', '請選擇') + list.map(function (c) { return opt(c.name, c.title + ' ' + c.name); }).join('');
    if (v && [].some.call(el.options, function (o) { return o.value === v; })) el.value = v;
  }

  function rateInfo() {
    var r = S.resolveRate({ actualRate: $('pr-actual-rate').value, bank: $('pr-bank').value, date: $('pr-date').value });
    return r;
  }
  function amountUsd() {
    var raw = $('pr-amount').value; if (raw === '') return null;
    var a = Number(raw); if (!(a >= 0)) return NaN;
    return $('pr-currency').value === 'USD' ? S.round(a, 2) : S.toUsd(a, rateInfo().rate);
  }

  /* 驗收人規則（4.3）：③ 預設請購人且不可改；①② 不可選自己 */
  function acceptorRule() {
    var pm = payMethod(), req = $('pr-requester').value, el = $('pr-acceptor'), hint = $('pr-acceptor-hint');
    if (pm === 'GA_BUY') { fillAcceptor(); el.value = req; el.disabled = true; hint.className = 'hint'; hint.textContent = '③ 總務代買：驗收人為請購人，不可修改。'; el.closest('.field').classList.remove('invalid'); return null; }
    el.disabled = false;
    var v = S.validateAcceptor(pm, req, el.value);
    var bad = !v.ok && !!el.value;
    el.closest('.field').classList.toggle('invalid', bad);
    hint.className = bad ? 'err' : 'hint';
    hint.textContent = bad ? v.error : '可選其他一、二級主管／組長或校長，不可為請購人本人。';
    return v.ok ? null : v.error;
  }

  function budgetPanel() {
    var acct = $('pr-budget').value, usd = amountUsd(), el = $('pr-budget-panel');
    if (!acct) { el.innerHTML = '<p class="note">選擇預算科目後顯示可用數。</p>'; return null; }
    var b = S.getBudget(acct);
    var c = usd == null || isNaN(usd) ? null : S.checkBudget(acct, usd);
    el.innerHTML = '<table class="mock data"><thead><tr><th>科目</th><th class="num">預算數</th><th class="num">流用增減</th><th class="num">已占</th><th class="num">已核銷</th><th class="num">剩餘數（可用數）</th><th class="num">本次申請</th><th class="num">送出後剩餘</th><th>用途說明</th></tr></thead><tbody><tr>' +
      '<td>' + esc(b.account + ' ' + b.name) + '</td><td class="num">' + F.usd(b.approved) + '</td><td class="num">' + F.usd(b.transfer) + '</td><td class="num">' + F.usd(b.occupied) + '</td><td class="num">' + F.usd(b.consumed) + '</td><td class="num"><b>' + F.usd(b.available) + '</b></td>' +
      '<td class="num">' + (usd == null || isNaN(usd) ? '—' : F.usd(usd)) + '</td><td class="num' + (c && !c.ok ? ' cell-error' : '') + '">' + (c ? (c.ok ? F.usd(c.after) : '不足') : '—') + '</td><td class="note">' + esc(b.purpose || '—') + '</td></tr></tbody></table>' +
      (c && !c.ok ? '<p class="form-error" id="pr-budget-msg">' + esc(c.error) + '</p>' : '<p class="note">單位 USD；剩餘數＝預算數＋流用增減−已占−已核銷（4.1）。</p>');
    return c && !c.ok ? c.error : null;
  }

  function refresh() {
    var req = $('pr-requester').value;
    var r = rateInfo(), usd = amountUsd();
    $('pr-usd').value = usd == null ? '' : isNaN(usd) ? '金額格式錯誤' : F.usd(usd) + ($('pr-currency').value === 'VND' ? '（匯率 ' + F.num(r.rate, 0) + '，' + r.source + '）' : '');
    $('pr-bank').disabled = $('pr-actual-rate').disabled = $('pr-currency').value === 'USD';
    acceptorRule(); budgetPanel();
    $('pr-signed-box').hidden = !$('pr-signed').checked;
    renderAttach();
    $('pr-steps').innerHTML = P.stepsHtml(S.previewSteps({ type: 'PR', fields: { signed: $('pr-signed').checked } }));
    void req;
  }

  function formData() {
    var pm = payMethod(), req = $('pr-requester').value;
    var cur = $('pr-currency').value, r = rateInfo();
    return {
      title: $('pr-reason').value.trim(), requester: req, dept: $('pr-dept').value.trim(), date: $('pr-date').value || S.today(),
      currency: cur, amount: $('pr-amount').value === '' ? null : Number($('pr-amount').value), fxRate: cur === 'VND' ? r.rate : null,
      fields: {
        reason: $('pr-reason').value.trim(), items: $('pr-items').value.trim(), budgetAccount: $('pr-budget').value, debitAccount: $('pr-budget').value,
        payMethod: pm, payMethodLabel: S.PAY_METHODS[pm], acceptor: pm === 'GA_BUY' ? req : $('pr-acceptor').value,
        signed: $('pr-signed').checked, fullInvoice: $('pr-full-invoice').checked,
        bank: $('pr-bank').value, actualRate: $('pr-actual-rate').value, rateDate: $('pr-date').value, rateSource: cur === 'VND' ? r.source : '', bankAccount: $('pr-pay-account').value
      }
    };
  }
  function err(m) { $('pr-error').textContent = m || ''; }
  function ensureDraft() {
    var x = formData();
    var cur = draftNo ? S.getDoc(draftNo) : null;
    var r = cur && S.canEdit(cur) ? S.updateDoc(draftNo, x) : S.createDoc('PR', x);
    if (!r.ok) { err(r.error); return null; }
    draftNo = r.doc.docNo; showDocNo(r.doc);
    return r.doc;
  }
  function showDocNo(d) { $('pr-docno').textContent = d ? d.docNo + '（' + d.status + '）' + (d.prevDocNo ? '・原單號 ' + d.prevDocNo : '') : '（新單）'; }

  /* 附件 */
  function renderAttach() {
    var d = draftNo ? S.getDoc(draftNo) : null, list = d ? d.attachments : [];
    $('pr-attach').innerHTML = list.length ? list.map(function (a, i) {
      var k = a.name + '|' + a.time;
      return '<li>📎 <b>' + esc(a.name) + '</b><span class="note">' + F.num((a.size || 0) / 1024, 1) + ' KB・' + esc(a.type || '未知型別') + '・上傳 ' + esc(F.dateTime(a.time)) + '</span>' +
        (blobs[k] ? '<button type="button" class="btn sm" data-prev="' + esc(k) + '">預覽</button>' : '<span class="note">（重新選檔後可預覽）</span>') +
        (d && S.canEdit(d) ? '<button type="button" class="btn sm danger" data-del="' + i + '">移除</button>' : '') + '</li>';
    }).join('') : '<li class="note">尚未上傳簽呈掃描檔。</li>';
  }
  function onFiles() {
    var files = [].slice.call($('pr-file').files || []); if (!files.length) return;
    var d = ensureDraft(); if (!d) return;
    files.forEach(function (f) {
      var r = S.addAttachment(d.docNo, f);
      if (r.ok) { try { blobs[r.attachment.name + '|' + r.attachment.time] = { url: URL.createObjectURL(f), type: f.type }; } catch (e) { /* ignore */ } }
      else P.toast(r.error);
    });
    $('pr-file').value = ''; P.toast('已上傳 ' + files.length + ' 個檔案（雛型模擬）'); err(''); refresh(); renderList();
  }

  function validate() {
    var x = formData();
    if (!x.requester) return '請選擇請購人。';
    if (!x.title) return '請填寫請購事由。';
    if (!x.fields.budgetAccount) return '請選擇預算科目。';
    if (x.amount == null || !(x.amount >= 0)) return '請輸入預估金額。';
    var a = acceptorRule(); if (a) return a;
    if (x.fields.signed) { var d = draftNo ? S.getDoc(draftNo) : null; if (!d || !d.attachments.length) return '已勾選「已有簽呈」，請先上傳簽呈掃描檔。'; }
    var b = budgetPanel(); if (b) return b;
    return null;
  }
  function submit() {
    var e = validate(); if (e) { err(e); P.toast(e); return; }
    var d = ensureDraft(); if (!d) return;
    var r = S.submit(d.docNo);
    if (!r.ok) { err(r.error); P.toast(r.error); return; }
    var b = S.getBudget(d.fields.budgetAccount);
    P.toast('已送出 ' + d.docNo + '：占用預算 ' + F.usd(r.doc.amountUsd) + ' USD，科目 ' + b.account + ' 剩餘 ' + F.usd(b.available) + ' USD');
    selected = d.docNo; resetForm(); renderAll();
  }

  function loadForm(d) {
    var f = d.fields || {}; draftNo = d.docNo; fillSelects();
    $('pr-date').value = d.date || S.today(); $('pr-requester').value = d.requester || ''; fillAcceptor();
    $('pr-dept').value = d.dept || ''; $('pr-reason').value = f.reason || d.title || ''; $('pr-items').value = f.items || '';
    $('pr-budget').value = f.budgetAccount || ''; $('pr-currency').value = d.currency || 'VND'; $('pr-amount').value = d.amount == null ? '' : d.amount;
    $('pr-bank').value = f.bank || ''; $('pr-actual-rate').value = f.actualRate || ''; if (f.bankAccount) $('pr-pay-account').value = f.bankAccount;
    setPayMethod(f.payMethod); $('pr-acceptor').value = f.acceptor || '';
    $('pr-signed').checked = !!f.signed; $('pr-full-invoice').checked = !!f.fullInvoice;
    showDocNo(d); err(''); refresh();
  }
  function resetForm() {
    draftNo = null; $('pr-form').reset(); $('pr-date').value = S.today(); setPayMethod('SELF');
    $('pr-preview').hidden = true; showDocNo(null); err(''); refresh();
  }

  function nextStepHtml(d) {
    if (d.type !== 'PR') return '';
    var f = d.fields || {};
    if (d.status !== S.STATUS.APPROVED) return '';
    if (f.fullInvoice) return '<div class="banner ok">已有全額發票：請購與核銷同時送，已拋轉核銷傳票至會計覆核（' + P.voucherBadges(d.docNo) + '）。</div>';
    var h = '<div class="banner info"><b>下一步</b>：';
    if (f.signed) h += '已簽呈案件，會計已確認附件 → <a href="ga-pay.html?docNo=' + encodeURIComponent(d.docNo) + '">進入付款階段</a>。';
    else if (f.payMethod === 'ADVANCE') h += '② 預支 → <a href="ga-advance.html?pr=' + encodeURIComponent(d.docNo) + '">填寫預支單</a>；購買後 <a href="ga-po-accept.html?pr=' + encodeURIComponent(d.docNo) + '">驗收</a>，再交單據銷帳（預支沖銷）。';
    else h += (f.payMethod === 'GA_BUY' ? '③ 總務代買，' : '① 自購（墊付），') + '購買後 <a href="ga-po-accept.html?pr=' + encodeURIComponent(d.docNo) + '">驗收並送核銷</a>。';
    return h + '</div>';
  }
  function extraKv(d) {
    var f = d.fields || {};
    return '<dt>請購事由</dt><dd>' + esc(f.reason || '') + '</dd>' + (f.items ? '<dt>品項／規格</dt><dd>' + esc(f.items) + '</dd>' : '') +
      '<dt>預算科目</dt><dd>' + esc(f.budgetAccount + ' ' + S.accountName(f.budgetAccount)) + '</dd><dt>付款方式</dt><dd>' + esc(S.PAY_METHODS[f.payMethod] || '') + '</dd>' +
      '<dt>驗收人</dt><dd>' + esc(f.acceptor || '') + '</dd><dt>已有簽呈</dt><dd>' + (f.signed ? '是（會計主任確認附件）' : '否') + '</dd><dt>全額發票同時送</dt><dd>' + (f.fullInvoice ? '是' : '否') + '</dd>';
  }
  function renderDetail() {
    var d = selected ? S.getDoc(selected) : null;
    $('pr-detail-card').hidden = !d; if (!d) return;
    P.mountDocPanel('pr-detail', d.docNo, {
      extraKv: extraKv,
      onReopen: function (nd) { selected = nd.docNo; loadForm(nd); $('pr-form-card').scrollIntoView({ behavior: 'smooth' }); },
      onChange: function () { renderAll(); }
    });
    $('pr-next').innerHTML = nextStepHtml(d);
  }
  function renderList() {
    var st = $('pr-filter').value;
    var list = S.listDocs({ type: 'PR' }).filter(function (d) { return !st || d.status === st; }).reverse();
    P.docTable('pr-list', list, [
      { label: '單號', html: function (d) { return esc(d.docNo) + (d.prevDocNo ? '<br><span class="note">原單 ' + esc(d.prevDocNo) + '</span>' : ''); } },
      { label: '日期', html: function (d) { return esc(F.date(d.date)); } },
      { label: '請購人', html: function (d) { return esc(d.requester || ''); } },
      { label: '事由', html: function (d) { return esc(d.title) + (d.fields.signed ? ' <span class="tag">已簽呈</span>' : '') + (d.fields.fullInvoice ? ' <span class="tag">全額發票同時送</span>' : ''); } },
      { label: '預算科目', html: function (d) { return esc(d.fields.budgetAccount + ' ' + S.accountName(d.fields.budgetAccount)); } },
      { label: '金額', cls: 'num', html: function (d) { return d.currency === 'USD' ? F.usd(d.amount) + ' USD' : F.vnd(d.amount) + ' VND'; } },
      { label: 'USD', cls: 'num', html: function (d) { return F.usd(d.amountUsd); } },
      { label: '付款方式', html: function (d) { return esc(S.PAY_METHODS[d.fields.payMethod] || ''); } },
      { label: '狀態', html: function (d) { return P.statusHtml(d); } },
      { label: '已拋轉傳票', html: function (d) { return P.voucherHtml(d); } }
    ], selected, function (no) {
      selected = no; var d = S.getDoc(no); if (d && S.canEdit(d)) loadForm(d);
      renderList(); renderDetail(); $('pr-detail-card').scrollIntoView({ behavior: 'smooth' });
    });
  }
  function renderAll() { fillSelects(); refresh(); renderList(); renderDetail(); }

  document.addEventListener('DOMContentLoaded', function () {
    fillSelects(); resetForm();
    $('pr-requester').addEventListener('change', function () {
      var c = S.contacts().filter(function (x) { return x.name === $('pr-requester').value; })[0];
      if (c) $('pr-dept').value = c.dept;
      fillAcceptor(); refresh();
    });
    ['pr-budget', 'pr-currency', 'pr-amount', 'pr-bank', 'pr-actual-rate', 'pr-date', 'pr-acceptor', 'pr-signed', 'pr-full-invoice'].forEach(function (id) { $(id).addEventListener('input', refresh); $(id).addEventListener('change', refresh); });
    [].forEach.call(document.querySelectorAll('input[name="pr-pay"]'), function (r) { r.addEventListener('change', function () { if (payMethod() !== 'GA_BUY') $('pr-acceptor').value = ''; refresh(); }); });
    $('pr-file').addEventListener('change', onFiles);
    $('pr-attach').addEventListener('click', function (e) {
      var p = e.target.closest('[data-prev]'), x = e.target.closest('[data-del]');
      if (p) { var b = blobs[p.getAttribute('data-prev')]; var fr = $('pr-preview'); fr.hidden = false; fr.src = b.url; }
      if (x) { var r = S.removeAttachment(draftNo, Number(x.getAttribute('data-del'))); if (!r.ok) P.toast(r.error); $('pr-preview').hidden = true; refresh(); }
    });
    $('pr-save').addEventListener('click', function () {
      if (!$('pr-requester').value) { err('請選擇請購人。'); return; }
      var d = ensureDraft(); if (d) { err(''); P.toast('已暫存 ' + d.docNo + '（草稿不占用預算）'); renderList(); }
    });
    $('pr-submit').addEventListener('click', submit);
    $('pr-clear').addEventListener('click', resetForm);
    $('pr-new').addEventListener('click', function () { resetForm(); $('pr-form-card').scrollIntoView({ behavior: 'smooth' }); });
    $('pr-filter').addEventListener('change', renderList);
    var q = P.param('docNo'); if (q && S.getDoc(q)) { selected = q; if (S.canEdit(S.getDoc(q))) loadForm(S.getDoc(q)); }
    renderAll();
    S.onChange(function () { fillSelects(); budgetPanel(); renderList(); renderDetail(); });
  });
})();
