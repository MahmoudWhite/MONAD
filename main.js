/* MONAD build v48 · 28 Dec 2026 */
// MONAD — site interactions (no libraries)
(function () {
  'use strict';

  // ---------- Menu (tablet & phone) ----------
  var btn = document.querySelector('.menu-btn');
  var sheet = document.getElementById('menuSheet');
  if (btn && sheet) {
    var icon = btn.querySelector('path');
    var set = function (open) {
      sheet.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      if (icon) icon.setAttribute('d', open ? 'M6 6l12 12M18 6L6 18' : 'M4 9h16M4 15h16');
    };
    btn.addEventListener('click', function () { set(sheet.hidden); });
    sheet.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
  }

  // ---------- Hero video: fall back to the photo if it can't play ----------
  var vid = document.querySelector('.hero-media video');
  if (vid) {
    // never remove the video: a single failed try (common while the file is still arriving) used to delete it for good. Try again once instead; the photo shows behind it meanwhile.
    var tried = false;
    vid.addEventListener('error', function () { if (tried) return; tried = true; setTimeout(function () { vid.load(); var p = vid.play(); if (p && p.catch) p.catch(function () {}); }, 800); }, true);
    // background videos always play (they used to stop when the computer had 'reduce motion' on, e.g. Windows animation effects off)
  }

  // ---------- Messages in a bottle (slider) ----------
  var slider = document.querySelector('.slider');
  if (slider) {
    var cards = slider.querySelectorAll('.quote');
    var counter = document.getElementById('qCount');
    var stepW = function () { return cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : slider.clientWidth; };
    var update = function () {
      var i = Math.round(slider.scrollLeft / stepW());
      if (counter) counter.textContent = String(Math.min(i + 1, cards.length)).padStart(2, '0') + ' / ' + String(cards.length).padStart(2, '0');
    };
    document.getElementById('qPrev').addEventListener('click', function () { slider.scrollBy({ left: -stepW(), behavior: 'smooth' }); });
    document.getElementById('qNext').addEventListener('click', function () { slider.scrollBy({ left: stepW(), behavior: 'smooth' }); });
    slider.addEventListener('scroll', function () { window.requestAnimationFrame(update); }, { passive: true });
    update();
  }

  // ---------- 5-minute test ----------
  // Replace the questions and answers in index.html with your own.
  var QUESTIONS = 5, step = -1;
  var intro = document.getElementById('tIntro'), question = document.getElementById('tQuestion'), result = document.getElementById('tResult');
  var fill = document.querySelector('.track .fill'), boat = document.querySelector('.track .boat');
  var render = function () {
    if (!intro) return;
    intro.hidden = step >= 0;
    question.hidden = !(step >= 0 && step < QUESTIONS);
    result.hidden = step < QUESTIONS;
    if (step >= QUESTIONS) { try { localStorage.setItem('monad-test-done', '1'); } catch (e) {} }
    var pct = step < 0 ? 4 : Math.min(100, Math.round((step / QUESTIONS) * 100));
    fill.style.width = pct + '%';
    boat.style.left = 'calc(' + pct + '% - 15px)';
    document.querySelectorAll('.qNum').forEach(function (el) { el.textContent = String(step + 1); });
  };
  var start = document.getElementById('startTest'), again = document.getElementById('restartTest');
  if (start) start.addEventListener('click', function () { step = 0; render(); });
  if (again) again.addEventListener('click', function () { step = -1; render(); });
  document.querySelectorAll('.answer').forEach(function (a) { a.addEventListener('click', function () { step += 1; render(); }); });
  render();

  // ---------- Homepage test invite: only while the test isn't done ----------
  var invite = document.getElementById('test-invite'), testDone = false;
  try { testDone = localStorage.getItem('monad-test-done') === '1'; } catch (e) {}
  if (invite && testDone) invite.remove();

  // ---------- FAQ ----------
  document.querySelectorAll('.faq button').forEach(function (b) {
    b.addEventListener('click', function () {
      var open = b.getAttribute('aria-expanded') === 'true';
      b.setAttribute('aria-expanded', String(!open));
      var p = document.getElementById(b.getAttribute('aria-controls'));
      if (p) p.hidden = open;
    });
  });

  // ---------- Faster videos: lighter files on phones, page-top videos start at once ----------
  (function () {
    var phone = innerWidth < 760 || (navigator.connection && /2g|3g/.test(navigator.connection.effectiveType || ''));
    // Pexels gives each clip several sizes with consecutive file numbers: 1280x720 is n, 960x540 is n-1
    var smaller = function (s) {
      s = s.replace(/\/(\d+)_1280_720_(\d+fps)\.mp4/, function (m, n, f) { return '/' + (+n - 1) + '_960_540_' + f + '.mp4'; });
      s = s.replace('-hd_1280_720_', '-sd_960_540_');
      s = s.replace('4908399-hd_1366_720_', '4908399-sd_960_506_');
      return s.replace('-720.mp4', '-360.mp4');
    };
    document.querySelectorAll('video.lazyv').forEach(function (v) {
      var s = v.dataset.src || ''; if (!s) return;
      var orig = s; v.addEventListener('error', function once() { if (v.src && v.src !== orig) { v.removeEventListener('error', once); v.dataset.src = orig; v.src = orig; v.load(); } });
      if (v.closest('.phero, .hero')) { v.preload = 'auto'; v.src = s; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    });
  })();

  // ---------- Beach videos: load when near the screen, pause when off it ----------
  var vids = document.querySelectorAll('video.lazyv');
  var still = false; // videos play even with 'reduce motion' on
  if (vids.length && 'IntersectionObserver' in window && !still) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) {
          if (!v.src && v.dataset.src) { v.src = v.dataset.src; }
          var p = v.play(); if (p && p.catch) p.catch(function () {});
        } else if (v.src) { v.pause(); }
      });
    }, { rootMargin: '1400px 0px' });
    vids.forEach(function (v) { io.observe(v); });
  }

  // ---------- Bottles on the shore open their message ----------
  var bottles = document.querySelectorAll('.sbottle'), slider = document.querySelector('.slider');
  if (bottles.length && slider) {
    var mark = function (i) { bottles.forEach(function (b, k) { b.classList.toggle('on', k === i); }); };
    bottles.forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.dataset.q, card = slider.children[i];
        if (card) slider.scrollTo({ left: card.offsetLeft - slider.offsetLeft, behavior: 'smooth' });
        if (card) { card.classList.remove('unroll'); void card.offsetWidth; card.classList.add('unroll'); }
        mark(i);
      });
    });
    slider.addEventListener('scroll', function () {
      var w = slider.children[0] ? slider.children[0].getBoundingClientRect().width : 1;
      mark(Math.round(slider.scrollLeft / (w + 24)));
    }, { passive: true });
    mark(0);
  }

  // ---------- Wavy underline draws in when a heading is seen ----------
  if ('IntersectionObserver' in window) {
    var eo = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('em-on'); eo.unobserve(e.target); } });
    }, { threshold: 0.6 });
    document.querySelectorAll('.h2, .statement, .display').forEach(function (h) { if (h.querySelector('em')) eo.observe(h); });
  } else {
    document.querySelectorAll('.h2, .statement, .display').forEach(function (h) { h.classList.add('em-on'); });
  }

  // ---------- Tap ripple on buttons ----------
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest && e.target.closest('.btn, .nav-cta, .round, .answer');
    if (!b) return;
    var r = b.getBoundingClientRect(), d = Math.max(r.width, r.height), t = document.createElement('span');
    t.className = 'tap'; t.style.width = t.style.height = d + 'px';
    t.style.left = (e.clientX - r.left - d / 2) + 'px'; t.style.top = (e.clientY - r.top - d / 2) + 'px';
    b.appendChild(t); setTimeout(function () { t.remove(); }, 750);
  });

  // ---------- The scene follows the mouse (hero, test, video bands) ----------
  var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (fine && !calm) {
    document.querySelectorAll('.hero, .phero, .test, .vband, .footer').forEach(function (sc) {
      var glow = document.createElement('span'); glow.className = 'cursor-glow'; sc.appendChild(glow);
      var raf = 0, ev = null;
      sc.addEventListener('mousemove', function (e) {
        ev = e;
        if (raf) return;
        raf = requestAnimationFrame(function () {
          raf = 0;
          var r = sc.getBoundingClientRect();
          var x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
          sc.style.setProperty('--mx', ((x - 0.5) * 2).toFixed(3));
          sc.style.setProperty('--my', ((y - 0.5) * 2).toFixed(3));
          glow.style.left = (ev.clientX - r.left) + 'px'; glow.style.top = (ev.clientY - r.top) + 'px';
        });
      });
      sc.addEventListener('mouseenter', function () { sc.classList.add('glow-on'); });
      sc.addEventListener('mouseleave', function () { sc.classList.remove('glow-on'); sc.style.setProperty('--mx', 0); sc.style.setProperty('--my', 0); });
    });

    // ---------- Cards tilt toward the mouse, with a light sheen ----------
    document.querySelectorAll('[data-tilt]').forEach(function (c) {
      var sh = document.createElement('span'); sh.className = 'shine'; sh.setAttribute('aria-hidden', 'true'); c.appendChild(sh);
      c.addEventListener('mousemove', function (e) {
        var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.classList.add('tilting');
        c.style.setProperty('--tx', ((x - 0.5) * 2).toFixed(3)); c.style.setProperty('--ty', ((y - 0.5) * 2).toFixed(3));
        c.style.setProperty('--sx', (x * 100).toFixed(1) + '%'); c.style.setProperty('--sy', (y * 100).toFixed(1) + '%');
      });
      c.addEventListener('mouseleave', function () { c.classList.remove('tilting'); });
    });
  }

  // ================= DETAIL PASS =================
  var finePtr = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Videos fade in when they start playing ----------
  document.querySelectorAll('video').forEach(function (v) {
    var mark = function () { v.classList.add('is-playing'); };
    if (!v.paused && v.readyState > 2) mark();
    v.addEventListener('playing', mark);
    if (v.poster && v.parentElement) v.parentElement.style.backgroundImage = 'url("' + v.poster + '")';
  });

  // ---------- Nav: compact after hero, hide on scroll down, active section ----------
  var navWrap = document.querySelector('.nav-wrap'), lastY = window.scrollY, ticking = false;
  var sheetEl = document.getElementById('menuSheet');
  function onScroll() {
    var y = window.scrollY;
    if (navWrap) {
      navWrap.classList.toggle('compact', y > window.innerHeight * 0.6);
      var maxY = document.documentElement.scrollHeight - innerHeight;
      if (y < 0 || y > maxY) { lastY = Math.max(0, Math.min(y, maxY)); ticking = false; return; }   /* iPhone bounce at the top/bottom: ignore */
      if ((y - lastY) * (window.__navDir || 0) < 0) window.__navRun = 0;                               /* direction changed: start counting again */
      window.__navDir = y > lastY ? 1 : y < lastY ? -1 : (window.__navDir || 0);
      window.__navRun = (window.__navRun || 0) + Math.abs(y - lastY);
      var userMoved = Date.now() - (window.__navTouch || 0) < 1500, down = window.__navDir > 0 && window.__navRun > 24, up = window.__navDir < 0 && window.__navRun > 110 && userMoved;
      if (innerWidth <= 760 && !(sheetEl && !sheetEl.hidden)) {
        if (down && y > 70 && !navWrap.classList.contains('shrink')) { navWrap.classList.add('shrink'); navWrap.classList.remove('unshrink'); }
        else if ((up || y < 60) && navWrap.classList.contains('shrink')) { navWrap.classList.remove('shrink'); navWrap.classList.add('unshrink'); setTimeout(function () { navWrap.classList.remove('unshrink'); }, 600); }
      } else navWrap.classList.remove('shrink');
    }
    lastY = y; ticking = false;
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  if ('IntersectionObserver' in window) {
    var links = {};
    document.querySelectorAll('.nav-links a[href*="#"]').forEach(function (a) { links[a.getAttribute('href').split('#')[1]] = a; });
    var so = new IntersectionObserver(function (es) {
      es.forEach(function (e) { var a = links[e.target.id]; if (a) a.classList.toggle('active', e.isIntersecting); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    Object.keys(links).forEach(function (id) { var el = document.getElementById(id); if (el) so.observe(el); });
  }

  // ---------- Messages slider: drag with the mouse + progress line ----------
  var sl = document.querySelector('.slider'), bar = document.querySelector('.slider-progress i');
  if (sl) {
    var upd = function () {
      var max = sl.scrollWidth - sl.clientWidth;
      if (bar) bar.style.transform = 'scaleX(' + Math.max(0.16, max > 0 ? (sl.scrollLeft + sl.clientWidth) / sl.scrollWidth : 1).toFixed(3) + ')';
    };
    sl.addEventListener('scroll', upd, { passive: true }); upd();
    if (finePtr) {
      var dn = false, sx = 0, sl0 = 0, moved = false;
      sl.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') return; dn = true; moved = false; sx = e.clientX; sl0 = sl.scrollLeft; });
      window.addEventListener('pointermove', function (e) {
        if (!dn) return; var dx = e.clientX - sx;
        if (Math.abs(dx) > 4) { moved = true; sl.classList.add('dragging'); }
        sl.scrollLeft = sl0 - dx;
      });
      window.addEventListener('pointerup', function () {
        if (!dn) return; dn = false;
        if (moved) {
          sl.classList.remove('dragging');
          var w = sl.children[0] ? sl.children[0].getBoundingClientRect().width + 24 : 1;
          sl.scrollTo({ left: Math.round(sl.scrollLeft / w) * w, behavior: 'smooth' });
        }
      });
    }
  }

  var cur = null;
  if (finePtr && !reduce) {
    document.querySelectorAll('.btn, .nav-cta, .round, .menu-btn').forEach(function (b) {
      b.classList.add('magnetic');
      b.addEventListener('mousemove', function (e) {
        var r = b.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        b.style.transform = 'translate(' + (x * 0.22).toFixed(1) + 'px,' + (y * 0.3).toFixed(1) + 'px)';
      });
      b.addEventListener('mouseleave', function () { b.style.transform = ''; });
    });
  }

  // ================= SPEED =================
  // Boat + line fallback for browsers without scroll-linked CSS: one value drives both
  if (!(window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()'))) {
    var root = document.documentElement, pt = false;
    var setP = function () {
      var max = root.scrollHeight - innerHeight;
      root.style.setProperty('--p', max > 0 ? Math.min(1, Math.max(0, scrollY / max)).toFixed(4) : 0);
      pt = false;
    };
    addEventListener('scroll', function () { if (!pt) { pt = true; requestAnimationFrame(setP); } }, { passive: true });
    addEventListener('resize', setP); setP();
  }
  // Pause every animation in sections that are off screen
  if ('IntersectionObserver' in window) {
    var off = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.classList.toggle('is-off', !e.isIntersecting); });
    }, { rootMargin: '250px 0px' });
    document.querySelectorAll('main > section, .marquee, .footer').forEach(function (el) { off.observe(el); });
  }
  // Phones get the lighter video files
  if (false) {
    document.querySelectorAll('video.lazyv').forEach(function (v) {});
  }

  // ---------- The wave + boat stop before the first menu item or button ----------
  var navEl = document.querySelector('.nav');
  if (navEl) {
    var seaEnd = function () {
      var r = navEl.getBoundingClientRect(), logo = navEl.querySelector('.logo'), first = null;
      [].slice.call(navEl.querySelectorAll('.nav-links, .nav-cta, .me-btn, .menu-btn')).some(function (el) {
        if (el.offsetParent !== null && el.getBoundingClientRect().width > 0) { first = el; return true; }
        return false;
      });
      var stop = first ? first.getBoundingClientRect().left - 14 : r.left + r.width / 2;
      if (logo) stop = Math.max(stop, logo.getBoundingClientRect().right + 8);
      var narrow = !navEl.querySelector('.nav-links') || navEl.querySelector('.nav-links').offsetParent === null;
      var start = narrow && logo ? logo.getBoundingClientRect().right - r.left + 14 : 20;
      navEl.style.setProperty('--seaL', Math.round(start) + 'px');
      navEl.style.setProperty('--seaR', Math.max(0, Math.round(r.right - stop)) + 'px');
      var sea = navEl.querySelector('.nav-sea');
      if (sea) sea.classList.toggle('too-small', (r.width - start - (r.right - stop)) < 56);
    };
    seaEnd(); addEventListener('resize', seaEnd);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(seaEnd);
  }

  // ---------- At the very end: boat sinks, the water fills the bar ----------
  if (navEl) {
    var endTick = false;
    var atEnd = function () {
      var max = document.documentElement.scrollHeight - innerHeight;
      navEl.classList.toggle('sea-full', max > 0 && scrollY >= max - 40);
      endTick = false;
    };
    addEventListener('scroll', function () { if (!endTick) { endTick = true; requestAnimationFrame(atEnd); } }, { passive: true });
    addEventListener('resize', atEnd); atEnd();
  }
})();

