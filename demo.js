/* Demo controls: a small corner menu, Esc Esc back to the journey selector,
   and a guard for screens that are not part of the demo yet. */
(function () {
  'use strict';
  var PAGES = window.DEMO_PAGES || [];
  var KEYS = /^(sc_|scp_)/;

  function journey() {
    try { return JSON.parse(localStorage.getItem('demo_journey') || 'null'); } catch (e) { return null; }
  }
  function clearDemoData() {
    try {
      var keep = {};
      ['demo_journey'].forEach(function (k) { keep[k] = localStorage.getItem(k); });
      for (var i = localStorage.length - 1; i >= 0; i--) {
        var k = localStorage.key(i);
        if (KEYS.test(k)) localStorage.removeItem(k);
      }
      Object.keys(keep).forEach(function (k) { if (keep[k] != null) localStorage.setItem(k, keep[k]); });
      sessionStorage.clear();
    } catch (e) {}
  }
  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'dm-t';
    t.setAttribute('role', 'status');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2200);
  }
  window.demoRestart = function () {
    var j = journey();
    clearDemoData();
    try { if (j && /^Partner-/.test(j.start)) { localStorage.setItem('scp_type', j.type || 'associate'); localStorage.setItem('scp_geo', j.geo || 'india'); } } catch (e) {}
    location.href = (j && j.start) || 'index.html';
  };

  /* Links to screens that aren't in the demo */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var h = a.getAttribute('href') || '';
    var m = /([^\/?#]+\.dc\.html)(?:[?#].*)?$/.exec(h);
    if (m && !/^https?:/i.test(h) && PAGES.indexOf(m[1]) < 0) {
      e.preventDefault();
      e.stopPropagation();
      toast('This screen isn\u2019t part of the demo yet.');
    }
  }, true);

  /* Esc Esc: back to the journey selector */
  var lastEsc = 0;
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var now = Date.now();
    if (now - lastEsc < 450) { location.href = 'index.html'; return; }
    lastEsc = now;
  });

  function menu() {
    var w = document.createElement('div');
    w.className = 'dm';
    w.innerHTML =
      '<div class="dm-m" id="dm-m" role="menu">' +
      '<a role="menuitem" href="index.html">Change journey<span class="dm-k">Esc Esc</span></a>' +
      '<button type="button" role="menuitem" id="dm-r">Restart journey</button>' +
      '</div>' +
      '<button type="button" class="dm-b" aria-haspopup="true" aria-expanded="false" aria-controls="dm-m">Demo</button>';
    document.body.appendChild(w);
    var b = w.querySelector('.dm-b');
    b.addEventListener('click', function () {
      var o = w.classList.toggle('open');
      b.setAttribute('aria-expanded', o ? 'true' : 'false');
    });
    w.querySelector('#dm-r').addEventListener('click', window.demoRestart);
    document.addEventListener('click', function (e) {
      if (!w.contains(e.target)) { w.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', menu); else menu();
})();
