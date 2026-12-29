/* 台校 HCM v0.3 — 新增頁共用的渲染小工具 window.HCMPage（只給 assets/pages/*.js 使用；依賴 HCMStore） */
(function () {
  'use strict';
  var S = window.HCMStore;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function opt(v, t) { return '<option value="' + esc(v) + '">' + esc(t) + '</option>'; }
  var DOC_CLS = { '草稿': 'draft', '簽核中': 'progress', '已通過': 'approved', '已否決': 'rejected' };
  var V_CLS = { '待覆核': 'pending', '待會計覆核': 'pending', '已過帳': 'posted', '已入帳': 'posted', '已否決': 'rejected', '會計否決，需重開單': 'rejected' };
  function statusHtml(d) { return '<span class="status ' + (DOC_CLS[d.status] || 'draft') + '">' + esc(S.statusLabel(d)) + '</span>'; }
  function accStatusHtml(s) { return s ? '<span class="status ' + (V_CLS[s] || 'pending') + '">' + esc(s) + '</span>' : ''; }
  function voucherLink(id) { return '<a href="../acc/acc-review.html?voucher=' + encodeURIComponent(id) + '">' + esc(id) + '</a>'; }
  /* 單據的傳票欄：傳票連結＋會計狀態 */
  function voucherHtml(d) {
    var ids = (d && d.voucherIds) || [];
    if (!ids.length) return '<span class="note">—</span>';
    return ids.map(voucherLink).join('<br>') + (d.accStatus ? '<br>' + accStatusHtml(d.accStatus) : '');
  }
  /* 簽核關卡列（previewSteps 或 doc.steps） */
  function stepsHtml(steps) {
    return (steps || []).map(function (s) {
      var c = s.status === '通過' ? ' done' : s.status === '否決' ? ' rejected' : '';
      return '<div class="ast' + c + '">' + esc(s.role) + '<small>' + esc(s.assignee || '') + (s.status ? '・' + esc(s.status) : '') + '</small></div>';
    }).join('');
  }
  /* 簽核歷程（含重新開單之原單歷程） */
  function historyHtml(d) {
    var pre = d && d.prevHistory ? (d.prevHistory.history || []).map(function (x) { var y = Object.assign({}, x); y.step = '原單 ' + d.prevHistory.docNo + '・' + x.step; return y; }) : [];
    var h = pre.concat((d && d.history) || []);
    if (!h.length) return '<li><span class="h-meta">尚無紀錄</span></li>';
    return h.map(function (x) {
      var cls = x.action === '通過' ? 'act-pass' : x.action === '否決' ? 'act-reject' : '';
      return '<li class="' + cls + '"><b>' + esc(x.step) + '</b>：' + esc(x.action) + (x.actor ? '（' + esc(x.actor) + '）' : '') +
        ' <span class="h-meta">' + esc(/^\d{4}-\d{2}-\d{2}T/.test(String(x.time)) ? S.fmt.dateTime(x.time) : (x.time || '')) + '</span>' +
        (x.note ? '<span class="h-note">' + esc(x.note) + '</span>' : '') + '</li>';
    }).join('');
  }
  /* 目前關卡說明＋通過／否決按鈕顯示（中間關卡隱藏否決） */
  function setupApproveBox(d, ids) {
    var cs = S.currentStep(d);
    $(ids.box).hidden = !cs;
    if (cs) {
      if (ids.label && $(ids.label)) $(ids.label).textContent = '目前關卡：' + cs.role + ' ' + (cs.assignee || '') + (cs.isLast ? '（最後一關，可通過或否決）' : '（中間關卡，只可通過＋備註）');
      if (ids.reject && $(ids.reject)) $(ids.reject).hidden = !cs.isLast;
    }
    if (ids.reopen && $(ids.reopen)) $(ids.reopen).hidden = !S.canReopen(d);
  }
  function param(name) { try { return new URLSearchParams(location.search).get(name); } catch (e) { return null; } }
  function sum(list, fn) { return list.reduce(function (s, x) { return s + (Number(fn(x)) || 0); }, 0); }

  /* ===================== 第 3 切片：共用互動元件 ===================== */
  function toast(m) { if (window.hcmToast) window.hcmToast(m); }
  /* 相對於目前頁面的根路徑（index.html 為 ''，acc/ga/cmn/flows 下為 '../'） */
  var REL = (function () {
    var p = ''; try { p = decodeURIComponent(location.pathname).replace(/\\/g, '/'); } catch (e) { p = location.pathname; }
    return /\/(acc|ga|cmn|flows)\/[^\/]*$/i.test(p) ? '../' : '';
  })();
  function rel(path) { return REL + String(path || '').replace(/^\//, ''); }
  /* 單據連結：依單據類型連到來源頁 ?docNo= */
  function docUrl(d) {
    var doc = typeof d === 'string' ? S.getDoc(d) : d; if (!doc) return '#';
    var t = S.TYPES[doc.type]; return rel((t ? t.page : '') + '?docNo=' + encodeURIComponent(doc.docNo));
  }
  function docLink(docNo, text) {
    if (!docNo) return '';
    var d = S.getDoc(docNo);
    return d ? '<a href="' + esc(docUrl(d)) + '">' + esc(text || docNo) + '</a>' : esc(text || docNo);
  }
  function vLink(id) { return '<a href="' + esc(rel('acc/acc-review.html?voucher=' + encodeURIComponent(id))) + '">' + esc(id) + '</a>'; }
  /* 「已拋轉傳票」區塊：列出某來源單號之所有傳票（含狀態） */
  function voucherBadges(sourceDocNo) {
    var vs = S.listVouchers({ sourceDocNo: sourceDocNo });
    if (!vs.length) return '<span class="note">尚未拋轉</span>';
    return vs.map(function (v) { return '已拋轉傳票 ' + vLink(v.voucherId) + ' ' + accStatusHtml(v.status); }).join('<br>');
  }
  /* 13 位窗口下拉選項 */
  function contactOptions(filter, emptyText) {
    var list = S.contacts().filter(filter || function () { return true; });
    return (emptyText === false ? '' : opt('', emptyText || '請選擇')) + list.map(function (c) { return opt(c.name, c.title + ' ' + c.name); }).join('');
  }
  function accountOptions(filter, emptyText) {
    return (emptyText === false ? '' : opt('', emptyText || '請選擇')) + S.listAccounts().filter(filter || function () { return true; }).map(function (a) { return opt(a.code, a.code + ' ' + a.name); }).join('');
  }
  function bankOptions(emptyText) {
    return accountOptions(function (a) { return a.category === '銀行'; }, emptyText);
  }

  /* 單據明細＋簽核面板（通過／否決＋每關備註；中間關卡不顯示否決；否決後只能重新開單）
   * mountDocPanel(el, docNo, { extraKv(d)→html, onReopen(newDoc), onChange(res, action), hideApprove }) */
  var panelSeq = 0;
  function mountDocPanel(el, docNo, opts) {
    var root = typeof el === 'string' ? $(el) : el; if (!root) return;
    var o = opts || {};
    var d = docNo ? S.getDoc(docNo) : null;
    if (!d) { root.innerHTML = '<p class="note">請點選清單中的單據。</p>'; return; }
    var id = 'dp' + (++panelSeq);
    var f = d.fields || {};
    var cs = S.currentStep(d);
    var amt = d.currency === 'USD' ? S.fmt.usd(d.amountUsd) + ' USD' : S.fmt.vnd(d.amountVnd) + ' VND' + (d.amountUsd != null ? '（折合 ' + S.fmt.usd(d.amountUsd) + ' USD，匯率 ' + S.fmt.num(d.fxRate, 0) + '）' : '');
    var att = (d.attachments || []).length ? '<ul class="attach-list">' + d.attachments.map(function (a) {
      return '<li>📎 ' + esc(a.name) + '<span class="note">' + S.fmt.num(Math.round((a.size || 0) / 1024 * 10) / 10, 1) + ' KB・' + esc(a.type || '未知型別') + '・' + esc(S.fmt.dateTime(a.time)) + '</span></li>';
    }).join('') + '</ul>' : '<span class="note">無</span>';
    var h = '<dl class="kv">' +
      '<dt>單號</dt><dd><b>' + esc(d.docNo) + '</b>（' + esc((S.TYPES[d.type] || {}).label || d.type) + '）</dd>' +
      '<dt>狀態</dt><dd>' + statusHtml(d) + (d.accStatus ? ' ' + accStatusHtml(d.accStatus) : '') + '</dd>' +
      (d.prevDocNo ? '<dt>原單號</dt><dd>' + docLink(d.prevDocNo) + '（重新開單，原單歷程見下方）</dd>' : '') +
      (d.nextDocNo ? '<dt>重新開單</dt><dd>新單 ' + docLink(d.nextDocNo) + '</dd>' : '') +
      '<dt>申請人</dt><dd>' + esc(d.requester || '—') + '</dd><dt>單位</dt><dd>' + esc(d.dept || f.unit || '—') + '</dd>' +
      '<dt>日期</dt><dd>' + esc(S.fmt.date(d.date)) + '</dd><dt>摘要</dt><dd>' + esc(d.title || f.summary || f.reason || '') + '</dd>' +
      '<dt>金額</dt><dd>' + amt + '</dd>' + (o.extraKv ? o.extraKv(d) : '') +
      '<dt>附件</dt><dd>' + att + '</dd><dt>傳票</dt><dd>' + voucherBadges(d.docNo) + '</dd></dl>';
    if (d.steps && d.steps.length) h += '<div class="approval-steps">' + d.steps.map(function (s) {
      var c = s.status === '通過' ? ' done' : s.status === '否決' ? ' rejected' : (cs && cs.seq === s.seq ? ' now' : '');
      return '<div class="ast' + c + '">' + esc(s.role) + '<small>' + esc(s.assignee || '') + '・' + esc(s.status) + (s.note ? '・' + esc(s.note) : '') + '</small></div>';
    }).join('') + '</div>';
    if (cs && !o.hideApprove) {
      h += '<div class="approve-box"><b>目前關卡：' + esc(cs.role + ' ' + (cs.assignee || '')) + (cs.isLast ? '（最後一關，可通過或否決）' : '（中間關卡，只可通過並填寫備註）') + '</b>' +
        '<textarea id="' + id + '-note" placeholder="本關備註（每關皆可填寫；否決時必填）"></textarea><div class="btns">' +
        '<button type="button" class="btn ok" id="' + id + '-ok">通過</button>' +
        (cs.isLast ? '<button type="button" class="btn danger" id="' + id + '-no">否決</button>' : '') + '</div></div>';
    }
    if (d.status === S.STATUS.REJECTED || d.accStatus === S.ACC_REJECTED) {
      h += '<div class="banner bad" style="margin-top:10px"><b>' + esc(S.statusLabel(d)) + '</b>：原單已結案，不可編輯' + (d.nextDocNo ? '；已重新開單 ' + docLink(d.nextDocNo) : '，請「重新開單」（新單會保留原單號與各關備註歷程）') + '。</div>';
    }
    if (S.canReopen(d)) h += '<div class="btns"><button type="button" class="btn primary" id="' + id + '-reopen">重新開單</button></div>';
    h += '<h3>簽核歷程（各關通過／否決與備註）</h3><ol class="history">' + historyHtml(d) + '</ol>';
    root.innerHTML = h;
    function done(res, action) {
      if (!res.ok) { toast(res.error); return; }
      var m = action === 'reopen' ? '已重新開單：' + res.doc.docNo + '（原單號 ' + d.docNo + '）' : '已' + action + '：' + d.docNo;
      if (res.voucher) m += '；已拋轉傳票 ' + res.voucher.voucherId + '（待會計覆核）';
      if (res.warning) m += '；' + res.warning;
      toast(m);
      if (action === 'reopen' && o.onReopen) o.onReopen(res.doc);
      if (o.onChange) o.onChange(res, action);
    }
    var ok = $(id + '-ok'), no = $(id + '-no'), ro = $(id + '-reopen');
    if (ok) ok.addEventListener('click', function () { done(S.approve(d.docNo, $(id + '-note').value.trim()), '通過'); });
    if (no) no.addEventListener('click', function () {
      var n = $(id + '-note').value.trim();
      if (!n) { toast('否決請填寫備註。'); $(id + '-note').focus(); return; }
      done(S.reject(d.docNo, n), '否決');
    });
    if (ro) ro.addEventListener('click', function () { done(S.reopen(d.docNo), 'reopen'); });
  }

  /* 單據清單表：cols=[{label, html(d), cls}]；點列回呼 onSelect(docNo) */
  function docTable(el, docs, cols, selectedNo, onSelect) {
    var root = typeof el === 'string' ? $(el) : el; if (!root) return;
    root.innerHTML = '<table class="mock data"><thead><tr>' + cols.map(function (c) { return '<th' + (c.cls ? ' class="' + c.cls + '"' : '') + '>' + esc(c.label) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (docs.length ? docs.map(function (d) {
        return '<tr class="clickable' + (d.docNo === selectedNo ? ' selected' : '') + '" data-doc="' + esc(d.docNo) + '">' + cols.map(function (c) { return '<td' + (c.cls ? ' class="' + c.cls + '"' : '') + '>' + c.html(d) + '</td>'; }).join('') + '</tr>';
      }).join('') : '<tr><td colspan="' + cols.length + '" class="note">無資料</td></tr>') + '</tbody></table>';
    if (!root._bound) {
      root._bound = true;
      root.addEventListener('click', function (e) {
        var tr = e.target.closest('tr[data-doc]'); if (!tr || e.target.closest('a,button,input,select')) return;
        if (root._onSelect) root._onSelect(tr.getAttribute('data-doc'));
      });
    }
    root._onSelect = onSelect;
  }

  /* Excel 匯入面板：o = { file, preview, confirm, out（預覽容器 id）, schema 或 validate(rows, headers)→result, columns, onConfirm(validRows)→{ok,count,error} } */
  function mountImport(o) {
    var last = null;
    var pv = $(o.preview), cf = $(o.confirm), out = $(o.out);
    function clean(b) { if (!b) return; b.removeAttribute('data-proto'); b.textContent = b.textContent.replace(/（待接）/g, ''); }
    clean(pv); clean(cf);
    if (cf) cf.disabled = true;
    if (pv) pv.addEventListener('click', function () {
      var fi = $(o.file); var file = fi && fi.files && fi.files[0];
      if (!file) { toast('請先選擇 .xlsx 或 .csv 檔案。'); return; }
      window.HCMExcel.importFile(file).then(function (res) {
        last = o.validate ? o.validate(res.rows, res.headers) : window.HCMExcel.validate(res.rows, o.schema, res.headers);
        window.HCMExcel.renderPreview(out, last, o.columns);
        if (cf) cf.disabled = !last.canImport;
      }).catch(function (e) { out.innerHTML = '<p class="import-msg bad">' + esc(e.message) + '</p>'; if (cf) cf.disabled = true; });
    });
    if (cf) cf.addEventListener('click', function () {
      if (!last || !last.canImport) { toast('沒有可匯入的資料。'); return; }
      var r = o.onConfirm(last.validRows);
      if (r && r.ok === false) { toast(r.error || '匯入失敗'); return; }
      toast('已匯入 ' + ((r && r.count) != null ? r.count : last.validRows.length) + ' 列' + (last.counts.error ? '；略過錯誤 ' + last.counts.error + ' 列' : ''));
      out.innerHTML = '<p class="import-msg ok">已寫入 ' + ((r && r.count) != null ? r.count : last.validRows.length) + ' 列。</p>';
      last = null; cf.disabled = true; var fi = $(o.file); if (fi) fi.value = '';
    });
  }
  /* 按鈕接上：移除 data-proto 與「（待接）」字樣後綁定事件 */
  function wire(idOrEl, fn) {
    var b = typeof idOrEl === 'string' ? $(idOrEl) : idOrEl; if (!b) return null;
    b.removeAttribute('data-proto');
    if (/（待接）/.test(b.textContent)) b.textContent = b.textContent.replace(/（待接）/g, '');
    if (fn) b.addEventListener('click', fn);
    return b;
  }
  function stamp() { var d = new Date(); return S.fmt.date(d).replace(/-/g, '') + '-' + ('0' + d.getHours()).slice(-2) + ('0' + d.getMinutes()).slice(-2); }

  function printLink(no,label='列印黏存單／請購單') {
    return '<a class="btn sm" href="ga-pr-print.html?docNo='+encodeURIComponent(no)+'">'+label+'</a>';
  }
  function paperChain(pr) {
    const no = pr.docNo, f = pr.fields, q = encodeURIComponent(no);
    const adv = S.related(no,'ADVANCE'), isAdv = f.payMethod === 'ADVANCE';
    const type = isAdv ? 'ADVANCE_CLEAR' : 'PR_SETTLE';
    const st = f.fullInvoice ? pr : S.related(no,type) || S.listDocs({type}).reverse().find(x=>x.fields.prDocNo===no);
    const segment = (label,doc,url,state) => '<a href="'+url+'">'+label+' · '+esc(doc ? S.statusLabel(doc) : state)+'</a>';
    const chain = [segment('請購',pr,'ga-pr-apply.html?docNo='+q)];
    if (isAdv) chain.push(segment('預支',adv,'ga-advance.html?'+(adv?'docNo='+encodeURIComponent(adv.docNo):'pr='+q),'待申請'));
    if (!f.fullInvoice) chain.push(segment('驗收',null,'ga-po-accept.html?pr='+q,f.acceptance?.acceptedAt || st?.fields.acceptedAt || '待登錄'));
    chain.push(segment(f.fullInvoice?'全額發票同送':'黏存單／核銷',st,st ? docUrl(st) : isAdv && adv ? 'ga-advance.html?clear='+encodeURIComponent(adv.docNo) : 'ga-po-accept.html?pr='+q,'待送出'));
    chain.push(st?.voucherIds.length ? '會計傳票 '+voucherBadges(st.docNo) : '<a href="../acc/acc-review.html">會計傳票 · 待拋轉</a>');
    return '<div class="banner info">'+chain.join(' → ')+'</div>'+printLink(no);
  }
  window.HCMPage = {
    printLink, paperChain,
    $: $, esc: esc, opt: opt, statusHtml: statusHtml, accStatusHtml: accStatusHtml, voucherLink: voucherLink, voucherHtml: voucherHtml,
    stepsHtml: stepsHtml, historyHtml: historyHtml, setupApproveBox: setupApproveBox, param: param, sum: sum,
    toast: toast, rel: rel, docUrl: docUrl, docLink: docLink, vLink: vLink, voucherBadges: voucherBadges,
    contactOptions: contactOptions, accountOptions: accountOptions, bankOptions: bankOptions,
    mountDocPanel: mountDocPanel, docTable: docTable, mountImport: mountImport, wire: wire, stamp: stamp
  };
})();
