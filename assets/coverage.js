/* 需求覆蓋頁：統計、篩選、搜尋（資料來自 data.js 的 window.HCM_DATA） */
(function () {
  var D = window.HCM_DATA, R = D.reqs;
  var MODS = ['APP', '學務後台', '會計', '總務', '共用', '人事考勤-Mayo'];
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function stats() {
    var h = '', inT = 0, inC = 0;
    MODS.forEach(function (m) {
      var rs = R.filter(function (r) { return r.module === m; });
      var cov = rs.filter(function (r) { return r.status === '已涵蓋'; }).length;
      var mayo = m === '人事考勤-Mayo';
      if (!mayo) { inT += rs.length; inC += cov; }
      var pct = rs.length ? Math.round(cov * 1000 / rs.length) / 10 : 0;
      h += '<div class="stat" data-mod="' + esc(m) + '"><span>' + esc(m) + '</span><b>' + (mayo ? rs.length + ' 項' : pct + '%') + '</b><span>' +
        (mayo ? '採用 Mayo，不在本雛型' : cov + ' / ' + rs.length + ' 項已涵蓋') + '</span>' +
        (mayo ? '' : '<div class="bar"><i style="width:' + pct + '%"></i></div>') + '</div>';
    });
    document.getElementById('stats').innerHTML = h;
    var tot = inT ? Math.round(inC * 1000 / inT) / 10 : 0;
    document.getElementById('total').innerHTML = '雛型範圍（APP＋學務後台＋會計＋總務＋共用）覆蓋率 <b id="cov-total">' + tot + '%</b>（' + inC + ' / ' + inT +
      '）｜需求表原始 ' + R.filter(function (r) { return r.cat === '需求表原始'; }).length + ' 項＋補充（自編）' + R.filter(function (r) { return r.cat === '補充（自編）'; }).length + ' 項＋新增 ' + R.filter(function (r) { return r.cat === '新增'; }).length + ' 項（新增項備註見各列）';
  }
  function render() {
    var m = document.getElementById('f-mod').value, s = document.getElementById('f-st').value,
      o = document.getElementById('f-orig').value, q = document.getElementById('f-q').value.trim().toLowerCase();
    var rows = R.filter(function (r) {
      if (m && r.module !== m) return false;
      if (s && r.status !== s) return false;
      if (o && r.cat !== o) return false;
      if (q && (r.id + ' ' + r.title + ' ' + r.menu + ' ' + r.source + ' ' + (r.note || '') + ' ' + r.cat).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var h = rows.map(function (r) {
      var cls = r.status === '已涵蓋' ? 'st-ok' : (r.status.indexOf('Mayo') >= 0 ? 'st-out' : 'st-miss');
      var links = r.pages.length ? r.pages.map(function (p) { return '<a class="tag" href="' + esc(p.href) + '">' + esc(p.title) + '</a>'; }).join('') : '—';
      return '<tr id="' + esc(r.key) + '"><td><b>' + esc(r.id) + '</b></td><td>' + esc(r.title) + ' <span class="tag' + (r.cat === '新增' ? ' warn' : '') + '">' + esc(r.cat) + '</span><div class="note">' + esc(r.source) + '</div>' + (r.note ? '<div class="note rnote">備註：' + esc(r.note) + '</div>' : '') + '</td><td>' + esc(r.module) +
        '</td><td class="note">' + esc(r.menu) + '</td><td>' + links + '</td><td class="' + cls + '">' + esc(r.status) + '</td></tr>';
    }).join('');
    document.getElementById('rows').innerHTML = h || '<tr><td colspan="6">無符合資料</td></tr>';
    document.getElementById('count').textContent = '顯示 ' + rows.length + ' / ' + R.length + ' 項';
    if (location.hash) {
      var el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (el) { el.classList.add('hl'); el.scrollIntoView({ block: 'center' }); }
    }
  }
  document.addEventListener('DOMContentLoaded', function () {
    stats(); render();
    ['f-mod', 'f-st', 'f-orig'].forEach(function (id) { document.getElementById(id).addEventListener('change', render); });
    document.getElementById('f-q').addEventListener('input', render);
    document.getElementById('stats').addEventListener('click', function (e) {
      var c = e.target.closest('.stat'); if (!c) return;
      document.getElementById('f-mod').value = c.getAttribute('data-mod'); render();
    });
    window.HCM_COVERAGE = function () {
      var inR = R.filter(function (r) { return r.module !== '人事考勤-Mayo'; });
      return { inScope: inR.length, covered: inR.filter(function (r) { return r.status === '已涵蓋'; }).length };
    };
  });
})();
