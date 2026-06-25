/* ============================================================================
   site.js — Arab African Investments page interactions (window.AAI)
   Scroll reveals, line reveals, image clip-wipes, count-ups, parallax,
   and back-to-top. Progressive enhancement: if anything fails, content
   stays visible (initial hidden state is only applied when we can observe).
   ========================================================================== */
(function () {
  'use strict';

  var REDUCE = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var HAS_IO = typeof IntersectionObserver !== 'undefined';

  function each(sel, fn, root) {
    var list = (root || document).querySelectorAll(sel);
    Array.prototype.forEach.call(list, fn);
  }
  function delayOf(el) {
    var d = parseInt(el.getAttribute('data-delay'), 10);
    return isNaN(d) ? 0 : d;
  }

  /* ---- scroll reveals ---------------------------------------------------- */
  function setupReveal() {
    var items = [];
    each('[data-reveal]', function (el) { items.push(el); });
    each('[data-reveal-lines]', function (el) { items.push(el); });

    items.forEach(function (el) {
      if (el.__aaiReveal) return;
      el.__aaiReveal = true;

      var lines = el.hasAttribute('data-reveal-lines')
        ? Array.prototype.slice.call(el.querySelectorAll('[data-line]'))
        : null;

      if (REDUCE || !HAS_IO) { return; } // leave fully visible

      if (lines && lines.length) {
        lines.forEach(function (ln) {
          ln.style.transform = 'translateY(110%)';
          ln.style.transition = 'transform .9s cubic-bezier(.22,1,.36,1)';
          ln.style.willChange = 'transform';
        });
      } else {
        el.style.opacity = '0';
        el.style.transform = 'translateY(26px)';
        el.style.transition = 'opacity .9s cubic-bezier(.22,1,.36,1), transform .9s cubic-bezier(.22,1,.36,1)';
        el.style.willChange = 'opacity, transform';
      }
    });

    each('[data-reveal-clip]', function (el) {
      if (el.__aaiClip) return;
      el.__aaiClip = true;
      if (REDUCE || !HAS_IO) return;
      el.style.clipPath = 'inset(0 0 100% 0)';
      el.style.transition = 'clip-path 1.05s cubic-bezier(.22,1,.36,1)';
      var img = el.querySelector('img');
      if (img) {
        img.style.transform = 'scale(1.12)';
        img.style.transition = 'transform 1.4s cubic-bezier(.22,1,.36,1)';
      }
    });

    if (REDUCE || !HAS_IO) return;

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        io.unobserve(el);
        var delay = delayOf(el);

        if (el.hasAttribute('data-reveal-clip')) {
          setTimeout(function () {
            el.style.clipPath = 'inset(0 0 0% 0)';
            var img = el.querySelector('img');
            if (img) img.style.transform = 'scale(1)';
          }, delay);
          return;
        }

        var lines = el.hasAttribute('data-reveal-lines')
          ? Array.prototype.slice.call(el.querySelectorAll('[data-line]'))
          : null;

        if (lines && lines.length) {
          lines.forEach(function (ln, i) {
            setTimeout(function () { ln.style.transform = 'translateY(0)'; }, delay + i * 90);
          });
        } else {
          setTimeout(function () {
            el.style.opacity = '1';
            el.style.transform = 'translateY(0)';
          }, delay);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

    items.forEach(function (el) { io.observe(el); });
    each('[data-reveal-clip]', function (el) { io.observe(el); });
  }

  /* ---- count-up ---------------------------------------------------------- */
  function animateCount(el) {
    var target = parseFloat(el.getAttribute('data-count'));
    if (isNaN(target)) return;
    if (REDUCE) { el.textContent = String(target); return; }
    var start = null, dur = 1600;
    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min((ts - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = String(target);
    }
    requestAnimationFrame(step);
  }
  function setupCounts() {
    if (!HAS_IO) { each('[data-count]', animateCount); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        animateCount(e.target);
      });
    }, { threshold: 0.4 });
    each('[data-count]', function (el) {
      if (el.__aaiCount) return;
      el.__aaiCount = true;
      io.observe(el);
    });
  }

  /* ---- parallax ---------------------------------------------------------- */
  function setupParallax() {
    if (REDUCE) return;
    var nodes = [];
    each('[data-parallax]', function (el) {
      var f = parseFloat(el.getAttribute('data-parallax'));
      if (!isNaN(f)) nodes.push({ el: el, f: f, base: el.style.transform || '' });
    });
    if (!nodes.length) return;
    var ticking = false;
    function update() {
      var vh = window.innerHeight;
      nodes.forEach(function (n) {
        var r = n.el.getBoundingClientRect();
        var center = r.top + r.height / 2;
        var shift = (center - vh / 2) * -n.f;
        n.el.style.transform = n.base + ' translate3d(0,' + shift.toFixed(1) + 'px,0)';
      });
      ticking = false;
    }
    function onScroll() {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update();
  }

  /* ---- back to top ------------------------------------------------------- */
  function setupBackToTop() {
    each('[data-footer-top], a[href="#top"]', function (el) {
      if (el.__aaiTop) return;
      el.__aaiTop = true;
      el.addEventListener('click', function (e) {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: REDUCE ? 'auto' : 'smooth' });
      });
    });
  }

  window.AAI = {
    initPage: function () {
      setupReveal();
      setupCounts();
      setupParallax();
      setupBackToTop();
    }
  };
})();