/* ===== Enter MONAD: details stay on this device only; personal greeting; booking prefill ===== */
(function () {
  // Paste your Acuity scheduling link here when you have it, e.g. 'https://app.acuityscheduling.com/schedule.php?owner=12345678'
  var BOOK_URL = '';
  var KEY = 'monad-me';
  var me = null;
  try { me = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  var esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };

  var modal = document.createElement('div');
  modal.className = 'me-modal'; modal.hidden = true;
  modal.innerHTML =
    '<div class="me-backdrop" data-close></div>' +
    '<div class="me-card" role="dialog" aria-modal="true" aria-labelledby="meTitle">' +
      '<video class="me-bgv" muted loop playsinline preload="auto" aria-hidden="true"></video><span class="me-veil" aria-hidden="true"></span>' +
      '<button class="me-x" type="button" aria-label="Close" data-close>&times;</button>' +
      '<span class="logo-img me-logo" aria-hidden="true"></span>' +
      '<h2 id="meTitle" class="me-title">Enter MONAD</h2>' +
      '<p class="me-sub">So we can greet you by name and fill your booking for you.</p>' +
      '<form class="me-form" novalidate>' +
        '<div class="me-row"><label><span>First name</span><input name="first" autocomplete="given-name" required></label>' +
        '<label><span>Last name</span><input name="last" autocomplete="family-name" required></label></div>' +
        '<label><span>Email<b class="req" aria-hidden="true"> *</b></span><input name="email" type="email" autocomplete="email" inputmode="email" required></label>' +
        '<label><span>Phone</span><input name="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="+961"></label>' +
        '<p class="me-err" role="alert"></p>' +
        '<button class="btn btn-solid me-save" type="submit">Enter MONAD</button>' +
        '<p class="me-note"><button type="button" class="me-forget">Forget me</button></p>' +
      '</form>' +
    '</div>';
  document.body.appendChild(modal);
  (function warm(){ var v = modal.querySelector('.me-bgv'); var go = function(){ if (!v.src) { v.src = innerWidth < 760 ? 'enter.mp4' : 'enter.mp4'; v.load(); } };
    v.addEventListener('playing', function(){ v.classList.add('on'); });
    v.addEventListener('error', function(){ if (v.src.indexOf('14844047') > -1) { v.src = 'enter.mp4'; v.load(); } });
    if ('requestIdleCallback' in window) requestIdleCallback(function(){ setTimeout(go, 1500); }); else setTimeout(go, 2500);
    document.addEventListener('pointerover', function(e){ if (e.target.closest && e.target.closest('.me-btn')) go(); }, {passive:true});
    document.addEventListener('touchstart', function(e){ if (e.target.closest && e.target.closest('.me-btn')) go(); }, {passive:true}); })();
  var form = modal.querySelector('form'), err = modal.querySelector('.me-err');
  var lastFocus = null;

  window.__monadIni = function (f, l) { var a = String(f || '').trim(), z = String(l || '').trim(); if (!z && a.indexOf(' ') > 0) { z = a.split(/\s+/).pop(); a = a.split(/\s+/)[0]; } return ((a.charAt(0) || '') + (z.charAt(0) || '')).toUpperCase(); };
  function paint() {
    document.querySelectorAll('.me-btn').forEach(function (b) {
      var n = b.querySelector('.me-name');
      n.textContent = me ? me.first : '';
      b.setAttribute('data-ini', me ? window.__monadIni(me.first, me.last) : '');
      b.classList.toggle('is-in', !!me);
      b.setAttribute('aria-label', me ? 'Your details, ' + me.first : 'Enter MONAD');
    });
    modal.querySelector('.me-title').textContent = me ? 'Hi, ' + me.first : 'Enter MONAD';
    modal.querySelector('.me-save').textContent = me ? 'Save' : 'Enter MONAD';
    modal.querySelector('.me-forget').hidden = !me;
    prefill();
  }
  function open() {
    lastFocus = document.activeElement;
    ['first','last','email','phone'].forEach(function (k) { form[k].value = me ? (me[k] || '') : ''; });
    err.textContent = '';
    var bgv = modal.querySelector('.me-bgv');
    if (bgv && !bgv.src) bgv.src = 'enter.mp4';
    if (bgv) { var pr = bgv.play(); if (pr && pr.catch) pr.catch(function () {}); }
    modal.hidden = false; document.documentElement.classList.add('me-open');
    requestAnimationFrame(function () { modal.classList.add('show'); });
    setTimeout(function () { form.first.focus({preventScroll:true}); }, 60);
  }
  function close() {
    modal.classList.remove('show'); document.documentElement.classList.remove('me-open');
    var bv = modal.querySelector('.me-bgv'); if (bv) setTimeout(function () { bv.pause(); }, 360);
    setTimeout(function () { modal.hidden = true; }, 350);
    if (lastFocus && lastFocus.focus) lastFocus.focus({preventScroll:true});
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest('.me-btn')) { e.preventDefault(); open(); }
    else if (e.target.closest('[data-close]')) close();
  });
  document.addEventListener('keydown', function (e) {
    if (modal.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') { // keep focus inside the pop-up
      var f = [].slice.call(modal.querySelectorAll('button:not([hidden]),input')).filter(function (x) { return x.offsetParent; });
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length-1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length-1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = {}; ['first','last','email','phone'].forEach(function (k) { d[k] = form[k].value.trim().slice(0, 80); });
    if (!d.first || !d.last) { err.textContent = 'Please add your first and last name.'; return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) { err.textContent = 'Please check your email.'; return; }
    if (d.phone && !/^[+\d][\d\s()-]{5,}$/.test(d.phone)) { err.textContent = 'Please check your phone number.'; return; }
    var isNew = !me; me = d;
    try { localStorage.setItem(KEY, JSON.stringify(me)); } catch (x) {}
    paint(); close();
    toast(isNew ? 'Welcome to MONAD, ' + me.first + '.' : 'Saved, ' + me.first + '.');
  });
  modal.querySelector('.me-forget').addEventListener('click', function () {
    me = null; try { localStorage.removeItem(KEY); localStorage.removeItem('monad-account'); } catch (x) {}
    paint(); close(); toast('Done. Your details are removed from this device.');
  });

  // a different, warm greeting on each return visit (once per visit)
  var LINES = [
    'Welcome back, {n}. How is your day going?',
    'Hello again, {n}. Take a slow breath, you are here.',
    'Good to see you, {n}.',
    '{n}, welcome back. What are you making space for today?',
    'Hi {n}. The sea is calm today, and so can you be.',
    'Welcome back, {n}. One small step at a time.',
    'Hello {n}. Glad you came back.'
  ];
  function partOfDay() { var h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }
  function toast(text) {
    var t = document.createElement('div'); t.className = 'me-toast'; t.setAttribute('role', 'status');
    t.innerHTML = '<span class="me-wave" aria-hidden="true"></span><span>' + esc(text) + '</span>';
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('show'); });
    setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 600); }, 4800);
  }
  if (me) {
    var seen = false; try { seen = sessionStorage.getItem('monad-greeted'); sessionStorage.setItem('monad-greeted', '1'); } catch (x) {}
    if (!seen) {
      var last = -1; try { last = +localStorage.getItem('monad-line'); } catch (x) {}
      var i = Math.floor(Math.random() * (LINES.length + 1));
      if (i === last) i = (i + 1) % (LINES.length + 1);
      try { localStorage.setItem('monad-line', i); } catch (x) {}
      var line = i === LINES.length ? partOfDay() + ', {n}.' : LINES[i];
      setTimeout(function () { toast(line.replace('{n}', me.first)); }, document.documentElement.classList.contains('lb-seen') ? 700 : 2600);
    }
  }

  // booking buttons open Acuity with the details already filled in
  function bookHref() {
    if (!BOOK_URL) return '';
    var u = BOOK_URL + (BOOK_URL.indexOf('?') < 0 ? '?' : '&');
    if (!me) return BOOK_URL;
    return u + 'firstName=' + encodeURIComponent(me.first) + '&lastName=' + encodeURIComponent(me.last) +
      '&email=' + encodeURIComponent(me.email) + (me.phone ? '&phone=' + encodeURIComponent(me.phone) : '');
  }
  function prefill() {
    var h = bookHref(); if (!h) return;
    document.querySelectorAll('a').forEach(function (a) {
      if (/\bbook\b/i.test(a.textContent) && !/wa\.me|whatsapp|mailto:/i.test(a.href)) { a.href = h; a.target = '_blank'; a.rel = 'noopener'; }
    });
  }
  paint();
})();

