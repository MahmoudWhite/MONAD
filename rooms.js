/* MONAD content: shows what Mona sets up in her space — Monad Room evenings, her "Hi, I'm Mona" words and photo, and the test.
   Source: content.json on the site (what everyone sees); on Mona's own device her newer saved preview is used. */
(function () {
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var PICS = ['2422290', '6125822', '5007545', '4450097', '3182772', '4993111'];
  var pic = function (i, w) { return 'https://images.pexels.com/photos/' + PICS[i % PICS.length] + '/pexels-photo-' + PICS[i % PICS.length] + '.jpeg?auto=compress&cs=tinysrgb&w=' + w; };
  var day = function (r, o) { if (!r.date) return ''; var d = new Date(r.date + 'T' + (r.time || '12:00')); return isNaN(d) ? r.date : d.toLocaleDateString('en-GB', o); };
  var hour = function (r) { if (!r.time) return ''; var d = new Date('2000-01-01T' + r.time); return isNaN(d) ? r.time : d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase(); };
  var where = function (r) { return r.mode === 'online' ? 'Online' : (r.place || ''); };
  var upcoming = function (list) { var today = new Date(); today.setHours(0, 0, 0, 0);
    return list.filter(function (r) { var d = r.date || (r.status === 'postponed' ? '' : null); if (!d) return r.status === 'postponed' || !r.date; var end = new Date(d + 'T' + (r.time || '23:59')); end.setHours(end.getHours() + 3); return end >= new Date(); }).sort(function (a, b) { return (a.date || '9').localeCompare(b.date || '9'); }); };

  function getJSON(u) { return fetch(u, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }
  function load() {
    var pv = function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (x) { return null; } };
    var mine = pv('monad-content-preview') || pv('monad-rooms-preview');
    return getJSON('content.json').catch(function () { return getJSON('rooms.json'); }).catch(function () { return null; })
      .then(function (site) { if (mine && (!site || (mine.updated || '') > (site.updated || ''))) return mine; return site || mine; });
  }

  // homepage: the Monad Room cards
  function cards(list) {
    var sec = document.querySelector('.room-c'); if (!sec) return;
    var t = sec.querySelector('.rc-track'), dots = sec.querySelector('.rc-dots'); if (!t) return;
    list = upcoming(list); if (!list.length) return;
    t.innerHTML = list.map(function (r, i) {
      return '<article class="rc-card' + (i === 0 ? ' on' : '') + '" data-i="' + i + '">' + (r.photo ? '<img src="' + r.photo + '" alt="" loading="lazy" decoding="async">' : '<img src="' + pic(i, 1200) + '" srcset="' + pic(i, 700) + ' 700w, ' + pic(i, 1200) + ' 1200w" sizes="(max-width:760px) 90vw, 60vw" alt="" loading="lazy" decoding="async">') +
        '<div class="rc-info"><div class="rc-glass">' + (i === 0 ? '<span class="rc-next">Next up</span>' : '') +
        (r.room ? '<p class="rc-room">' + esc(r.room) + '</p>' : '') + (r.status === 'cancelled' ? '<span class="rc-flag">Cancelled</span>' : r.status === 'postponed' ? '<span class="rc-flag">Postponed to ' + esc(day(r, { weekday: 'short', day: 'numeric', month: 'short' })) + '</span>' : '') + '<h3>' + esc(r.title || 'Monad Room') + '</h3>' +
        '<ul class="rc-meta">' + [day(r, { weekday: 'short', day: 'numeric', month: 'short' }), hour(r), where(r)].filter(Boolean).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
        '<a class="rc-more" href="event.html?e=' + encodeURIComponent(r.id) + '" data-ev="' + esc(r.id) + '">Learn more <span aria-hidden="true">→</span></a></div>' +
        '<span class="rc-mini"><b>' + esc(day(r, { day: 'numeric' })) + '</b> ' + esc(day(r, { month: 'short' })) + '</span></div></article>';
    }).join('');
    if (dots) dots.innerHTML = list.map(function (_, i) { return '<i' + (i === 0 ? ' class="on"' : '') + '></i>'; }).join('');
    if (window.__roomsRefresh) window.__roomsRefresh();
  }

  // event page: everything about one evening
  function evening(list) {
    if (!/event\.html/.test(location.pathname)) return;
    var id = new URLSearchParams(location.search).get('e'), r = list.filter(function (x) { return String(x.id) === String(id); })[0]; if (!r) return;
    var q = function (s) { return document.querySelector(s); };
    var set = function (s, v) { var e = q(s); if (e && v) e.textContent = v; };
    document.title = (r.title || 'Monad Room') + ' — MONAD';
    set('.phero .ev-n', day(r, { day: 'numeric', month: 'long' }));
    var h1 = q('.phero h1'); if (h1 && r.title) h1.innerHTML = '<span class="words">' + r.title.split(/\s+/).map(function (w, i) { return '<span class="w" style="--i:' + i + '">' + esc(w) + '</span>'; }).join(' ') + '</span>';
    set('.phero .lead', r.lead);
    if (r.status) { var note = document.createElement('div'); note.className = 'ev-status';
      note.textContent = r.status === 'cancelled' ? 'This evening has been cancelled.' : ('Postponed to ' + day(r, { weekday: 'long', day: 'numeric', month: 'long' }) + '.');
      var hc = q('.phero .hero-copy'); if (hc) hc.insertBefore(note, hc.firstChild); }
    if (r.photo) { var hm = q('.phero .hero-media'); if (hm) hm.innerHTML = '<img src="' + r.photo + '" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">'; }
    var facts = q('.ev-facts'); if (facts) facts.innerHTML =
      '<div><span>Date</span><strong>' + esc(day(r, { day: 'numeric', month: 'long', year: 'numeric' }) || '—') + '</strong></div>' +
      '<div><span>Time</span><strong>' + esc(hour(r) || '—') + '</strong></div>' +
      '<div><span>Where</span><strong>' + (r.mode === 'online' ? 'Online' : esc(r.place || '—')) + '</strong></div>' +
      '<div><span>Seats</span><strong>' + (r.seats ? esc(r.seats) + ' places' : '—') + '</strong></div>';
    set('.ev-about .h2', r.short);
    var copy = q('.ev-copy'); if (copy && r.text) copy.innerHTML = r.text.split(/\n{2,}/).map(function (p, i) { return '<p' + (i === 0 ? ' class="lead" style="color:var(--ink)"' : '') + '>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join('');
    // Mona's own sections, in her order
    var old = q('#expect'); if (old) {
      var html = (r.sections || []).map(function (s, k) {
        var items = (s.items || []).filter(function (it) { return it.h || it.t; });
        var body = s.kind === 'list'
          ? '<ul class="ev-list">' + items.map(function (it) { return '<li><strong>' + esc(it.h) + '</strong>' + (it.t ? '<span>' + esc(it.t) + '</span>' : '') + '</li>'; }).join('') + '</ul>'
          : '<div class="steps">' + items.map(function (it, i) { return '<div class="step" style="--i:' + i + '"><span class="n">' + String(i + 1).padStart(2, '0') + '</span><h3 class="h3">' + esc(it.h) + '</h3>' + (it.t ? '<p>' + esc(it.t) + '</p>' : '') + '</div>'; }).join('') + '</div>';
        return '<section class="sec' + (k % 2 === 0 ? ' sandband' : '') + '"' + (k === 0 ? ' id="expect"' : '') + (k % 2 === 0 ? ' style="background:var(--paper-2)"' : '') + '><div class="wrap"><div class="head"><p class="eyebrow">' + esc(s.label || (s.kind === 'list' ? 'Details' : 'What to expect')) + '</p><h2 class="h2">' + esc(s.title || '') + '</h2></div>' + body + '</div></section>';
      }).join('');
      var box = document.createElement('div'); box.innerHTML = html; while (box.firstChild) old.parentNode.insertBefore(box.firstChild, old); old.remove();
    }
    // "Save your place" always stays
    var cta = q('.ev-cta'); if (cta) {
      var line = cta.querySelector('.lead'); if (line) line.textContent = r.reserve || ((r.seats ? r.seats + ' places. ' : '') + (r.mode === 'online' ? 'Online — you get the link when you reserve.' : (r.place ? 'At ' + r.place + '.' : '')));
      var wa = 'https://wa.me/96179164249?text=' + encodeURIComponent('Hi Mona, I would like to save my place at ' + (r.title || 'Monad Room') + (r.date ? ' on ' + day(r, { day: 'numeric', month: 'long' }) : '') + '.');
      if (r.status === 'cancelled') { document.querySelectorAll('.ev-cta .btn-solid, .phero .hero-btns .btn-light').forEach(function (a) { a.remove(); }); if (line) line.textContent = 'This evening has been cancelled. Keep an eye on the next Monad Room.'; return; }
      document.querySelectorAll('.ev-cta .btn-solid, .phero .hero-btns .btn-light').forEach(function (a) { a.href = wa; a.target = '_blank'; a.rel = 'noopener'; a.firstChild.nodeValue = 'Save your place '; });
    }
  }


  // Monad Room page: every evening shown in full on the page, with a "Reserve your spot" button
  function roomList(list) {
    var box = document.querySelector('.mr-evs'); if (!box) return; var up = upcoming(list); if (!up.length) return;
    box.innerHTML = up.map(function (r, i) {
      var cx = r.status === 'cancelled', pp = r.status === 'postponed';
      var wa = 'https://wa.me/96179164249?text=' + encodeURIComponent('Hi Mona, I would like to reserve my spot at ' + (r.title || 'Monad Room') + (r.date ? ' on ' + day(r, { day: 'numeric', month: 'long' }) : '') + '.');
      return '<article class="mr-ev">' +
        '<div class="date"><span>' + esc(day(r, { weekday: 'short' })) + '</span><b>' + esc(day(r, { day: 'numeric' })) + '</b><span>' + esc(day(r, { month: 'short' })) + '</span></div>' +
        '<div class="mr-ev-body">' + (cx ? '<span class="next off">Cancelled</span>' : pp ? '<span class="next off">Postponed' + (r.date ? ' to ' + esc(day(r, { day: 'numeric', month: 'long' })) : '') + '</span>' : '<span class="next open mr-ev-state">Open' + (i === 0 ? ' \u00b7 next up' : '') + '</span>') +
        '<h3>' + esc(r.title || r.name || 'Monad Room') + '</h3>' + (r.short ? '<p class="mr-ev-short">' + esc(r.short) + '</p>' : '') +
        (r.lead || r.text ? '<p class="mr-ev-text">' + esc(r.lead || String(r.text).split(/\n{2,}/)[0]) + '</p>' : '') +
        '<ul class="mr-ev-facts">' + [hour(r), where(r), r.seats ? r.seats + ' seats' : ''].filter(Boolean).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
        (cx ? '' : '<span class="mr-ev-full" hidden>Closed \u00b7 all seats are taken</span><a class="btn btn-solid mr-ev-go" data-id="' + esc(r.id) + '" data-seats="' + esc(r.seats || '') + '" href="' + esc(wa) + '" data-reserve="' + esc(JSON.stringify({ id: r.id, title: r.title || r.name || 'Monad Room', short: r.short || '', date: r.date || '', time: r.time || '', dateText: day(r, { weekday: 'long', day: 'numeric', month: 'long' }), timeText: hour(r), place: where(r), price: r.price || '', seats: r.seats || '' })) + '">Reserve your spot</a>') + '</div></article>';
    }).join('');
    closeFull(box);
  }
  // an evening with every seat taken shows Closed, and nobody can reserve it any more
  function closeFull(box) {
    fetch('/api/book/places', { cache: 'no-store' }).then(function (x) { if (!x.ok) throw 0; return x.json(); }).then(function (d) { var t = d.taken || {};
      box.querySelectorAll('.mr-ev-go[data-id]').forEach(function (a) { var s = +a.getAttribute('data-seats') || 0, n = t[a.getAttribute('data-id')] || 0;
        if (s && n >= s) { var f = a.previousElementSibling; if (f) f.hidden = false; var st = a.parentNode.querySelector('.mr-ev-state'); if (st) { st.textContent = 'Closed'; st.className = 'next full'; } a.remove(); }
        else if (s) { var li = a.parentNode.querySelector('.mr-ev-facts li:last-child'); if (li) li.textContent = (s - n) + ' of ' + s + ' seats left'; } }); }).catch(function () {});
  }

  // "Hi, I'm Mona": her words and photo
  function about(a) {
    if (!a) return;
    document.querySelectorAll('[data-about]').forEach(function (el) {
      var k = el.getAttribute('data-about');
      if (k === 'photo') { if (a.photo) { el.innerHTML = '<img src="' + a.photo + '" alt="Mona Demashkieh" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">'; el.classList.add('has-photo'); } }
      else if (a[k]) el.textContent = a[k];
    });
  }

  // the test: Mona's own questions and results
  function test(T) {
    var box = document.getElementById('tQuestion'); if (!T || !box || !T.questions || !T.questions.length || !T.results || !T.results.length) return;
    var intro = document.getElementById('tIntro'), res = document.getElementById('tResult'), qs = T.questions.filter(function (q) { return q.q && q.answers && q.answers.length; }); if (!qs.length) return;
    var fresh = function (id) { var o = document.getElementById(id); if (!o) return null; var n = o.cloneNode(true); o.parentNode.replaceChild(n, o); return n; }; // drop the old placeholder clicks
    var start = fresh('startTest'), again = fresh('restartTest');
    if (T.intro) { var ip = intro.querySelector('.small'); if (ip) ip.textContent = T.intro; }
    var step = -1, score = {}, links = { 'Personal Reset': 'personal-reset.html', 'Monad Room': 'monad-room.html', 'MONAD at Work': 'companies.html', 'The Next Chapter': 'next-chapter.html' };
    function show(which) { [intro, box, res].forEach(function (el) { el.hidden = el !== which; }); }
    function ask() {
      var q = qs[step];
      box.innerHTML = '<p class="eyebrow">Question ' + (step + 1) + ' of ' + qs.length + '</p><h3 class="h3">' + esc(q.q) + '</h3>' + q.answers.map(function (an, i) { return '<button type="button" class="answer" data-i="' + i + '">' + esc(an.a) + '</button>'; }).join('');
      box.querySelectorAll('.answer').forEach(function (b) { b.onclick = function () { var to = q.answers[+b.getAttribute('data-i')].to; score[to] = (score[to] || 0) + 1; step++; step < qs.length ? ask() : finish(); }; });
      show(box);
    }
    function finish() {
      var best = T.results.slice().sort(function (a, b) { return (score[b.key] || 0) - (score[a.key] || 0); })[0];
      res.querySelector('.h3').textContent = best.title || 'Your result';
      var p = res.querySelector('.small'); if (p) p.textContent = best.text || '';
      var nx = res.querySelector('.actions .btn-solid'); if (nx) { nx.href = links[best.next] || 'personal-reset.html'; nx.firstChild.nodeValue = (best.next || 'Personal Reset') + ' '; }
      try { localStorage.setItem('monad-test-done', '1'); localStorage.setItem('monad-test-result', JSON.stringify({ key: best.key, title: best.title, at: new Date().toISOString() })); } catch (x) {}
      show(res);
    }
    if (start) start.onclick = function () { step = 0; score = {}; ask(); };
    if (again) again.onclick = function () { step = -1; score = {}; show(intro); };
  }

  // Mona's own words and photos from Customization
  // Mona's menu names, and pages she took out of the menu (menu bar, phone menu and the book button)
  function nav(N) { if (!N) return;
    Object.keys(N).forEach(function (href) { var v = N[href] || {};
      document.querySelectorAll('.nav-links a[href="' + href + '"], #menuSheet a[href="' + href + '"], .nav .nav-cta[href="' + href + '"]').forEach(function (a) {
        if (v.hidden) { a.style.display = 'none'; return; }
        if (v.label) { var t = null; for (var i = 0; i < a.childNodes.length; i++) if (a.childNodes[i].nodeType === 3 && a.childNodes[i].textContent.trim()) { t = a.childNodes[i]; break; } if (t) t.textContent = v.label; else a.textContent = v.label; }
      }); });
    try { dispatchEvent(new Event('resize')); } catch (e) {} }
  function texts(T, I) {
    var page = (location.pathname.split('/').pop() || 'index.html'); if (!/\.html$/.test(page)) page = 'index.html';
    var clean = function (h) { return String(h).replace(/<(?!\/?(em|strong|br)\b)[^>]*>/gi, ''); };
    var at = function (path) { if (/^e\d+$/.test(path)) return document.querySelector('[data-e="' + path.slice(1) + '"]'); try { return document.body.querySelector(':scope>' + path); } catch (x) { return null; } };
    var t = T && T[page]; if (t) Object.keys(t).forEach(function (p) { var el = at(p); if (el) el.innerHTML = clean(t[p]); });
    var lk = window.__monadLinks && window.__monadLinks[page]; if (lk) Object.keys(lk).forEach(function (p) { var el = at(p); if (el && el.tagName === 'A' && /^(https?:|mailto:|tel:|[\w-]+\.html)/.test(lk[p])) el.setAttribute('href', lk[p]); });
    var im = I && I[page]; if (im) Object.keys(im).forEach(function (p) { var el = at(p); if (el && el.tagName === 'IMG' && /^data:image\//.test(im[p])) { el.removeAttribute('srcset'); el.src = im[p]; } });
  }

  load().then(function (d) { if (!d) return; var list = Array.isArray(d.rooms) ? d.rooms : [];
    if (list.length) { cards(list); evening(list); roomList(list); } about(d.about); test(d.test); window.__monadLinks = d.links || null; texts(d.texts, d.images); nav(d.nav); });
})();
