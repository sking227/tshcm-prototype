/* 台校 HCM v0.3 — acc/acc-n01.html 月報：學費「現金基礎（當月收款）」vs「分期認列（當月認列）」（規格 2.3、4.5、REQ-12）
 * 另列當月已過帳傳票依科目彙總（過帳即反映）、115 年 8 月雜項收入與折舊（S18 真實數字）。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;

  function ym(d) { return String(d || '').slice(0, 7); }
  function months() {
    var t = S.getTuition(), set = {};
    t.weeks.months.forEach(function (m) { set[m.month] = 1; });
    t.receipts.forEach(function (r) { set[ym(r.paidDate)] = 1; });
    S.listVouchers({ status: S.V_STATUS.POSTED }).forEach(function (v) { if (/^\d{4}-\d{2}/.test(v.date)) set[ym(v.date)] = 1; });
    set[S.getDepreciation().month] = 1;
    return Object.keys(set).sort();
  }
  function cashOf(t, m) { return P.sum(t.receipts.filter(function (r) { return ym(r.paidDate) === m; }), function (r) { return Number(r[t.basis]) || 0; }); }
  function recStatus(row) { return row && row.voucherId ? P.vLink(row.voucherId) + ' ' + P.accStatusHtml(row.accStatus) : '<span class="note">未產生認列傳票</span>'; }

  function postedByAccount(m) {
    var agg = {};
    S.listVouchers({ status: S.V_STATUS.POSTED }).filter(function (v) { return ym(v.date) === m; }).forEach(function (v) {
      v.lines.forEach(function (l) {
        var a = agg[l.account] = agg[l.account] || { account: l.account, name: l.accountName, dUsd: 0, cUsd: 0, dVnd: 0, cVnd: 0, n: 0 };
        if (l.dc === 'D') { a.dUsd += Number(l.amountUsd) || 0; a.dVnd += Number(l.amountVnd) || 0; } else { a.cUsd += Number(l.amountUsd) || 0; a.cVnd += Number(l.amountVnd) || 0; }
        a.n++;
      });
    });
    return Object.keys(agg).sort().map(function (k) { var a = agg[k]; a.dUsd = S.round(a.dUsd, 2); a.cUsd = S.round(a.cUsd, 2); return a; });
  }

  function render() {
    var list = months(), sel = $('n1-month');
    var cur = sel.value || P.param('month') || (list.indexOf('2026-03') >= 0 ? '2026-03' : list[0]);
    sel.innerHTML = list.map(function (m) { return opt(m, F.rocMonth(m) + '（' + m + '）'); }).join('');
    sel.value = cur;
    var t = S.getTuition(), sch = S.tuitionSchedule();
    var row = sch.rows.filter(function (r) { return r.month === cur; })[0];
    var cash = cashOf(t, cur), rec = row ? row.amount : 0;
    $('n1-tu-title').textContent = F.rocMonth(cur) + '，' + t.term + ' 學期，VND';
    $('n1-tuition').innerHTML = '<table class="mock data"><thead><tr><th>項目</th><th class="num">現金基礎（當月收款）</th><th class="num">分期認列（當月認列）</th><th class="num">差異（預收增減）</th><th>認列傳票</th></tr></thead><tbody>' +
      '<tr><td>學雜費收入（' + esc(t.term) + '）</td><td class="num" id="n1-cash">' + F.vnd(cash) + '</td><td class="num" id="n1-rec"><b>' + F.vnd(rec) + '</b></td><td class="num">' + F.vnd(cash - rec) + '</td><td>' + recStatus(row) + '</td></tr></tbody></table>';
    $('n1-tu-note').innerHTML = '現金基礎＝當月繳費之「應繳學雜費合計」加總（分攤基礎，教材等是否納入 OPEN）；分期認列＝學期預收總額 × 當月上課週數 ÷ 學期總上課週數。' +
      (sch.demo ? ' <span class="demo-note">' + esc(sch.note) + '</span>' : '');
    $('n1-term').textContent = t.term + ' 學期';
    var all = {}; sch.rows.forEach(function (r) { all[r.month] = 1; }); t.receipts.forEach(function (r) { all[ym(r.paidDate)] = 1; });
    var ms = Object.keys(all).sort(), sc = 0, sr = 0;
    $('n1-term-table').innerHTML = '<table class="mock data"><thead><tr><th>月份</th><th class="num">上課週數</th><th class="num">現金基礎（當月收款）</th><th class="num">分期認列（當月認列）</th><th>認列傳票</th></tr></thead><tbody>' +
      ms.map(function (m) {
        var r = sch.rows.filter(function (x) { return x.month === m; })[0], c = cashOf(t, m), a = r ? r.amount : 0; sc += c; sr += a;
        return '<tr' + (m === cur ? ' class="selected"' : '') + '><td>' + esc(F.rocMonth(m)) + '</td><td class="num">' + (r ? r.weeks : 0) + '</td><td class="num">' + F.vnd(c) + '</td><td class="num">' + F.vnd(a) + '</td><td>' + recStatus(r) + '</td></tr>';
      }).join('') + '</tbody><tfoot><tr><td>合計</td><td class="num">' + sch.totalWeeks + '</td><td class="num">' + F.vnd(sc) + '</td><td class="num">' + F.vnd(sr) + '</td><td>' + (sc === sr ? '<span class="tag ok">學期合計一致</span>' : '<span class="tag bad">不一致</span>') + '</td></tr></tfoot></table>';

    var pa = postedByAccount(cur);
    $('n1-posted-title').textContent = F.rocMonth(cur) + '（status＝已過帳）';
    $('n1-posted').innerHTML = pa.length ? '<table class="mock data"><thead><tr><th>科目</th><th>名稱</th><th class="num">借方 USD</th><th class="num">貸方 USD</th><th class="num">借方 VND</th><th class="num">貸方 VND</th></tr></thead><tbody>' +
      pa.map(function (a) { return '<tr><td>' + esc(a.account) + '</td><td>' + esc(a.name) + '</td><td class="num">' + F.usd(a.dUsd) + '</td><td class="num">' + F.usd(a.cUsd) + '</td><td class="num">' + (a.dVnd ? F.vnd(a.dVnd) : '') + '</td><td class="num">' + (a.cVnd ? F.vnd(a.cVnd) : '') + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td colspan="2">合計</td><td class="num">' + F.usd(S.round(P.sum(pa, function (a) { return a.dUsd; }), 2)) + '</td><td class="num">' + F.usd(S.round(P.sum(pa, function (a) { return a.cUsd; }), 2)) + '</td><td colspan="2"></td></tr></tfoot></table>'
      : '<p class="note">本月尚無已過帳傳票（會計於「交換單據覆核」確認過帳後顯示）。</p>';

    var mi = S.seedRef('miscIncome');
    $('n1-misc').innerHTML = '<table class="mock data"><thead><tr><th>科目</th><th>名稱</th><th class="num">本月（USD）</th></tr></thead><tbody>' + mi.rows.map(function (r) { return '<tr><td>' + esc(r.account) + '</td><td>' + esc(r.name) + '</td><td class="num">' + F.usd(r.monthUsd) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td colspan="2">合計</td><td class="num">' + F.usd(S.round(P.sum(mi.rows, function (r) { return r.monthUsd; }), 2)) + '</td></tr></tfoot></table>';
    var dp = S.getDepreciation();
    $('n1-dep').innerHTML = '<dl class="kv"><dt>' + esc(F.rocMonth(dp.month)) + '本月折舊及攤銷合計</dt><dd><b>' + F.usd(S.depreciationTotal(dp.month)) + '</b> USD</dd></dl><p class="note"><a href="../acc/acc-dep-summary.html?month=' + esc(dp.month) + '">折舊月匯總 ›</a></p>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    render();
    $('n1-month').addEventListener('change', render);
    $('n1-export').addEventListener('click', function () {
      var t = S.getTuition(), sch = S.tuitionSchedule(), all = {};
      sch.rows.forEach(function (r) { all[r.month] = 1; }); t.receipts.forEach(function (r) { all[ym(r.paidDate)] = 1; });
      var rows = Object.keys(all).sort().map(function (m) { var r = sch.rows.filter(function (x) { return x.month === m; })[0]; return [t.term, m, r ? r.weeks : 0, cashOf(t, m), r ? r.amount : 0, r && r.voucherId ? r.voucherId : '', r ? r.accStatus || '' : '']; });
      window.HCMExcel.exportXlsx('月報_學費認列對照_' + P.stamp(), '學費認列對照', ['學期', '月份', '上課週數', '現金基礎（當月收款）', '分期認列（當月認列）', '認列傳票', '傳票狀態'], rows);
    });
    S.onChange(render);
  });
})();
