/* 台校 HCM v0.3 — acc/acc-tuition-defer.html 學費預收與按月週數認列（規格 2.3、4.5、5.3 #7）
 * 預收明細、週數設定（修改後即時重算）、按月認列表與合計核對；
 * 第 3 切片：「產生學費認列」→ 7b 傳票（S.generateTuitionRecognition）、「產生全部」、匯出 Excel。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;
  var DEMO_NOTE = '示範週數，待校方校曆確認';

  function renderReceipts(t) {
    $('tu-receipts-title').textContent = t.term + ' 學期，單位 ' + t.currency;
    $('tu-basis-note').textContent = t.basisNote || '';
    $('tu-receipts-note').textContent = (t.receiptsNote || '') + ' 學生姓名原表已遮罩，不轉錄。';
    var cols = ['tuition', 'tuitionSubsidy', 'insuranceSubsidy', 'tuitionNet', 'material', 'parentFee', 'groupInsurance', 'totalDue'];
    var body = t.receipts.map(function (r) {
      var acct = S.tuitionRevenueAccount(r.klass);
      return '<tr><td>' + esc(r.no) + '</td><td>' + esc(r.klass) + '</td>' + cols.map(function (k) { return '<td class="num">' + (r[k] == null ? '' : (k === t.basis ? '<b>' + F.vnd(r[k]) + '</b>' : F.vnd(r[k]))) + '</td>'; }).join('') +
        '<td>' + esc(F.date(r.paidDate)) + '</td><td>' + esc(r.remark || '') + '</td><td>' + esc(acct + ' ' + S.accountName(acct)) + '</td><td>' + (r.voucherId ? P.voucherLink(r.voucherId) + '<br>' + P.accStatusHtml(r.accStatus) : '<span class="note">未拋轉預收傳票</span>') + '</td></tr>';
    }).join('');
    $('tu-receipts').innerHTML = '<table class="mock data"><thead><tr><th>編號</th><th>班級</th><th class="num">學雜費</th><th class="num">扣學費補助</th><th class="num">扣保險補助</th><th class="num">應繳學雜費合計<br>（分攤基礎）</th><th class="num">教材</th><th class="num">家長會費</th><th class="num">團保</th><th class="num">應繳總金額</th><th>繳費日期</th><th>備註</th><th>認列收入科目（部別）</th><th>預收傳票</th></tr></thead><tbody>' + body +
      '</tbody><tfoot><tr><td colspan="2">合計（' + t.receipts.length + ' 筆）</td>' + cols.map(function (k) { return '<td class="num">' + F.vnd(P.sum(t.receipts, function (r) { return r[k]; })) + '</td>'; }).join('') + '<td colspan="4"></td></tr></tfoot></table>';
  }

  function renderWeeks(t) {
    var w = t.weeks;
    $('tu-weeks-flag').textContent = w.demo ? DEMO_NOTE : '';
    $('tu-weeks-flag').hidden = !w.demo;
    $('tu-weeks-confirmed').checked = !w.demo;
    $('tu-demo-banner').innerHTML = w.demo ? '<div class="banner warn"><b>週數為示範值</b>：' + esc(w.note || DEMO_NOTE) + '。校方未提供校曆與各月上課週數（OPEN），下列認列金額僅供驗證計算邏輯。</div>' : '';
    var total = P.sum(w.months, function (m) { return m.weeks; });
    $('tu-weeks').innerHTML = '<table class="mock data"><thead><tr><th>學期</th><th>月份</th><th>當月上課週數</th><th></th></tr></thead><tbody>' +
      w.months.map(function (m) {
        return '<tr><td>' + esc(w.term) + '</td><td>' + esc(F.rocMonth(m.month)) + '（' + esc(m.month) + '）</td><td><input class="input tu-wk" type="number" min="0" step="1" style="max-width:90px" data-month="' + esc(m.month) + '" value="' + esc(m.weeks) + '"></td>' +
          '<td><button type="button" class="btn sm danger tu-del" data-month="' + esc(m.month) + '">刪除</button></td></tr>';
      }).join('') + '</tbody><tfoot><tr><td colspan="2">學期總上課週數</td><td>' + total + '</td><td></td></tr></tfoot></table>';
  }

  function renderSchedule() {
    var sch = S.tuitionSchedule();
    var focus = P.param('month');
    if (focus && !renderSchedule._scrolled) { renderSchedule._scrolled = true; setTimeout(function () { var el = document.querySelector('#tu-schedule tr.selected'); if (el) el.scrollIntoView({ block: 'center' }); }, 50); }
    var acc = 0;
    var body = sch.rows.map(function (r) {
      acc += r.amount;
      return '<tr' + (r.month === focus ? ' class="selected"' : '') + '><td>' + esc(sch.term) + '</td><td>' + esc(F.rocMonth(r.month)) + '</td><td class="num">' + r.weeks + '</td><td class="num"><b>' + F.vnd(r.amount) + '</b></td><td class="num">' + F.vnd(acc) + '</td><td class="num">' + F.vnd(sch.total - acc) + '</td>' +
        '<td>' + (r.voucherId ? P.voucherLink(r.voucherId) + '<br>' + P.accStatusHtml(r.accStatus) : '<span class="note">未產生</span>') + '</td>' +
        '<td>' + (r.voucherId || !r.amount ? '' : '<button type="button" class="btn sm primary tu-gen" data-month="' + esc(r.month) + '">產生學費認列（7b）</button>') + '</td></tr>';
    }).join('');
    $('tu-schedule').innerHTML = '<table class="mock data"><thead><tr><th>學期</th><th>月份</th><th class="num">上課週數</th><th class="num">認列金額(VND)</th><th class="num">累計認列</th><th class="num">未認列餘額</th><th>傳票</th><th></th></tr></thead><tbody>' +
      (body || '<tr><td colspan="8" class="note">尚未設定週數</td></tr>') + '</tbody><tfoot><tr><td colspan="2">合計</td><td class="num">' + sch.totalWeeks + '</td><td class="num">' + F.vnd(sch.sum) + '</td><td colspan="4"></td></tr></tfoot></table>';
    var ok = sch.sum === sch.total;
    $('tu-check').innerHTML = (ok ? '<span class="tag ok">一致</span>' : '<span class="tag bad">不一致</span>') + ' 各月認列合計 ' + F.vnd(sch.sum) + ' VND ' + (ok ? '＝' : '≠') + ' 學期預收總額（應繳學雜費合計）' + F.vnd(sch.total) + ' VND。' +
      (sch.totalWeeks ? '' : ' 學期總上課週數為 0，無法認列。') + ' 尾差併入最後一個上課月。';
  }

  var typingWeeks = false;
  function render() {
    var t = S.getTuition();
    var term = $('tu-term'); term.innerHTML = opt(t.term, t.term); term.value = t.term;
    renderReceipts(t); if (typingWeeks) { var tf = document.querySelector('#tu-weeks tfoot td:nth-child(2)'); if (tf) tf.textContent = P.sum(t.weeks.months, function (m) { return m.weeks; }); } else renderWeeks(t); renderSchedule();
  }

  document.addEventListener('DOMContentLoaded', function () {
    render();
    /* 週數設定（即時重算） */
    /* 輸入時即時重算（不重繪週數表以保留游標） */
    $('tu-weeks').addEventListener('input', function (e) {
      var inp = e.target.closest('.tu-wk'); if (!inp) return;
      var v = parseInt(inp.value, 10); inp.classList.toggle('invalid', !(v >= 0)); if (!(v >= 0)) return;
      typingWeeks = true; try { S.setWeeks(inp.getAttribute('data-month'), v); } finally { typingWeeks = false; }
    });
    $('tu-weeks').addEventListener('change', function (e) {
      var inp = e.target.closest('.tu-wk'); if (!inp) return;
      var v = parseInt(inp.value, 10);
      if (!(v >= 0)) { inp.classList.add('invalid'); if (window.hcmToast) window.hcmToast('上課週數須為 0 以上的整數'); return; }
      S.setWeeks(inp.getAttribute('data-month'), v);
    });
    $('tu-weeks').addEventListener('click', function (e) {
      var b = e.target.closest('.tu-del'); if (!b) return;
      var m = b.getAttribute('data-month');
      if (window.confirm('確定刪除 ' + m + ' 的週數設定？')) S.removeWeekMonth(m);
    });
    $('tu-add').addEventListener('click', function () {
      var m = $('tu-add-month').value, w = parseInt($('tu-add-weeks').value, 10);
      if (!/^\d{4}-\d{2}$/.test(m)) { if (window.hcmToast) window.hcmToast('請選擇月份'); return; }
      if (!(w >= 0)) { if (window.hcmToast) window.hcmToast('上課週數須為 0 以上的整數'); return; }
      S.setWeeks(m, w); $('tu-add-month').value = ''; $('tu-add-weeks').value = '';
    });
    $('tu-weeks-confirmed').addEventListener('change', function () { S.setWeeksConfirmed(this.checked); });
    /* 產生學費認列（7b）：借 2131 預收款／貸 411101～411104 */
    function gen(month) {
      var r = S.generateTuitionRecognition(month);
      if (!r.ok) { P.toast(r.error); return false; }
      P.toast('已產生 ' + month + ' 學費認列傳票 ' + r.voucher.voucherId + '（待會計覆核）');
      return true;
    }
    $('tu-schedule').addEventListener('click', function (e) {
      var b = e.target.closest('.tu-gen'); if (!b) return;
      gen(b.getAttribute('data-month'));
    });
    P.wire('tu-gen-all', function () {
      var rows = S.tuitionSchedule().rows.filter(function (r) { return r.amount && !r.voucherId; });
      if (!rows.length) { P.toast('沒有待產生的月份。'); return; }
      var n = 0; rows.forEach(function (r) { var x = S.generateTuitionRecognition(r.month); if (x.ok) n++; });
      P.toast('已產生 ' + n + ' 張學費認列傳票（待會計覆核）');
    });
    P.wire('tu-export', function () {
      var sch = S.tuitionSchedule();
      var rows = sch.rows.map(function (r) { return [sch.term, r.month, r.weeks, r.amount, r.voucherId || '', r.accStatus || '']; });
      rows.push(['合計', '', sch.totalWeeks, sch.sum, '', '']);
      window.HCMExcel.exportXlsx('學費按月認列_' + sch.term + '_' + P.stamp(), '按月認列', ['學期', '月份', '上課週數', '認列金額', '傳票編號', '傳票狀態'], rows);
    });
    S.onChange(render);
  });
})();
