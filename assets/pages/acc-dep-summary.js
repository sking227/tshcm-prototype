/* 台校 HCM v0.3 — acc/acc-dep-summary.html 折舊月匯總＋鑽取（規格 2.5、4.6、5.3 #6）
 * 月匯總、鑽取連結、總務明細一致性檢核、固定資產概況、拋轉狀態；第 3 切片接上匯出 Excel。
 * 鑽取：../ga/ga-ast-report.html?month=YYYY-MM&cat=累計折舊科目；攤銷類無對應科目時以類別名稱帶入 cat。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;

  function drillUrl(month, r) { return '../ga/ga-ast-report.html?month=' + encodeURIComponent(month) + '&cat=' + encodeURIComponent(r.accumAccount || r.category); }

  function render() {
    var dp = S.getDepreciation();
    var sel = $('dep-month');
    var month = sel.value || P.param('month') || dp.month;
    sel.innerHTML = opt(dp.month, F.rocMonth(dp.month) + '（' + dp.month + '）');
    if (month !== dp.month) {
      sel.innerHTML += opt(month, F.rocMonth(month) + '（無資料）');
    }
    sel.value = month;
    $('dep-goto-ga').href = '../ga/ga-ast-report.html?month=' + encodeURIComponent(month);
    $('dep-title').textContent = F.rocMonth(month) + '，單位 ' + dp.currency + '；資料來源：S18 月報「長期營運資產變動表」';
    $('dep-items-note').textContent = dp.itemsNote || '';
    $('dep-accum-note').textContent = dp.accumAccountNote || '';
    $('dep-formula-note').textContent = dp.formulaNote || '';

    var rows = S.depreciationRows(month);
    if (!rows.length) {
      $('dep-summary').innerHTML = '<p class="note">該月份無折舊資料（目前僅有 ' + esc(F.rocMonth(dp.month)) + ' 校方月報資料）。</p>';
      $('dep-check').innerHTML = '';
    } else {
      var body = rows.map(function (r) {
        return '<tr class="clickable" data-href="' + esc(drillUrl(month, r)) + '"><td><a href="' + esc(drillUrl(month, r)) + '">' + esc(r.category) + '</a></td><td>' + (r.accumAccount ? esc(r.accumAccount + ' ' + S.accountName(r.accumAccount)) : '<span class="open-note">待會計確認</span>') + '</td>' +
          '<td class="num">' + F.usd(r.openingAccum) + '</td><td class="num"><b>' + F.usd(r.monthDep) + '</b></td><td class="num">' + F.usd(r.closingAccum) + '</td>' +
          '<td>' + (r.voucherId ? P.voucherLink(r.voucherId) + '<br>' + P.accStatusHtml(r.accStatus) : '<span class="note">總務尚未拋轉</span>') + '</td><td><a class="btn sm" href="' + esc(drillUrl(month, r)) + '">總務明細 ›</a></td></tr>';
      }).join('');
      function tot(k) { return F.usd(S.round(P.sum(rows, function (r) { return r[k]; }), 2)); }
      $('dep-summary').innerHTML = '<table class="mock data"><thead><tr><th>資產類別</th><th>累計折舊科目</th><th class="num">月初累計折舊</th><th class="num">本月折舊</th><th class="num">月底累計折舊</th><th>傳票（拋轉狀態）</th><th>鑽取</th></tr></thead><tbody>' + body +
        '</tbody><tfoot><tr><td colspan="2">合計（' + rows.length + ' 類）</td><td class="num">' + tot('openingAccum') + '</td><td class="num">' + tot('monthDep') + '</td><td class="num">' + tot('closingAccum') + '</td><td colspan="2"></td></tr></tfoot></table>' +
        '<p class="note">累計折舊以負數表示（同原表）。點類別列可鑽取總務明細並帶入月份與類別篩選。</p>';
      /* 檢核：總務明細加總（逐類別）＝會計月匯總 */
      var accTotal = S.round(P.sum(rows, function (r) { return r.monthDep; }), 2);
      var gaTotal = S.depreciationTotal(month);
      var diffs = rows.filter(function (r) { var g = S.depreciationRows(month, r.accumAccount || undefined).filter(function (x) { return x.category === r.category; }); return S.round(P.sum(g, function (x) { return x.monthDep; }), 2) !== r.monthDep; });
      $('dep-check').innerHTML = gaTotal === accTotal && !diffs.length
        ? '<div class="banner ok"><b>檢核一致</b>：總務 ' + esc(F.rocMonth(month)) + ' 折舊明細加總 ' + F.usd(gaTotal) + ' USD ＝ 會計月匯總 ' + F.usd(accTotal) + ' USD（逐類別相符）。</div>'
        : '<div class="banner bad"><b>檢核不一致</b>：總務明細加總 ' + F.usd(gaTotal) + ' USD ≠ 會計月匯總 ' + F.usd(accTotal) + ' USD' + (diffs.length ? '；差異類別：' + esc(diffs.map(function (r) { return r.category; }).join('、')) : '') + '。</div>';
    }

    var fa = dp.fixedAssets || {};
    $('dep-fixed').innerHTML = '<dl class="kv"><dt>原價合計</dt><dd>' + F.usd(fa.costTotal) + '</dd><dt>　學校自購</dt><dd>' + F.usd(fa.costSelfFunded) + '</dd><dt>　政府補助</dt><dd>' + F.usd(fa.costGovSubsidy) + '</dd>' +
      '<dt>累計折舊合計</dt><dd>' + F.usd(fa.accumDepTotal) + '</dd><dt>剩餘殘值合計</dt><dd>' + F.usd(fa.residualTotal) + '</dd><dt>類別</dt><dd>' + esc((fa.categories || []).join('、')) + '</dd></dl><p class="note">' + esc(fa.note || '') + '</p>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    render();
    $('dep-month').addEventListener('change', render);
    P.wire('dep-export', function () {
      var month = $('dep-month').value;
      var rows = S.depreciationRows(month);
      if (!rows.length) { P.toast('該月份無折舊資料。'); return; }
      var data = rows.map(function (r) { return [month, r.category, r.accumAccount || '待會計確認', r.openingAccum, r.monthDep, r.closingAccum, r.voucherId || '', r.accStatus || '']; });
      data.push(['合計', '', '', S.round(P.sum(rows, function (r) { return r.openingAccum; }), 2), S.depreciationTotal(month), S.round(P.sum(rows, function (r) { return r.closingAccum; }), 2), '', '']);
      window.HCMExcel.exportXlsx('折舊月匯總_' + month + '_' + P.stamp(), '折舊月匯總', ['月份', '類別', '累計折舊科目', '月初累計折舊', '本月折舊', '累計折舊（月底）', '傳票編號', '傳票狀態'], data);
    });
    $('dep-summary').addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      var tr = e.target.closest('tr[data-href]'); if (tr) location.href = tr.getAttribute('data-href');
    });
    S.onChange(render);
  });
})();