/* ===== Test invite: slides up from the bottom after "Hi, I'm Mona" (only while the test isn't done) ===== */
(function () {
  var sec = document.getElementById('test-invite'); if (!sec) return;
  var strip = sec.querySelector('.test-strip'); var teaser = document.querySelector('.mona-teaser');
  var pop = document.createElement('div'); pop.className = 'test-pop'; pop.setAttribute('role', 'complementary'); pop.setAttribute('aria-label', 'Take the test');
  var x = document.createElement('button'); x.type = 'button'; x.className = 'test-pop-x'; x.setAttribute('aria-label', 'Close'); x.innerHTML = '&times;';
  var tt = strip.querySelector('.ts-text'); if (tt) { var b = tt.querySelector('b'); var sub = document.createElement('span'); sub.className = 'ts-sub';
    while (b && b.nextSibling) sub.appendChild(b.nextSibling); if (sub.textContent.trim()) { tt.appendChild(document.createTextNode(' ')); tt.appendChild(sub); } }
  strip.classList.remove('reveal'); pop.appendChild(strip); pop.appendChild(x); document.body.appendChild(pop); sec.remove();
  var closed = false; try { closed = sessionStorage.getItem('monad-testpop') === '1'; } catch (e) {}
  if (closed) { pop.remove(); return; }
  x.addEventListener('click', function () { pop.classList.remove('show'); closed = true; try { sessionStorage.setItem('monad-testpop', '1'); } catch (e) {} setTimeout(function () { pop.remove(); }, 600); });
  function check() {
    if (closed) return;
    var anchor = teaser || document.querySelector('.footer'); if (!anchor) return;
    var r = anchor.getBoundingClientRect();
    // shows once the Mona introduction has been read and you scroll a little further
    pop.classList.toggle('show', r.bottom < innerHeight * 0.85);
  }
  addEventListener('scroll', check, {passive: true}); addEventListener('resize', check); check();
})();

/* ===== Monad Room events open their own page (only reachable from here) ===== */
document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('a.event[data-ev]');
  if (a) { try { sessionStorage.setItem('monad-ev', a.getAttribute('data-ev')); } catch (x) {} }
});

/* ===== Cinema mode: chapter numbers + chapter guide on laptops ===== */
(function () {
  var list = [['#top', 'Welcome'], ['#business', 'Ways to begin'], ['#messages', 'Messages'], ['.mona-teaser', 'Mona']];
  var found = list.map(function (x) { return [document.querySelector(x[0]), x[1]]; }).filter(function (x) { return x[0] && !x[0].hidden; });
  if (found.length < 4) return;
  found.forEach(function (x, i) { if (i) x[0].setAttribute('data-chapter', ('0' + i).slice(-2) + ' — ' + x[1].toUpperCase()); });
  var nav = document.createElement('nav'); nav.className = 'chapters'; nav.setAttribute('aria-label', 'Chapters');
  nav.innerHTML = found.map(function (x, i) { return '<a role="button" tabindex="0" data-i="' + i + '" aria-label="' + x[1] + '"><span>' + x[1] + '</span></a>'; }).join('');
  document.body.appendChild(nav);
  var dots = [].slice.call(nav.querySelectorAll('a'));
  nav.addEventListener('click', function (e) { var a = e.target.closest('a'); if (!a) return; e.preventDefault(); found[+a.dataset.i][0].scrollIntoView({ behavior: 'smooth' }); });
  var tick = function () { var mid = innerHeight * .45, on = 0; found.forEach(function (x, i) { if (x[0].getBoundingClientRect().top <= mid) on = i; }); dots.forEach(function (d, i) { d.classList.toggle('on', i === on); }); };
  addEventListener('scroll', tick, { passive: true }); tick();
})();

/* phone chapters: "02 / 05 · Personal Reset" line on each section */
(function () {
  var L = [['#business', 'Ways to begin'], ['#messages', 'Messages'], ['.mona-teaser', 'Mona']]
    .map(function (x) { return [document.querySelector(x[0]), x[1]]; }).filter(function (x) { return x[0] && !x[0].hidden; });
  L.forEach(function (x, i) { x[0].setAttribute('data-chapter-m', ('0' + (i + 1)).slice(-2) + ' / ' + ('0' + L.length).slice(-2) + ' · ' + x[1]); });
})();

