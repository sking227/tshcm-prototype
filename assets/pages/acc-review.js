/* 台校 HCM v0.3 — acc/acc-review.html 交換單據覆核（規格 5.2～5.4、AC-17、AC-18）
 * 待覆核傳票清單、來源單據明細、已帶入借貸分錄（會計免重輸）、補備註、補正科目、確認過帳、否決（必填備註）、匯出 .xlsx。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;
  var selected = P.param('voucher');
  var SRC_KIND = { doc: '單據', depreciation: '財產月折舊', tuitionReceipt: '學費預收', tuitionRecognize: '學費按月認列' };
  /* 7 類來源單據（5.3） */
  var CLASSES = [
    { label: '1 請購核銷', types: ['PR_SETTLE'] },
    { label: '2 預支（申請／沖銷）', types: ['ADVANCE', 'ADVANCE_CLEAR'] },
    { label: '3 零用金（支出／撥補）', types: ['PETTY_EXPENSE', 'PETTY_REPLENISH'] },
    { label: '4 現金收入', types: ['CASH_INCOME'] },
    { label: '5 代收代付', types: ['AGENCY_RECEIPT', 'AGENCY_PAY'] },
    { label: '6 財產月折舊', types: ['DEPRECIATION'] },
    { label: '7 學費（預收／認列）', types: ['TUITION_RECEIPT', 'TUITION_RECOGNIZE'] }
  ];

  function vAmount(v) {
    var isUsd = v.currency === 'USD';
    var s = v.lines.filter(function (l) { return l.dc === 'D'; }).reduce(function (a, l) { return a + (Number(isUsd ? l.amountUsd : l.amountVnd) || 0); }, 0);
    return isUsd ? F.usd(s) : F.vnd(s);
  }
  function srcLink(v) { return '<a href="' + esc(P.rel(v.sourceUrl)) + '">' + esc(v.sourceDocNo) + '</a>'; }
  function vStatus(s) { return P.accStatusHtml(s); }

  function filtered() {
    var st = $('rv-status').value, ty = $('rv-type').value, q = $('rv-q').value.trim();
    return S.listVouchers().filter(function (v) {
      if (st && v.status !== st) return false;
      if (ty) { var c = CLASSES[Number(ty)]; if (c.types.indexOf(v.sourceType) < 0) return false; }
      if (q && (v.voucherId + ' ' + v.sourceDocNo + ' ' + v.summary + ' ' + v.sourceDept).indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return a.voucherId < b.voucherId ? 1 : -1; });
  }

  function renderStats() {
    var all = S.listVouchers();
    var cnt = function (fn) { return all.filter(fn).length; };
    var h = '<table class="mock data"><thead><tr><th>來源類別（5.3）</th><th class="num">待覆核</th><th class="num">已過帳</th><th class="num">已否決</th><th class="num">合計</th></tr></thead><tbody>';
    CLASSES.forEach(function (c, i) {
      var inC = function (v) { return c.types.indexOf(v.sourceType) >= 0; };
      h += '<tr class="clickable" data-cls="' + i + '"><td>' + esc(c.label) + '</td><td class="num">' + cnt(function (v) { return inC(v) && v.status === '待覆核'; }) + '</td><td class="num">' + cnt(function (v) { return inC(v) && v.status === '已過帳'; }) +
        '</td><td class="num">' + cnt(function (v) { return inC(v) && v.status === '已否決'; }) + '</td><td class="num">' + cnt(inC) + '</td></tr>';
    });
    h += '</tbody><tfoot><tr><td>合計</td><td class="num">' + cnt(function (v) { return v.status === '待覆核'; }) + '</td><td class="num">' + cnt(function (v) { return v.status === '已過帳'; }) + '</td><td class="num">' + cnt(function (v) { return v.status === '已否決'; }) + '</td><td class="num">' + all.length + '</td></tr></tfoot></table>';
    $('rv-stats').innerHTML = h;
  }

  function renderList() {
    var list = filtered();
    $('rv-list').innerHTML = '<table class="mock data"><thead><tr><th>傳票編號</th><th>來源類型</th><th>來源單號</th><th>處室</th><th>日期</th><th class="num">金額</th><th>幣別</th><th>摘要</th><th>狀態</th></tr></thead><tbody>' +
      (list.length ? list.map(function (v) {
        return '<tr class="clickable' + (v.voucherId === selected ? ' selected' : '') + '" data-v="' + esc(v.voucherId) + '"><td><b>' + esc(v.voucherId) + '</b></td><td>' + esc(S.VOUCHER_TYPES[v.sourceType] || v.sourceType) + '</td><td>' + srcLink(v) + '</td><td>' + esc(v.sourceDept || '') +
          '</td><td>' + esc(F.date(v.date)) + '</td><td class="num">' + vAmount(v) + '</td><td>' + esc(v.currency) + '</td><td>' + esc(v.summary) + '</td><td>' + vStatus(v.status) + '</td></tr>';
      }).join('') : '<tr><td colspan="9" class="note">無符合條件的傳票。各處室來源單據通過最後一關（或總務執行月折舊、會計產生學費認列）後會即時出現在這裡。</td></tr>') + '</tbody></table>';
  }

  function sourceHtml(v) {
    var h = '<p>來源：' + esc(S.VOUCHER_TYPES[v.sourceType] || v.sourceType) + '（' + esc(SRC_KIND[v.sourceKind] || v.sourceKind) + '）　來源單號 ' + srcLink(v) + '</p>';
    if (v.sourceKind === 'doc') {
      var d = S.getDoc(v.sourceDocNo);
      if (!d) return h + '<p class="note">找不到來源單據。</p>';
      var f = d.fields || {};
      var LABEL = { code: '編碼', unit: '承辦單位', deptCode: '部門代號', debitAccount: '借方代號', debitName: '借方科目', summary: '摘要', reason: '事由', receiptNo: '收據流水帳', category: '歸類', sheet: '來源工作表',
        budgetAccount: '預算科目', payMethod: '付款方式', acceptor: '驗收人', prDocNo: '請購單號', advanceDocNo: '原預支單號', actualAmount: '實際支用', advanceAmount: '預支金額', actualAccount: '實際支用科目', agencyAccount: '代收科目', receiptDocNo: '原代收單號', bankAccount: '銀行帳戶', cashAccount: '收款科目', incomeAccount: '收入科目', signed: '已有簽呈', fullInvoice: '已有全額發票' };
      var kv = Object.keys(f).filter(function (k) { var x = f[k]; return x !== '' && x != null && typeof x !== 'object'; }).map(function (k) {
        var val = f[k] === true ? '是' : f[k] === false ? '否' : f[k];
        if (k === 'payMethod' && S.PAY_METHODS[val]) val = S.PAY_METHODS[val];
        return '<dt>' + esc(LABEL[k] || k) + '</dt><dd>' + esc(val) + '</dd>';
      }).join('');
      h += '<dl class="kv"><dt>單號</dt><dd>' + P.docLink(d.docNo) + '（' + esc((S.TYPES[d.type] || {}).label || d.type) + '）</dd><dt>狀態</dt><dd>' + P.statusHtml(d) + ' ' + P.accStatusHtml(d.accStatus) + '</dd>' +
        '<dt>申請人</dt><dd>' + esc(d.requester || '—') + '</dd><dt>日期</dt><dd>' + esc(F.date(d.date)) + '</dd><dt>金額</dt><dd>' + (d.currency === 'USD' ? F.usd(d.amountUsd) + ' USD' : F.vnd(d.amountVnd) + ' VND') + '</dd>' + kv +
        ((d.attachments || []).length ? '<dt>附件</dt><dd>' + d.attachments.map(function (a) { return '📎 ' + esc(a.name) + '（' + esc(a.type || '') + '）'; }).join('<br>') + '</dd>' : '') + '</dl>';
      if (d.steps && d.steps.length) h += '<div class="approval-steps">' + P.stepsHtml(d.steps) + '</div>';
      h += '<details><summary>來源單據簽核歷程</summary><ol class="history">' + P.historyHtml(d) + '</ol></details>';
      if (v.sourceType === 'PR_SETTLE') {
        var acct = f.budgetAccount || (f.prDocNo && S.getDoc(f.prDocNo) ? S.getDoc(f.prDocNo).fields.budgetAccount : null);
        var b = acct ? S.getBudget(acct) : null;
        if (b) h += '<p class="note">預算科目 ' + esc(b.account + ' ' + b.name) + '：預算數 ' + F.usd(b.approved) + '、流用 ' + F.usd(b.transfer) + '、已占 ' + F.usd(b.occupied) + '、已核銷 ' + F.usd(b.consumed) + '、剩餘數 ' + F.usd(b.remaining) + ' USD（過帳後已占轉已核銷）。</p>';
      }
    } else if (v.sourceKind === 'depreciation') {
      var parts = String(v.sourceKey || '').split('|');
      var r = S.depreciationRows(parts[0]).filter(function (x) { return x.category === parts[1]; })[0];
      if (r) h += '<dl class="kv"><dt>月份</dt><dd>' + esc(r.month) + '</dd><dt>資產類別</dt><dd>' + esc(r.category) + '</dd><dt>月初累計折舊</dt><dd>' + F.usd(r.openingAccum) + '</dd><dt>本月折舊</dt><dd>' + F.usd(r.monthDep) + ' USD</dd><dt>月底累計折舊</dt><dd>' + F.usd(r.closingAccum) + '</dd><dt>累計折舊科目</dt><dd>' +
        (r.accumAccount ? esc(r.accumAccount + ' ' + S.accountName(r.accumAccount)) : '<span class="open-note">攤銷類貸方科目待會計確認，請於下方分錄補選科目後過帳</span>') + '</dd></dl>';
      h += '<p class="note">資料來源：S18 月報「長期營運資產變動表」115 年 8 月。<a href="' + esc(P.rel('acc/acc-dep-summary.html?month=' + parts[0])) + '">折舊月匯總 ›</a></p>';
    } else if (v.sourceKind === 'tuitionReceipt') {
      var t = S.getTuition(); var rc = t.receipts.filter(function (x) { return x.no === v.sourceDocNo; })[0];
      if (rc) h += '<dl class="kv"><dt>學期</dt><dd>' + esc(t.term) + '</dd><dt>編號</dt><dd>' + esc(rc.no) + '</dd><dt>班級</dt><dd>' + esc(rc.klass) + '</dd><dt>應繳學雜費合計</dt><dd>' + F.vnd(rc.tuitionNet) + ' VND</dd><dt>應繳總金額</dt><dd>' + F.vnd(rc.totalDue) + ' VND</dd><dt>繳費日期</dt><dd>' + esc(rc.paidDate) + '</dd><dt>帳務狀態</dt><dd>' + P.accStatusHtml(rc.accStatus) + '</dd></dl>';
    } else if (v.sourceKind === 'tuitionRecognize') {
      var sch = S.tuitionSchedule(); var row = sch.rows.filter(function (x) { return x.month === v.sourceKey; })[0];
      if (row) h += '<dl class="kv"><dt>學期</dt><dd>' + esc(sch.term) + '</dd><dt>月份</dt><dd>' + esc(row.month) + '</dd><dt>當月上課週數</dt><dd>' + row.weeks + ' ／ 學期 ' + sch.totalWeeks + ' 週' + (sch.demo ? ' <span class="demo-note">' + esc(sch.note) + '</span>' : '') + '</dd><dt>學期預收總額</dt><dd>' + F.vnd(sch.total) + ' VND</dd><dt>當月認列</dt><dd>' + F.vnd(row.amount) + ' VND</dd></dl>';
    }
    return h;
  }

  function linesHtml(v) {
    var pending = v.status === '待覆核';
    var accts = S.listAccounts();
    var accumFirst = accts.filter(function (a) { return a.category === '累計折舊'; }).concat(accts.filter(function (a) { return a.category !== '累計折舊'; }));
    var rows = v.lines.map(function (l, i) {
      var acc = l.account ? esc(l.account) : (pending ? '<select class="input" id="rv-acc-' + i + '" style="max-width:260px">' + opt('', '請選擇科目') + accumFirst.map(function (a) { return opt(a.code, a.code + ' ' + a.name); }).join('') + '</select> <button type="button" class="btn sm" data-fix="' + i + '">補正科目</button>' : '<span class="open-note">未指定</span>');
      return '<tr' + (l.account ? '' : ' class="row-error"') + '><td>' + (l.dc === 'D' ? '借' : '貸') + '</td><td>' + acc + '</td><td>' + esc(l.accountName || '') + '</td><td class="num">' + (l.amountVnd == null ? '' : F.vnd(l.amountVnd)) + '</td><td class="num">' + (l.amountUsd == null ? '' : F.usd(l.amountUsd)) + '</td><td>' + esc(l.dept || '') + '</td></tr>';
    }).join('');
    var b = S.checkBalance(v);
    return '<table class="mock data"><thead><tr><th>借／貸</th><th>科目</th><th>科目名稱</th><th class="num">金額 VND</th><th class="num">金額 USD</th><th>部門</th></tr></thead><tbody>' + rows + '</tbody>' +
      '<tfoot><tr><td colspan="3">借方合計／貸方合計</td><td class="num">' + (b.debitVnd == null ? '' : F.vnd(b.debitVnd) + '／' + F.vnd(b.creditVnd)) + '</td><td class="num">' + F.usd(b.debitUsd) + '／' + F.usd(b.creditUsd) + '</td><td>' + (b.ok ? '<span class="status approved">借貸平衡</span>' : '<span class="status rejected">借貸不平衡</span>') + '</td></tr></tfoot></table>' +
      '<p class="note">匯率 ' + (v.fxRate ? F.num(v.fxRate, 0) + ' VND／USD；USD ＝ ROUND(VND ÷ 匯率, 2)' : '—（本傳票以 USD 記載）') + '。分錄由來源單據自動帶入，會計不需重新輸入。科目對應凡標 INFERRED 者待會計確認。</p>';
  }

  function renderDetail() {
    var v = selected ? S.getVoucher(selected) : null;
    $('rv-detail').hidden = !v; if (!v) return;
    var pending = v.status === '待覆核';
    $('rv-detail-no').textContent = v.voucherId + '・' + (S.VOUCHER_TYPES[v.sourceType] || '') + '・' + v.status;
    var h = '<div class="grid2"><div><h3>來源單據明細</h3>' + sourceHtml(v) + '</div><div><h3>傳票資料</h3><dl class="kv"><dt>傳票編號</dt><dd><b>' + esc(v.voucherId) + '</b></dd><dt>狀態</dt><dd>' + vStatus(v.status) + '</dd><dt>日期</dt><dd>' + esc(F.date(v.date)) + '</dd><dt>處室</dt><dd>' + esc(v.sourceDept || '') + '</dd><dt>幣別</dt><dd>' + esc(v.currency) + '</dd><dt>摘要</dt><dd>' + esc(v.summary) + '</dd>' +
      (v.postedAt ? '<dt>過帳時間</dt><dd>' + esc(F.dateTime(v.postedAt)) + '</dd>' : '') + '<dt>會計備註</dt><dd>' + esc(v.accNote || '—') + '</dd></dl></div></div>';
    h += '<h3>借貸分錄（已帶入）</h3>' + linesHtml(v);
    if (pending) {
      h += '<div class="approve-box"><b>會計覆核</b><textarea id="rv-note" placeholder="會計備註（否決時必填）">' + esc(v.accNote || '') + '</textarea>' +
        '<div class="btns"><button type="button" class="btn" id="rv-save-note">儲存備註</button><button type="button" class="btn ok" id="rv-post">確認過帳</button><button type="button" class="btn danger" id="rv-reject">否決</button>' +
        '<span class="open-note">會計覆核否決之權限待校方確認</span></div><div class="form-error" id="rv-error"></div>' +
        '<p class="note">確認過帳：傳票狀態改為「已過帳」，回寫來源單據「已入帳」；請購核銷之預算由已占轉已核銷，並納入月報。否決：必填備註，來源單據標記「會計否決，需重開單」，申請人可重新開單並關聯原單號（§5.4 CONFLICT：會議紀錄中間關卡無否決權，P0-06 寫錯誤時由會計否決，雛型保留否決）。</p></div>';
    } else {
      var src = v.sourceKind === 'doc' ? S.getDoc(v.sourceDocNo) : null;
      h += '<div class="banner ' + (v.status === '已過帳' ? 'ok' : 'bad') + '">' + (v.status === '已過帳' ? '已過帳；來源單據已回寫「已入帳」。' : '已否決；來源單據已標記「會計否決，需重開單」。') +
        (src ? ' 來源單據目前狀態：' + P.statusHtml(src) + ' ' + P.accStatusHtml(src.accStatus) + (src.nextDocNo ? '；已重新開單 ' + P.docLink(src.nextDocNo) : '') : '') + '</div>';
    }
    h += '<h3>傳票歷程</h3><ol class="history">' + v.history.map(function (x) {
      return '<li class="' + (x.action === '過帳' ? 'act-pass' : x.action === '否決' ? 'act-reject' : '') + '"><b>' + esc(x.step) + '</b>：' + esc(x.action) + ' <span class="h-meta">' + esc(F.dateTime(x.time)) + '</span>' + (x.note ? '<span class="h-note">' + esc(x.note) + '</span>' : '') + '</li>';
    }).join('') + '</ol>';
    $('rv-detail-body').innerHTML = h;
    var err = function (m) { var e = $('rv-error'); if (e) e.textContent = m || ''; if (m) P.toast(m); };
    if (pending) {
      $('rv-save-note').addEventListener('click', function () { var r = S.setVoucherNote(v.voucherId, $('rv-note').value.trim()); r.ok ? P.toast('已儲存備註') : err(r.error); });
      $('rv-post').addEventListener('click', function () {
        var r = S.postToLedger(v.voucherId, $('rv-note').value.trim());
        if (!r.ok) { err(r.error); return; }
        P.toast('已過帳：' + v.voucherId + '；來源單據 ' + v.sourceDocNo + ' 已回寫「已入帳」');
      });
      $('rv-reject').addEventListener('click', function () {
        var n = $('rv-note').value.trim();
        if (!n) { err('否決必須填寫備註。'); $('rv-note').focus(); return; }
        var r = S.rejectVoucher(v.voucherId, n);
        if (!r.ok) { err(r.error); return; }
        P.toast('已否決：' + v.voucherId + '；來源單據標記「會計否決，需重開單」');
      });
      Array.prototype.forEach.call($('rv-detail-body').querySelectorAll('[data-fix]'), function (b) {
        b.addEventListener('click', function () {
          var i = Number(b.getAttribute('data-fix')); var code = $('rv-acc-' + i).value;
          if (!code) { err('請先選擇科目。'); return; }
          var r = S.setVoucherLineAccount(v.voucherId, i, code);
          r.ok ? P.toast('已補正第 ' + (i + 1) + ' 行科目為 ' + code) : err(r.error);
        });
      });
    }
  }

  function exportXlsx() {
    var rows = [];
    filtered().forEach(function (v) {
      v.lines.forEach(function (l) {
        rows.push([v.voucherId, S.VOUCHER_TYPES[v.sourceType] || v.sourceType, v.sourceDocNo, v.sourceDept || '', F.date(v.date), v.summary, l.dc === 'D' ? '借' : '貸', l.account, l.accountName, l.amountVnd == null ? '' : l.amountVnd, l.amountUsd == null ? '' : l.amountUsd, v.currency, v.status, v.accNote || '']);
      });
    });
    window.HCMExcel.exportXlsx('待覆核傳票_' + P.stamp(), '傳票', ['傳票編號', '來源類型', '來源單號', '處室', '日期', '摘要', '借貸', '科目', '科目名稱', '金額(VND)', '金額(USD)', '幣別', '狀態', '會計備註'], rows);
  }

  function renderAll() { renderStats(); renderList(); renderDetail(); }

  document.addEventListener('DOMContentLoaded', function () {
    $('rv-type').innerHTML = opt('', '全部（7 類）') + CLASSES.map(function (c, i) { return opt(String(i), c.label); }).join('');
    if (selected && S.getVoucher(selected)) { $('rv-status').value = ''; }
    ['rv-status', 'rv-type'].forEach(function (id) { $(id).addEventListener('change', renderList); });
    $('rv-q').addEventListener('input', renderList);
    $('rv-export').addEventListener('click', exportXlsx);
    $('rv-list').addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-v]'); if (!tr || e.target.closest('a')) return;
      selected = tr.getAttribute('data-v'); renderList(); renderDetail(); $('rv-detail').scrollIntoView({ behavior: 'smooth' });
    });
    $('rv-stats').addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-cls]'); if (!tr) return;
      $('rv-type').value = tr.getAttribute('data-cls'); $('rv-status').value = ''; renderList();
    });
    renderAll();
    S.onChange(renderAll);
  });
})();
