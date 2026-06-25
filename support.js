/* ============================================================================
   support.js — minimal DesignCombo (.dc.html) runtime
   Reconstructed to render the exported Arab African Investments site as a
   self-contained static site (Netlify-ready). Interprets:
     <x-dc>, <helmet>, <dc-import>, <sc-if>, {{ bindings }},
     ref / onClick / onSubmit, style-hover / style-focus,
     and `class Component extends DCLogic` component scripts.
   ========================================================================== */
(function () {
  'use strict';

  /* ---- DCLogic base class ------------------------------------------------ */
  function DCLogic(props) {
    this.props = props || {};
    if (!this.state) this.state = {};
    this._rerender = null;
  }
  DCLogic.prototype.setState = function (patch) {
    var next = typeof patch === 'function' ? patch(this.state) : patch;
    this.state = Object.assign({}, this.state, next);
    if (this._rerender) this._rerender();
  };
  DCLogic.prototype.renderVals = function () { return {}; };
  DCLogic.prototype.componentDidMount = function () {};
  DCLogic.prototype.componentWillUnmount = function () {};
  window.DCLogic = DCLogic;

  /* ---- binding helpers --------------------------------------------------- */
  var BIND_RE = /\{\{([^}]+)\}\}/g;
  function isBinding(s) { return /^\s*\{\{[^}]+\}\}\s*$/.test(s); }
  function exprOf(s) { return s.replace(/^\s*\{\{/, '').replace(/\}\}\s*$/, '').trim(); }
  function resolve(expr, vals) {
    expr = (expr || '').trim();
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (expr === 'null') return null;
    if (vals && Object.prototype.hasOwnProperty.call(vals, expr)) return vals[expr];
    return undefined;
  }
  function interp(tpl, vals) {
    return tpl.replace(BIND_RE, function (_, e) {
      var v = resolve(e, vals);
      return v == null ? '' : String(v);
    });
  }

  /* ---- component evaluation --------------------------------------------- */
  function evalComponent(code) {
    if (!code || !code.trim()) return null;
    try {
      // eslint-disable-next-line no-new-func
      var factory = new Function('DCLogic',
        code + '\n;return (typeof Component !== "undefined") ? Component : null;');
      return factory(window.DCLogic);
    } catch (err) {
      console.error('[dc] component eval failed', err);
      return null;
    }
  }
  function parseProps(scriptEl) {
    var props = {};
    if (!scriptEl) return props;
    var raw = scriptEl.getAttribute('data-props');
    if (!raw) return props;
    try {
      var spec = JSON.parse(raw);
      Object.keys(spec).forEach(function (k) {
        if (k === '$preview') return;
        if (spec[k] && typeof spec[k] === 'object' && 'default' in spec[k]) {
          props[k] = spec[k].default;
        }
      });
    } catch (e) { /* ignore */ }
    return props;
  }

  /* ---- style-hover / style-focus ---------------------------------------- */
  function parseDecls(str) {
    var out = [];
    (str || '').split(';').forEach(function (chunk) {
      var i = chunk.indexOf(':');
      if (i === -1) return;
      var prop = chunk.slice(0, i).trim();
      var val = chunk.slice(i + 1).trim();
      if (prop) out.push([prop, val]);
    });
    return out;
  }
  function bindInteractiveStyle(el, decls, onEvents, offEvents) {
    var prev = [];
    function on() {
      prev = decls.map(function (d) { return [d[0], el.style.getPropertyValue(d[0])]; });
      decls.forEach(function (d) { el.style.setProperty(d[0], d[1]); });
    }
    function off() {
      prev.forEach(function (d) {
        if (d[1]) el.style.setProperty(d[0], d[1]);
        else el.style.removeProperty(d[0]);
      });
    }
    onEvents.forEach(function (ev) { el.addEventListener(ev, on); });
    offEvents.forEach(function (ev) { el.addEventListener(ev, off); });
  }

  /* ---- attribute processing --------------------------------------------- */
  function applyAttr(el, name, value) {
    if (value == null || value === false) { el.removeAttribute(name); return; }
    if (value === true) { el.setAttribute(name, ''); return; }
    el.setAttribute(name, String(value));
  }

  function processAttrs(el, instance, vals, bindings) {
    // snapshot — we mutate attributes while iterating
    var attrs = Array.prototype.slice.call(el.attributes);
    attrs.forEach(function (attr) {
      var name = attr.name, value = attr.value;

      if (name === 'ref' && isBinding(value)) {
        var fn = resolve(exprOf(value), vals);
        el.removeAttribute('ref');
        if (typeof fn === 'function') fn(el);
        return;
      }
      if (name === 'style-hover') {
        el.removeAttribute('style-hover');
        bindInteractiveStyle(el, parseDecls(value), ['mouseenter'], ['mouseleave']);
        return;
      }
      if (name === 'style-focus') {
        el.removeAttribute('style-focus');
        bindInteractiveStyle(el, parseDecls(value), ['focus'], ['blur']);
        return;
      }
      // Event handlers: onClick / onSubmit / ... — the HTML parser lowercases
      // attribute names, so match case-insensitively (onclick, onsubmit, ...).
      if (/^on[a-z]/i.test(name) && isBinding(value)) {
        var handler = resolve(exprOf(value), vals);
        el.removeAttribute(name);
        if (typeof handler === 'function') {
          el.addEventListener(name.slice(2).toLowerCase(), handler);
        }
        return;
      }
      if (isBinding(value)) {
        var expr = exprOf(value);
        applyAttr(el, name, resolve(expr, vals));
        bindings.attr.push({ el: el, name: name, expr: expr });
        return;
      }
    });
  }

  /* ---- tree processing (async because of <dc-import>) -------------------- */
  function processTree(nodes, instance, vals, bindings) {
    var chain = Promise.resolve();
    nodes.forEach(function (node) {
      chain = chain.then(function () { return processNode(node, instance, vals, bindings); });
    });
    return chain;
  }

  function processNode(node, instance, vals, bindings) {
    if (node.nodeType === 3) { // text
      if (node.nodeValue && node.nodeValue.indexOf('{{') !== -1) {
        var tpl = node.nodeValue;
        node.nodeValue = interp(tpl, vals);
        bindings.text.push({ node: node, tpl: tpl });
      }
      return Promise.resolve();
    }
    if (node.nodeType !== 1) return Promise.resolve();

    var tag = node.tagName.toLowerCase();

    if (tag === 'dc-import') return renderImport(node, bindings);
    if (tag === 'sc-if') { return setupScIf(node, instance, vals, bindings); }

    processAttrs(node, instance, vals, bindings);
    var kids = Array.prototype.slice.call(node.childNodes);
    return processTree(kids, instance, vals, bindings);
  }

  /* ---- <sc-if> conditional regions -------------------------------------- */
  function setupScIf(node, instance, vals, bindings) {
    var expr = exprOf(node.getAttribute('value') || '');
    var tpl = document.createDocumentFragment();
    while (node.firstChild) tpl.appendChild(node.firstChild);
    var anchor = document.createComment('sc-if:' + expr);
    node.parentNode.replaceChild(anchor, node);
    var region = { expr: expr, tpl: tpl, anchor: anchor, shown: false, nodes: [] };
    bindings.scIf.push(region);
    return updateRegion(region, instance, vals);
  }

  function updateRegion(region, instance, vals) {
    var show = !!resolve(region.expr, vals);
    if (show && !region.shown) {
      var frag = region.tpl.cloneNode(true);
      var kids = Array.prototype.slice.call(frag.childNodes);
      // sc-if subtrees get a throwaway binding set: they are rebuilt each show,
      // so their {{ }} are resolved at instantiation rather than tracked live.
      var local = { attr: [], text: [], scIf: [] };
      return processTree(kids, instance, vals, local).then(function () {
        region.anchor.parentNode.insertBefore(frag, region.anchor.nextSibling);
        region.nodes = kids;
        region.shown = true;
      });
    }
    if (!show && region.shown) {
      region.nodes.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
      region.nodes = [];
      region.shown = false;
    }
    return Promise.resolve();
  }

  /* ---- <dc-import> component composition --------------------------------- */
  var importCache = {};
  function fetchComponent(name) {
    if (!importCache[name]) {
      importCache[name] = fetch(name + '.dc.html').then(function (r) { return r.text(); });
    }
    return importCache[name];
  }

  function renderImport(node, parentBindings) {
    var name = node.getAttribute('name');
    if (!name) { node.remove(); return Promise.resolve(); }
    var props = {};
    Array.prototype.slice.call(node.attributes).forEach(function (a) {
      if (a.name === 'name' || a.name === 'hint-size') return;
      props[a.name] = a.value;
    });

    return fetchComponent(name).then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var xdc = doc.querySelector('x-dc');
      var scriptEl = doc.querySelector('script[type="text/x-dc"]');
      if (!xdc) { node.remove(); return; }

      var Cls = evalComponent(scriptEl ? scriptEl.textContent : '');
      var defaults = parseProps(scriptEl);
      var instance = Cls ? new Cls(Object.assign(defaults, props)) : new DCLogic(props);
      var vals = instance.renderVals();
      var bindings = { attr: [], text: [], scIf: [] };

      // import the component's nodes into the current document
      var frag = document.createDocumentFragment();
      Array.prototype.slice.call(xdc.childNodes).forEach(function (n) {
        frag.appendChild(document.importNode(n, true));
      });
      var roots = Array.prototype.slice.call(frag.childNodes);

      return processTree(roots, instance, vals, bindings).then(function () {
        instance._rerender = makeRerender(instance, bindings);
        node.parentNode.replaceChild(frag, node);
        try { instance.componentDidMount(); } catch (e) { console.error('[dc] mount', name, e); }
      });
    }).catch(function (err) {
      console.error('[dc] import failed:', name, err);
      node.remove();
    });
  }

  /* ---- reactive re-render (sc-if + text + attr bindings) ------------------ */
  function makeRerender(instance, bindings) {
    return function () {
      var v = instance.renderVals();
      var chain = Promise.resolve();
      bindings.scIf.forEach(function (r) {
        chain = chain.then(function () { return updateRegion(r, instance, v); });
      });
      chain.then(function () {
        bindings.text.forEach(function (t) {
          if (t.node.isConnected) t.node.nodeValue = interp(t.tpl, v);
        });
        bindings.attr.forEach(function (a) {
          if (a.el.isConnected) applyAttr(a.el, a.name, resolve(a.expr, v));
        });
      });
    };
  }

  /* ---- <helmet> → <head>, loading scripts in order ----------------------- */
  function applyHelmet(helmet) {
    var scriptLoads = [];
    Array.prototype.slice.call(helmet.childNodes).forEach(function (n) {
      if (n.nodeType !== 1) return;
      if (n.tagName.toLowerCase() === 'script') {
        var src = n.getAttribute('src');
        // External scripts inside <helmet> already executed during body parse;
        // re-adding them double-loads libraries (e.g. Three.js). Skip if present.
        if (src && document.querySelector('script[src="' + src + '"]')) return;
        var s = document.createElement('script');
        Array.prototype.slice.call(n.attributes).forEach(function (a) {
          s.setAttribute(a.name, a.value);
        });
        if (src) {
          scriptLoads.push(new Promise(function (res) {
            s.onload = res; s.onerror = res;
          }));
        } else {
          s.textContent = n.textContent;
        }
        document.head.appendChild(s);
      } else {
        document.head.appendChild(document.importNode(n, true));
      }
    });
    return Promise.all(scriptLoads);
  }

  /* ---- boot -------------------------------------------------------------- */
  function boot() {
    var xdc = document.querySelector('x-dc');
    if (!xdc) return;

    var helmet = xdc.querySelector('helmet');
    var helmetReady = helmet ? applyHelmet(helmet) : Promise.resolve();
    if (helmet) helmet.parentNode.removeChild(helmet);

    var scriptEl = document.querySelector('script[type="text/x-dc"][data-dc-script]');
    var Cls = evalComponent(scriptEl ? scriptEl.textContent : '');
    var instance = Cls ? new Cls(parseProps(scriptEl)) : new DCLogic({});
    var vals = instance.renderVals();
    var bindings = { attr: [], text: [], scIf: [] };

    helmetReady.then(function () {
      var roots = Array.prototype.slice.call(xdc.childNodes);
      return processTree(roots, instance, vals, bindings).then(function () {
        instance._rerender = makeRerender(instance, bindings);
        try { instance.componentDidMount(); } catch (e) { console.error('[dc] root mount', e); }
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
