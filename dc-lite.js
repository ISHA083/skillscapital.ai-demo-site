/* dc-lite: a small standalone renderer for SkillsCapital design screens (.dc.html).
   Renders the <x-dc> template with the screen's Component class, and patches the
   page in place on every state change so typing, focus and scroll are kept. */
(function () {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';
  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;

  function lookup(ctx, expr) {
    expr = expr.trim();
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (expr === 'null') return null;
    if (expr === 'undefined') return undefined;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
    if (/^(['"]).*\1$/.test(expr)) return expr.slice(1, -1);
    var parts = expr.split('.');
    var v = ctx;
    for (var i = 0; i < parts.length; i++) {
      if (v == null) return undefined;
      v = v[parts[i]];
    }
    return v;
  }

  function interp(str, ctx) {
    return str.replace(HOLE, function (_, e) {
      var v = lookup(ctx, e);
      return v == null || v === false ? (v === false ? 'false' : '') : String(v);
    });
  }

  /* ---------- template -> virtual nodes ---------- */
  function vbuild(node, ctx, out) {
    if (node.nodeType === 3) {
      var t = node.nodeValue;
      out.push({ text: t.indexOf('{{') < 0 ? t : interp(t, ctx) });
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.localName;
    if (tag === 'sc-if') {
      var m = WHOLE.exec(node.getAttribute('value') || '');
      if (m && lookup(ctx, m[1])) vkids(node, ctx, out);
      return;
    }
    if (tag === 'sc-for') {
      var lm = WHOLE.exec(node.getAttribute('list') || '');
      var list = (lm && lookup(ctx, lm[1])) || [];
      var as = node.getAttribute('as') || 'item';
      for (var i = 0; i < list.length; i++) {
        var c2 = Object.create(ctx);
        c2[as] = list[i];
        c2.$index = i;
        vkids(node, c2, out);
      }
      return;
    }
    var v = { tag: tag, svg: node.namespaceURI === SVGNS, attrs: {}, ev: {}, kids: [] };
    var at = node.attributes;
    for (var j = 0; j < at.length; j++) {
      var name = at[j].name, val = at[j].value;
      if (name.indexOf('hint-') === 0) continue;
      if (/^on[a-z]+$/.test(name)) {
        var em = WHOLE.exec(val);
        var fn = em && lookup(ctx, em[1]);
        if (typeof fn === 'function') v.ev[name.slice(2)] = fn;
        continue;
      }
      var wm = WHOLE.exec(val);
      v.attrs[name] = wm ? lookup(ctx, wm[1]) : (val.indexOf('{{') < 0 ? val : interp(val, ctx));
    }
    vkids(node.localName === 'template' ? node.content : node, ctx, v.kids);
    out.push(v);
  }
  function vkids(node, ctx, out) {
    var c = node.childNodes;
    for (var i = 0; i < c.length; i++) vbuild(c[i], ctx, out);
  }

  /* ---------- events ---------- */
  var EVMAP = { doubleclick: 'dblclick' };
  function domEvent(el, name) {
    if (name === 'change') {
      var t = (el.getAttribute('type') || '').toLowerCase();
      if (el.localName === 'textarea' || (el.localName === 'input' && ['checkbox', 'radio', 'file', 'range', 'color'].indexOf(t) < 0)) return 'input';
    }
    return EVMAP[name] || name;
  }
  function handler(e) {
    var h = this.__dch && this.__dch[e.type];
    if (h) for (var i = 0; i < h.length; i++) h[i].call(this, e);
  }
  function setEvents(el, ev) {
    var next = {};
    for (var k in ev) {
      var t = domEvent(el, k);
      (next[t] = next[t] || []).push(ev[k]);
    }
    var prev = el.__dch || {};
    for (var p in next) if (!prev[p]) el.addEventListener(p, handler);
    for (var q in prev) if (!next[q]) el.removeEventListener(q, handler);
    el.__dch = next;
  }

  /* ---------- attributes ---------- */
  var PROPS = { value: 1, checked: 1, selected: 1 };
  function setAttrs(el, attrs, isNew) {
    var old = el.__dca || {};
    for (var n in old) if (!(n in attrs) && !PROPS[n]) el.removeAttribute(n);
    for (var name in attrs) {
      var v = attrs[name];
      if (name === 'value' && 'value' in el && el.localName !== 'option' && el.localName !== 'button' && el.localName !== 'li') {
        var sv = v == null ? '' : String(v);
        if (el.value !== sv) el.value = sv;
        if (isNew) el.setAttribute('value', sv);
        continue;
      }
      if (name === 'checked' || name === 'selected') {
        var b = !(v === false || v == null || v === 'false');
        if (el[name] !== b || isNew) el[name] = b;
        if (b) el.setAttribute(name, ''); else el.removeAttribute(name);
        continue;
      }
      if (v === false || v == null) { el.removeAttribute(name); continue; }
      var s = v === true ? '' : String(v);
      if (name === 'style' && typeof v === 'object') {
        s = Object.keys(v).map(function (k) { return k.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); }) + ':' + v[k]; }).join(';');
      }
      if (el.getAttribute(name) !== s) {
        try { el.setAttribute(name, s); } catch (e) { /* invalid attribute name */ }
      }
    }
    el.__dca = attrs;
  }

  /* ---------- patching ---------- */
  function create(v) {
    if ('text' in v) return document.createTextNode(v.text);
    var el = v.svg ? document.createElementNS(SVGNS, v.tag) : document.createElement(v.tag);
    patchKids(el, v.kids);
    setAttrs(el, v.attrs, true);
    setEvents(el, v.ev);
    return el;
  }
  function vkey(v) {
    if ('text' in v) return '#text';
    var a = v.attrs, id = a.id || a.name || a['data-key'];
    if (id != null && id !== false) return v.tag + '#' + id;
    var c = typeof a['class'] === 'string' ? a['class'].trim().split(/\s+/)[0] : '';
    return v.tag + '.' + c;
  }
  function nkey(n) {
    if (n.nodeType === 3) return '#text';
    if (n.nodeType !== 1) return '#other';
    var a = n.__dca;
    if (!a) return '#foreign';
    var id = a.id || a.name || a['data-key'];
    if (id != null && id !== false) return n.localName + '#' + id;
    var c = typeof a['class'] === 'string' ? a['class'].trim().split(/\s+/)[0] : '';
    return n.localName + '.' + c;
  }
  function same(node, v) {
    if ('text' in v) return node.nodeType === 3;
    return node.nodeType === 1 && node.localName === v.tag && (node.namespaceURI === SVGNS) === v.svg && nkey(node) === vkey(v);
  }
  function patchNode(node, v) {
    if ('text' in v) { if (node.nodeValue !== v.text) node.nodeValue = v.text; return; }
    if (v.tag === 'select') { patchKids(node, v.kids); setAttrs(node, v.attrs, false); }
    else { setAttrs(node, v.attrs, false); patchKids(node, v.kids); }
    setEvents(node, v.ev);
  }
  function patchKids(el, kids) {
    var nodes = el.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var v = kids[i], node = nodes[i];
      if (node && same(node, v)) { patchNode(node, v); continue; }
      var found = null;
      for (var j = i + 1; j < nodes.length && j < i + 60; j++) {
        if (same(nodes[j], v)) { found = nodes[j]; break; }
      }
      if (found) { el.insertBefore(found, node || null); patchNode(found, v); }
      else el.insertBefore(create(v), node || null);
    }
    while (nodes.length > kids.length) el.removeChild(nodes[nodes.length - 1]);
  }

  /* ---------- component base ---------- */
  function DCLogic(props) {
    this.props = props || {};
    this.state = {};
  }
  DCLogic.prototype.setState = function (partial, cb) {
    var self = this;
    self.__q = self.__q || [];
    self.__q.push(partial);
    if (cb) (self.__cbs = self.__cbs || []).push(cb);
    if (!self.__pending) {
      self.__pending = true;
      Promise.resolve().then(function () { self.__flush(); });
    }
  };
  DCLogic.prototype.forceUpdate = function (cb) {
    var self = this;
    if (cb) (self.__cbs = self.__cbs || []).push(cb);
    if (!self.__pending) {
      self.__pending = true;
      Promise.resolve().then(function () { self.__flush(); });
    }
  };
  DCLogic.prototype.__flush = function () {
    this.__pending = false;
    var prev = this.state;
    var next = Object.assign({}, prev);
    var q = this.__q || [];
    this.__q = [];
    for (var i = 0; i < q.length; i++) {
      var p = typeof q[i] === 'function' ? q[i].call(this, next, this.props) : q[i];
      if (p) Object.assign(next, p);
    }
    this.state = next;
    this.__render();
    if (typeof this.componentDidUpdate === 'function') {
      try { this.componentDidUpdate(this.props, prev); } catch (e) { console.error(e); }
    }
    var cbs = this.__cbs || [];
    this.__cbs = [];
    for (var j = 0; j < cbs.length; j++) { try { cbs[j].call(this); } catch (e2) { console.error(e2); } }
  };
  window.DCLogic = DCLogic;

  /* ---------- boot ---------- */
  function boot() {
    var host = document.querySelector('template#dc-tpl') || document.querySelector('x-dc');
    var script = document.querySelector('script[data-dc-script]');
    if (!host || !script) return;
    var tpl = document.createElement('template');
    if (host.localName === 'template') tpl.content.appendChild(host.content.cloneNode(true));
    else tpl.innerHTML = host.innerHTML;
    var helmet = tpl.content.querySelector('helmet');
    if (helmet) {
      Array.prototype.slice.call(helmet.children).forEach(function (c) {
        var n;
        if (c.localName === 'script') {
          n = document.createElement('script');
          for (var a = 0; a < c.attributes.length; a++) n.setAttribute(c.attributes[a].name, c.attributes[a].value);
          n.text = c.text;
        } else n = document.importNode(c, true);
        document.head.appendChild(n);
      });
      helmet.parentNode.removeChild(helmet);
    }
    var mount = document.createElement('div');
    mount.id = 'dc-root';
    mount.style.display = 'contents';
    host.parentNode.replaceChild(mount, host);

    var meta = {};
    try { meta = JSON.parse(script.getAttribute('data-props') || '{}'); } catch (e) { meta = {}; }
    var props = {};
    Object.keys(meta).forEach(function (k) {
      if (k.charAt(0) !== '$' && meta[k] && typeof meta[k] === 'object' && 'default' in meta[k]) props[k] = meta[k].default;
    });
    var over = window.DC_PROPS || {};
    Object.keys(over).forEach(function (k) { props[k] = over[k]; });

    var Comp = new Function('DCLogic', script.textContent + '\n;return Component;')(DCLogic);
    var inst = new Comp(props);
    if (!inst.props || inst.props !== props) inst.props = Object.assign({}, props, inst.props || {});
    if (!inst.state) inst.state = {};

    inst.__render = function () {
      var vals;
      try { vals = inst.renderVals ? inst.renderVals() : {}; } catch (e) { console.error(e); return; }
      var out = [];
      vkids(tpl.content, vals || {}, out);
      patchKids(mount, out);
    };
    window.__dc = inst;
    inst.__render();
    if (typeof inst.componentDidMount === 'function') {
      try { inst.componentDidMount(); } catch (e) { console.error(e); }
    }
    window.addEventListener('beforeunload', function () {
      if (typeof inst.componentWillUnmount === 'function') { try { inst.componentWillUnmount(); } catch (e) {} }
    });
    document.documentElement.setAttribute('data-dc-ready', '1');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
