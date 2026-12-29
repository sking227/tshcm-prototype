/* 台校 HCM v0.3 — 簽核共用畫面（規則 1、AC-01、AC-02）
 * cmn/cmn-todo.html（body data-ap="todo"）：待辦清單＋簽核、已否決單重新開單
 * cmn/cmn-flow.html（data-ap="flow"）：簽核流程設定（全部單據）＋簽核畫面示範
 * acc/acc-sys-flow.html（data-ap="accflow"）：會計相關簽核流程＋停在會計主任關卡的單據
 * 簽核動作只有「通過」「否決」；每關備註；中間關卡不顯示否決；最後一關可否決；否決即結案、重新開單關聯原單號。 */
(function () {
  'use strict';
  var S = window.HCMStore, P = window.HCMPage; if (!S || !P) return;
  var F = S.fmt, $ = P.$, esc = P.esc, opt = P.opt;
  var MODE = document.body.getAttribute('data-ap') || 'todo';
  var ACC_KEYS = ['PR', 'PR_SIGNED', 'SIGNED_PAYMENT', 'PR_SETTLE', 'ADVANCE', 'ADVANCE_CLEAR', 'PETTY_REPLENISH', 'AGENCY_PAY', 'BUDGET_TRANSFER'];
  var FLOW_LABEL = { SIGNED_PAYMENT:'已簽呈付款', PETTY_ADVANCE:'零用金預支單', ADVANCE_CLEAR:'獨立預支沖銷', PR_SIGNED: '請購（已有簽呈）' };
  var selected = P.param('docNo');
  var edit = {}; /* 流程編輯暫存 */

  function roles() {
    var seen = {}; return S.contacts().map(function (c) { return c.title; }).concat(['董事長','驗收','單位主管']).filter(function (t) { if (seen[t]) return false; seen[t] = 1; return true; });
  }
  function flowLabel(k) { return FLOW_LABEL[k] || (S.TYPES[k] && S.TYPES[k].label) || k; }
  function amountText(d) { return d.currency === 'USD' ? F.usd(d.amountUsd) + ' USD' : F.vnd(d.amountVnd) + ' VND'; }
  function typeLabel(d) { return (S.TYPES[d.type] || {}).label || d.type; }

  /* ---------- 單據清單＋簽核面板 ---------- */
  var COLS = [
    { label: '單號', html: function (d) { return '<a href="' + esc(P.docUrl(d)) + '">' + esc(d.docNo) + '</a>'; } },
    { label: '類型', html: function (d) { return esc(typeLabel(d)); } },
    { label: '申請人', html: function (d) { return esc(d.requester || '—'); } },
    { label: '摘要', html: function (d) { return esc(d.title || (d.fields && (d.fields.summary || d.fields.reason)) || ''); } },
    { label: '金額', cls: 'num', html: function (d) { return amountText(d); } },
    { label: '目前關卡', html: function (d) { var s = S.currentStep(d); return s ? esc(s.role + ' ' + (s.assignee || '')) : '—'; } },
    { label: '可執行動作', html: function (d) { var s = S.currentStep(d); return s ? (s.isLast ? '通過／否決（最後一關）' : '通過＋備註（中間關卡）') : esc(S.statusLabel(d)); } }
  ];
  var CLOSED_COLS = [COLS[0], COLS[1], COLS[2], COLS[3], COLS[4],
    { label: '狀態', html: function (d) { return P.statusHtml(d) + (d.accStatus ? ' ' + P.accStatusHtml(d.accStatus) : ''); } },
    { label: '重新開單', html: function (d) { return d.nextDocNo ? '新單 ' + P.docLink(d.nextDocNo) : (S.canReopen(d) ? '可重新開單' : '—'); } }];

  function todoList() {
    var role = $('ap-role') ? $('ap-role').value : '';
    if (MODE === 'accflow') role = '會計主任';
    return S.listTodo(role || undefined).sort(function (a, b) { return a.updatedAt < b.updatedAt ? 1 : -1; });
  }
  function closedList() {
    return S.listDocs().filter(function (d) { return d.status === S.STATUS.REJECTED || d.accStatus === S.ACC_REJECTED; }).sort(function (a, b) { return a.updatedAt < b.updatedAt ? 1 : -1; });
  }
  function renderDocs() {
    if (!$('ap-todo')) return;
    var t = todoList();
    $('ap-todo-count').textContent = '（' + t.length + ' 筆）';
    P.docTable('ap-todo', t, COLS, selected, select);
    if ($('ap-closed')) P.docTable('ap-closed', closedList(), CLOSED_COLS, selected, select);
    renderPanel();
  }
  function select(no) { selected = no; renderDocs(); var c = $('ap-panel-card'); if (c) c.scrollIntoView({ behavior: 'smooth' }); }
  function renderPanel() {
    var card = $('ap-panel-card'); if (!card) return;
    var d = selected ? S.getDoc(selected) : null;
    card.hidden = !d;
    if (!d) return;
    $('ap-panel-no').textContent = d.docNo + '（' + typeLabel(d) + '）';
    P.mountDocPanel('ap-panel', d.docNo, {
      onReopen: function (nd) { selected = nd.docNo; },
      onChange: function () { renderDocs(); }
    });
    if (d.status === S.STATUS.DRAFT) {
      $('ap-panel').insertAdjacentHTML('beforeend', '<p class="note">此單為草稿（重新開單產生之新單），請至 <a href="' + esc(P.docUrl(d)) + '">' + esc(typeLabel(d)) + '頁面</a> 修改內容後送出；原單號 ' + esc(d.prevDocNo || '') + ' 已保留關聯。</p>');
    }
  }

  /* ---------- 流程設定 ---------- */
  function flowKeys() {
    var all = Object.keys(S.getFlows());
    return MODE === 'accflow' ? ACC_KEYS.filter(function (k) { return all.indexOf(k) >= 0; }) : all;
  }
  function renderFlows() {
    var el = $('ap-flows'); if (!el) return;
    var flows = S.getFlows();
    var rs = roles();
    el.innerHTML = '<table class="mock data"><thead><tr><th>單據</th><th>簽核關卡（依序）</th><th>新增關卡</th><th>說明</th><th></th></tr></thead><tbody>' + flowKeys().map(function (k) {
      var steps = edit[k] ? edit[k] : flows[k].steps;
      var dirty = !!edit[k];
      var chips = steps.length ? steps.map(function (r, i) {
        var last = i === steps.length - 1;
        return '<span class="tag' + (last ? ' ok' : '') + '" style="margin:2px">' + (i + 1) + '. ' + esc(S.personLabel(r)) + (last ? '（最後一關：通過／否決）' : '（通過＋備註）') +
          ' <button type="button" class="btn sm" data-k="' + k + '" data-op="up" data-i="' + i + '" title="上移"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button type="button" class="btn sm" data-k="' + k + '" data-op="down" data-i="' + i + '" title="下移"' + (last ? ' disabled' : '') + '>↓</button>' +
          '<button type="button" class="btn sm danger" data-k="' + k + '" data-op="del" data-i="' + i + '" title="移除">✕</button></span>';
      }).join(' → ') : '<span class="note">無關卡（送出即通過）</span>';
      if (k === 'PETTY_EXPENSE' || k === 'PETTY_ADVANCE') chips += '<div class="note">金額 > 15,000,000 VND 時系統自動於最後加「校長」為最後一關；≤ 15,000,000 VND 最後一關為總務主任（規則 4.2）。</div>';
      return '<tr><td><b>' + esc(flowLabel(k)) + '</b><br><span class="note">' + esc(k) + '</span></td><td>' + chips + '</td>' +
        '<td><select class="input" id="ap-add-' + k + '" style="max-width:160px">' + opt('', '選擇職稱') + rs.map(function (r) { return opt(r, S.personLabel(r)); }).join('') + '</select> <button type="button" class="btn sm" data-k="' + k + '" data-op="add">加入</button></td>' +
        '<td class="note">' + esc(flows[k].note || '') + '</td><td>' + (dirty ? '<button type="button" class="btn sm primary" data-k="' + k + '" data-op="save">儲存</button> <button type="button" class="btn sm" data-k="' + k + '" data-op="cancel">取消</button>' : '') + '</td></tr>';
    }).join('') + '</tbody></table>';
  }
  function onFlowClick(e) {
    var b = e.target.closest('button[data-op]'); if (!b) return;
    var k = b.getAttribute('data-k'), op = b.getAttribute('data-op'), i = Number(b.getAttribute('data-i'));
    var flows = S.getFlows();
    var steps = edit[k] ? edit[k].slice() : flows[k].steps.slice();
    if (op === 'add') { var r = $('ap-add-' + k).value; if (!r) { P.toast('請先選擇職稱'); return; } if (steps.indexOf(r) >= 0) { P.toast('該職稱已在流程中'); return; } steps.push(r); }
    else if (op === 'del') steps.splice(i, 1);
    else if (op === 'up' && i > 0) { var t = steps[i - 1]; steps[i - 1] = steps[i]; steps[i] = t; }
    else if (op === 'down' && i < steps.length - 1) { var t2 = steps[i + 1]; steps[i + 1] = steps[i]; steps[i] = t2; }
    else if (op === 'cancel') { delete edit[k]; renderFlows(); return; }
    else if (op === 'save') { var res = S.setFlow(k, steps); delete edit[k]; P.toast(res.ok ? '已儲存「' + flowLabel(k) + '」簽核流程（新送出的單據適用）' : res.error); renderFlows(); return; }
    edit[k] = steps; renderFlows();
  }

  function renderAll() { renderFlows(); renderDocs(); }

  document.addEventListener('DOMContentLoaded', function () {
    if ($('ap-role')) {
      $('ap-role').innerHTML = opt('', '全部關卡') + roles().map(function (r) { return opt(r, S.personLabel(r)); }).join('');
      $('ap-role').addEventListener('change', renderDocs);
    }
    if ($('ap-flows')) $('ap-flows').addEventListener('click', onFlowClick);
    renderAll();
    S.onChange(function (evt) { if (!evt || evt.key === '*' || evt.key === 'docs' || evt.key === 'approvals' || evt.key === 'vouchers') renderAll(); });
  });
})();
