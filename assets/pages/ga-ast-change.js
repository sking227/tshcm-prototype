/* 台校 HCM v0.3 — ga/ga-ast-change.html 資產異動：報廢停止折舊試算（規格 3.5、4.6；S22）
 * 不預載任何財產；所有數字由使用者輸入。直線法與起算月份為 INFERRED。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc;

  function addMonth(ym, n) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + (m < 9 ? '0' : '') + (m + 1); }
  function calc() {
    var cost = parseFloat($('ac-cost').value), res = parseFloat($('ac-residual').value) || 0, life = parseInt($('ac-life').value, 10);
    var start = $('ac-start').value, scrap = $('ac-scrap').value;
    $('ac-error').textContent = ''; $('ac-summary').innerHTML = ''; $('ac-schedule').innerHTML = '';
    if ($('ac-cost').value === '' || $('ac-life').value === '' || !start) { $('ac-schedule').innerHTML = '<p class="note">請輸入取得成本、耐用年限與取得月份。</p>'; return; }
    if (!(cost >= 0) || !(life >= 1) || res < 0) { $('ac-error').textContent = '取得成本、殘值須為非負數字，耐用年限須為 1 以上整數。'; return; }
    if (res > cost) { $('ac-error').textContent = '殘值不可大於取得成本。'; return; }
    if (scrap && scrap < start) { $('ac-error').textContent = '報廢月份不可早於取得月份。'; return; }
    var n = life * 12, base = S.round(cost - res, 2), monthly = S.round(base / n, 2);
    var rows = [], acc = 0, stopped = 0, lastShown = scrap ? addMonth(scrap, 2) : null;
    for (var i = 0; i < n; i++) {
      var ym = addMonth(start, i);
      if (scrap && ym >= scrap) {
        rows.push({ ym: ym, dep: 0, acc: acc, book: S.round(cost - acc, 2), status: ym === scrap ? '報廢（本月起停止折舊）' : '已報廢・停止折舊' });
        stopped++;
        if (ym >= lastShown) break;
        continue;
      }
      var dep = i === n - 1 ? S.round(base - acc, 2) : monthly;
      acc = S.round(acc + dep, 2);
      rows.push({ ym: ym, dep: dep, acc: acc, book: S.round(cost - acc, 2), status: i === n - 1 ? '提足折舊' : '使用中' });
    }
    var depMonths = rows.filter(function (r) { return r.dep > 0; }).length;
    $('ac-summary').innerHTML = '<div class="banner ' + (scrap ? 'warn' : 'info') + '">月折舊 <b>' + F.usd(monthly) + '</b> USD；提列 ' + depMonths + ' 個月（耐用年限共 ' + n + ' 個月），累計折舊 ' + F.usd(acc) + ' USD，帳面價值 ' + F.usd(S.round(cost - acc, 2)) + ' USD' +
      (scrap ? '；<b>' + esc(F.rocMonth(scrap)) + '報廢，自報廢後停止折舊</b>，未提列 ' + (n - depMonths) + ' 個月' : '') + '。</div>';
    $('ac-schedule').innerHTML = '<table class="mock data"><thead><tr><th>月份</th><th class="num">本月折舊</th><th class="num">累計折舊</th><th class="num">帳面價值</th><th>狀態</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr' + (r.dep === 0 ? ' class="row-error"' : '') + '><td>' + esc(r.ym) + '</td><td class="num">' + F.usd(r.dep) + '</td><td class="num">' + F.usd(r.acc) + '</td><td class="num">' + F.usd(r.book) + '</td><td>' + esc(r.status) + '</td></tr>'; }).join('') + '</tbody></table>';
  }
  document.addEventListener('DOMContentLoaded', function () {
    ['ac-cost', 'ac-residual', 'ac-life', 'ac-start', 'ac-scrap'].forEach(function (id) { $(id).addEventListener('input', calc); $(id).addEventListener('change', calc); });
    $('ac-clear').addEventListener('click', function () { $('ac-form').reset(); calc(); });
    calc();
  });
})();