/* ===== Polish: menu grows from the button, keyboard-safe pop-up, collapsing page title ===== */
(function () {
  var btn = document.querySelector('.menu-btn'), sheet = document.getElementById('menuSheet');
  if (btn && sheet) {
    new MutationObserver(function () {
      if (!sheet.hidden && !sheet.classList.contains('grow')) requestAnimationFrame(function () { requestAnimationFrame(function () { sheet.classList.add('grow'); }); });
      if (sheet.hidden) sheet.classList.remove('grow');
    }).observe(sheet, { attributes: true, attributeFilter: ['hidden'] });
  }
  if (window.visualViewport) {
    var kb = function () { document.documentElement.style.setProperty('--kb', Math.max(0, innerHeight - visualViewport.height) + 'px'); };
    visualViewport.addEventListener('resize', kb); kb();
    document.addEventListener('focusin', function (e) { if (e.target.closest && e.target.closest('.me-card') && innerWidth < 760) setTimeout(function () { e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 250); });
  }
  var h = document.querySelector('.phero h1'), nav = document.querySelector('.nav');
  if (h && nav) {
    var t = document.createElement('span'); t.className = 'nav-title'; t.setAttribute('aria-hidden', 'true'); t.textContent = h.textContent.replace(/[\[\]]/g, '');
    (nav.querySelector('.nav-in') || nav).appendChild(t);
    var on = function () { nav.classList.toggle('title-in', h.getBoundingClientRect().bottom < 70); };
    addEventListener('scroll', on, { passive: true }); on();
  }
})();

/* phones: show the dots pill once past the opening, and briefly name the chapter you arrive in */
(function () {
  var nav = document.querySelector('.chapters'); if (!nav) return;
  var last = null, t;
  var tick = function () {
    document.body.classList.toggle('chap-on', scrollY > innerHeight * .6);
    var on = nav.querySelector('a.on');
    if (on && on !== last) { last = on; nav.querySelectorAll('a').forEach(function (a) { a.classList.remove('say'); }); on.classList.add('say'); clearTimeout(t); t = setTimeout(function () { on.classList.remove('say'); }, 1400); }
  };
  addEventListener('scroll', tick, { passive: true }); tick();
})();

/* phones: dots strip shows while you scroll and slides away after; press and hold to open the list and slide to a section */
(function () {
  var nav = document.querySelector('.chapters'); if (!nav) return;
  var idle;
  addEventListener('scroll', function () { document.body.classList.add('chap-moving'); clearTimeout(idle); idle = setTimeout(function () { document.body.classList.remove('chap-moving'); }, 1400); }, { passive: true });
  var hold, big = false, links = function () { return [].slice.call(nav.querySelectorAll('a')); };
  var pick = function (x, y) { var el = document.elementFromPoint(x, y); var a = el && el.closest && el.closest('.chapters a'); links().forEach(function (l) { l.classList.toggle('hov', l === a); }); return a; };
  nav.addEventListener('pointerdown', function (e) {
    if (innerWidth > 760) return;
    clearTimeout(idle); document.body.classList.add('chap-moving');
    hold = setTimeout(function () { big = true; nav.classList.add('big'); if (navigator.vibrate) navigator.vibrate(8); }, 280);
    nav.setPointerCapture && nav.setPointerCapture(e.pointerId);
  });
  nav.addEventListener('pointermove', function (e) { if (big) pick(e.clientX, e.clientY); });
  var end = function (e) {
    clearTimeout(hold);
    if (big) { var a = pick(e.clientX, e.clientY); big = false; nav.classList.remove('big'); links().forEach(function (l) { l.classList.remove('hov'); }); if (a) { e.preventDefault(); a.click(); } }
    idle = setTimeout(function () { document.body.classList.remove('chap-moving'); }, 1400);
  };
  nav.addEventListener('pointerup', end); nav.addEventListener('pointercancel', end);
})();

/* phones: work out how wide the closed circle should be (the menu button plus its frame) */
(function () {
  var nav = document.querySelector('.nav'), btn = document.querySelector('.menu-btn'); if (!nav || !btn) return;
  var fit = function () { var n = nav.getBoundingClientRect(), b = btn.getBoundingClientRect(); if (!n.width) return;
    var g = 0; nav.style.setProperty('--fl', Math.round(b.left - n.left - g) + 'px'); nav.style.setProperty('--fr', Math.max(0, Math.round(n.right - b.right - g)) + 'px');
    nav.style.setProperty('--ft', Math.max(0, Math.round(b.top - n.top - g)) + 'px'); nav.style.setProperty('--fb', Math.max(0, Math.round(n.bottom - b.bottom - g)) + 'px'); };
  addEventListener('resize', fit); setTimeout(fit, 300); fit();
})();

/* phones: exact open width and closed size for the bar, so it narrows smoothly on every browser */
(function () {
  var wrap = document.querySelector('.nav-wrap'), nav = document.querySelector('.nav'), btn = document.querySelector('.menu-btn'); if (!wrap || !nav || !btn) return;
  var fit = function () {
    if (innerWidth > 760) { nav.style.removeProperty('--navw'); return; }
    if (wrap.classList.contains('shrink')) { wrap.__refit = true; return; }
    var shut = false; nav.style.transition = 'none'; nav.style.setProperty('--navw', 'none');
    var w = Math.min(nav.scrollWidth, innerWidth - 24); nav.style.setProperty('--navw', w + 'px');
    var h = nav.offsetHeight, b = btn.offsetWidth; nav.style.setProperty('--navh', h + 'px');
    nav.style.setProperty('--navc', h + 'px'); nav.style.setProperty('--navpr', ((h - b) / 2) + 'px');
    if (shut) wrap.classList.add('shrink'); void nav.offsetWidth; nav.style.transition = '';
  };
  var lw = innerWidth; addEventListener('resize', function () { if (innerWidth !== lw) { lw = innerWidth; fit(); } }); addEventListener('load', fit); setTimeout(fit, 400); fit();
})();

/* dots: no link preview on long-press (iPhone), keyboard still works */
(function () {
  var nav = document.querySelector('.chapters'); if (!nav) return;
  nav.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  nav.addEventListener('keydown', function (e) { var a = e.target.closest('a'); if (a && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); a.click(); } });
})();

/* ===== Homepage layouts: tabs (G), photo that stays (E), broken photos ===== */
(function () {
  document.querySelectorAll('.hp-photo img').forEach(function (im) { var bad = function () { im.classList.add('broken'); }; if (im.complete && !im.naturalWidth) bad(); else im.addEventListener('error', bad); });
  document.querySelectorAll('.hp-tabs').forEach(function (list) {
    var tabs = [].slice.call(list.querySelectorAll('[role="tab"]'));
    var pick = function (t) { tabs.forEach(function (x) { var on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; var p = document.getElementById(x.getAttribute('aria-controls')); if (p) p.hidden = !on; }); };
    tabs.forEach(function (t, i) { t.addEventListener('click', function () { pick(t); });
      t.addEventListener('keydown', function (e) { var k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (k) { e.preventDefault(); var n = tabs[(i + k + tabs.length) % tabs.length]; pick(n); n.focus(); } }); });
  });
  document.querySelectorAll('.hp-e').forEach(function (sp) {
    var ph = sp.querySelectorAll('.hp-eph'), st = sp.querySelectorAll('.hp-step');
    var upd = function () { var cur = 0; st.forEach(function (s, i) { if (s.getBoundingClientRect().top < innerHeight * .55) cur = i; }); ph.forEach(function (p, i) { p.classList.toggle('on', i === cur); }); };
    addEventListener('scroll', upd, { passive: true }); upd();
  });
})();

/* ===== Homepage: numbers for the thin-line transition, and which sections can slide over ===== */
(function () {
  if (!document.body.classList.contains('home')) return;
  var secs = [['#messages','What people say'],['.reset-split','Personal Reset'],['.room-band','Monad Room'],['#business','MONAD at Work'],['#next','The Next Chapter'],['.mona-teaser','Hi, I’m Mona']];
  secs.forEach(function (x, i) { var el = document.querySelector(x[0]); if (el) el.setAttribute('data-n', ('0' + (i + 1)) + ' / ' + x[1]); });
  var mark = function () { document.querySelectorAll('.hero, #messages, .reset-split, .room-band, .biz-band').forEach(function (el) { el.classList.toggle('stk', el.offsetHeight <= innerHeight + 2); }); };
  addEventListener('resize', mark); addEventListener('load', mark); mark();
})();

/* ===== Messages: the cards drift sideways as you scroll down ===== */
(function () {
  var sec = document.querySelector('#messages.mg'); if (!sec || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  sec.querySelectorAll('.mg-pic img').forEach(function (im) { var bad = function () { im.classList.add('broken'); }; if (im.complete && !im.naturalWidth) bad(); else im.addEventListener('error', bad); });
  var rail = sec.querySelector('.mg-rail'), cards = rail.children, cnt = sec.querySelector('.mg-count span'), boat = sec.querySelector('.mg-boat'), tick = false;
  var frame = function () {
    tick = false;
    var r = sec.getBoundingClientRect(), p = Math.max(0, Math.min(1, -r.top / (sec.offsetHeight - innerHeight)));
    var a = cards[0], z = cards[cards.length - 1], c0 = a.offsetLeft + a.offsetWidth / 2, span = z.offsetLeft + z.offsetWidth / 2 - c0;
    rail.style.transform = 'translateX(' + (innerWidth / 2 - c0 - p * span) + 'px)';
    var best = 0, bd = 1e9;
    [].forEach.call(cards, function (c, i) { var b = c.getBoundingClientRect(), d = (b.left + b.width / 2 - innerWidth / 2) / innerWidth;
      var tilt = [-4, 3, -2.5, 4, -3.5, 2.5][i % 6];   // each card leans its own way, and turns a little more as it moves
      c.style.transform = 'rotate(' + (tilt + d * 6).toFixed(2) + 'deg)'; if (Math.abs(d) < bd) { bd = Math.abs(d); best = i; } });
    if (cnt) cnt.textContent = ('0' + (best + 1)).slice(-2);
    if (boat) boat.style.transform = 'translateX(' + Math.round(innerWidth * (0.04 + p * 0.84)) + 'px)';
  };
  addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(frame); } }, { passive: true });
  addEventListener('resize', frame); frame();
})();

/* Soft blends (light on the phone): where a section's colour changes, a long eased colour wash
   is painted at the edge — no masks, no overlapping, so scrolling stays smooth */
