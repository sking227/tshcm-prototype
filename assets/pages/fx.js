/* 台校 HCM v0.3 — 匯率共用頁面腳本（規則 4、規格 4.7、AC-07）
 * 用於 acc/acc-4-3-3.html、cmn/cmn-currency.html、acc/acc-fx.html（body data-fx="eval" 時加上期末評價試算）。
 * 多家銀行可選、日期篩選、「更新當日匯率」模擬（不連外部 API）、實際交易匯率輸入；USD ＝ ROUND(VND ÷ 匯率, 2)。
 * 各銀行掛牌買入／賣出：校方未提供（OPEN），一律留空並標示「待校方提供」。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;
  var PENDING = '待校方提供';

  function banks() { return S.getFx().banks; }
  function bankOpts(all) {
    return (all ? opt('', '全部銀行') + opt('__none', '不指定（校方記帳／預算／評價匯率）') : opt('', '不指定銀行')) +
      banks().map(function (b) { return opt(b.name, b.name + (b.alias ? '（' + b.alias + '）' : '') + '・' + b.account); }).join('');
  }
  function rows() {
    var b = $('fx-bank').value, d = $('fx-date').value.trim();
    return S.getFx().rates.filter(function (r) {
      if (b === '__none' && r.bank) return false;
      if (b && b !== '__none' && r.bank !== b) return false;
      if (d && String(r.date).indexOf(d) !== 0 && String(d).indexOf(String(r.date)) !== 0) return false;
      return true;
    }).sort(function (a, b2) { return String(a.date) < String(b2.date) ? 1 : -1; });
  }
  function cell(v, digits) { return v == null || v === '' ? '<span class="open-note">' + PENDING + '</span>' : F.num(v, digits); }
  function rateCell(v, pair) { return v == null || v === '' ? '' : F.num(v, pair === 'TWD/USD' ? 2 : 0); }
  function renderTable() {
    var list = rows();
    $('fx-table').innerHTML = '<table class="mock data"><thead><tr><th>日期／期間</th><th>銀行</th><th>幣別對</th><th class="num">掛牌買入</th><th class="num">掛牌賣出</th><th class="num">記帳匯率</th><th class="num">實際交易匯率</th><th>性質</th><th>來源</th><th>備註</th></tr></thead><tbody>' +
      (list.length ? list.map(function (r) {
        return '<tr><td>' + esc(r.date) + (r.period && r.period !== r.date ? '<br><span class="note">' + esc(r.period) + '</span>' : '') + '</td><td>' + esc(r.bank || '—') + '</td><td>' + esc(r.pair) + '</td>' +
          '<td class="num">' + cell(r.buy, 0) + '</td><td class="num">' + cell(r.sell, 0) + '</td><td class="num">' + rateCell(r.book, r.pair) + '</td><td class="num">' + rateCell(r.actual, r.pair) + '</td>' +
          '<td>' + esc(r.kind) + '</td><td>' + esc(r.source) + '</td><td class="note">' + esc(r.note || '') + '</td></tr>';
      }).join('') : '<tr><td colspan="10" class="note">此銀行／日期無匯率資料。可按「更新當日匯率」（雛型模擬）或人工新增。</td></tr>') + '</tbody></table>';
    $('fx-count').textContent = '（' + list.length + ' 筆）';
  }

  /* 換算 */
  function convert() {
    var vnd = F.parseNum($('cv-vnd').value);
    var mode = document.querySelector('input[name="cv-mode"]:checked').value;
    var bank = $('cv-bank').value, date = $('cv-date').value;
    $('cv-actual').disabled = mode !== 'actual';
    var r = mode === 'actual' ? { rate: Number($('cv-actual').value), source: '實際交易匯率' } : S.resolveRate({ bank: bank || undefined, date: date || undefined });
    var out = $('cv-out');
    if (mode === 'actual' && !(r.rate > 0)) { out.innerHTML = '<span class="form-error">請輸入實際交易匯率（VND／USD，須大於 0）。</span>'; return; }
    if (isNaN(vnd)) { out.innerHTML = '<span class="note">請輸入越幣金額。</span>'; return; }
    var usd = S.toUsd(vnd, r.rate);
    var book = S.resolveRate({ bank: bank || undefined, date: date || undefined });
    var h = '<p style="font-size:15px"><b>USD ＝ ROUND(' + F.vnd(vnd) + ' ÷ ' + F.num(r.rate, 0) + ', 2) ＝ <span id="cv-usd">' + F.usd(usd) + '</span> USD</b></p>' +
      '<p class="note">使用匯率：' + esc(r.source) + ' ' + F.num(r.rate, 0) + (mode === 'bank' && r.source === '預設記帳匯率' ? '（所選銀行／日期無記帳匯率，改用預設記帳匯率 26,500）' : '') + '</p>';
    if (mode === 'actual' && book.rate && book.rate !== r.rate) {
      var bookUsd = S.toUsd(vnd, book.rate);
      h += '<p class="note">帳上匯率（' + esc(book.source) + ' ' + F.num(book.rate, 0) + '）折合 ' + F.usd(bookUsd) + ' USD；與實際交易匯率差額 ' + F.usd(S.round(usd - bookUsd, 2)) + ' USD 擬列入 4175 匯兌損益（INFERRED；計算方向與時點 OPEN，待會計確認）。</p>';
    }
    out.innerHTML = h;
  }

  /* 期末評價試算（acc-fx）：餘額由使用者輸入，不預載虛構餘額 */
  function evalCalc() {
    if (!$('ev-vnd')) return;
    var evals = S.getFx().rates.filter(function (r) { return r.kind === '期末評價匯率'; });
    var ev = evals.length ? evals[evals.length - 1] : null;
    if (!$('ev-rate').value && ev) $('ev-rate').value = ev.book;
    var vnd = F.parseNum($('ev-vnd').value), book = Number($('ev-book').value), rate = Number($('ev-rate').value);
    var out = $('ev-out');
    if (isNaN(vnd) || !(book > 0) || !(rate > 0)) { out.innerHTML = '<span class="note">輸入越幣外幣科目餘額、帳上匯率與期末評價匯率後試算。</span>'; return; }
    var a = S.toUsd(vnd, book), b = S.toUsd(vnd, rate), diff = S.round(b - a, 2);
    out.innerHTML = '<table class="mock data"><tbody><tr><td>帳上折合 USD ＝ ROUND(' + F.vnd(vnd) + ' ÷ ' + F.num(book, 0) + ', 2)</td><td class="num">' + F.usd(a) + '</td></tr>' +
      '<tr><td>期末評價 USD ＝ ROUND(' + F.vnd(vnd) + ' ÷ ' + F.num(rate, 0) + ', 2)</td><td class="num">' + F.usd(b) + '</td></tr>' +
      '<tr><td><b>匯兌差額（4175 匯兌損益）</b></td><td class="num"><b>' + F.usd(diff) + '</b></td></tr></tbody></table>' +
      '<p class="note">' + (diff >= 0 ? '評價後 USD 增加：擬借 外幣資產科目／貸 4175' : '評價後 USD 減少：擬借 4175／貸 外幣資產科目') + '（分錄方向 INFERRED，待會計確認；本試算不產生傳票）。</p>';
  }

  function fillSelects() {
    var keep = { b: $('fx-bank').value, c: $('cv-bank').value, a: $('fa-bank').value };
    $('fx-bank').innerHTML = bankOpts(true); $('fx-bank').value = keep.b;
    $('cv-bank').innerHTML = bankOpts(false); $('cv-bank').value = keep.c;
    $('fa-bank').innerHTML = bankOpts(false); $('fa-bank').value = keep.a;
  }
  function renderAll() { fillSelects(); renderTable(); convert(); evalCalc(); }

  document.addEventListener('DOMContentLoaded', function () {
    fillSelects();
    $('fx-upd-date').value = S.today(); $('cv-date').value = S.today(); $('fa-date').value = S.today();
    $('fx-bank').addEventListener('change', renderTable);
    $('fx-date').addEventListener('input', renderTable);
    $('fx-clear').addEventListener('click', function () { $('fx-bank').value = ''; $('fx-date').value = ''; renderTable(); });
    $('fx-update').addEventListener('click', function () {
      var d = $('fx-upd-date').value || S.today();
      var r = S.simulateDailyUpdate(d);
      P.toast(r.added ? '已模擬更新 ' + d + ' 匯率 ' + r.added + ' 家銀行（掛牌買入／賣出待校方提供；記帳匯率沿用最近一筆）' : d + ' 各銀行匯率已存在，未新增');
      $('fx-date').value = d; renderTable();
    });
    $('fa-save').addEventListener('click', function () {
      var kind = $('fa-kind').value, val = Number($('fa-rate').value);
      if (!$('fa-date').value) { P.toast('請輸入日期'); return; }
      if (!(val > 0)) { P.toast('匯率須大於 0'); return; }
      var row = { date: $('fa-date').value, bank: $('fa-bank').value || null, pair: $('fa-pair').value, kind: kind, source: '人工', note: $('fa-note').value.trim() };
      if (kind === '實際交易匯率') row.actual = val; else row.book = val;
      var r = S.addFxRate(row);
      if (r.ok) { P.toast('已新增匯率'); $('fa-rate').value = ''; $('fa-note').value = ''; }
    });
    $('fx-export').addEventListener('click', function () {
      window.HCMExcel.exportXlsx('匯率表_' + P.stamp(), '匯率', ['日期', '期間', '銀行', '幣別對', '掛牌買入', '掛牌賣出', '記帳匯率', '實際交易匯率', '性質', '來源', '備註'],
        rows().map(function (r) { return [r.date, r.period, r.bank || '', r.pair, r.buy == null ? PENDING : r.buy, r.sell == null ? PENDING : r.sell, r.book == null ? '' : r.book, r.actual == null ? '' : r.actual, r.kind, r.source, r.note || '']; }));
    });
    ['cv-vnd', 'cv-actual', 'cv-bank', 'cv-date'].forEach(function (id) { $(id).addEventListener('input', convert); $(id).addEventListener('change', convert); });
    Array.prototype.forEach.call(document.querySelectorAll('input[name="cv-mode"]'), function (r) { r.addEventListener('change', convert); });
    ['ev-vnd', 'ev-book', 'ev-rate'].forEach(function (id) { if ($(id)) $(id).addEventListener('input', evalCalc); });
    renderAll();
    S.onChange(function (e) { if (!e || e.key === 'fx' || e.key === '*') renderAll(); });
  });
})();
