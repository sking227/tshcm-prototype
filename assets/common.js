/* 共用互動：雛型提示、側欄收合、目前選單展開 */
(function () {
  function toast(msg) {
    var t = document.getElementById('hcm-toast');
    if (!t) { t = document.createElement('div'); t.id = 'hcm-toast'; t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg || '雛型／無功能：此按鈕僅示意操作位置';
    t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('show'); }, 1800);
  }
  window.hcmToast = toast;
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-proto]') : null;
    if (b) { e.preventDefault(); toast('雛型／無功能：「' + (b.getAttribute('data-proto') || b.textContent.trim()) + '」僅示意'); }
    var m = e.target.closest ? e.target.closest('.menu-toggle') : null;
    if (m) { document.body.classList.toggle('side-collapsed'); try { localStorage.setItem('hcm-side', document.body.classList.contains('side-collapsed') ? '1' : '0'); } catch (x) {} }
  });
  /* v0.3：「重設為示範資料」共用處理（[data-hcm-reset]）。不在 app/、sa/ 作用；需已載入 HCMStore。 */
  var v03Path = '';
  try { v03Path = decodeURIComponent(location.pathname || '').replace(/\\/g, '/'); } catch (x) { v03Path = location.pathname || ''; }
  if (!/\/(app|sa)\//i.test(v03Path)) {
    document.addEventListener('click', function (e) {
      var r = e.target.closest ? e.target.closest('[data-hcm-reset]') : null;
      if (!r || !window.HCMStore) return;
      e.preventDefault();
      var msg = r.getAttribute('data-hcm-reset') || '確定要重設為示範資料？所有在雛型中新增或異動的資料將清除，並重新載入校方示範資料（語系設定保留）。';
      if (!window.confirm(msg)) return;
      window.HCMStore.reset();
      toast('已重設為示範資料');
      setTimeout(function () { location.reload(); }, 600);
    });
  }
  document.addEventListener('DOMContentLoaded', function () {
    try { if (localStorage.getItem('hcm-side') === '1') document.body.classList.add('side-collapsed'); } catch (x) {}
    var cur = document.querySelector('.sidebar a.current');
    if (cur) {
      var p = cur.parentElement;
      while (p && !p.classList.contains('sidebar')) { if (p.tagName === 'DETAILS') p.open = true; p = p.parentElement; }
      try { cur.scrollIntoView({ block: 'center' }); window.scrollTo(0, 0); } catch (x) {}
    }
  });
})();