(function(){
  var home=document.body.classList.contains('home');
  function solid(el){var c=getComputedStyle(el);if(el.querySelector(':scope > .hero-media, :scope > .bg, :scope > .bg-img, :scope > video, :scope > .rs-media, :scope > .room-media'))return null;
    if(c.backgroundImage&&c.backgroundImage!=='none'){var m=/rgba?\([^)]*\)/.exec(c.backgroundImage);return m?m[0]:null;}
    return c.backgroundColor==='rgba(0, 0, 0, 0)'?getComputedStyle(document.body).backgroundColor:c.backgroundColor;}
  function lastColor(el){var c=getComputedStyle(el);if(c.backgroundColor&&c.backgroundColor!=='rgba(0, 0, 0, 0)')return c.backgroundColor;
    if(c.backgroundImage&&c.backgroundImage!=='none'){var all=c.backgroundImage.match(/rgba?\([^)]*\)/g);if(all)return all[all.length-1];}
    if(el.classList.contains('reset-split'))return getComputedStyle(el.querySelector('.rs-copy')||el).backgroundColor;
    return el.querySelector(':scope > .bg, :scope > .hero-media')?'rgb(8, 32, 47)':getComputedStyle(document.body).backgroundColor;}
  function run(){
    var els=[].slice.call(document.querySelectorAll('main > section:not([hidden])'));var ft=document.querySelector('.footer');if(ft)els.push(ft);
    els=[];
    els.forEach(function(el){el.classList.remove('xf-out','xf-in');[].slice.call(el.querySelectorAll(':scope > .xf-wash')).forEach(function(w){w.remove();});});
    function wash(el,where,col){var w=document.createElement('i');w.className='xf-wash xf-'+where;w.setAttribute('aria-hidden','true');
      var st=[0,6,18,38,62,84,100],at=[0,20,38,55,70,84,100];
      w.style.background='linear-gradient('+(where==='bot'?'to bottom':'to top')+','+st.map(function(p,i){return 'color-mix(in srgb,'+col+' '+p+'%,transparent) '+at[i]+'%';}).join(',')+')';
      if(where==='top')el.insertBefore(w,el.firstChild);else el.appendChild(w);}
    var H=Math.round(Math.min(320,Math.max(innerWidth<761?120:170,innerHeight*(innerWidth<761?.2:.3))));
    document.documentElement.style.setProperty('--xfh',H+'px');
    function rgb(s){var x=(s||'').match(/[\d.]+/g);return x?x.slice(0,3).map(Number):[244,236,223];}
    function lum(s){var c=rgb(s);return .2126*c[0]+.7152*c[1]+.0722*c[2];}
    function colorOf(el,edge){var s=solid(el);if(s)return s;
      if(el.classList.contains('reset-split')){var rc=el.querySelector('.rs-copy'),bc=rc&&getComputedStyle(rc).backgroundColor;return bc&&bc!=='rgba(0, 0, 0, 0)'?bc:'rgb(234, 244, 250)';}
      return 'rgb(8, 32, 47)';}
    for(var i=1;i<els.length;i++){
      var a=els[i-1],b=els[i];if(getComputedStyle(b).display==='none')continue;
      if(a.classList.contains('hero')&&home)continue;                 // homepage first section: no fade, the next section slides over it
      var ca=edgeColor(a),cb=colorOf(b);
      if(Math.abs(lum(ca)-lum(cb))<14)continue;                         // same tone: nothing to blend
      if(lum(ca)<lum(cb)){b.classList.add('xf-in');wash(b,'top',ca);}  // the darker colour drifts softly into the lighter section
      else{a.classList.add('xf-out');wash(a,'bot',cb);}
    }
  }
  function edgeColor(el){var c=getComputedStyle(el);if(solid(el)){if(c.backgroundImage&&c.backgroundImage!=='none'){var all=c.backgroundImage.match(/rgba?\([^)]*\)/g);if(all)return all[all.length-1];}return solid(el);}
    if(el.classList.contains('reset-split')){var rc=el.querySelector('.rs-copy'),bc=rc&&getComputedStyle(rc).backgroundColor;return bc&&bc!=='rgba(0, 0, 0, 0)'?bc:'rgb(234, 244, 250)';}
    return 'rgb(8, 32, 47)';}
  var t;function later(){clearTimeout(t);t=setTimeout(run,200);}
  if(document.readyState!=='loading')run();else document.addEventListener('DOMContentLoaded',run);
  addEventListener('load',run);addEventListener('resize',later);
})();

/* Home: the first section's words gently fade away as the next section blends over it */
(function(){
  if(!document.body.classList.contains('home'))return;
  var hero=document.querySelector('.hero .hero-in');if(!hero)return;
  var tick=false;function f(){tick=false;var p=Math.min(1,Math.max(0,scrollY/(innerHeight*.4)));hero.style.opacity=String(1-p);hero.style.transform='translateY('+(-p*24)+'px)';}
  addEventListener('scroll',function(){if(!tick){tick=true;requestAnimationFrame(f);}},{passive:true});f();
})();

/* Between pages: show the beige MONAD screen while the next page loads (menu bar stays) */
(function () {
  var html = document.documentElement;
  if (html.classList.contains('arriving')) {
    var t0 = Date.now(), once = false, done = function () { if (once) return; once = true; setTimeout(function () { html.classList.add('arrived'); setTimeout(function () { html.classList.remove('arriving', 'arrived'); }, 680); }, Math.max(0, 300 - (Date.now() - t0))); };
    var ready = function () { var hm = document.querySelector('.phero .hero-media img, .phero .hero-media video, .hero .hero-media img, .hero .hero-media video');
      if (!hm) return done(); if (hm.tagName === 'IMG' ? (hm.complete && hm.naturalWidth) : hm.readyState >= 2) return done();
      hm.addEventListener(hm.tagName === 'IMG' ? 'load' : 'loadeddata', done, { once: true }); hm.addEventListener('error', done, { once: true }); setTimeout(done, 1800); };
    if (document.readyState === 'complete') ready(); else addEventListener('load', ready);
    setTimeout(done, 4000);
  }
  addEventListener('pageshow', function (e) { if (e.persisted) html.classList.remove('leaving', 'arriving', 'arrived'); });
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    var href = a.getAttribute('href'); if (!href || href.charAt(0) === '#' || /^(mailto|tel|https?:|data:|javascript:)/i.test(href) || /^book\.html/.test(href)) return;
    var url = new URL(href, location.href); if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname) return;
    e.preventDefault();
    try { sessionStorage.setItem('monad-go', '1'); } catch (x) {}
    var navl = a.closest('.nav-links, .sheet'); if (navl) { document.querySelectorAll('.nav-links a[aria-current], .sheet a[aria-current]').forEach(function (x) { x.removeAttribute('aria-current'); }); a.setAttribute('aria-current', 'page'); }
    /* no loading screen */
    location.href = url.href;
  });
})();

/* Monad Room: one big open card that loops. Pick a card and the ones before it slide away left and join the end of the row. */
(function () {
  var sec = document.querySelector('.room-c'); if (!sec) return;
  var t = sec.querySelector('.rc-track'), busy = false, MS = 720, dots = [];
  function setup() { [].slice.call(t.querySelectorAll('.rc-card')).forEach(function (c, k) { c.dataset.k = k; }); dots = [].slice.call(sec.querySelectorAll('.rc-dots i'));
    dots.forEach(function (d, j) { d.onclick = function () { var k = row().findIndex(function (c) { return +c.dataset.k === j; }); if (k > 0) fwd(k); }; }); }
  setup();
  function row() { return [].slice.call(t.querySelectorAll('.rc-card')); }
  function mark() { var r = row(); r.forEach(function (c, k) { c.classList.toggle('on', k === 0); c.classList.remove('past'); });
    dots.forEach(function (d, k) { d.classList.toggle('on', k === +r[0].dataset.k); }); }
  function fwd(n) { if (busy || n <= 0) return; busy = true; var r = row(), gone = r.slice(0, n);
    gone.forEach(function (c) { c.classList.add('past'); c.classList.remove('on'); }); r[n].classList.add('on');
    setTimeout(function () { gone.forEach(function (c) { c.style.transition = 'none'; t.appendChild(c); c.classList.remove('past'); void c.offsetWidth; c.style.transition = ''; }); mark(); busy = false; }, MS); }
  function back() { if (busy) return; busy = true; var r = row(), last = r[r.length - 1];
    last.style.transition = 'none'; last.classList.add('past'); t.insertBefore(last, r[0]); void last.offsetWidth; last.style.transition = '';
    requestAnimationFrame(function () { mark(); setTimeout(function () { busy = false; }, MS); }); }
  sec.querySelectorAll('.rc-arrow').forEach(function (b) { b.addEventListener('click', function () { +b.getAttribute('data-d') > 0 ? fwd(1) : back(); }); });
  t.addEventListener('click', function (e) { var c = e.target.closest('.rc-card'); if (!c) return; var k = row().indexOf(c); if (k > 0) { e.preventDefault(); fwd(k); } });
  var x0 = null;
  t.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
  t.addEventListener('pointerup', function (e) { if (x0 === null) return; var dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) dx < 0 ? fwd(1) : back(); });
  t.addEventListener('pointercancel', function () { x0 = null; });
  sec.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') fwd(1); if (e.key === 'ArrowLeft') back(); });
  mark();
  window.__roomsRefresh = function () { setup(); mark(); };
})();

