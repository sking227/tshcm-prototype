/* 台校 HCM v0.3 — ga/ga-petty.html 零用金備查簿、門檻分流（規格 3.4、4.2、4.8、5.3 3a/3b）
 * 第 2 切片：基本渲染（各工作表合計、備查簿、明細）＋門檻分流即時顯示、借方科目帶出、簽核關卡預覽。
 * 第 3 切片：暫存／送出、通過／否決（每關備註）、重新開單、Excel 匯入（每列建單並送出簽核）／匯出／範本。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;
  var BANKS = ['112101', '112104', '112105', '112106'];
  var COLS = ['支出日期', '編碼', '承辦單位', '部門代號', '借方代號', '借方科目', '摘要', '撥款金額(VND)', '支出金額(VND)'];
  var selected = null;
  var editing = null;   /* 編輯中的零用金支出草稿 */
  var editingPf = null; /* 編輯中的撥補草稿 */

  function cashier() { var c = S.contactByTitle('出納組長'); return c ? c.name : ''; }
  function pad3(n) { return ('00' + n).slice(-3); }
  /* 編碼：民國年＋月日＋C＋流水號（同原表 1150106C001） */
  function nextCode(date) {
    var d = String(date || S.today()); var prefix = (Number(d.slice(0, 4)) - 1911) + d.slice(5, 7) + d.slice(8, 10) + 'C';
    var max = 0;
    S.listDocs({ type: 'PETTY_EXPENSE' }).forEach(function (x) { var c = (x.fields && x.fields.code) || ''; if (c.indexOf(prefix) === 0) max = Math.max(max, parseInt(c.slice(prefix.length), 10) || 0); });
    return prefix + pad3(max + 1);
  }
  function err(id, m) { $(id).textContent = m || ''; if (m) P.toast(m); }

  function renderSummary() {
    var p = S.seedRef('petty'); if (!p) return;
    var zeroExp = P.sum(p.expenses, function (e) { return e.expenseVnd; });
    var zeroFund = P.sum(p.funding, function (e) { return e.amountVnd; });
    var claimFund = p.claim.lines.filter(function (l) { return l.label === '銀行領取'; });
    var claimOpen = p.claim.lines.filter(function (l) { return l.label !== '銀行領取'; });
    var rows = [
      ['零', '—', zeroFund, zeroFund, zeroExp, null, p.funding.map(function (f) { return f.note; }).join('；') + '；支出 ' + p.expenses.length + ' 筆（依明細加總）'],
      ['請款', claimOpen.map(function (l) { return F.roc(l.date) + ' ' + l.label + ' ' + F.vnd(l.amountVnd); }).join('；'), P.sum(claimFund, function (l) { return l.amountVnd; }), p.claim.totalFundingVnd, p.claim.totalExpenseVnd, p.claim.balanceVnd, '明細由「零」工作表參照；簽核欄：' + p.claim.signers.join('、') + '。' + p.claim.note],
      ['每日報表', F.roc(p.daily.opening.date) + ' ' + p.daily.opening.label + ' ' + F.vnd(p.daily.opening.amountVnd), P.sum(p.daily.funding, function (l) { return l.amountVnd; }), p.daily.totalFundingVnd, p.daily.totalExpenseVnd, p.daily.balanceVnd, '期間 ' + p.daily.period + '；支出 ' + p.daily.expenses.length + ' 筆']
    ];
    $('pt-summary').innerHTML = '<table class="mock data"><thead><tr><th>工作表</th><th>期初／結餘款</th><th class="num">銀行領取</th><th class="num">撥款合計(VND)</th><th class="num">支出合計(VND)</th><th class="num">結餘(VND)</th><th>說明</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td><b>' + esc(r[0]) + '</b></td><td>' + esc(r[1]) + '</td><td class="num">' + F.vnd(r[2]) + '</td><td class="num">' + F.vnd(r[3]) + '</td><td class="num">' + F.vnd(r[4]) + '</td><td class="num">' + (r[5] == null ? '—' : F.vnd(r[5])) + '</td><td class="note">' + esc(r[6]) + '</td></tr>';
      }).join('') + '</tbody></table>';
    $('pt-threshold-note').textContent = '門檻 ' + F.vnd(p.threshold.amountVnd) + ' ' + p.threshold.currency + '：≤ 門檻最後一關 ' + p.threshold.atOrBelow + '；> 門檻 ' + p.threshold.above + '。' + p.thresholdNote;
  }

  /* 門檻分流與簽核關卡即時預覽 */
  function preview() {
    var raw = $('pt-amount').value, amt = Number(raw) || 0;
    var th = $('pt-threshold');
    th.textContent = S.pettyThresholdMessage(amt) + (raw === '' ? '' : '（本筆 ' + F.vnd(amt) + ' VND）');
    th.className = 'threshold ' + (S.pettyFinalRole(amt) === '校長' ? 'high' : 'low');
    $('pt-steps').innerHTML = P.stepsHtml(S.previewSteps({ type: 'PETTY_EXPENSE', amountVnd: amt, fields: {} }));
    var r = S.resolveRate({});
    $('pt-usd').value = raw === '' ? '' : F.usd(S.toUsd(amt, r.rate)) + '（匯率 ' + F.num(r.rate, 0) + '）';
    var code = $('pt-debit').value.trim();
    $('pt-debit-name').value = code ? (S.accountName(code) || '（科目表查無此代號）') : '';
    $('pt-debit').closest('.field').classList.toggle('invalid', !!code && !S.hasAccount(code));
  }

  function ledgerDocs() {
    var sheet = $('pt-sheet').value, type = $('pt-type').value;
    return S.listDocs({ type: type || ['PETTY_EXPENSE', 'PETTY_REPLENISH'] }).filter(function (d) {
      var sh = (d.fields && d.fields.sheet) || '';
      if (sheet === '__new') return !d.seed;
      return !sheet || sh === sheet;
    }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.type === 'PETTY_REPLENISH' ? -1 : 1) - (b.type === 'PETTY_REPLENISH' ? -1 : 1) || (a.docNo < b.docNo ? -1 : 1); });
  }
  function renderLedger() {
    var list = ledgerDocs();
    var rows = list.map(function (d) {
      var f = d.fields || {}, isExp = d.type === 'PETTY_EXPENSE';
      var finalRole = isExp ? S.pettyFinalRole(d.amountVnd) : '校長';
      return '<tr class="clickable' + (d.docNo === selected ? ' selected' : '') + '" data-doc="' + esc(d.docNo) + '"><td>' + esc(F.date(d.date)) + '</td><td>' + esc(f.code || d.docNo) + '</td><td>' + esc(f.unit || d.dept || '') + '</td><td>' + esc(f.deptCode || '') + '</td>' +
        '<td>' + esc(isExp ? f.debitAccount : '') + '</td><td>' + esc(isExp ? (f.debitName || S.accountName(f.debitAccount)) : '') + '</td><td>' + esc(f.summary || d.title || '') + '</td>' +
        '<td class="num">' + (isExp ? '' : F.vnd(d.amountVnd)) + '</td><td class="num">' + (isExp ? F.vnd(d.amountVnd) : '') + '</td>' +
        '<td>' + esc(f.sheet || '雛型新增') + '</td><td>' + esc(finalRole) + '</td><td>' + P.statusHtml(d) + '</td><td>' + P.voucherHtml(d) + '</td></tr>';
    }).join('');
    var fund = P.sum(list.filter(function (d) { return d.type === 'PETTY_REPLENISH'; }), function (d) { return d.amountVnd; });
    var exp = P.sum(list.filter(function (d) { return d.type === 'PETTY_EXPENSE'; }), function (d) { return d.amountVnd; });
    $('pt-ledger').innerHTML = '<table class="mock data"><thead><tr><th>支出日期</th><th>編碼</th><th>承辦單位</th><th>部門代號</th><th>借方代號</th><th>借方科目</th><th>摘要</th><th class="num">撥款金額(VND)</th><th class="num">支出金額(VND)</th><th>工作表</th><th>最後核准關</th><th>狀態</th><th>傳票</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="13" class="note">無符合條件的資料</td></tr>') + '</tbody><tfoot><tr><td colspan="7">合計（' + list.length + ' 筆）</td><td class="num">' + F.vnd(fund) + '</td><td class="num">' + F.vnd(exp) + '</td><td colspan="4"></td></tr></tfoot></table>';
  }
  function renderDetail() {
    var d = selected ? S.getDoc(selected) : null;
    $('pt-detail').hidden = !d; if (!d) return;
    var f = d.fields || {};
    $('pt-detail-no').textContent = (f.code || d.docNo) + '（' + S.TYPES[d.type].label + '）';
    $('pt-detail-body').innerHTML = '<dl class="kv"><dt>單號</dt><dd>' + esc(d.docNo) + '</dd><dt>狀態</dt><dd>' + P.statusHtml(d) + '</dd>' +
      (d.prevDocNo ? '<dt>原單號</dt><dd>' + P.docLink(d.prevDocNo) + '（重新開單）</dd>' : '') + (d.nextDocNo ? '<dt>重新開單</dt><dd>新單 ' + P.docLink(d.nextDocNo) + '</dd>' : '') +
      '<dt>日期</dt><dd>' + esc(F.date(d.date)) + '</dd><dt>承辦單位</dt><dd>' + esc(f.unit || '') + '</dd>' +
      (d.type === 'PETTY_EXPENSE' ? '<dt>借方</dt><dd>' + esc(f.debitAccount + ' ' + (f.debitName || S.accountName(f.debitAccount))) + '</dd><dt>門檻分流</dt><dd>' + esc(S.pettyThresholdMessage(d.amountVnd)) + '</dd>' : '<dt>貸方銀行</dt><dd>' + esc((f.bankAccount || '112101') + ' ' + S.accountName(f.bankAccount || '112101')) + '</dd>') +
      '<dt>摘要</dt><dd>' + esc(f.summary || '') + '</dd><dt>金額</dt><dd>' + F.vnd(d.amountVnd) + ' VND</dd><dt>資料來源</dt><dd>' + esc(f.sheet && f.sheet !== '匯入' ? '115年零用金.xlsx「' + f.sheet + '」' : (f.sheet === '匯入' ? 'Excel 匯入' : '雛型登錄')) + '</dd><dt>已拋轉傳票</dt><dd>' + P.voucherBadges(d.docNo) + '</dd></dl>' +
      (d.steps && d.steps.length ? '<div class="approval-steps">' + P.stepsHtml(d.steps) + '</div>' : '') +
      (d.status === S.STATUS.REJECTED || d.accStatus === S.ACC_REJECTED ? '<div class="banner bad"><b>' + esc(S.statusLabel(d)) + '</b>：原單已結案，不可編輯' + (d.nextDocNo ? '；已重新開單 ' + P.docLink(d.nextDocNo) : '，請按「重新開單」') + '。</div>' : '') +
      (S.canEdit(d) ? '<p class="note">草稿：已載入上方登錄表單，可修改後送出。</p>' : '');
    if (d.status === S.STATUS.APPROVED && !(d.voucherIds || []).length) {
      $('pt-detail-body').insertAdjacentHTML('beforeend', '<div class="btns"><button type="button" class="btn primary" id="pt-post-seed">拋轉傳票</button><span class="note">校方原始資料（已核准、尚未拋轉）時使用</span></div>');
      $('pt-post-seed').addEventListener('click', function () { var r = S.postVoucherForDoc(d.docNo); P.toast(r.ok ? '已拋轉傳票 ' + r.voucher.voucherId + '（待會計覆核）' : r.error); renderLedger(); renderDetail(); });
    }
    P.setupApproveBox(d, { box: 'pt-approve-box', label: 'pt-approve-step', reject: 'pt-reject', reopen: 'pt-reopen' });
    $('pt-history').innerHTML = P.historyHtml(d);
  }
  function fillSelects() {
    var el = $('pf-bank-account'), v = el.value;
    el.innerHTML = opt('', '請選擇') + BANKS.map(function (c) { return opt(c, c + ' ' + S.accountName(c)); }).join('');
    if (v) el.value = v;
  }
  function resetForm() {
    editing = null;
    $('pt-form').reset();
    $('pt-date').value = S.today();
    $('pt-docno').textContent = '（新單）'; $('pt-error').textContent = '';
    preview();
  }
  function resetPf() { editingPf = null; $('pf-form').reset(); $('pf-date').value = S.today(); }

  /* ---------- 零用金支出：暫存／送出 ---------- */
  function collectPt() {
    var date = $('pt-date').value, unit = $('pt-unit').value.trim(), debit = $('pt-debit').value.trim(), sum = $('pt-summary-text').value.trim();
    var raw = $('pt-amount').value, amt = Number(raw);
    if ($('pt-currency').value !== 'VND') return { error: S.PETTY_CURRENCY_ERROR };
    if (!date) return { error: '請輸入支出日期。' };
    if (!unit) return { error: '請輸入承辦單位。' };
    if (!debit || !S.hasAccount(debit)) return { error: '借方代號 ' + (debit || '（空白）') + ' 不在科目表。' };
    if (!sum) return { error: '請輸入摘要。' };
    if (raw === '' || !isFinite(amt) || amt <= 0 || Math.floor(amt) !== amt) return { error: '支出金額(VND) 須為大於 0 的整數（零用金限以 VND 輸入）。' };
    return { date: date, title: sum, requester: cashier(), dept: unit, currency: 'VND', amount: amt,
      fields: { unit: unit, deptCode: $('pt-dept-code').value.trim(), debitAccount: debit, debitName: S.accountName(debit), summary: sum } };
  }
  function savePt(andSubmit) {
    var v = collectPt(); if (v.error) { err('pt-error', v.error); return; }
    var res, cur = editing ? S.getDoc(editing) : null;
    if (cur && S.canEdit(cur)) res = S.updateDoc(editing, v);
    else { v.fields.code = nextCode(v.date); res = S.createDoc('PETTY_EXPENSE', v); }
    if (!res.ok) { err('pt-error', res.error); return; }
    var no = res.doc.docNo; editing = no; selected = no;
    if (andSubmit) {
      var r = S.submit(no); if (!r.ok) { err('pt-error', r.error); renderLedger(); renderDetail(); return; }
      P.toast('已送出 ' + res.doc.fields.code + '：' + S.pettyThresholdMessage(res.doc.amountVnd) + '（最後一關 ' + r.doc.steps[r.doc.steps.length - 1].role + '）');
      resetForm();
    } else {
      P.toast('已暫存草稿 ' + res.doc.fields.code);
      $('pt-code').value = res.doc.fields.code; $('pt-docno').textContent = '（草稿 ' + res.doc.fields.code + '）'; $('pt-error').textContent = '';
    }
    renderLedger(); renderDetail();
  }
  function loadPt(d) {
    editing = d.docNo; var f = d.fields || {};
    $('pt-date').value = d.date; $('pt-code').value = f.code || ''; $('pt-unit').value = f.unit || ''; $('pt-dept-code').value = f.deptCode || '';
    $('pt-debit').value = f.debitAccount || ''; $('pt-summary-text').value = f.summary || ''; $('pt-amount').value = d.amount == null ? '' : d.amount;
    $('pt-docno').textContent = '（草稿 ' + (f.code || d.docNo) + (d.prevDocNo ? '，原單號 ' + d.prevDocNo : '') + '）';
    preview(); $('pt-form-card').scrollIntoView({ behavior: 'smooth' });
  }
  function loadPf(d) {
    editingPf = d.docNo; $('pf-date').value = d.date; $('pf-amount').value = d.amount; $('pf-bank-account').value = (d.fields && d.fields.bankAccount) || '';
    $('pf-form-card').scrollIntoView({ behavior: 'smooth' });
  }
  /* ---------- 撥補 ---------- */
  function savePf(andSubmit) {
    var date = $('pf-date').value, raw = $('pf-amount').value, amt = Number(raw), bank = $('pf-bank-account').value;
    if ($('pf-currency').value !== 'VND') { $('pf-currency-error').textContent = S.PETTY_CURRENCY_ERROR; P.toast(S.PETTY_CURRENCY_ERROR); return; }
    $('pf-currency-error').textContent = '';
    if (!date) { P.toast('請輸入撥補日期。'); return; }
    if (raw === '' || !(amt > 0) || Math.floor(amt) !== amt) { P.toast('撥款金額(VND) 須為大於 0 的整數。'); return; }
    if (!bank) { P.toast('請選擇銀行帳戶（貸方）。'); return; }
    var v = { date: date, title: '銀行領取', requester: cashier(), dept: '總務處（出納）', currency: 'VND', amount: amt, fields: { summary: '銀行領取', unit: '總務處（出納）', bankAccount: bank } };
    var cur = editingPf ? S.getDoc(editingPf) : null;
    var res = cur && S.canEdit(cur) ? S.updateDoc(editingPf, v) : S.createDoc('PETTY_REPLENISH', v);
    if (!res.ok) { P.toast(res.error); return; }
    editingPf = res.doc.docNo; selected = res.doc.docNo;
    if (andSubmit) { var r = S.submit(res.doc.docNo); if (!r.ok) { P.toast(r.error); return; } P.toast('已送出撥補 ' + res.doc.docNo + '（出納組長 → 總務主任 → 主辦會計 → 校長）'); resetPf(); }
    else P.toast('已暫存撥補草稿 ' + res.doc.docNo);
    renderLedger(); renderDetail();
  }
  /* ---------- 簽核：通過／否決（每關備註）、重新開單 ---------- */
  function act(kind) {
    if (!selected) return;
    var note = $('pt-approve-note').value.trim(), res;
    if (kind === 'reject') { if (!note) { P.toast('否決請填寫備註。'); $('pt-approve-note').focus(); return; } res = S.reject(selected, note); }
    else if (kind === 'approve') res = S.approve(selected, note);
    else res = S.reopen(selected);
    if (!res.ok) { P.toast(res.error); return; }
    $('pt-approve-note').value = '';
    if (kind === 'reopen') {
      var nd = res.doc; selected = nd.docNo;
      if (nd.type === 'PETTY_EXPENSE') { S.updateDoc(nd.docNo, { fields: { code: nextCode(nd.date), sheet: '' } }); loadPt(S.getDoc(nd.docNo)); }
      else loadPf(nd);
      P.toast('已重新開單 ' + nd.docNo + '（原單號 ' + nd.prevDocNo + '），請修改後送出');
    } else P.toast((kind === 'approve' ? '已通過' : '已否決（原單結案，可重新開單）') + (res.voucher ? '；已拋轉傳票 ' + res.voucher.voucherId + '（待會計覆核）' : ''));
    renderLedger(); renderDetail();
  }
  /* ---------- Excel 匯入／匯出 ---------- */
  function toIsoDate(v) {
    if (typeof v === 'number' && isFinite(v)) { var d = new Date(Math.round((v - 25569) * 86400000)); return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2); }
    var s = String(v || '').trim().replace(/\//g, '-'); var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : S.today();
  }
  /* 匯入：每列建立單據並送出簽核（撥款 > 0 → 撥補；支出 > 0 → 支出，依門檻分流）；通過最後一關才拋轉傳票 */
  function importRows(rows) {
    var n = 0, errs = [];
    rows.forEach(function (r) {
      if (badImportCurrency(r)) { errs.push(S.PETTY_CURRENCY_ERROR); return; }
    var date = toIsoDate(r['支出日期']), fund = Number(r['撥款金額(VND)']) || 0, exp = Number(r['支出金額(VND)']) || 0, sum = String(r['摘要'] || '');
      if (fund > 0) {
        var a = S.createDoc('PETTY_REPLENISH', { date: date, title: sum || '銀行領取', requester: cashier(), dept: '總務處（出納）', currency: 'VND', amount: fund, fields: { summary: sum || '銀行領取', unit: r['承辦單位'] || '總務處（出納）', sheet: '匯入' } });
        if (a.ok) { var sa = S.submit(a.doc.docNo); if (sa.ok) n++; else errs.push(sa.error); } else errs.push(a.error);
      }
      if (exp > 0) {
        var code = String(r['編碼'] || '').trim() || nextCode(date);
        var b = S.createDoc('PETTY_EXPENSE', { date: date, title: sum, requester: cashier(), dept: r['承辦單位'], currency: 'VND', amount: exp,
          fields: { code: code, unit: r['承辦單位'], deptCode: String(r['部門代號'] || ''), debitAccount: String(r['借方代號']), debitName: S.accountName(r['借方代號']), summary: sum, sheet: '匯入' } });
        if (b.ok) { var sb = S.submit(b.doc.docNo); if (sb.ok) n++; else errs.push(sb.error); } else errs.push(b.error);
      }
    });
    if (errs.length) P.toast('部分列送出失敗：' + errs[0]);
    return { ok: true, count: n };
  }
  /* 匯入檢核：缺欄位依 4.8 完整 9 欄檢查；撥補列（撥款 > 0）原表無編碼／部門代號／借方代號，允許空白，借方代號視為 1111 */
  function badImportCurrency(r) {
    return Object.keys(r || {}).some(function (h) {
      var name = String(h).trim();
      if (/USD|美金|美元/i.test(name) && r[h] != null && String(r[h]).trim() !== '' && Number(r[h]) !== 0) return true;
      if (name !== '幣別' && name.toLowerCase() !== 'currency') return false;
      var c = String(r[h] == null ? '' : r[h]).trim().toUpperCase();
      return c !== '' && ['VND','越盾','越幣','越南盾'].indexOf(c) < 0;
    });
  }
  function validateImport(rows, headers) {
    var X = window.HCMExcel, full = X.SCHEMAS.petty;
    var miss = X.validate([], full, headers); if (miss.missingColumns.length) return miss;
    var prepared = rows.map(function (r) {
      var x = Object.assign({}, r);
      var fund = X.parseNum(x['撥款金額(VND)']);
      if (fund > 0 && String(x['借方代號'] == null ? '' : x['借方代號']).trim() === '') x['借方代號'] = '1111';
      return x;
    });
    var relaxed = Object.assign({}, full, { required: full.required.filter(function (h) { return h !== '編碼' && h !== '部門代號'; }) });
    var result = X.validate(prepared, relaxed, headers);
    if (result.missingColumns.length) return result;
    result.preview.forEach(function (p) {
      if (!badImportCurrency(p.data)) return;
      var e = { field: '幣別', message: S.PETTY_CURRENCY_ERROR };
      p.errors.push(e); p.status = 'error';
      result.errors.push({ rowNo: p.rowNo, field: e.field, message: e.message });
      var i = result.validRows.indexOf(p.data);
      if (i >= 0) result.validRows.splice(i,1);
    });
    var nErr = result.preview.filter(function (p) { return p.status === 'error'; }).length;
    result.ok = nErr === 0; result.canImport = result.validRows.length > 0;
    result.counts = { total: result.preview.length, ok: result.validRows.length, error: nErr };
    result.message = '共 ' + result.preview.length + ' 列：可匯入 ' + result.validRows.length + ' 列，錯誤 ' + nErr + ' 列（錯誤列標紅且不寫入）。' +
      (result.errors.some(function (e) { return e.field === '幣別'; }) ? S.PETTY_CURRENCY_ERROR : '');
    return result;
  }
  function exportLedger() {
    var rows = ledgerDocs().map(function (d) {
      var f = d.fields || {}, isExp = d.type === 'PETTY_EXPENSE';
      return [F.date(d.date), f.code || d.docNo, f.unit || d.dept || '', f.deptCode || '', isExp ? f.debitAccount : '', isExp ? (f.debitName || S.accountName(f.debitAccount)) : '', f.summary || d.title || '', isExp ? '' : d.amountVnd, isExp ? d.amountVnd : ''];
    });
    window.HCMExcel.exportXlsx('零用金備查簿_' + P.stamp(), '零用金', COLS, rows);
  }
  function exportTemplate() {
    var e = S.seedRef('petty').expenses[0];
    window.HCMExcel.exportXlsx('零用金備查簿_匯入範本', '零用金', COLS, [[e.date, e.code, e.unit, e.deptCode, e.debitAccount, e.debitName, e.summary, '', e.expenseVnd]]);
  }

  function renderAll() { fillSelects(); renderSummary(); renderLedger(); renderDetail(); preview(); }

  document.addEventListener('DOMContentLoaded', function () {
    fillSelects(); resetForm(); resetPf(); renderAll();
    [['pt-currency','pt-form'],['pf-currency','pf-form']].forEach(function (pair) {
      $(pair[0]).addEventListener('change', function () {
        $(pair[0]+'-error').textContent = $(pair[0]).value === 'VND' ? '' : S.PETTY_CURRENCY_ERROR;
      });
      $(pair[1]).addEventListener('reset', function () { $(pair[0]+'-error').textContent = ''; });
    });
    ['pt-amount', 'pt-debit'].forEach(function (id) { $(id).addEventListener('input', preview); });
    ['pt-sheet', 'pt-type'].forEach(function (id) { $(id).addEventListener('change', renderLedger); });
    $('pt-clear').addEventListener('click', resetForm);
    $('pt-new').addEventListener('click', function () { resetForm(); $('pt-form-card').scrollIntoView({ behavior: 'smooth' }); });
    $('pf-new').addEventListener('click', function () { resetPf(); $('pf-form-card').scrollIntoView({ behavior: 'smooth' }); });
    P.wire('pt-save', function () { savePt(false); }); P.wire('pt-submit', function () { savePt(true); });
    P.wire('pf-save', function () { savePf(false); }); P.wire('pf-submit', function () { savePf(true); });
    P.wire('pt-approve', function () { act('approve'); }); P.wire('pt-reject', function () { act('reject'); }); P.wire('pt-reopen', function () { act('reopen'); });
    P.wire('pt-export', exportLedger); P.wire('pt-template', exportTemplate);
    P.mountImport({ file: 'pt-import-file', preview: 'pt-import', confirm: 'pt-import-confirm', out: 'pt-import-preview', validate: validateImport, columns: COLS, onConfirm: importRows });
    $('pt-ledger').addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-doc]'); if (!tr || e.target.closest('a')) return;
      selected = tr.getAttribute('data-doc'); renderLedger(); renderDetail();
      var d = S.getDoc(selected);
      if (d && S.canEdit(d)) { if (d.type === 'PETTY_EXPENSE') loadPt(d); else loadPf(d); }
      else $('pt-detail').scrollIntoView({ behavior: 'smooth' });
    });
    var q = P.param('docNo'); if (q && S.getDoc(q)) { selected = q; renderLedger(); renderDetail(); }
    S.onChange(function () { renderLedger(); renderDetail(); });
  });
})();
