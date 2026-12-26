/* 台校 HCM v0.3 — ga/ga-bud-transfer.html 預算流用表（規格 4.4、4.1）
 * 第 2 切片：基本渲染＋送出前檢核預覽；第 3 切片：暫存／送出、會計核准／否決、重新開單。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;
  var selected = null, draftNo = null;

  function keep(id, fill) { var el = $(id), v = el.value; fill(el); if (v && [].some.call(el.options, function (o) { return o.value === v; })) el.value = v; }
  function fillSelects() {
    var buds = S.listBudgets();
    var o = opt('', '請選擇') + buds.map(function (b) { return opt(b.account, b.account + ' ' + b.name + '（' + b.unit + '）'); }).join('');
    keep('bt-from', function (el) { el.innerHTML = o; });
    keep('bt-to', function (el) { el.innerHTML = o; });
    keep('bt-requester', function (el) { el.innerHTML = opt('', '請選擇') + S.contacts().map(function (c) { return opt(c.name, c.title + ' ' + c.name); }).join(''); });
  }

  /* 送出前檢核預覽：來源可用數不足時顯示阻擋訊息 */
  function preview() {
    var from = $('bt-from').value, to = $('bt-to').value, raw = $('bt-amount').value, amt = Number(raw);
    var fb = from ? S.getBudget(from) : null, tb = to ? S.getBudget(to) : null;
    $('bt-from-avail').value = fb ? F.usd(fb.available) : '';
    $('bt-to-avail').value = tb ? F.usd(tb.available) : '';
    var msg = $('bt-msg'); msg.textContent = ''; msg.className = 'form-error';
    $('bt-after').value = '';
    if (!from || !to || raw === '') return;
    var c = S.checkTransfer(from, to, amt);
    if (!c.ok) { msg.textContent = c.error; return; }
    $('bt-after').value = F.usd(S.round(fb.available - amt, 2)) + '／' + F.usd(S.round(tb.available + amt, 2));
    msg.className = 'note'; msg.textContent = '檢核通過：來源科目可用 ' + F.usd(fb.available) + ' USD ≥ 流用 ' + F.usd(amt) + ' USD（核准後才更新可用數）。';
  }

  function renderBudgets() {
    var b = S.getBudgets();
    $('bt-budget-year').textContent = '（' + b.year + ' 年度，單位 ' + b.currency + '）';
    $('bt-budget-note').textContent = (b.openNote || '') + ' ' + (b.grandTotalNote || '');
    $('bt-open-note').textContent = b.openNote || '';
    var rows = b.rows.map(function (r) {
      return '<tr><td>' + esc(r.account) + '</td><td>' + esc(r.name) + (r.purpose ? '<br><span class="note">' + esc(r.purpose) + '</span>' : '') + '</td><td>' + esc(r.unit) + '</td>' +
        '<td class="num">' + F.usd(r.approved) + '</td><td class="num">' + (r.transfer ? (r.transfer > 0 ? '+' : '') + F.usd(r.transfer) : '0.00') + '</td><td class="num">' + F.usd(r.occupied) + '</td><td class="num">' + F.usd(r.consumed) + '</td><td class="num"><b>' + F.usd(r.remaining) + '</b></td></tr>';
    }).join('');
    function tot(k) { return F.usd(S.round(P.sum(b.rows, function (r) { return r[k]; }), 2)); }
    $('bt-budgets').innerHTML = '<table class="mock data"><thead><tr><th>科目</th><th>名稱／用途說明</th><th>業務單位</th><th class="num">核定預算</th><th class="num">流用增減</th><th class="num">已占預算</th><th class="num">已核銷</th><th class="num">剩餘數（可用數）</th></tr></thead><tbody>' + rows +
      '</tbody><tfoot><tr><td colspan="3">上列 ' + b.rows.length + ' 科目合計</td><td class="num">' + tot('approved') + '</td><td class="num">' + tot('transfer') + '</td><td class="num">' + tot('occupied') + '</td><td class="num">' + tot('consumed') + '</td><td class="num">' + tot('remaining') + '</td></tr></tfoot></table>';
  }

  function renderList() {
    var list = S.listDocs({ type: 'BUDGET_TRANSFER' });
    $('bt-list').innerHTML = '<table class="mock data"><thead><tr><th>單號</th><th>申請日期</th><th>申請人</th><th>來源科目</th><th>目的科目</th><th class="num">金額（USD）</th><th>原因</th><th>狀態</th></tr></thead><tbody>' +
      (list.map(function (d) {
        var f = d.fields || {};
        return '<tr class="clickable' + (d.docNo === selected ? ' selected' : '') + '" data-doc="' + esc(d.docNo) + '"><td>' + esc(d.docNo) + (d.prevDocNo ? '<br><span class="note">原單 ' + esc(d.prevDocNo) + '</span>' : '') + '</td><td>' + esc(F.date(d.date)) + '</td><td>' + esc(d.requester || '') + '</td>' +
          '<td>' + esc(f.fromAccount + ' ' + S.accountName(f.fromAccount)) + '</td><td>' + esc(f.toAccount + ' ' + S.accountName(f.toAccount)) + '</td><td class="num">' + F.usd(d.amountUsd) + '</td><td>' + esc(f.reason || d.title || '') + '</td><td>' + P.statusHtml(d) + '</td></tr>';
      }).join('') || '<tr><td colspan="8" class="note">尚無流用表（校方未提供流用案例，請於畫面填寫驗證）</td></tr>') + '</tbody></table>';
  }
  function renderDetail() {
    var d = selected ? S.getDoc(selected) : null;
    $('bt-detail').hidden = !d; if (!d) return;
    var f = d.fields || {};
    $('bt-detail-no').textContent = d.docNo;
    $('bt-detail-body').innerHTML = '<dl class="kv"><dt>狀態</dt><dd>' + P.statusHtml(d) + '</dd><dt>來源科目</dt><dd>' + esc(f.fromAccount + ' ' + S.accountName(f.fromAccount)) + '</dd><dt>目的科目</dt><dd>' + esc(f.toAccount + ' ' + S.accountName(f.toAccount)) + '</dd>' +
      '<dt>金額</dt><dd>' + F.usd(d.amountUsd) + ' USD</dd><dt>原因</dt><dd>' + esc(f.reason || '') + '</dd></dl>' + (d.steps && d.steps.length ? '<div class="approval-steps">' + P.stepsHtml(d.steps) + '</div>' : '');
    P.setupApproveBox(d, { box: 'bt-approve-box', reject: 'bt-reject', reopen: 'bt-reopen' });
    $('bt-history').innerHTML = P.historyHtml(d);
  }
  function resetForm() { draftNo = null; $('bt-form').reset(); $('bt-date').value = S.today(); $('bt-docno').textContent = '（新單）'; preview(); }
  function formData() {
    var from = $('bt-from').value, to = $('bt-to').value;
    return {
      title: '預算流用 ' + from + ' → ' + to, requester: $('bt-requester').value, dept: $('bt-dept').value.trim(), date: $('bt-date').value || S.today(),
      currency: 'USD', amount: $('bt-amount').value === '' ? null : Number($('bt-amount').value),
      fields: { fromAccount: from, toAccount: to, reason: $('bt-reason').value.trim() }
    };
  }
  function loadForm(d) {
    var f = d.fields || {}; draftNo = d.docNo; fillSelects();
    $('bt-date').value = d.date || S.today(); $('bt-requester').value = d.requester || ''; $('bt-dept').value = d.dept || '';
    $('bt-from').value = f.fromAccount || ''; $('bt-to').value = f.toAccount || ''; $('bt-amount').value = d.amount == null ? '' : d.amount; $('bt-reason').value = f.reason || '';
    $('bt-docno').textContent = d.docNo + '（草稿）' + (d.prevDocNo ? '・原單號 ' + d.prevDocNo : '');
    preview();
  }
  function save() {
    var x = formData(), msg = $('bt-msg');
    if (!x.requester) { msg.className = 'form-error'; msg.textContent = '請選擇申請人。'; return null; }
    var r = draftNo && S.getDoc(draftNo) && S.canEdit(S.getDoc(draftNo)) ? S.updateDoc(draftNo, x) : S.createDoc('BUDGET_TRANSFER', x);
    if (!r.ok) { msg.className = 'form-error'; msg.textContent = r.error; return null; }
    draftNo = r.doc.docNo; $('bt-docno').textContent = draftNo + '（草稿）' + (r.doc.prevDocNo ? '・原單號 ' + r.doc.prevDocNo : '');
    return r.doc;
  }
  function submit() {
    var x = formData(), msg = $('bt-msg');
    var c = S.checkTransfer(x.fields.fromAccount, x.fields.toAccount, x.amount);
    if (!c.ok) { msg.className = 'form-error'; msg.textContent = c.error; return; }
    if (!x.fields.reason) { msg.className = 'form-error'; msg.textContent = '請填寫流用原因。'; return; }
    var d = save(); if (!d) return;
    var r = S.submit(d.docNo);
    if (!r.ok) { msg.className = 'form-error'; msg.textContent = r.error; return; }
    P.toast('已送出流用表 ' + d.docNo + '，待會計主任核准');
    selected = d.docNo; resetForm(); renderAll();
  }
  function act(kind) {
    var d = selected && S.getDoc(selected); if (!d) return;
    var note = $('bt-approve-note').value.trim(), r;
    if (kind === 'approve') r = S.approve(d.docNo, note);
    else if (kind === 'reject') { if (!note) { P.toast('否決請填寫備註。'); $('bt-approve-note').focus(); return; } r = S.reject(d.docNo, note); }
    else r = S.reopen(d.docNo);
    if (!r.ok) { P.toast(r.error); return; }
    $('bt-approve-note').value = '';
    if (kind === 'reopen') { loadForm(r.doc); P.toast('已重新開單：' + r.doc.docNo + '（原單號 ' + d.docNo + '）'); selected = r.doc.docNo; renderAll(); $('bt-form-card').scrollIntoView({ behavior: 'smooth' }); return; }
    P.toast(kind === 'approve' ? '會計核准：' + d.fields.fromAccount + ' −' + F.usd(d.amountUsd) + '、' + d.fields.toAccount + ' ＋' + F.usd(d.amountUsd) + ' USD' : '已否決，兩科目可用數不變');
    renderAll();
  }
  function renderAll() { fillSelects(); renderBudgets(); renderList(); renderDetail(); preview(); }

  document.addEventListener('DOMContentLoaded', function () {
    fillSelects(); resetForm(); renderAll();
    ['bt-from', 'bt-to', 'bt-amount'].forEach(function (id) { $(id).addEventListener('input', preview); $(id).addEventListener('change', preview); });
    $('bt-clear').addEventListener('click', resetForm);
    P.wire('bt-save', function () { if (save()) { P.toast('已暫存 ' + draftNo); renderAll(); } });
    P.wire('bt-submit', submit);
    P.wire('bt-approve', function () { act('approve'); });
    P.wire('bt-reject', function () { act('reject'); });
    P.wire('bt-reopen', function () { act('reopen'); });
    $('bt-new').addEventListener('click', function () { resetForm(); $('bt-form-card').scrollIntoView({ behavior: 'smooth' }); });
    $('bt-list').addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-doc]'); if (!tr) return;
      selected = tr.getAttribute('data-doc'); var sd = S.getDoc(selected); if (sd && S.canEdit(sd)) loadForm(sd);
      renderList(); renderDetail(); $('bt-detail').scrollIntoView({ behavior: 'smooth' });
    });
    var q = P.param('docNo'); if (q && S.getDoc(q)) { selected = q; renderList(); renderDetail(); if (S.canEdit(S.getDoc(q))) loadForm(S.getDoc(q)); }
    S.onChange(renderAll);
  });
})();