/* Section transitions, mixed per page.
   The big one (a section sliding over the last like a card) is used once per page at most.
   Lift-and-settle, fade-through and soft melt are used at most twice per page, in a different order on every page. */
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var body = document.body, home = body.classList.contains('home'), paper = getComputedStyle(body).backgroundColor;
  var secs = [].slice.call(document.querySelectorAll('main > section:not([hidden])')).filter(function (s) { return s.offsetHeight > 0; });
  if (secs.length < 2) return;
  secs.forEach(function (s, i) { if (getComputedStyle(s).position === 'static') s.style.position = 'relative'; s.style.zIndex = String(2 + i); });
  function lum(c) { var n = (String(c).match(/[\d.]+/g) || [0, 0, 0]).map(Number); return 0.299 * n[0] + 0.587 * n[1] + 0.114 * n[2]; }
  function media(el) { return !!el.querySelector(':scope > .hero-media, :scope > .bg, :scope > .bg-img, :scope > video, :scope > .rs-media'); }
  function colour(el) { var c = getComputedStyle(el).backgroundColor; return (c === 'rgba(0, 0, 0, 0)' || c === 'transparent') ? paper : c; }
  function light(el) { return !media(el) && lum(colour(el)) > 170; }
  var plan = [];
  if (home) {
    var g = function (s) { return document.querySelector(s); };
    var msg = g('#messages'), reset = g('#reset'), room = g('#room'), biz = g('#business'), next = g('#next'), test = g('#test-invite'), teaser = g('.mona-teaser');
    plan = [[g('.hero'), biz, 'card']];
  } else {
    var orders = { 'about': ['lift', 'fade', 'melt'], 'companies': ['fade', 'melt', 'lift'], 'monad-room': ['melt', 'lift', 'fade'],
      'personal-reset': ['fade', 'lift', 'melt'], 'next-chapter': ['lift', 'melt', 'fade'], 'test': ['melt', 'fade', 'lift'], 'event': ['fade', 'lift', 'melt'] };
    var cardAt = { 'about': 2, 'companies': 1, 'monad-room': 3, 'personal-reset': 2, 'next-chapter': 1, 'test': 1, 'event': 2 };
    var key = (location.pathname.split('/').pop() || 'index').replace('.html', '');
    var order = orders[key] || ['lift', 'fade', 'melt'], used = { lift: 0, fade: 0, melt: 0 }, k = 0, cardDone = false;
    for (var i = 1; i < secs.length; i++) {
      var a = secs[i - 1], b = secs[i], pick = null;
      if ((key === 'about' || body.classList.contains('about')) && i === 1) continue;  // About keeps its soft fade into "Hi, I'm Mona"
      for (var t = 0; t < 3 && !pick; t++) {
        var c = order[(k + t) % 3]; if (used[c] >= 2) continue;
        if (c === 'melt' && !(light(a) && light(b) && colour(a) !== colour(b))) continue;
        if (c === 'fade' && media(b)) continue;
        pick = c;
      }
      if (pick && pick !== 'card') { used[pick]++; k++; }
      if (pick) plan.push([a, b, pick]);
    }
  }
  var lifts = [], fades = [], cards = [];
  plan.forEach(function (p) {
    var a = p[0], b = p[1], t = p[2]; if (!a || !b) return;
    if (t === 'card') {
      if (getComputedStyle(b).backgroundColor === 'rgba(0, 0, 0, 0)') b.style.backgroundColor = paper;
      a.style.position = 'sticky'; b.classList.add('ss-card');
      var d = document.createElement('i'); d.className = 'ss-dim'; d.setAttribute('aria-hidden', 'true'); a.appendChild(d);
      cards.push({ a: a, b: b, dim: d });
    }
    if (t === 'lift') { b.classList.add('tr-lift'); b.__under = colour(a); lifts.push(b); }
    if (t === 'fade') { var kids = [].slice.call(b.querySelectorAll(':scope > .wrap > *, :scope > .nc-copy > *, :scope > .nc-photo, :scope > .biz-in > *')); if (!kids.length) kids = [].slice.call(b.children); fades.push({ el: b, kids: kids.slice(0, 8) }); }
    if (t === 'melt') {
      var col = colour(a), w = document.createElement('i'); w.className = 'xf-wash xf-top'; w.setAttribute('aria-hidden', 'true');
      var st = [0, 6, 18, 38, 62, 84, 100], at = [0, 20, 38, 55, 70, 84, 100];
      w.style.background = 'linear-gradient(to top,' + st.map(function (q, j) { return 'color-mix(in srgb,' + col + ' ' + q + '%,transparent) ' + at[j] + '%'; }).join(',') + ')';
      b.classList.add('xf-in'); b.insertBefore(w, b.firstChild);
    }
  });
  function place() { cards.forEach(function (c) { c.a.style.top = Math.min(0, innerHeight - c.a.offsetHeight) + 'px'; }); }
  var tick = false;
  function frame() {
    tick = false; var H = innerHeight;
    cards.forEach(function (c) { var r = Math.max(0, Math.min(1, 1 - c.b.getBoundingClientRect().top / H)); c.dim.style.opacity = (r * 0.4).toFixed(3);
      c.b.style.transform = r < 1 ? 'scale(' + (0.95 + 0.05 * r).toFixed(4) + ')' : ''; });
    lifts.forEach(function (s) { var p = Math.max(0, Math.min(1, 1 - s.getBoundingClientRect().top / H));
      s.style.transform = p < 1 ? 'scale(' + (0.94 + 0.06 * p).toFixed(4) + ')' : ''; s.style.borderRadius = p < 1 ? Math.round(36 * (1 - p)) + 'px' : ''; s.style.boxShadow = p < 1 ? '0 0 0 ' + Math.ceil(innerWidth * 0.04 + 4) + 'px ' + s.__under : ''; });
    fades.forEach(function (f) { var q = Math.max(0, Math.min(1, (H - f.el.getBoundingClientRect().top) / (H * 0.55)));
      f.kids.forEach(function (el, i) { var e = Math.max(0, Math.min(1, q * 1.4 - i * 0.08)); el.style.opacity = e.toFixed(3); el.style.transform = e < 1 ? 'translateY(' + Math.round((1 - e) * 24) + 'px)' : ''; }); });
  }
  addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(frame); } }, { passive: true });
  addEventListener('resize', function () { place(); frame(); });
  addEventListener('load', function () { place(); frame(); });
  place(); frame();
})();

/* Menu bar: settles slightly smaller once you scroll, like iOS */
(function () {
  var w = document.querySelector('.nav-wrap'); if (!w) return; var on = false, t = false;
  function f() { t = false; var s = scrollY > 40; if (s !== on) { on = s; w.classList.toggle('lg-small', s); } }
  addEventListener('scroll', function () { if (!t) { t = true; requestAnimationFrame(f); } }, { passive: true }); f();
})();

/* Menu bar: white words over dark parts of the page, blue words over light parts. It looks at what is really behind the bar
   (three spots along it), not at which section it is in, so white cards, photos and light backgrounds are all read correctly */
(function () {
  var w = document.querySelector('.nav-wrap'), nav = w && w.querySelector('.nav'); if (!nav) return;
  function rgba(c) { var n = (String(c).match(/[\d.]+/g) || []).map(Number); return n.length >= 3 ? { r: n[0], g: n[1], b: n[2], a: n.length > 3 ? n[3] : 1 } : null; }
  function L(c) { return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b; }
  function shade(el) { // light value (0 dark … 255 light) of what this element shows, or null when it is see-through
    var cs = getComputedStyle(el);
    if (+cs.opacity < 0.15 || cs.visibility === 'hidden') return null;
    if (el.tagName === 'VIDEO' || el.tagName === 'IMG') { return 60; }   // read the real picture behind the bar
    if (el.tagName === 'CANVAS') return 70;
    var bi = cs.backgroundImage;
    if (bi && bi !== 'none') { if (/url\(/.test(bi)) return 70; var cols = bi.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}/gi); if (cols) { var s = 0, k = 0; cols.forEach(function (x) { var c = rgba(x); if (c && c.a > 0.3) { s += L(c); k++; } }); if (k) return s / k; } }
    var c = rgba(cs.backgroundColor); if (c && c.a > 0.5) return L(c);
    return null; }
  var cv = document.createElement('canvas'); cv.width = 24; cv.height = 6; var cx = cv.getContext('2d', { willReadFrequently: true }), PX = 0, PY = 0;
  function pix(el) { // average light of the picture right under the bar, allowing for object-fit: cover
    try { var iw = el.videoWidth || el.naturalWidth, ih = el.videoHeight || el.naturalHeight; if (!iw || !ih || (el.tagName === 'VIDEO' && el.readyState < 2)) return null;
      var r = el.getBoundingClientRect(), s = Math.max(r.width / iw, r.height / ih), ox = r.left + (r.width - iw * s) / 2, oy = r.top + (r.height - ih * s) / 2;
      var nr = nav.getBoundingClientRect(), sx = (PX - nr.width * 0.15 - ox) / s, sy = (nr.top - oy) / s, sw = nr.width * 0.3 / s, sh = nr.height / s;
      sx = Math.max(0, Math.min(iw - 1, sx)); sy = Math.max(0, Math.min(ih - 1, sy)); sw = Math.max(1, Math.min(iw - sx, sw)); sh = Math.max(1, Math.min(ih - sy, sh));
      cx.drawImage(el, sx, sy, sw, sh, 0, 0, 24, 6); var d = cx.getImageData(0, 0, 24, 6).data, t = 0;
      for (var i = 0; i < d.length; i += 4) t += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      var v = t / (d.length / 4), sh2 = getComputedStyle(el.parentElement).getPropertyValue('--veil'); return v * (sh2 ? +sh2 : 0.85); } catch (e) { return null; } }
  function under(x, y) { PX = x; PY = y; var els = document.elementsFromPoint(x, y);
    for (var i = 0; i < els.length; i++) { var e = els[i]; if (w.contains(e) || e === document.documentElement) continue; if (e.closest('.pr-float, .chapters, .me-modal, .sheet')) continue;
      var v = shade(e); if (v !== null) return v; }
    return L(rgba(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255 }); }
  var t = false, cur = null;
  function f() { t = false; var r = nav.getBoundingClientRect(), y = r.top + r.height / 2, xs = [r.left + r.width * 0.2, r.left + r.width * 0.5, r.left + r.width * 0.8];
    var v = xs.map(function (x) { return under(x, y); }).sort(function (a, b) { return a - b; })[1];   // the middle of three, so one bright spot does not flip it
    var d = cur ? v < 150 : v < 125;   // a little hysteresis so it does not flicker at the edges
    if (d !== cur) { cur = d; w.classList.toggle('lg-dark', d); } }
  addEventListener('scroll', function () { if (!t) { t = true; requestAnimationFrame(f); } }, { passive: true });
  addEventListener('resize', f); addEventListener('load', f); setInterval(f, 700); f();
})();

/* Personal Reset: the card appears once the video has come up the screen */
(function () {
  var s = document.querySelector('#reset.pr-full'); if (!s) return; var t = false;
  function f() { t = false; var r = s.getBoundingClientRect(); s.classList.toggle('pr-show', r.top < innerHeight * 0.45 && r.bottom > (innerWidth <= 1024 ? innerHeight - 8 : 0)); }
  addEventListener('scroll', function () { if (!t) { t = true; requestAnimationFrame(f); } }, { passive: true }); addEventListener('resize', f); f();
})();


/* Phones: videos play silently inline with no play button; if a phone won't autoplay (e.g. Low Power Mode) the still picture stays instead.
   Photos that fail to load get one more try before giving up. */
(function () {
  document.querySelectorAll('video').forEach(function (v) {
    v.muted = true; v.defaultMuted = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', ''); v.removeAttribute('controls');
    if (!v.hasAttribute('loop')) v.loop = true;
    var tries = 0;
    v.addEventListener('error', function () { if (tries++ < 1 && v.dataset.src) { setTimeout(function () { v.src = v.dataset.src + (v.dataset.src.indexOf('?') > -1 ? '&' : '?') + 'r=1'; v.load(); v.play().catch(function () {}); }, 800); } }, true);
  });
  var kick = function () { document.querySelectorAll('video').forEach(function (v) { if (v.src && v.paused) { var r = v.getBoundingClientRect(); if (r.bottom > -200 && r.top < innerHeight + 200) v.play().catch(function () {}); } }); };
  ['touchstart', 'scroll'].forEach(function (ev) { addEventListener(ev, kick, { passive: true, once: ev === 'touchstart' }); });
  document.querySelectorAll('img').forEach(function (im) {
    var retry = function () { if (im.dataset.retried) return; im.dataset.retried = '1'; var s = im.currentSrc || im.src; im.removeAttribute('srcset'); setTimeout(function () { im.classList.remove('broken'); im.src = s + (s.indexOf('?') > -1 ? '&' : '?') + 'r=1'; }, 600); };
    if (im.complete && im.src && !im.naturalWidth) retry(); else im.addEventListener('error', retry);
    im.addEventListener('load', function () { im.classList.remove('broken'); });
  });
})();


