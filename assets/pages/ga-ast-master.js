/* 台校 HCM v0.3 — ga/ga-ast-master.html 財產主檔（分類層級；規格 3.5、REQ-17）
 * 逐筆財產資料待校方提供（OPEN），不編造財產編號或年限。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc;

  function render() {
    var dp = S.getDepreciation(), fa = dp.fixedAssets || {};
    $('am-fixed').innerHTML = '<dl class="kv"><dt>原價合計</dt><dd><b>' + F.usd(fa.costTotal) + '</b></dd><dt>　學校自購</dt><dd>' + F.usd(fa.costSelfFunded) + '</dd><dt>　政府補助</dt><dd>' + F.usd(fa.costGovSubsidy) + '</dd>' +
      '<dt>累計折舊合計</dt><dd>' + F.usd(fa.accumDepTotal) + '</dd><dt>剩餘殘值合計</dt><dd>' + F.usd(fa.residualTotal) + '</dd></dl><p class="note">' + esc(fa.note || '') + '</p>';
    $('am-cats').innerHTML = '<ul>' + (fa.categories || []).map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul><p class="note">各分類之原價明細：逐筆財產資料待校方提供。</p>';
    $('am-title').textContent = F.rocMonth(dp.month) + '，USD；資料來源：S18 月報「長期營運資產變動表」';
    $('am-accum-note').textContent = dp.accumAccountNote || '';
    var rows = S.depreciationRows(dp.month);
    $('am-table').innerHTML = '<table class="mock data"><thead><tr><th>資產類別</th><th>累計折舊科目</th><th class="num">月初累計折舊</th><th class="num">本月折舊</th><th class="num">月底累計折舊</th><th>明細</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var href = '../ga/ga-ast-report.html?month=' + encodeURIComponent(dp.month) + '&cat=' + encodeURIComponent(r.accumAccount || r.category);
        return '<tr><td>' + esc(r.category) + '</td><td>' + (r.accumAccount ? esc(r.accumAccount + ' ' + S.accountName(r.accumAccount)) : '<span class="open-note">待會計確認</span>') + '</td><td class="num">' + F.usd(r.openingAccum) + '</td><td class="num">' + F.usd(r.monthDep) + '</td><td class="num">' + F.usd(r.closingAccum) + '</td><td><a class="btn sm" href="' + esc(href) + '">月折舊明細 ›</a></td></tr>';
      }).join('') + '</tbody><tfoot><tr><td colspan="3">合計</td><td class="num">' + F.usd(S.depreciationTotal(dp.month)) + '</td><td class="num">' + F.usd(S.round(P.sum(rows, function (r) { return r.closingAccum; }), 2)) + '</td><td></td></tr></tfoot></table>';
  }
  document.addEventListener('DOMContentLoaded', function () {
    render();
    $('am-export').addEventListener('click', function () {
      var dp = S.getDepreciation(), rows = S.depreciationRows(dp.month);
      window.HCMExcel.exportXlsx('財產分類彙總_' + dp.month + '_' + P.stamp(), '財產分類彙總', ['月份', '類別', '累計折舊科目', '月初累計折舊', '本月折舊', '累計折舊'],
        rows.map(function (r) { return [dp.month, r.category, r.accumAccount || '待會計確認', r.openingAccum, r.monthDep, r.closingAccum]; }));
    });
    S.onChange(render);
  });
})();
