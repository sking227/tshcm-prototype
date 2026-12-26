/* 台校 HCM v0.3 — ga/ga-ast-report.html 財產相關報表：月折舊明細（規格 2.5、3.5、4.6、5.3 #6）
 * ?month=YYYY-MM&cat=累計折舊科目或類別名稱（攤銷類以類別名稱）；「回會計月匯總」；月折舊結算並拋轉；加總一致檢核；匯出。
 * 只用 S18 分類層級真實數字；逐筆財產資料待校方提供（不編造）。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;
  var lastRun = '';
  var initCat = null;

  function curMonth() { return $('ar-month').value || P.param('month') || S.getDepreciation().month; }
  function curCat() { return $('ar-cat').value; }
  function matchCat(r, c) { return r.accumAccount === c || r.category === c; }
  function catLabel(dp, c) {
    var r = dp.rows.filter(function (x) { return matchCat(x, c); })[0];
    return r ? r.category + (r.accumAccount ? '（' + r.accumAccount + '）' : '') : c;
  }

  function fillFilters() {
    var dp = S.getDepreciation();
    var m = $('ar-month').value || P.param('month') || dp.month;
    $('ar-month').innerHTML = opt(dp.month, F.rocMonth(dp.month) + '（' + dp.month + '）') + (m !== dp.month ? opt(m, F.rocMonth(m) + '（無資料）') : '');
    $('ar-month').value = m;
    var c = initCat != null ? initCat : $('ar-cat').value;
    initCat = null;
    $('ar-cat').innerHTML = opt('', '全部類別') + dp.rows.map(function (r) { return opt(r.accumAccount || r.category, r.category + (r.accumAccount ? '（' + r.accumAccount + '）' : '（攤銷，科目待確認）')); }).join('');
    $('ar-cat').value = c || '';
    if (c && $('ar-cat').value !== c) {
      /* 攤銷類以類別名稱帶入；若以名稱帶入有科目的類別，轉為其科目代碼 */
      var hit = dp.rows.filter(function (r) { return matchCat(r, c); })[0];
      if (hit) $('ar-cat').value = hit.accumAccount || hit.category;
      else { $('ar-cat').innerHTML += opt(c, c + '（無此類別）'); $('ar-cat').value = c; }
    }
  }

  function render() {
    fillFilters();
    var dp = S.getDepreciation(), month = curMonth(), cat = curCat();
    var back = '../acc/acc-dep-summary.html?month=' + encodeURIComponent(month);
    $('ar-back').href = back;
    $('ar-filter-banner').innerHTML = '<div class="banner info"><b>篩選條件</b>：月份 ' + esc(F.rocMonth(month)) + '（' + esc(month) + '）；資產類別 ' + esc(cat ? catLabel(dp, cat) : '全部') +
      '。<a id="ar-back-link" href="' + esc(back) + '">‹ 回會計月匯總</a>（會計端看折舊＝月匯總＋連結看總務明細，規則 5）</div>';
    $('ar-title').textContent = F.rocMonth(month) + '，單位 ' + dp.currency + '；資料來源：S18 月報「長期營運資產變動表」';
    $('ar-accum-note').textContent = (dp.accumAccountNote || '') + ' 累計折舊以負數表示（同原表）。';
    $('ar-formula').textContent = dp.formulaNote || '';
    var rows = S.depreciationRows(month, cat || undefined);
    if (!rows.length) {
      $('ar-table').innerHTML = '<p class="note">無符合條件的折舊資料（目前僅有 ' + esc(F.rocMonth(dp.month)) + ' 校方月報資料）。</p>';
      $('ar-items').innerHTML = ''; $('ar-check').innerHTML = '';
    } else {
      $('ar-table').innerHTML = '<table class="mock data"><thead><tr><th>資產類別</th><th>累計折舊科目</th><th class="num">月初累計折舊</th><th class="num">本月折舊</th><th class="num">月底累計折舊</th><th>已拋轉傳票</th></tr></thead><tbody>' +
        rows.map(function (r) {
          return '<tr><td>' + esc(r.category) + '</td><td>' + (r.accumAccount ? esc(r.accumAccount + ' ' + S.accountName(r.accumAccount)) : '<span class="open-note">待會計確認</span>') + '</td><td class="num">' + F.usd(r.openingAccum) + '</td><td class="num"><b>' + F.usd(r.monthDep) + '</b></td><td class="num">' + F.usd(r.closingAccum) + '</td>' +
            '<td>' + (r.voucherId ? '已拋轉傳票 ' + P.vLink(r.voucherId) + '<br>' + P.accStatusHtml(r.accStatus) : '<span class="note">尚未拋轉</span>') + '</td></tr>';
        }).join('') + '</tbody><tfoot><tr><td colspan="2">明細加總（' + rows.length + ' 類）</td><td class="num">' + F.usd(S.round(P.sum(rows, function (r) { return r.openingAccum; }), 2)) + '</td><td class="num" id="ar-detail-total">' + F.usd(S.round(P.sum(rows, function (r) { return r.monthDep; }), 2)) + '</td><td class="num">' + F.usd(S.round(P.sum(rows, function (r) { return r.closingAccum; }), 2)) + '</td><td></td></tr></tfoot></table>';
      $('ar-items').innerHTML = '<table class="mock data"><thead><tr><th>財產編號</th><th>資產類別</th><th>取得成本</th><th>耐用年限</th><th>月折舊額</th><th>所屬部門</th><th class="num">分類小計：本月折舊</th></tr></thead><tbody>' +
        rows.map(function (r) { return '<tr><td colspan="6"><span class="open-note">逐筆財產資料待校方提供</span>（' + esc(r.category) + '）</td><td class="num">' + F.usd(r.monthDep) + '</td></tr>'; }).join('') + '</tbody></table>';
      /* 檢核：明細加總＝會計月匯總（同月份、同類別） */
      var detail = S.round(P.sum(rows, function (r) { return r.monthDep; }), 2);
      var summary = cat ? S.round(P.sum(dp.rows.filter(function (x) { return matchCat(x, cat); }), function (x) { return x.monthDep; }), 2) : S.depreciationTotal(month);
      $('ar-check').innerHTML = detail === summary
        ? '<div class="banner ok"><b>加總一致</b>：總務明細加總 ' + F.usd(detail) + ' USD ＝ 會計月匯總 ' + F.usd(summary) + ' USD（' + esc(cat ? catLabel(dp, cat) : '全部類別') + '）。</div>'
        : '<div class="banner bad"><b>加總不一致</b>：總務明細加總 ' + F.usd(detail) + ' USD ≠ 會計月匯總 ' + F.usd(summary) + ' USD，請檢查報廢或異動。</div>';
    }
    var fa = dp.fixedAssets || {};
    $('ar-fixed').innerHTML = '<dl class="kv"><dt>原價合計</dt><dd>' + F.usd(fa.costTotal) + '</dd><dt>　學校自購</dt><dd>' + F.usd(fa.costSelfFunded) + '</dd><dt>　政府補助</dt><dd>' + F.usd(fa.costGovSubsidy) + '</dd>' +
      '<dt>累計折舊合計</dt><dd>' + F.usd(fa.accumDepTotal) + '</dd><dt>剩餘殘值合計</dt><dd>' + F.usd(fa.residualTotal) + '</dd><dt>類別</dt><dd>' + esc((fa.categories || []).join('、')) + '</dd></dl><p class="note">' + esc(fa.note || '') + '</p>';
    $('ar-run-result').innerHTML = lastRun;
  }

  document.addEventListener('DOMContentLoaded', function () {
    initCat = P.param('cat');
    render();
    $('ar-month').addEventListener('change', render);
    $('ar-cat').addEventListener('change', render);
    $('ar-run').addEventListener('click', function () {
      var month = curMonth();
      var r = S.runDepreciation(month);
      if (!r.ok) { P.toast(r.error); return; }
      lastRun = '<div class="banner ' + (r.vouchers.length ? 'ok' : 'warn') + '" style="margin-top:10px"><b>月折舊結算並拋轉</b>（' + esc(F.rocMonth(month)) + '）：產生 ' + r.vouchers.length + ' 張待覆核傳票' +
        (r.vouchers.length ? '（' + r.vouchers.map(function (v) { return P.vLink(v.voucherId); }).join('、') + '）' : '') +
        (r.skipped.length ? '；略過 ' + r.skipped.length + ' 類（已有有效傳票）' : '') + '。</div>';
      P.toast('月折舊結算完成：產生 ' + r.vouchers.length + ' 張傳票' + (r.skipped.length ? '，略過 ' + r.skipped.length + ' 類' : ''));
      render();
    });
    $('ar-export').addEventListener('click', function () {
      var month = curMonth(), rows = S.depreciationRows(month, curCat() || undefined);
      if (!rows.length) { P.toast('無資料可匯出。'); return; }
      var data = rows.map(function (r) { return [month, r.category, r.accumAccount || '待會計確認', r.monthDep, r.closingAccum, r.voucherId || '']; });
      data.push(['合計', '', '', S.round(P.sum(rows, function (r) { return r.monthDep; }), 2), S.round(P.sum(rows, function (r) { return r.closingAccum; }), 2), '']);
      window.HCMExcel.exportXlsx('折舊明細_' + month + '_' + P.stamp(), '折舊明細', ['月份', '類別', '累計折舊科目', '本月折舊', '累計折舊', '傳票編號'], data);
    });
    S.onChange(render);
  });
})();
