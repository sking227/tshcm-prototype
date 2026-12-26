/* 台校 HCM v0.3 — ga/ga-fee-tuition.html 學費預收登錄入口（規格 2.3、3.6、5.3 #7a）
 * 資料：應收明細表.xlsx「工作表1」5 筆（S.getTuition().receipts）。確認收款 → S.confirmTuitionReceipt → 預收傳票待會計覆核。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;
  var COLS = [['tuition', '學雜費'], ['tuitionSubsidy', '扣學費補助'], ['insuranceSubsidy', '扣保險補助'], ['tuitionNet', '應繳學雜費合計'], ['material', '教材'], ['parentFee', '家長會費'], ['groupInsurance', '團保'], ['totalDue', '應繳總金額']];

  function canConfirm(r) { return !r.voucherId || r.accStatus === S.ACC_REJECTED; }
  function render() {
    var t = S.getTuition(), focus = P.param('no');
    var bank = $('ft-bank');
    if (!bank.options.length) { bank.innerHTML = P.bankOptions(false); bank.value = '112101'; }
    $('ft-title').textContent = t.term + ' 學期，單位 ' + t.currency + '；來源：應收明細表.xlsx「工作表1」';
    $('ft-note').textContent = (t.receiptsNote || '') + ' 學生姓名原表已遮罩，不轉錄。';
    $('ft-table').innerHTML = '<table class="mock data"><thead><tr><th>編號</th><th>班級</th>' + COLS.map(function (c) { return '<th class="num">' + esc(c[1]) + '</th>'; }).join('') + '<th>繳費日期</th><th>備註</th><th>認列部別</th><th>已拋轉傳票</th><th></th></tr></thead><tbody>' +
      t.receipts.map(function (r) {
        var acct = S.tuitionRevenueAccount(r.klass);
        return '<tr data-no="' + esc(r.no) + '"' + (r.no === focus ? ' class="selected"' : '') + '><td>' + esc(r.no) + '</td><td>' + esc(r.klass) + '</td>' + COLS.map(function (c) { return '<td class="num">' + (r[c[0]] == null ? '' : (c[0] === t.basis ? '<b>' + F.vnd(r[c[0]]) + '</b>' : F.vnd(r[c[0]]))) + '</td>'; }).join('') +
          '<td>' + esc(F.date(r.paidDate)) + '</td><td>' + esc(r.remark || '') + '</td><td>' + esc(acct + ' ' + S.accountName(acct)) + '</td>' +
          '<td>' + (r.voucherId ? '已拋轉傳票 ' + P.vLink(r.voucherId) + '<br>' + P.accStatusHtml(r.accStatus) : '<span class="note">未拋轉</span>') + '</td>' +
          '<td>' + (canConfirm(r) ? '<button type="button" class="btn sm primary ft-confirm" data-no="' + esc(r.no) + '">確認收款並拋轉（7a）</button>' : '') + '</td></tr>';
      }).join('') + '</tbody><tfoot><tr><td colspan="2">合計（' + t.receipts.length + ' 筆）</td>' + COLS.map(function (c) { return '<td class="num">' + F.vnd(P.sum(t.receipts, function (r) { return r[c[0]]; })) + '</td>'; }).join('') + '<td colspan="5"></td></tr></tfoot></table>';
    var reg = t.registrationSample;
    $('ft-reg-title').textContent = reg.term + '，VND';
    $('ft-reg').innerHTML = '<table class="mock data"><thead><tr><th>項目</th><th class="num">金額(VND)</th></tr></thead><tbody>' + reg.items.map(function (i) { return '<tr><td>' + esc(i.item) + '</td><td class="num">' + F.vnd(i.amountVnd) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td>總計</td><td class="num">' + F.vnd(reg.totalVnd) + '</td></tr></tfoot></table>';
  }
  function confirmOne(no) {
    var rate = Number($('ft-rate').value);
    return S.confirmTuitionReceipt(no, { bankAccount: $('ft-bank').value || '112101', actualRate: rate > 0 ? rate : null });
  }
  document.addEventListener('DOMContentLoaded', function () {
    render();
    $('ft-table').addEventListener('click', function (e) {
      var b = e.target.closest('.ft-confirm'); if (!b) return;
      var r = confirmOne(b.getAttribute('data-no'));
      P.toast(r.ok ? '已確認收款，拋轉預收傳票 ' + r.voucher.voucherId + '（待會計覆核）' : r.error);
    });
    $('ft-confirm-all').addEventListener('click', function () {
      var list = S.getTuition().receipts.filter(canConfirm);
      if (!list.length) { P.toast('全部學費收款均已拋轉。'); return; }
      var n = 0, err = ''; list.forEach(function (r) { var x = confirmOne(r.no); if (x.ok) n++; else err = x.error; });
      P.toast('已確認 ' + n + ' 筆收款並拋轉預收傳票' + (err ? '；' + err : ''));
    });
    $('ft-export').addEventListener('click', function () {
      var t = S.getTuition();
      window.HCMExcel.exportXlsx('學費應收明細_' + t.term + '_' + P.stamp(), '學費應收', ['編號', '班級'].concat(COLS.map(function (c) { return c[1]; })).concat(['繳費日期', '備註', '認列科目', '傳票編號', '傳票狀態']),
        t.receipts.map(function (r) { return [r.no, r.klass].concat(COLS.map(function (c) { return r[c[0]]; })).concat([r.paidDate, r.remark || '', S.tuitionRevenueAccount(r.klass), r.voucherId || '', r.accStatus || '']); }));
    });
    S.onChange(render);
  });
})();
