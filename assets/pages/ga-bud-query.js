/* 台校 HCM v0.3 — ga/ga-bud-query.html、ga/ga-bud-manage.html 預算查詢與經費支用管理（規格 3.3、4.1、4.8）
 * 剩餘數＝核定預算＋流用增減−已占預算−已核銷。經費支用管理頁另顯示科目相關單據與預算異動紀錄。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;
  var MANAGE = false, selAcct = null;

  function rows() {
    var u = $('bq-unit').value, q = $('bq-q').value.trim().toLowerCase();
    return S.listBudgets().filter(function (r) {
      if (u && r.unit !== u) return false;
      if (q && (r.account + ' ' + r.name).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function fillUnits() {
    var b = S.getBudgets(), el = $('bq-unit'), v = el.value;
    var units = b.units.slice(); b.rows.forEach(function (r) { if (r.unit && units.indexOf(r.unit) < 0) units.push(r.unit); });
    el.innerHTML = opt('', '全部') + units.map(function (x) { return opt(x, x); }).join('');
    el.value = v;
  }
  function renderTable() {
    var b = S.getBudgets(), list = rows();
    function tot(k) { return F.usd(S.round(P.sum(list, function (r) { return r[k]; }), 2)); }
    $('bq-table').innerHTML = '<table class="mock data"><thead><tr><th>科目</th><th>名稱</th><th>業務單位</th><th class="num">預算數</th><th class="num">流用增減</th><th class="num">已占</th><th class="num">已核銷</th><th class="num">剩餘數</th><th class="num">執行率</th><th>用途說明</th></tr></thead><tbody>' +
      (list.length ? list.map(function (r) {
        var used = r.approved + r.transfer ? S.round((r.occupied + r.consumed) / (r.approved + r.transfer) * 100, 1) : 0;
        return '<tr' + (MANAGE ? ' class="clickable' + (r.account === selAcct ? ' selected' : '') + '" data-acct="' + esc(r.account) + '"' : '') + '><td>' + esc(r.account) + '</td><td>' + esc(r.name) + '</td><td>' + esc(r.unit) + '</td>' +
          '<td class="num">' + F.usd(r.approved) + '</td><td class="num">' + (r.transfer > 0 ? '+' : '') + F.usd(r.transfer) + '</td><td class="num">' + F.usd(r.occupied) + '</td><td class="num">' + F.usd(r.consumed) + '</td>' +
          '<td class="num' + (r.remaining < 0 ? ' cell-error' : '') + '"><b>' + F.usd(r.remaining) + '</b></td><td class="num">' + F.num(used, 1) + '%</td><td class="note">' + esc(r.purpose || '—') + '</td></tr>';
      }).join('') : '<tr><td colspan="10" class="note">無符合條件的科目</td></tr>') +
      '</tbody><tfoot><tr><td colspan="3">合計（' + list.length + ' 科目）</td><td class="num">' + tot('approved') + '</td><td class="num">' + tot('transfer') + '</td><td class="num">' + tot('occupied') + '</td><td class="num">' + tot('consumed') + '</td><td class="num">' + tot('remaining') + '</td><td colspan="2"></td></tr></tfoot></table>';
    $('bq-note').textContent = b.year + ' 年度，單位 ' + b.currency + '。' + (b.openNote || '') + ' ' + (b.grandTotalNote || '') + ' ' + (b.fxBudget ? b.fxBudget.note : '');
  }
  function renderDocs() {
    if (!MANAGE) return;
    if (!selAcct) return;
    var b = S.getBudget(selAcct); $('bm-acct').textContent = selAcct + ' ' + (b ? b.name : '');
    var holds = S.getBudgets().holds || {};
    var docs = S.listDocs().filter(function (d) { var f = d.fields || {}; return f.budgetAccount === selAcct || f.fromAccount === selAcct || f.toAccount === selAcct; });
    $('bm-docs').innerHTML = '<table class="mock data"><thead><tr><th>單號</th><th>類型</th><th>日期</th><th>申請人</th><th>摘要</th><th class="num">USD</th><th>占用中</th><th>狀態</th><th>傳票</th></tr></thead><tbody>' +
      (docs.length ? docs.map(function (d) {
        return '<tr><td>' + P.docLink(d.docNo) + '</td><td>' + esc(S.TYPES[d.type].label) + '</td><td>' + esc(F.date(d.date)) + '</td><td>' + esc(d.requester || '') + '</td><td>' + esc(d.title || '') + '</td><td class="num">' + F.usd(d.amountUsd) + '</td>' +
          '<td>' + (holds[d.docNo] ? F.usd(holds[d.docNo].usd) : '—') + '</td><td>' + P.statusHtml(d) + '</td><td>' + P.voucherHtml(d) + '</td></tr>';
      }).join('') : '<tr><td colspan="9" class="note">此科目尚無請購／核銷／流用單據。</td></tr>') + '</tbody></table>';
  }
  function renderLog() {
    if (!MANAGE) return;
    var log = (S.getBudgets().log || []).slice().reverse();
    $('bm-log').innerHTML = '<table class="mock data"><thead><tr><th>時間</th><th>動作</th><th>科目</th><th class="num">金額（USD）</th><th>單號</th></tr></thead><tbody>' +
      (log.length ? log.map(function (l) {
        return '<tr><td>' + esc(F.dateTime(l.time)) + '</td><td>' + esc(l.action) + '</td><td>' + esc(l.account + ' ' + S.accountName(l.account)) + '</td><td class="num">' + F.usd(l.usd) + '</td><td>' + P.docLink(l.docNo) + '</td></tr>';
      }).join('') : '<tr><td colspan="5" class="note">尚無異動（示範資料之已占、已核銷初始為 0，校方未提供預算控管表，OPEN）。</td></tr>') + '</tbody></table>';
  }
  function exportX() {
    var list = rows();
    window.HCMExcel.exportXlsx('科目預算執行_' + P.stamp(), '預算執行', ['科目', '名稱', '業務單位', '預算數', '流用增減', '已占', '已核銷', '剩餘數', '用途說明'],
      list.map(function (r) { return [r.account, r.name, r.unit, r.approved, r.transfer, r.occupied, r.consumed, r.remaining, r.purpose || '']; }));
    P.toast('已匯出 ' + list.length + ' 列');
  }
  function renderAll() { fillUnits(); renderTable(); renderDocs(); renderLog(); }

  document.addEventListener('DOMContentLoaded', function () {
    MANAGE = !!$('bm-log');
    renderAll();
    $('bq-unit').addEventListener('change', renderTable);
    $('bq-q').addEventListener('input', renderTable);
    $('bq-export').addEventListener('click', exportX);
    if (MANAGE) $('bq-table').addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-acct]'); if (!tr) return;
      selAcct = tr.getAttribute('data-acct'); renderTable(); renderDocs();
    });
    var a = P.param('account'); if (a && MANAGE) { selAcct = a; renderTable(); renderDocs(); }
    S.onChange(renderAll);
  });
})();