/* Personal Reset → Monad Room → MONAD at Work → The Next Chapter: one still screen; each part holds, then its picture blurs into the next and the words cross-fade */
(function () {
  var sc = document.querySelector('.scene'); if (!sc) return;
  var ms = [].slice.call(sc.querySelectorAll('.scene-media')), cs = [].slice.call(sc.querySelectorAll('.scene-card')), dots = [].slice.call(sc.querySelectorAll('.sc-dots i')), n = ms.length, t = false;
  var last = ms[n - 1], lastC = cs[n - 1];
  function f() { t = false; var r = sc.getBoundingClientRect(), span = sc.offsetHeight - innerHeight; if (span <= 0) return;
    var p = Math.max(0, Math.min(1, -r.top / span));
    var tw = sc.querySelector('.join-wash.top'), bw = sc.querySelector('.join-wash.bottom');
    if (tw) tw.style.opacity = Math.max(0, 1 - p / 0.06).toFixed(3);
    var tail = Math.max(0, Math.min(1, (p - 0.88) / 0.12)), body = p / 0.88 * (n - 1);   // the first 88% walks through the parts, the rest lets the last one slide away
    var k = Math.min(n - 1, Math.floor(body)), x = body - k, q = x * x * (3 - 2 * x); // one scroll moves a whole part: the pictures blur across during the move
    if (k === n - 1) q = 0;
    ms.forEach(function (m, i) { var o = i === k ? 1 - q : i === k + 1 ? q : 0, bl = i === k ? q * 14 : i === k + 1 ? (1 - q) * 14 : 14;
      m.style.opacity = o.toFixed(3); m.style.filter = 'none'; });
    var cur = q < 0.5 ? k : k + 1;
    cs.forEach(function (c, i) { c.classList.toggle('on', i === cur); });
    dots.forEach(function (d, i) { d.classList.toggle('on', i === cur); });
    var fl = document.querySelector('.pr-float'); if (fl) { var showF = cur === 0 && r.top < innerHeight * 0.3 && r.bottom > innerHeight * 0.7; fl.classList.toggle('on', showF); fl.setAttribute('aria-hidden', showF ? 'false' : 'true'); fl.tabIndex = showF ? 0 : -1; }
    last.style.transform = 'translateY(' + (-tail * 22).toFixed(2) + '%)';
    var shift = tail * 0.22 * last.offsetHeight;
    if (tail > 0) { lastC.style.transition = 'opacity .45s ease'; lastC.style.transform = 'translateY(' + (-shift).toFixed(1) + 'px)'; } else { lastC.style.transition = ''; lastC.style.transform = ''; }
    if (bw) { bw.style.opacity = Math.min(1, tail * 1.6).toFixed(3); bw.style.height = (16 + tail * 46).toFixed(1) + 'vh'; } }
  dots.forEach(function (d, i) { var jump = function () { var y = sc.getBoundingClientRect().top + scrollY + (sc.offsetHeight - innerHeight) * 0.88 * i / (n - 1);
      if (window.__monadGo) window.__monadGo(Math.round(y)); else scrollTo({ top: y, behavior: 'smooth' }); };
    d.addEventListener('click', jump); d.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jump(); } }); });
  addEventListener('scroll', function () { if (!t) { t = true; requestAnimationFrame(f); } }, { passive: true }); addEventListener('resize', f); f();
})();

