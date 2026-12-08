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
