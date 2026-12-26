/* 台校 HCM v0.3 — acc/acc-4-2-3.html 科目編號資料清單（規格 3.2、4.8、AC-16）
 * 科目表查詢；匯入 .xlsx／.csv（科目編號、科目名稱，選填 類別）預覽、錯誤列標紅、確認後寫入；匯出 .xlsx；下載範本。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage, X = window.HCMExcel; if (!S || !P) return;
  var $ = P.$, esc = P.esc, opt = P.opt;
  var SRC = { '3.2': '零用金「試算表」科目表', '3.3': '115 年度預算明細表', '3.4': '月報收入明細表', '5.3': '拋轉對應表（INFERRED）' };

  function list() {
    var q = $('ac-q').value.trim(), cat = $('ac-cat').value;
    return S.listAccounts().filter(function (a) {
      if (cat && a.category !== cat) return false;
      if (q && (a.code + ' ' + a.name).indexOf(q) < 0) return false;
      return true;
    });
  }
  function render() {
    var cats = {}; S.listAccounts().forEach(function (a) { if (a.category) cats[a.category] = 1; });
    var keep = $('ac-cat').value;
    $('ac-cat').innerHTML = opt('', '全部類別') + Object.keys(cats).map(function (c) { return opt(c, c); }).join('');
    $('ac-cat').value = keep;
    var l = list();
    $('ac-count').textContent = '（' + l.length + ' ／ ' + S.listAccounts().length + ' 個科目）';
    $('ac-table').innerHTML = '<table class="mock data"><thead><tr><th>科目編號</th><th>科目名稱</th><th>類別</th><th>出處</th></tr></thead><tbody>' +
      (l.length ? l.map(function (a) { return '<tr><td>' + esc(a.code) + '</td><td>' + esc(a.name) + '</td><td>' + esc(a.category || '') + '</td><td class="note">' + esc(SRC[a.src] || a.src || '') + '</td></tr>'; }).join('') : '<tr><td colspan="4" class="note">無符合條件的科目</td></tr>') + '</tbody></table>';
    var meta = S.raw('accounts'); $('ac-note').textContent = (meta && meta.note) || '';
  }
  document.addEventListener('DOMContentLoaded', function () {
    $('ac-q').addEventListener('input', render);
    $('ac-cat').addEventListener('change', render);
    P.mountImport({
      file: 'ac-file', preview: 'ac-preview', confirm: 'ac-confirm', out: 'ac-out',
      validate: function (rows, headers) { return X.validateAccounts(rows, headers); },
      columns: ['科目編號', '科目名稱', '類別'],
      onConfirm: function (rows) {
        var n = 0;
        rows.forEach(function (r) { var res = S.upsertAccount({ code: r['科目編號'], name: r['科目名稱'], category: r['類別'] || '', src: '匯入' }); if (res.ok) n++; });
        return { ok: true, count: n };
      }
    });
    $('ac-export').addEventListener('click', function () {
      X.exportXlsx('科目清單_' + P.stamp(), '科目表', ['科目編號', '科目名稱', '類別'], list().map(function (a) { return [a.code, a.name, a.category || '']; }));
    });
    $('ac-template').addEventListener('click', function () {
      X.exportXlsx('科目表匯入範本', '科目表', ['科目編號', '科目名稱', '類別'], [['1111', '零用金及週轉金', '現金'], ['2140', '代收款項', '代收']]);
    });
    render();
    S.onChange(function (e) { if (!e || e.key === 'accounts' || e.key === '*') render(); });
  });
})();
