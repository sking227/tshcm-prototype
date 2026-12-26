/* 台校 HCM v0.3 — ga/ga-bud-import.html 科目預算資料匯入（規格 4.8：科目、名稱、115 年度預算數、業務單位）
 * 匯入：預覽、錯誤列標紅、確認後寫入 HCMStore.importBudgets；匯出目前預算與範本。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage, X = window.HCMExcel; if (!S || !P || !X) return;
  var F = S.fmt, $ = P.$, esc = P.esc;
  var COLS = ['科目', '名稱', '115 年度預算數', '業務單位'];
  var log = [];

  function norm(h) { return String(h == null ? '' : h).replace(/\s+/g, ''); }
  function pick(row, label) { var n = norm(label); for (var k in row) if (norm(k) === n) return row[k]; return ''; }

  function renderTable() {
    var b = S.getBudgets();
    $('bi-table').innerHTML = '<table class="mock data"><thead><tr><th>科目</th><th>名稱</th><th class="num">115 年度預算數（USD）</th><th>業務單位</th><th class="num">剩餘數</th></tr></thead><tbody>' +
      b.rows.map(function (r) { return '<tr><td>' + esc(r.account) + '</td><td>' + esc(r.name) + '</td><td class="num">' + F.usd(r.approved) + '</td><td>' + esc(r.unit) + '</td><td class="num">' + F.usd(r.remaining) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td colspan="2">合計（' + b.rows.length + ' 科目）</td><td class="num">' + F.usd(S.round(P.sum(b.rows, function (r) { return r.approved; }), 2)) + '</td><td colspan="2"></td></tr></tfoot></table>';
    $('bi-note').textContent = '來源：控帳 - 115年度1-12月份 每日.xlsx「115-307-成本與費用預算明細表」L 欄。' + (b.grandTotalNote || '');
  }
  function renderLog() {
    $('bi-log').innerHTML = '<table class="mock data"><thead><tr><th>時間</th><th>檔案</th><th class="num">寫入列數</th><th>結果</th></tr></thead><tbody>' +
      (log.length ? log.slice().reverse().map(function (l) { return '<tr><td>' + esc(F.dateTime(l.time)) + '</td><td>' + esc(l.file) + '</td><td class="num">' + l.count + '</td><td>' + esc(l.result) + '</td></tr>'; }).join('') : '<tr><td colspan="4" class="note">本次瀏覽尚無匯入紀錄。</td></tr>') + '</tbody></table>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderTable(); renderLog();
    P.mountImport({
      file: 'bi-file', preview: 'bi-preview', confirm: 'bi-confirm', out: 'bi-out', schema: X.SCHEMAS.budgets, columns: COLS,
      onConfirm: function (valid) {
        var fname = ($('bi-file').files[0] || {}).name || '';
        var rowsIn = valid.map(function (r) { return { account: String(pick(r, '科目')).trim(), name: String(pick(r, '名稱') || '').trim(), approved: Number(pick(r, '115 年度預算數')), unit: String(pick(r, '業務單位') || '').trim() }; });
        var res = S.importBudgets(rowsIn);
        log.push({ time: new Date().toISOString(), file: fname, count: res.count, result: '已寫入（更新既有科目預算數、新增新科目）' });
        renderLog(); renderTable();
        return res;
      }
    });
    $('bi-export').addEventListener('click', function () {
      var b = S.getBudgets();
      X.exportXlsx('科目預算_' + P.stamp(), '科目預算', COLS, b.rows.map(function (r) { return [r.account, r.name, r.approved, r.unit]; }));
      P.toast('已匯出 ' + b.rows.length + ' 列');
    });
    $('bi-template').addEventListener('click', function () {
      X.exportXlsx('科目預算匯入範本', '科目預算', COLS, []);
      P.toast('已下載範本（僅表頭）');
    });
    S.onChange(renderTable);
  });
})();
