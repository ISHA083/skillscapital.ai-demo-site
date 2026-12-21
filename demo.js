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


  /* Load the screens this one leads to ahead of time, so clicks open instantly */
  var fetched = {};
  function prefetch(url) {
    if (!url || fetched[url]) return;
    fetched[url] = 1;
    var l = document.createElement('link');
    l.rel = 'prefetch';
    l.href = url;
    document.head.appendChild(l);
  }
  function pageOf(a) {
    var h = a.getAttribute && a.getAttribute('href');
    var m = h && /^([^\/?#:]+\.dc\.html)/.exec(h);
    return m && PAGES.indexOf(m[1]) >= 0 ? m[1] : null;
  }
  ['pointerover', 'focusin', 'touchstart'].forEach(function (t) {
    document.addEventListener(t, function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (a) prefetch(pageOf(a));
    }, { passive: true, capture: true });
  });
  function warm() {
    var list = (window.DEMO_NEXT || []).slice();
    Array.prototype.forEach.call(document.querySelectorAll('a[href]'), function (a) {
      var p = pageOf(a);
      if (p && list.indexOf(p) < 0) list.unshift(p);
    });
    var i = 0;
    (function next() {
      if (i >= list.length || i >= 30) return;
      prefetch(list[i++]);
      setTimeout(next, 120);
    })();
  }
  var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 400); };
  window.addEventListener('load', function () { idle(warm); });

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