/* Testimonials: one screen. A click or tap peels the top note off like a sticker, corner first, and shows the next one; the boat sails on a little each time */
(function () {
  var sec = document.querySelector('.tn'); if (!sec) return;
  var table = sec.querySelector('.tn-table'), ns = [].slice.call(sec.querySelectorAll('.note')), cnt = sec.querySelector('.tn-count'), boat = sec.querySelector('.mg-boat'),
      N = ns.length, tilt = [-3, 2.5, -1.5, 3.5, -2.5, 2], k = 0, lock = false, trip = 0;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tf(j, d) { return 'rotate(' + tilt[j % 6] + 'deg) translateY(' + Math.min(3, d) * 6 + 'px)'; }
  function lay() { ns.forEach(function (n, j) { var d = (j - k + N) % N; n.style.zIndex = 20 - d; n.style.transform = tf(j, d); n.style.opacity = d > 3 ? '0' : '1'; n.style.clipPath = ''; });
    if (cnt) cnt.textContent = ('0' + (k + 1)).slice(-2) + ' / ' + ('0' + N).slice(-2); }
  function sail() { if (!boat) return; trip++; var w = sec.clientWidth, x = (0.08 + ((trip * 0.13) % 0.8)) * w;
    boat.style.setProperty('--bx', Math.round(x) + 'px'); boat.classList.add('sail'); setTimeout(function () { boat.classList.remove('sail'); }, 1600); }
  // the part of the note on one side of the fold line x + y = c
  function cut(W, H, c, keep) { var P = [[0, 0], [W, 0], [W, H], [0, H]], out = [], i, a, b, ia, ib;
    var inside = function (p) { return keep ? p[0] + p[1] <= c : p[0] + p[1] >= c; };
    for (i = 0; i < 4; i++) { a = P[i]; b = P[(i + 1) % 4]; ia = inside(a); ib = inside(b);
      if (ia) out.push(a);
      if (ia !== ib) { var t = (c - a[0] - a[1]) / ((b[0] + b[1]) - (a[0] + a[1])); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
    return out; }
  var poly = function (pts) { return pts.length ? 'polygon(' + pts.map(function (p) { return p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px'; }).join(',') + ')' : 'polygon(0 0,0 0,0 0)'; };
  function next() { if (lock) return; lock = true; sail(); var top = ns[k];
    if (still || !top.animate) { k = (k + 1) % N; lay(); lock = false; return; }
    var base = top.style.transform; top.classList.add('peeling'); top.style.transformOrigin = '0% 0%';
    // a sticker: the far corner lifts and curls first, then the whole note comes away and drifts off
    var an = top.animate([
      { transform: base, boxShadow: '0 26px 44px -22px rgba(0,10,20,.6)', offset: 0 },
      { transform: base + ' rotate3d(1,-1,0,-14deg)', boxShadow: '0 34px 50px -20px rgba(0,10,20,.55)', offset: 0.28 },
      { transform: base + ' translate(10%,2%) rotate(5deg) rotate3d(1,-1,0,-32deg)', boxShadow: '0 44px 60px -18px rgba(0,10,20,.45)', offset: 0.55, opacity: 1 },
      { transform: base + ' translate(75%,14%) rotate(16deg) rotate3d(1,-1,0,-55deg)', boxShadow: '0 60px 70px -20px rgba(0,10,20,.25)', opacity: 0, offset: 1 }
    ], { duration: 1050, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' });
    an.onfinish = function () { an.cancel(); top.classList.remove('peeling'); top.style.transformOrigin = ''; k = (k + 1) % N; lay(); lock = false; }; }
  table.setAttribute('role', 'button'); table.tabIndex = 0; table.setAttribute('aria-label', 'Show the next message');
  table.addEventListener('click', next); table.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); } });
  lay();
})();


/* Soft joins: the still scene fades in from Monad Room and out into what follows; every footer blends from the colour just above it */
(function () {
  function colOf(el) { var c = el && getComputedStyle(el).backgroundColor; return (!c || c === 'rgba(0, 0, 0, 0)') ? getComputedStyle(document.body).backgroundColor : c; }
  function wash(host, col, where, h) { var w = document.createElement('i'); w.className = 'join-wash ' + where; w.setAttribute('aria-hidden', 'true');
    w.style.cssText = 'position:absolute;left:0;right:0;height:' + h + ';pointer-events:none;z-index:4;' + (where === 'top' ? 'top:0;' : 'bottom:0;') +
      'background:linear-gradient(' + (where === 'top' ? 'to bottom' : 'to top') + ',' + [[100, 0], [94, 12], [80, 26], [60, 42], [38, 58], [19, 73], [7, 87], [0, 100]].map(function (q) { return 'color-mix(in srgb,' + col + ' ' + q[0] + '%,transparent) ' + q[1] + '%'; }).join(',') + ')';
    host.appendChild(w); }
  var sc = document.querySelector('.scene');
  if (sc) { var stage = sc.querySelector('.scene-stage');
    wash(stage, colOf(sc.previousElementSibling), 'top', 'clamp(90px,16vh,180px)');
    var nx = sc.nextElementSibling; while (nx && nx.offsetHeight === 0) nx = nx.nextElementSibling;
    wash(stage, colOf(nx), 'bottom', 'clamp(90px,16vh,180px)'); }
  var ft = document.querySelector('.footer'); if (ft) { var pv = ft.previousElementSibling; if (pv && pv.tagName === 'MAIN') { var ss = [].slice.call(pv.querySelectorAll(':scope > section')); if (document.querySelector('.test-page')) ss = ss.filter(function (x) { return !x.hidden && x.offsetHeight > 0; }); pv = ss[ss.length - 1]; }
    wash(ft, colOf(pv), 'top', document.body.classList.contains('home') ? 'clamp(140px,26vh,280px)' : 'clamp(90px,14vh,170px)'); }
})();


/* menu bar: remember when the person is actually scrolling, so page shifts (photos loading, taps) don't open and close it */
(function () {
  var mark = function () { window.__navTouch = Date.now(); };
  ['touchmove', 'wheel', 'keydown'].forEach(function (ev) { addEventListener(ev, mark, { passive: true }); });
  addEventListener('scroll', function () { if (Date.now() - (window.__navTouch || 0) < 1500) mark(); }, { passive: true });
  var wrap = document.querySelector('.nav-wrap');
  if (wrap) new MutationObserver(function () { if (wrap.__refit && !wrap.classList.contains('shrink')) { wrap.__refit = false; dispatchEvent(new Event('load')); } }).observe(wrap, { attributes: true, attributeFilter: ['class'] });
})();

/* pages open faster: start fetching a page as soon as a finger or mouse touches its link */
(function () {
  var done = {};
  function pre(e) { var a = e.target.closest && e.target.closest('a[href]'); if (!a) return; var u; try { u = new URL(a.href, location.href); } catch (x) { return; }
    if (u.origin !== location.origin || !/\.html$|\/$/.test(u.pathname) || done[u.pathname]) return; done[u.pathname] = 1;
    var l = document.createElement('link'); l.rel = 'prefetch'; l.href = u.pathname; document.head.appendChild(l); }
  addEventListener('pointerover', pre, { passive: true }); addEventListener('touchstart', pre, { passive: true });
})();


/* "Book your reset now": a glass pill slides up from the bottom while Personal Reset is on screen, and slides back down once you scroll past */
(function () {
  var s = document.querySelector('#reset'), b = document.querySelector('.pr-float'); if (!s || !b) return; var t = false, on = false;
  function f() { t = false; var r = s.getBoundingClientRect(), show = r.top < innerHeight * 0.55 && r.bottom > innerHeight * 0.45;
    if (show !== on) { on = show; b.classList.toggle('on', show); b.setAttribute('aria-hidden', String(!show)); b.tabIndex = show ? 0 : -1; } }
  addEventListener('scroll', function () { if (!t) { t = true; requestAnimationFrame(f); } }, { passive: true }); addEventListener('resize', f); f();
})();

/* soft join: on laptops the beige Personal Reset melts into Monad Room instead of a hard line */
(function () {
  var a = document.querySelector('#reset'), b = document.querySelector('#room'); if (!a || !b || innerWidth <= 1024) return;
  var col = getComputedStyle(a).backgroundColor; var n = (col.match(/[\d.]+/g) || [0, 0, 0]).map(Number); if (0.299 * n[0] + 0.587 * n[1] + 0.114 * n[2] < 170) return;
  var w = document.createElement('i'); w.className = 'xf-wash xf-top'; w.setAttribute('aria-hidden', 'true');
  w.style.cssText = 'position:absolute;left:0;right:0;top:0;height:clamp(100px,16vh,180px);pointer-events:none;z-index:1;background:linear-gradient(to bottom,' + col + ',color-mix(in srgb,' + col + ' 50%,transparent) 45%,transparent)';
  if (getComputedStyle(b).position === 'static') b.style.position = 'relative'; b.insertBefore(w, b.firstChild);
})();


/* Personal Reset on phones and tablets: the video holds still for a while before Monad Room comes, like MONAD at Work and The Next Chapter */
(function () {
  var s = document.querySelector('body.home #reset.pr-full'), m = s && s.querySelector('.rs-media'); if (!m) return;
  var sp = document.createElement('div'); sp.className = 'pr-spacer'; sp.setAttribute('aria-hidden', 'true'); s.appendChild(sp);
  function fit() { if (innerWidth > 1024) { m.style.removeProperty('top'); var st0 = s.querySelector('.pr-stick'); if (st0) st0.style.removeProperty('top'); sp.style.height = '0'; s.classList.remove('pr-holding'); return; }
    s.classList.add('pr-holding'); m.style.setProperty('top', Math.min(0, innerHeight - m.offsetHeight) + 'px', 'important'); sp.style.height = Math.round(innerHeight * 0.8) + 'px'; var st = s.querySelector('.pr-stick'); if (st) st.style.setProperty('top', innerHeight + 'px', 'important'); }
  fit(); addEventListener('resize', fit); addEventListener('load', fit);
  s.querySelectorAll('video').forEach(function (v) { v.addEventListener('loadedmetadata', fit); });
})();


/* Homepage: one scroll = the next part, straight away. The first nudge of a wheel or swipe moves at once; the rest of that same
   gesture (a trackpad keeps gliding) is ignored, so one swipe never skips ahead; a new swipe moves again. After the last part the page scrolls freely. */
(function () {
  if (!document.body.classList.contains('home')) { window.__monadGo = function (y) { scrollTo({ top: y, behavior: 'smooth' }); }; return; }
  var sc = document.querySelector('.scene'), tn = document.querySelector('.tn'); if (!sc || !tn) return;
  document.documentElement.style.scrollBehavior = 'auto';
  var stops = [];
  function top(el) { return el.getBoundingClientRect().top + scrollY; }
  function build() { stops = [0];
    var n = sc.querySelectorAll('.scene-media').length, s0 = top(sc), span = sc.offsetHeight - innerHeight;
    for (var i = 0; i < n; i++) stops.push(Math.round(s0 + span * 0.88 * i / (n - 1)));
    stops.push(Math.round(top(tn))); for (var nx = tn.nextElementSibling; nx; nx = nx.nextElementSibling) if (nx.offsetHeight > 80 && !nx.hidden) stops.push(Math.round(top(nx)));
    stops.push(Math.max(0, document.documentElement.scrollHeight - innerHeight)); stops = stops.map(function (v) { return Math.min(v, document.documentElement.scrollHeight - innerHeight); });
    stops.sort(function (a, b) { return a - b; }); stops = stops.filter(function (v, i) { return !i || v - stops[i - 1] > 120; }); }
  build(); addEventListener('resize', build); addEventListener('load', build);
  var busy = false, until = 0, lastT = 0, lastA = 0, raf = 0;
  function go(y) { cancelAnimationFrame(raf); busy = true; var from = scrollY, d = y - from, t0 = performance.now(), dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 560;
    (function f(now) { var x = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - x, 3);   // quick start, soft landing
      scrollTo(0, Math.round(from + d * e)); if (x < 1) raf = requestAnimationFrame(f); else { busy = false; until = Date.now() + 60; } })(t0); }
  window.__monadGo = function (y) { go(y); };
  var last = function () { return stops[stops.length - 1]; };
  function target(dir) { var y = scrollY, i;
    if (dir > 0) { for (i = 0; i < stops.length; i++) if (stops[i] > y + 4) return stops[i]; }
    else { for (i = stops.length - 1; i >= 0; i--) if (stops[i] < y - 4) return stops[i]; }
    return null; }
  function inZone(dir) { return dir > 0 ? scrollY < last() - 4 : scrollY <= last() + 40; }
  function locked() { return document.documentElement.classList.contains('me-open') || document.querySelector('.bk-modal:not([hidden]), .me-modal:not([hidden]), .sheet:not([hidden])'); }
  addEventListener('wheel', function (e) {
    if (locked() || e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    var dir = e.deltaY > 0 ? 1 : -1; if (!inZone(dir)) return;
    var t = target(dir); if (t === null) return;
    e.preventDefault();
    var now = Date.now(), ad = Math.abs(e.deltaY) * (e.deltaMode ? 30 : 1), gap = now - lastT; lastT = now;
    var fresh = gap > 90 || ad > lastA * 1.25 + 2; lastA = ad;   // a new swipe or wheel turn, not the glide of the last one
    if (busy || now < until || !fresh) return;
    go(t);
  }, { passive: false });
  var ty = null;
  addEventListener('touchstart', function (e) { ty = e.touches.length === 1 ? e.touches[0].clientY : null; }, { passive: true });
  addEventListener('touchmove', function (e) { if (ty === null || locked()) return; var dy = ty - e.touches[0].clientY, dir = dy > 0 ? 1 : -1;
    if (Math.abs(dy) > 4 && inZone(dir) && (busy || target(dir) !== null)) e.preventDefault(); }, { passive: false });
  addEventListener('touchend', function (e) { if (ty === null || locked()) return; var dy = ty - e.changedTouches[0].clientY, dir = dy > 0 ? 1 : -1; ty = null;
    if (Math.abs(dy) < 24 || busy || !inZone(dir)) return; var t = target(dir); if (t !== null) go(t); }, { passive: true });
  addEventListener('keydown', function (e) { if (locked() || /input|textarea|select/i.test(e.target.tagName || '') || e.target.isContentEditable) return;
    var k = e.key, dir = (k === 'ArrowDown' || k === 'PageDown' || (k === ' ' && !e.shiftKey)) ? 1 : (k === 'ArrowUp' || k === 'PageUp' || (k === ' ' && e.shiftKey)) ? -1 : 0;
    if (!dir || !inZone(dir)) return; var t = target(dir); if (t === null) return; e.preventDefault(); if (!busy) go(t); });
})();

/* Low Power Mode (and any phone that blocks moving video): show still pictures instead, with no play button on top.
   The first picture is the sea video's own frame; every other video falls back to its poster picture. */
(function () {
  var root = document.documentElement, done = false;
  function stills() { if (done) return; done = true; root.classList.add('no-autoplay');
    var hi = document.querySelector('body.home .hero .hero-media img'); if (hi) { hi.removeAttribute('srcset'); hi.src = 'hero-still-lp.jpg'; }
    document.querySelectorAll('video').forEach(function (v) { try { v.pause(); } catch (e) {}
      var p = v.parentElement, pic = v.getAttribute('poster');
      if (p && pic && !p.querySelector('img')) { p.style.backgroundImage = 'url("' + pic + '")'; p.style.backgroundSize = 'cover'; p.style.backgroundPosition = 'center'; } }); }
  var v = document.querySelector('.hero video, .phero video'); if (!v) v = document.querySelector('video');
  if (!v) return;
  try { var pr = v.play(); if (pr && pr.catch) pr.catch(function (e) { if (e && e.name === 'NotAllowedError') stills(); }); } catch (e) {}
  // if it still has not moved after a few seconds although the page is open and visible, treat it as blocked
  setTimeout(function () { if (!document.hidden && v.paused && v.currentTime === 0 && v.readyState >= 2) stills(); }, 3500);
  addEventListener('touchstart', function once() { if (done) return; var q = v.play(); if (q && q.catch) q.catch(function () { stills(); }); removeEventListener('touchstart', once); }, { passive: true });
})();

/* Liquid glass: on browsers that can do it (Chrome, Edge), the menu bar and the homepage boxes bend the picture behind them at their edges, like a thick lens */
(function () {
  if (!window.chrome || !CSS.supports('backdrop-filter', 'blur(1px)')) return;
  var n = 128, c = document.createElement('canvas'); c.width = c.height = n; var x = c.getContext('2d'), im = x.createImageData(n, n), e = 0.22;
  function bend(t) { if (t < e) { var s = 1 - t / e; return -s * s; } if (t > 1 - e) { var s2 = 1 - (1 - t) / e; return s2 * s2; } return 0; }
  for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) { var k = (j * n + i) * 4, fx = bend(i / (n - 1)), fy = bend(j / (n - 1));
    im.data[k] = 128 + 127 * fx; im.data[k + 1] = 128 + 127 * fy; im.data[k + 2] = 128; im.data[k + 3] = 255; }
  x.putImageData(im, 0, 0);
  var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'); svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true'); svg.style.position = 'absolute';
  svg.innerHTML = '<filter id="lg-refract" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB" filterUnits="objectBoundingBox">' +
    '<feImage href="' + c.toDataURL() + '" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map"/>' +
    '<feDisplacementMap in="SourceGraphic" in2="map" scale="36" xChannelSelector="R" yChannelSelector="G"/></filter>';
  document.body.appendChild(svg); document.documentElement.classList.add('lg-refract');
})();
