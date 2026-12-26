/* 台校 HCM 網頁雛型 v0.3 — Excel 匯入／匯出 window.HCMExcel（規格 4.8）
 * 依賴本機 assets/vendor/xlsx.full.min.js（SheetJS 社群版），不使用 CDN。
 * 匯入流程：importFile(file) → validate(rows, schema) → 頁面顯示 renderPreview() 與錯誤清單 → 使用者確認後由頁面寫入 HCMStore。
 */
(function () {
  'use strict';

  function X() {
    if (!window.XLSX) throw new Error('未載入 SheetJS（assets/vendor/xlsx.full.min.js）。');
    return window.XLSX;
  }
  function parseNum(v) {
    if (window.HCMStore) return window.HCMStore.fmt.parseNum(v);
    if (typeof v === 'number') return v;
    var s = String(v == null ? '' : v).replace(/[,\s，]/g, '');
    return s !== '' && /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
  }
  function norm(h) { return String(h == null ? '' : h).replace(/\s+/g, '').replace(/（/g, '(').replace(/）/g, ')'); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- 匯出 ----------
   * headers：['科目', '名稱'] 或 [{key:'account', label:'科目'}]
   * rows：二維陣列，或物件陣列（物件依 headers 的 key（或 label）取值） */
  function exportXlsx(filename, sheetName, headers, rows) {
    var XL = X();
    var hs = (headers || []).map(function (h) { return typeof h === 'string' ? { key: h, label: h } : { key: h.key != null ? h.key : h.label, label: h.label != null ? h.label : h.key }; });
    var aoa = [hs.map(function (h) { return h.label; })];
    (rows || []).forEach(function (r) {
      if (Array.isArray(r)) aoa.push(r.map(function (v) { return v == null ? '' : v; }));
      else aoa.push(hs.map(function (h) { var v = r[h.key]; return v == null ? '' : v; }));
    });
    var ws = XL.utils.aoa_to_sheet(aoa);
    ws['!cols'] = hs.map(function (h, i) {
      var w = aoa.reduce(function (m, row) { var s = String(row[i] == null ? '' : row[i]); var len = 0; for (var k = 0; k < s.length; k++) len += s.charCodeAt(k) > 255 ? 2 : 1; return Math.max(m, len); }, 6);
      return { wch: Math.min(60, w + 2) };
    });
    var wb = XL.utils.book_new();
    XL.utils.book_append_sheet(wb, ws, String(sheetName || 'Sheet1').replace(/[\\\/\?\*\[\]:]/g, '_').slice(0, 31));
    var fn = String(filename || 'export');
    if (!/\.xlsx$/i.test(fn)) fn += '.xlsx';
    XL.writeFile(wb, fn);
    return { ok: true, filename: fn, rows: aoa.length - 1 };
  }

  /* ---------- 匯入 ----------
   * 回傳 Promise<{ sheetName, headers, rows（物件，鍵為表頭文字）, aoa }>；支援 .xlsx／.xls／.csv。
   * CSV 以 UTF-8 文字讀取並保留原字串（避免科目代碼被轉成數字）。 */
  function importFile(file, opts) {
    var o = opts || {};
    return new Promise(function (resolve, reject) {
      if (!file) { reject(new Error('未選擇檔案。')); return; }
      var name = String(file.name || '').toLowerCase();
      var isCsv = /\.csv$/.test(name) || file.type === 'text/csv';
      if (!isCsv && !/\.(xlsx|xls)$/.test(name)) { reject(new Error('只支援 .xlsx 或 .csv 檔案。')); return; }
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error('讀取檔案失敗。')); };
      fr.onload = function () {
        try {
          var XL = X();
          var wb = isCsv ? XL.read(String(fr.result).replace(/^﻿/, ''), { type: 'string', raw: true }) : XL.read(new Uint8Array(fr.result), { type: 'array' });
          var sn = o.sheetName && wb.SheetNames.indexOf(o.sheetName) >= 0 ? o.sheetName : wb.SheetNames[0];
          var aoa = XL.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: !isCsv ? true : false, defval: '', blankrows: false });
          var hr = o.headerRow || 0;
          var headers = (aoa[hr] || []).map(function (h) { return String(h).trim(); });
          var rows = aoa.slice(hr + 1).filter(function (r) { return r.some(function (v) { return String(v).trim() !== ''; }); }).map(function (r) {
            var obj = {}; headers.forEach(function (h, i) { if (h) obj[h] = typeof r[i] === 'string' ? r[i].trim() : r[i]; }); return obj;
          });
          resolve({ sheetName: sn, headers: headers, rows: rows, aoa: aoa, filename: file.name });
        } catch (e) { reject(e); }
      };
      if (isCsv) fr.readAsText(file, 'utf-8'); else fr.readAsArrayBuffer(file);
    });
  }

  /* ---------- 匯入檢核 ----------
   * schema = {
   *   required: ['科目編號', '科目名稱'],       必要欄位（缺少 → 列出欄名且整檔不匯入）
   *   accountField: '借方代號',                 科目編號欄（不在科目表 → 該列標紅並略過）
   *   amountFields: ['支出金額(VND)'],          金額欄（非數字或負數 → 該列標紅，不寫入）
   *   allowBlankAmount: true,                   金額欄空白視為 0（零用金的撥款／支出擇一填）
   *   requireOneAmount: true,                   金額欄至少一欄有值
   *   lookup: { from: '借方代號', to: '借方科目' }  以科目表帶出名稱（同原表 VLOOKUP）
   *   accounts: [...]                           科目表（預設取 HCMStore.listAccounts()）
   * }
   * 回傳 { ok, canImport, missingColumns, message, preview:[{rowNo, data, errors, status}], errors:[{rowNo, field, message}], validRows, counts } */
  function validate(rows, schema, headers) {
    var s = schema || {};
    var hdrs = headers || (rows && rows[0] ? Object.keys(rows[0]) : []);
    var hmap = {}; hdrs.forEach(function (h) { hmap[norm(h)] = h; });
    var missing = (s.required || []).filter(function (h) { return !(norm(h) in hmap); });
    if (missing.length) {
      return { ok: false, canImport: false, missingColumns: missing, message: '缺少必要欄位：' + missing.join('、') + '，本檔未匯入。', preview: [], errors: missing.map(function (m) { return { rowNo: 0, field: m, message: '缺少必要欄位「' + m + '」' }; }), validRows: [], counts: { total: (rows || []).length, ok: 0, error: 0 } };
    }
    var list = s.accounts || (window.HCMStore ? window.HCMStore.listAccounts() : []);
    var amap = {}; list.forEach(function (a) { amap[String(a.code)] = a; });
    function col(name) { return hmap[norm(name)] || name; }
    var preview = [], errors = [], valid = [];
    (rows || []).forEach(function (r, idx) {
      var data = {}; Object.keys(r).forEach(function (k) { data[k] = r[k]; });
      var rowNo = idx + 2; /* 第 1 列為表頭 */
      var errs = [];
      (s.required || []).forEach(function (h) {
        if ((s.amountFields || []).indexOf(h) >= 0) return;
        if (h === (s.lookup && s.lookup.to)) return;
        if (String(data[col(h)] == null ? '' : data[col(h)]).trim() === '') errs.push({ field: h, message: '「' + h + '」不可空白' });
      });
      if (s.accountField) {
        var code = String(data[col(s.accountField)] == null ? '' : data[col(s.accountField)]).trim();
        data[col(s.accountField)] = code;
        if (!amap[code]) errs.push({ field: s.accountField, message: '科目編號 ' + (code || '（空白）') + ' 不在科目表，已略過', skip: true });
        else if (s.lookup && s.lookup.to) data[col(s.lookup.to)] = amap[code].name;
      }
      var anyAmount = false;
      (s.amountFields || []).forEach(function (h) {
        var v = data[col(h)];
        var blank = v == null || String(v).trim() === '';
        if (blank && s.allowBlankAmount) { data[col(h)] = 0; return; }
        var n = parseNum(v);
        if (blank || isNaN(n)) errs.push({ field: h, message: '「' + h + '」須為數字' });
        else if (n < 0) errs.push({ field: h, message: '「' + h + '」不可為負數' });
        else { data[col(h)] = n; if (n > 0) anyAmount = true; }
      });
      if (s.requireOneAmount && (s.amountFields || []).length && !anyAmount && !errs.some(function (e) { return (s.amountFields || []).indexOf(e.field) >= 0; })) {
        errs.push({ field: s.amountFields.join('／'), message: '金額欄至少須填一欄' });
      }
      var status = errs.length ? 'error' : 'ok';
      preview.push({ rowNo: rowNo, data: data, errors: errs, status: status });
      errs.forEach(function (e) { errors.push({ rowNo: rowNo, field: e.field, message: e.message }); });
      if (!errs.length) valid.push(data);
    });
    var nErr = preview.filter(function (p) { return p.status === 'error'; }).length;
    return {
      ok: nErr === 0, canImport: valid.length > 0, missingColumns: [], preview: preview, errors: errors, validRows: valid,
      counts: { total: preview.length, ok: valid.length, error: nErr },
      message: '共 ' + preview.length + ' 列：可匯入 ' + valid.length + ' 列，錯誤 ' + nErr + ' 列（錯誤列標紅且不寫入）。'
    };
  }

  /* 零用金：以科目表由借方代號帶出借方科目（同原表 VLOOKUP） */
  function lookupAccountName(code) {
    if (!window.HCMStore) return '';
    return window.HCMStore.accountName(String(code == null ? '' : code).trim());
  }
  function fillPettyDebitNames(rows) {
    return (rows || []).map(function (r) {
      var x = {}; Object.keys(r).forEach(function (k) { x[k] = r[k]; });
      var nm = lookupAccountName(x['借方代號']); if (nm) x['借方科目'] = nm;
      return x;
    });
  }

  /* 規格 4.8 的匯入欄位預設 */
  var SCHEMAS = {
    accounts: { required: ['科目編號', '科目名稱'], newAccounts: true },
    budgets: { required: ['科目', '名稱', '115 年度預算數', '業務單位'], accountField: '科目', amountFields: ['115 年度預算數'] },
    petty: {
      required: ['支出日期', '編碼', '承辦單位', '部門代號', '借方代號', '借方科目', '摘要', '撥款金額(VND)', '支出金額(VND)'],
      accountField: '借方代號', amountFields: ['撥款金額(VND)', '支出金額(VND)'], allowBlankAmount: true, requireOneAmount: true,
      lookup: { from: '借方代號', to: '借方科目' }
    },
    cashIncome: { required: ['日期', '收據流水帳', '編碼', '姓名', '事由', '金額（VND）'], amountFields: ['金額（VND）'] }
  };
  /* 科目表匯入時科目本身為新資料：檢核編號格式（數字）而非是否已在科目表 */
  function validateAccounts(rows, headers) {
    var r = validate(rows, { required: SCHEMAS.accounts.required, accounts: [] }, headers);
    if (!r.missingColumns.length) {
      r.preview.forEach(function (p) {
        var code = String(p.data['科目編號'] == null ? '' : p.data['科目編號']).trim();
        p.data['科目編號'] = code;
        if (code && !/^\d+$/.test(code)) { p.errors.push({ field: '科目編號', message: '科目編號須為數字' }); }
        p.status = p.errors.length ? 'error' : 'ok';
      });
      r.errors = []; r.preview.forEach(function (p) { p.errors.forEach(function (e) { r.errors.push({ rowNo: p.rowNo, field: e.field, message: e.message }); }); });
      r.validRows = r.preview.filter(function (p) { return p.status === 'ok'; }).map(function (p) { return p.data; });
      var nErr = r.preview.length - r.validRows.length;
      r.ok = nErr === 0; r.canImport = r.validRows.length > 0; r.counts = { total: r.preview.length, ok: r.validRows.length, error: nErr };
      r.message = '共 ' + r.preview.length + ' 列：可匯入 ' + r.validRows.length + ' 列，錯誤 ' + nErr + ' 列（錯誤列標紅且不寫入）。';
    }
    return r;
  }

  /* 預覽表：錯誤列加 class="row-error"（標紅），附錯誤清單 */
  function renderPreview(container, result, columns) {
    var el = typeof container === 'string' ? document.querySelector(container) : container;
    if (!el) return;
    var cols = columns || (result.preview[0] ? Object.keys(result.preview[0].data) : []);
    var h = '<div class="import-preview">';
    h += '<p class="' + (result.ok ? 'import-msg ok' : 'import-msg bad') + '">' + esc(result.message) + '</p>';
    if (result.preview.length) {
      h += '<div class="table-wrap"><table class="mock data"><thead><tr><th>列</th>' + cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '<th>檢核</th></tr></thead><tbody>';
      result.preview.forEach(function (p) {
        h += '<tr class="' + (p.status === 'error' ? 'row-error' : '') + '"><td>' + p.rowNo + '</td>' + cols.map(function (c) { var v = p.data[c]; return '<td>' + esc(typeof v === 'number' ? v.toLocaleString('en-US') : v) + '</td>'; }).join('') +
          '<td>' + (p.errors.length ? esc(p.errors.map(function (e) { return e.message; }).join('；')) : 'OK') + '</td></tr>';
      });
      h += '</tbody></table></div>';
    }
    if (result.errors.length) {
      h += '<ul class="error-list">' + result.errors.map(function (e) { return '<li>' + (e.rowNo ? '第 ' + e.rowNo + ' 列：' : '') + esc(e.message) + '</li>'; }).join('') + '</ul>';
    }
    h += '</div>';
    el.innerHTML = h;
  }

  window.HCMExcel = {
    exportXlsx: exportXlsx,
    importFile: importFile,
    validate: validate,
    validateAccounts: validateAccounts,
    renderPreview: renderPreview,
    lookupAccountName: lookupAccountName,
    fillPettyDebitNames: fillPettyDebitNames,
    parseNum: parseNum,
    SCHEMAS: SCHEMAS
  };
})();
