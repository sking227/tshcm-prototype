/* 台校 HCM v0.3 — cmn/cmn-lang.html 語系設定（規則 6、邊界 B3、AC-10）
 * 「繁中 / EN」選項呼叫 HCMI18N.setLang，與頂部切換鈕同步（hcm:langchange 事件、跨分頁 storage 事件）；設定存 localStorage（hcm.v03.lang）。 */
(function () {
  'use strict';
  function sync() {
    if (!window.HCMI18N) return;
    var l = window.HCMI18N.getLang();
    var rs = document.querySelectorAll('input[name="lang-pick"]');
    for (var i = 0; i < rs.length; i++) rs[i].checked = rs[i].value === l;
    var cur = document.getElementById('lang-current');
    if (cur) cur.textContent = l === 'en' ? 'English（EN）' : '繁體中文（繁中）';
  }
  document.addEventListener('DOMContentLoaded', function () {
    var rs = document.querySelectorAll('input[name="lang-pick"]');
    for (var i = 0; i < rs.length; i++) rs[i].addEventListener('change', function (e) { if (e.target.checked && window.HCMI18N) window.HCMI18N.setLang(e.target.value); sync(); });
    sync();
  });
  document.addEventListener('hcm:langchange', sync);
  window.addEventListener('storage', function (e) { if (e.key === 'hcm.v03.lang') setTimeout(sync, 0); });
})();
