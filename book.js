/* MONAD booking card — opens in the same "Enter MONAD" card, right on the page.
   Enter MONAD -> pick a time -> how to meet -> confirmed (circle + check).
   Also: manage links from emails (?manage=), session links from Mona (?session=), and "My appointments". */
(function () {
  'use strict';
  var API = '/api/book/';
  var VIDEO = 'enter.mp4';
  var PROGRAMS = { any: 'A first conversation', reset: 'Personal Reset', work: 'MONAD at Work', chapter: 'The Next Chapter' };
  var METHODS = {
    whatsapp: ['WhatsApp', '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19l-4 1z"/><path d="M9 9.5c.5 2 2.5 4 4.5 4.5l1.2-1.2 2 1-.6 1.6c-3.6.4-7.9-3.9-7.5-7.5l1.6-.6 1 2z"/>'],
    meet: ['Google Meet', '<rect x="3" y="6" width="12" height="12" rx="3"/><path d="M15 10l6-3v10l-6-3"/>'],
    zoom: ['Zoom', '<rect x="2.5" y="6.5" width="13" height="11" rx="3"/><path d="M15.5 10.5l6-3.5v10l-6-3.5"/>'],
    inperson: ['In person', '<path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>']
  };
  var ME_KEY = 'monad-me';
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  // ---------- talk to the booking server; on a plain static site, everything runs here in the browser ----------
  var LOCAL = null;     // null = not known yet, true = no server (static site), false = server
  var serverCall = function (method, route, data) {
    return fetch(API + route, { method: method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Monad': '1' }, body: data ? JSON.stringify(data) : undefined })
      .then(function (r) { var ct = r.headers.get('content-type') || ''; if (ct.indexOf('json') < 0) throw new Error('no server');
        return r.json().then(function (j) { j._s = r.status; return j; }); });
  };
  var call = function (method, route, data) {
    if (LOCAL === true) return Promise.resolve(local(method, route, data));
    return serverCall(method, route, data).then(function (j) { LOCAL = false; return j; })
      .catch(function () { if (LOCAL === false) return { error: 'No connection. Please try again.', _s: 0 }; LOCAL = true; return local(method, route, data); });
  };

  // ----- browser-only booking (no server yet): Mona's hours, saved on this device, sent to Mona on WhatsApp -----
  var MONA_WA = '96179164249', MONA_TZ = 'Asia/Beirut';
  var HOURS = { 1: [['09:00', '10:30'], ['16:00', '18:00']], 2: [['09:00', '10:30'], ['16:00', '18:00']], 3: [['09:00', '10:30'], ['16:00', '18:00']], 4: [['09:00', '10:30'], ['16:00', '18:00']] };
  var LK = 'monad-bookings', AK = 'monad-account';
  var lget = function (k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  var lset = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  function offMin(ms) { var p = {}; new Intl.DateTimeFormat('en-US', { timeZone: MONA_TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; });
    return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ms) / 60000; }
  function zoned(y, m, d, h, mi) { var g = Date.UTC(y, m - 1, d, h, mi); for (var i = 0; i < 3; i++) g = Date.UTC(y, m - 1, d, h, mi) - offMin(g) * 60000; return g; }
  function beirutDay(ms) { var p = {}; new Intl.DateTimeFormat('en-US', { timeZone: MONA_TZ, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' }).formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; });
    return { y: +p.year, m: +p.month, d: +p.day, wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) }; }
  function localSlots(minutes, ignore) {
    var now = Date.now(), from = now + 12 * 3600e3, len = minutes * 60000, taken = lget(LK, []).filter(function (b) { return b.status === 'booked' && b.token !== ignore; }), days = [];
    for (var i = 0; i <= 30; i++) { var p = beirutDay(now + i * 864e5), slots = [];
      (HOURS[p.wd] || []).forEach(function (r) { var a = r[0].split(':'), b = r[1].split(':'), end = zoned(p.y, p.m, p.d, +b[0], +b[1]);
        for (var t = zoned(p.y, p.m, p.d, +a[0], +a[1]); t + len <= end; t += 30 * 60000) { if (t < from) continue;
          if (taken.some(function (x) { var s = Date.parse(x.start), e = Date.parse(x.end); return t < e + 6e5 && t + len + 6e5 > s; })) continue; slots.push(new Date(t).toISOString()); } });
      if (slots.length && !days.some(function (d) { return d.slots[0] === slots[0]; })) days.push({ slots: slots }); }
    return days;
  }
  var stamp = function (iso) { return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); };
  function whereOf(b) { return b.method === 'whatsapp' ? 'Mona will call you on WhatsApp at ' + (b.phone || 'your number') + '.' : b.method === 'meet' ? 'Google Meet. Your meeting link comes by email with your confirmation.' : b.method === 'zoom' ? 'Zoom. Your meeting link comes by email with your confirmation.' : 'In person, Awkar'; }
  function decorate(b) {
    b.title = b.kind === 'call' ? 'Discovery call with Mona · ' + PROGRAMS[b.program] : b.title; b.where = whereOf(b); b.methodName = METHODS[b.method] ? METHODS[b.method][0] : '';
    var t = encodeURIComponent(b.title), d = encodeURIComponent(b.where);
    var icsText = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MONAD//EN', 'BEGIN:VEVENT', 'UID:' + b.token + '@monadtherapy.com', 'DTSTAMP:' + stamp(new Date().toISOString()), 'DTSTART:' + stamp(b.start), 'DTEND:' + stamp(b.end), 'SUMMARY:' + b.title, 'DESCRIPTION:' + b.where, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    b.links = { apple: 'data:text/calendar;charset=utf-8,' + encodeURIComponent(icsText), google: 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + t + '&dates=' + stamp(b.start) + '/' + stamp(b.end) + '&details=' + d,
      outlook: 'https://outlook.live.com/calendar/0/deeplink/compose?subject=' + t + '&startdt=' + b.start + '&enddt=' + b.end + '&body=' + d };
    return b;
  }
  function waText(b, what) {
    var lines = [what || 'New discovery call booking (from the website)', 'Name: ' + b.first + ' ' + b.last, 'Email: ' + b.email, 'Phone: ' + (b.phone || '-'), 'For: ' + PROGRAMS[b.program],
      'When: ' + new Date(b.start).toLocaleString('en-GB', { timeZone: MONA_TZ, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + ' (Beirut time)', 'How: ' + (METHODS[b.method] ? METHODS[b.method][0] : '')];
    if (b.notes) lines.push('Note: ' + b.notes);
    try { var tr = JSON.parse(localStorage.getItem('monad-test-result') || 'null'); if (tr && tr.title) lines.push('Test result: ' + tr.title); } catch (x) {}
    return 'https://wa.me/' + MONA_WA + '?text=' + encodeURIComponent(lines.join('\n'));
  }
  function local(method, route, d) {
    var acc = lget(AK, null), list = lget(LK, []), m;
    if (route === 'info') return { me: acc && acc.signedIn && localMe() ? acc.email : null, local: true };
    if (route.indexOf('slots') === 0) { var mg = /manage=([a-z0-9]+)/.exec(route), cur = mg && list.filter(function (x) { return x.token === mg[1]; })[0];
      return { minutes: 20, days: localSlots(cur ? (Date.parse(cur.end) - Date.parse(cur.start)) / 60000 : 20, cur && cur.token) }; }
    if (route === 'enter') {
      var lm = localMe(); if (lm && lm.email && lm.email.toLowerCase() === d.email.toLowerCase()) { d.first = d.first || lm.first; d.last = d.last || lm.last; d.phone = d.phone || lm.phone;
        if (!acc || acc.email !== d.email.toLowerCase()) acc = { first: lm.first, last: lm.last, email: lm.email.toLowerCase(), phone: lm.phone }; }   // someone this device already knows
      if (d.mode === 'in') { if (!acc || acc.email !== d.email.toLowerCase()) return { error: 'We could not find an account with this email on this device. Are you new?', switchTo: 'new', _s: 401 };
        acc.signedIn = true; lset(AK, acc); return { ok: true, first: acc.first, last: acc.last, email: acc.email, phone: acc.phone }; }
      acc = { first: d.first, last: d.last, email: d.email.toLowerCase(), phone: d.phone, signedIn: true }; lset(AK, acc);
      return { ok: true, first: acc.first, last: acc.last, email: acc.email, phone: acc.phone };
    }
    if (route === 'logout') { if (acc) { acc.signedIn = false; lset(AK, acc); } return { ok: true }; }
    if (route === 'reserve') { if (!acc || !acc.signedIn) return { _s: 401, needPassword: true, error: 'Please enter MONAD first.' };
      var rl = lget('monad-places', []); if (rl.some(function (x) { return x.id === d.id && x.email === acc.email; })) return { _s: 409, error: 'You already have a place at this evening.' };
      rl.push({ id: d.id, email: acc.email, at: Date.now() }); lset('monad-places', rl);
      var wa = 'https://wa.me/' + MONA_WA + '?text=' + encodeURIComponent(['New Monad Room place (from the website)', 'Name: ' + acc.first + ' ' + acc.last, 'Email: ' + acc.email, 'Phone: ' + (acc.phone || '-'), 'Evening: ' + d.title, 'When: ' + [d.date, d.time].filter(Boolean).join(' at '), d.price ? 'Price: ' + d.price : ''].filter(Boolean).join('\n'));
      return { ok: true, kind: 'room', title: d.title, date: d.date, time: d.time, place: d.place, price: d.price, days: 3, first: acc.first, _wa: wa }; }
    if (route === 'call') {
      var b = { token: Math.random().toString(36).slice(2) + Date.now().toString(36), kind: 'call', program: d.program, method: d.method, status: 'booked', start: d.start,
        end: new Date(Date.parse(d.start) + 20 * 60000).toISOString(), first: d.first || (acc && acc.first), last: d.last || (acc && acc.last), email: d.email, phone: d.phone, notes: d.notes };
      list.push(b); lset(LK, list); if (acc) { acc.phone = d.phone || acc.phone; lset(AK, acc); }
      return decorate(b);
    }
    if (route === 'mine') { if (!acc || !acc.signedIn) return { _s: 401, error: 'Please sign in.' };
      return { first: acc.first, bookings: list.slice().sort(function (a, c) { return a.start < c.start ? 1 : -1; }).map(decorate), offers: [] }; }
    if ((m = /^manage\/([a-z0-9]+)(?:\/(edit|move|cancel))?$/.exec(route))) {
      var bk = list.filter(function (x) { return x.token === m[1]; })[0]; if (!bk) return { error: 'This link only works on the device where you booked. Please message Mona on WhatsApp.' };
      if (m[2] === 'edit') { ['first', 'last', 'phone', 'method', 'notes'].forEach(function (k) { if (d[k] != null && d[k] !== '') bk[k] = d[k]; }); bk._wa = waText(bk, 'Updated booking details'); }
      if (m[2] === 'move') { var len = Date.parse(bk.end) - Date.parse(bk.start); bk.start = d.start; bk.end = new Date(Date.parse(d.start) + len).toISOString(); bk._wa = waText(bk, 'Booking moved to a new time'); }
      if (m[2] === 'cancel') { bk.status = 'cancelled'; bk._wa = waText(bk, 'Booking cancelled'); }
      lset(LK, list); var out = decorate(JSON.parse(JSON.stringify(bk))); delete bk._wa; lset(LK, list); return out;
    }
    if (route.indexOf('offer/') === 0) return { error: 'This link needs the booking server. Please message Mona on WhatsApp.' };
    return { error: 'Not available yet.' };
  }
  var localMe = function () { try { return JSON.parse(localStorage.getItem(ME_KEY) || 'null'); } catch (e) { return null; } };
  var tzLocal = (Intl.DateTimeFormat().resolvedOptions().timeZone || '');
  var fmtDay = function (iso, o) { return new Date(iso).toLocaleDateString('en-GB', o); };
  var fmtTime = function (iso) { return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };
  var fmtFull = function (iso) { return new Date(iso).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); };
  var I = function (p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; };

  // ---------- the card ----------
  var modal = document.createElement('div');
  modal.className = 'me-modal bk-modal'; modal.hidden = true;
  modal.innerHTML = '<div class="me-backdrop" data-bk-close></div>' +
    '<div class="me-card bk-card" role="dialog" aria-modal="true" aria-labelledby="bkTitle">' +
    '<video class="me-bgv" muted loop playsinline preload="none" aria-hidden="true"></video><span class="me-veil" aria-hidden="true"></span>' +
    '<button class="me-x" type="button" aria-label="Close" data-bk-close>&times;</button>' +
    '<div class="bk-stage"><div class="bk-pane"></div></div></div>';
  document.body.appendChild(modal);
  var card = modal.querySelector('.bk-card'), stage = modal.querySelector('.bk-stage');
  var state = { program: 'any', me: null, day: null, slot: null, days: [], mode: 'call', offer: null, manage: null, minutes: 20 };

  function open() {
    var v = modal.querySelector('.me-bgv');
    if (!v.src) { v.src = VIDEO; v.addEventListener('playing', function () { v.classList.add('on'); }, { once: true }); }
    var p = v.play(); if (p && p.catch) p.catch(function () {});
    modal.hidden = false; document.documentElement.classList.add('me-open');
    requestAnimationFrame(function () { modal.classList.add('show'); });
  }
  function close() {
    modal.classList.remove('show'); document.documentElement.classList.remove('me-open');
    setTimeout(function () { modal.hidden = true; var v = modal.querySelector('.me-bgv'); if (v) v.pause(); }, 360);
    if (document.body.classList.contains('bookpage')) setTimeout(function () { location.href = 'index.html'; }, 380);
  }
  // swap the card's content with a soft cross-fade and a smooth height change
  function show(html, after) {
    var olds = [].slice.call(stage.querySelectorAll('.bk-pane')); var h0 = stage.offsetHeight;
    var pane = document.createElement('div'); pane.className = 'bk-pane'; pane.innerHTML = html;
    stage.style.height = h0 + 'px';
    olds.forEach(function (o) { o.classList.add('out'); o.style.position = 'absolute'; o.style.left = o.style.right = '0'; o.style.top = '0'; });
    stage.appendChild(pane);
    var h1 = pane.offsetHeight; requestAnimationFrame(function () { stage.style.height = h1 + 'px'; });
    clearTimeout(show.t); show.t = setTimeout(function () { olds.forEach(function (o) { o.remove(); }); stage.style.height = ''; }, 420);
    setTimeout(function () { olds.forEach(function (o) { if (o.parentNode) o.remove(); }); }, 460);
    card.scrollTop = 0;
    if (after) after(pane);
    var f = pane.querySelector('[autofocus]'); if (f && innerWidth > 760) setTimeout(function () { f.focus({ preventScroll: true }); }, 380);
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-bk-close]')) { close(); return; }
    var a = e.target.closest('a[href]'); if (!a) return;
    var href = a.getAttribute('href') || '';
    if (/^book\.html(\?|$)/.test(href) && !e.metaKey && !e.ctrlKey) {
      e.preventDefault(); var q = new URLSearchParams(href.split('?')[1] || '');
      if (q.has('account')) { open(); mine(); } else start(q.get('for') || guessProgram());
    }
  });
  document.addEventListener('keydown', function (e) { if (!modal.hidden && e.key === 'Escape') close(); });
  function guessProgram() { var p = location.pathname; return /companies/.test(p) ? 'work' : /next-chapter/.test(p) ? 'chapter' : 'reset'; }

  // ---------- 1. Enter MONAD ----------
  function start(program) {
    state.program = PROGRAMS[program] ? program : 'reset'; state.mode = 'call'; state.offer = null; state.manage = null; state.slot = null;
    open(); show('<div class="bk-loading"><i></i><i></i><i></i></div>');
    call('GET', 'info').then(function (r) {
      if (r.me) { state.me = r.me; pick(); } else enter();
    });
  }
  function enter(msg) {
    var me = localMe() || {};
    show('<span class="logo-img me-logo" aria-hidden="true"></span>' +
      '<h2 class="me-title" id="bkTitle">Enter MONAD</h2>' +
      '<p class="me-sub">' + (msg || 'Your space to book, move or cancel your time with Mona.') + '</p>' +
      '<div class="bk-tabs" role="tablist"><button type="button" role="tab" aria-selected="true" data-tab="new">I\u2019m new</button><button type="button" role="tab" aria-selected="false" data-tab="in">I have an account</button></div>' +
      '<form class="me-form bk-enter" novalidate>' +
      '<div class="me-row bk-new"><label><span>First name</span><input name="first" autocomplete="given-name" value="' + esc(me.first) + '"></label><label><span>Last name</span><input name="last" autocomplete="family-name" value="' + esc(me.last) + '"></label></div>' +
      '<label><span>Email<b class="req" aria-hidden="true"> *</b></span><input name="email" type="email" inputmode="email" autocomplete="email" required value="' + esc(me.email) + '" autofocus></label>' +
      '<label class="bk-new"><span>Phone (WhatsApp)</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+961" value="' + esc(me.phone) + '"></label>' +
      '<label><span>Password<b class="req" aria-hidden="true"> *</b></span><input name="password" required type="password" autocomplete="new-password" placeholder="At least 8 characters"></label>' +
      '<p class="me-err" role="alert"></p>' +
      '<button class="btn btn-solid me-save bk-go" type="submit"><span>Enter MONAD</span></button></form>', function (p) {
      var f = p.querySelector('form'), mode = 'new';
      p.querySelectorAll('[data-tab]').forEach(function (t) {
        t.addEventListener('click', function () {
          mode = t.getAttribute('data-tab');
          p.querySelectorAll('[data-tab]').forEach(function (x) { x.setAttribute('aria-selected', String(x === t)); });
          p.querySelectorAll('.bk-new').forEach(function (x) { x.hidden = mode !== 'new'; });
          f.password.setAttribute('autocomplete', mode === 'new' ? 'new-password' : 'current-password');
          f.password.placeholder = mode === 'new' ? 'At least 8 characters' : '';
        });
      });
      f.addEventListener('submit', function (e) {
        e.preventDefault(); var err = f.querySelector('.me-err'), btn = f.querySelector('.bk-go'); err.textContent = '';
        var d = { mode: mode, first: f.first.value.trim(), last: f.last.value.trim(), email: f.email.value.trim(), phone: f.phone.value.trim(), password: f.password.value };
        var km = localMe(); if (km && km.email && km.email.toLowerCase() === d.email.toLowerCase()) { d.first = d.first || km.first || ''; d.last = d.last || km.last || ''; }
        if (mode === 'new' && (!d.first || !d.last)) { err.textContent = 'Please add your first and last name.'; return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) { err.textContent = 'Please check your email.'; return; }
        if (mode === 'new' && d.password.length < 8) { err.textContent = 'Choose a password of at least 8 characters.'; return; }
        btn.classList.add('busy');
        call('POST', 'enter', d).then(function (r) {
          btn.classList.remove('busy');
          if (!r.ok) { err.textContent = r.error || 'Something went wrong.'; if (r.switchTo) p.querySelector('[data-tab="' + r.switchTo + '"]').click(); return; }
          state.me = r.email;
          try { localStorage.setItem(ME_KEY, JSON.stringify({ first: r.first, last: r.last, email: r.email, phone: r.phone })); } catch (x) {}
          document.querySelectorAll('.me-btn .me-name').forEach(function (n) { n.textContent = r.first || ''; var bt = n.closest('.me-btn'); if (bt && window.__monadIni) bt.setAttribute('data-ini', window.__monadIni(r.first, r.last)); if (bt) { bt.classList.add('is-in'); bt.setAttribute('aria-label', 'Your details, ' + (r.first || '')); } });
          if (state.after) { var a = state.after; state.after = null; a(); } else pick(r.first);
        });
      });
    });
  }

  // ---------- 2. pick a time ----------
  function pick(first) {
    var isSession = state.mode === 'session', isMove = state.mode === 'move';
    var me = localMe() || {};
    var head = isSession ? '<p class="bk-eyebrow">' + esc(state.offer.program || 'Your session') + '</p><h2 class="me-title" id="bkTitle">' + esc(state.offer.title) + '</h2>' +
        '<p class="me-sub">' + state.offer.minutes + ' minutes · ' + esc(state.offer.format) + (state.offer.price ? ' · ' + esc(state.offer.price) : '') + (state.offer.note ? '<br><i>' + esc(state.offer.note) + '</i>' : '') + '</p>'
      : isMove ? '<p class="bk-eyebrow">Reschedule</p><h2 class="me-title" id="bkTitle">Pick a new time</h2><p class="me-sub">Your current time: ' + esc(fmtFull(state.manage.start)) + '</p>'
      : '<p class="bk-eyebrow">' + (first || me.first ? 'Hi, ' + esc(first || me.first) + ' · ' : '') + 'free · 20 minutes</p><h2 class="me-title" id="bkTitle">Book your discovery call</h2>' +
        '<p class="me-sub">A light, relaxed first conversation with Mona. No pressure.</p>' +
        '';
    show(head + '<div class="bk-cal"><div class="bk-cal-head"><span class="bk-month">&nbsp;</span><span class="bk-tz">Times in your time zone' + (tzLocal ? ' (' + esc(tzLocal.replace(/_/g, ' ')) + ')' : '') + '</span></div>' +
      '<div class="bk-days" role="listbox" aria-label="Day"></div><div class="bk-times" aria-live="polite"><div class="bk-loading"><i></i><i></i><i></i></div></div></div>', function (p) {
      p.querySelectorAll('.bk-chip').forEach(function (c) { c.addEventListener('click', function () { state.program = c.getAttribute('data-p'); p.querySelectorAll('.bk-chip').forEach(function (x) { x.setAttribute('aria-checked', String(x === c)); }); }); });
      var q = isSession ? 'slots?offer=' + state.offer.token : isMove ? 'slots?manage=' + state.manage.token : 'slots';
      call('GET', q).then(function (r) {
        var daysEl = p.querySelector('.bk-days'), timesEl = p.querySelector('.bk-times');
        if (r.error || !r.days) { timesEl.innerHTML = '<p class="bk-empty">' + esc(r.error || 'Could not load the times.') + '</p>'; return; }
        // regroup slots by the visitor's own day
        var by = {}; r.days.forEach(function (d) { d.slots.forEach(function (s) { var k = fmtDay(s, { year: 'numeric', month: '2-digit', day: '2-digit' }); (by[k] = by[k] || []).push(s); }); });
        state.days = Object.keys(by).map(function (k) { return { slots: by[k] }; }).sort(function (a, b) { return a.slots[0] < b.slots[0] ? -1 : 1; });
        if (!state.days.length) { timesEl.innerHTML = '<p class="bk-empty">No free times in the next weeks. Message Mona on WhatsApp and she\u2019ll find a time with you.</p>'; return; }
        // one week at a time: the working days, with arrows for the next and previous week
        var dayKey = function (s) { return fmtDay(s, { year: 'numeric', month: '2-digit', day: '2-digit' }); };
        var monday = function (s) { var d = new Date(s); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
        var wds = {}; state.days.forEach(function (d) { wds[(new Date(d.slots[0]).getDay() + 6) % 7] = 1; });
        var cols = Object.keys(wds).map(Number).sort(); if (cols.length < 4) cols = [0, 1, 2, 3].concat(cols).filter(function (v, k, a) { return a.indexOf(v) === k; }).sort();
        var first = monday(state.days[0].slots[0]), last = monday(state.days[state.days.length - 1].slots[0]), wk = 0, sel = 0;
        var weeks = Math.round((last - first) / (7 * 864e5)) + 1;
        var idxOf = {}; state.days.forEach(function (d, i) { idxOf[dayKey(d.slots[0])] = i; });
        var wrap = document.createElement('div'); wrap.className = 'bk-week';
        wrap.innerHTML = '<button type="button" class="bk-wk" data-w="-1" aria-label="Previous week">' + I('<path d="M15 6l-6 6 6 6"/>') + '</button><span class="bk-wklabel"></span><button type="button" class="bk-wk" data-w="1" aria-label="Next week">' + I('<path d="M9 6l6 6-6 6"/>') + '</button>';
        daysEl.parentNode.insertBefore(wrap, daysEl);
        var drawWeek = function () {
          var m0 = new Date(first); m0.setDate(m0.getDate() + wk * 7);
          var end = new Date(m0); end.setDate(end.getDate() + cols[cols.length - 1]);
          wrap.querySelector('.bk-wklabel').textContent = m0.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' – ' + end.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
          wrap.querySelector('[data-w="-1"]').disabled = wk <= 0; wrap.querySelector('[data-w="1"]').disabled = wk >= weeks - 1;
          var firstFree = -1;
          daysEl.style.setProperty('--cols', cols.length);
          daysEl.innerHTML = cols.map(function (c, n) { var d = new Date(m0); d.setDate(d.getDate() + c); var i = idxOf[dayKey(d.toISOString())];
            if (i == null) { var kk = d.toLocaleDateString('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit' }); i = idxOf[kk]; }
            if (i != null && firstFree < 0) firstFree = i;
            return '<button type="button" role="option" class="bk-day" style="--i:' + n + '"' + (i == null ? ' disabled' : ' data-i="' + i + '"') + '><small>' + d.toLocaleDateString('en-GB', { weekday: 'short' }) + '</small><b>' + d.getDate() + '</b><small>' + d.toLocaleDateString('en-GB', { month: 'short' }) + '</small></button>'; }).join('');
          // computers: every day of this week listed, each with its times right below it
          var wl = p.querySelector('.bk-wlist'); if (!wl) { wl = document.createElement('div'); wl.className = 'bk-wlist'; timesEl.parentNode.insertBefore(wl, timesEl);
            wl.addEventListener('click', function (e) { var t2 = e.target.closest('.bk-time'); if (!t2) return; state.slot = t2.getAttribute('data-s'); t2.classList.add('chosen'); setTimeout(function () { isSession ? confirmSession() : isMove ? confirmMove() : how(); }, 220); }); }
          var lenW = (state.minutes || 20) * 60000, html = '';
          cols.forEach(function (c) { var d = new Date(m0); d.setDate(d.getDate() + c); var kk = dayKey(d.toISOString()), i2 = idxOf[kk]; if (i2 == null) i2 = idxOf[d.toLocaleDateString('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit' })];
            html += '<div class="bk-wcol"><div class="bk-day bk-wdhead' + (i2 == null ? ' off' : '') + '"><small>' + d.toLocaleDateString('en-GB', { weekday: 'short' }) + '</small><b>' + d.getDate() + '</b><small>' + d.toLocaleDateString('en-GB', { month: 'short' }) + '</small></div>';
            if (i2 == null) html += '<p class="bk-wnone">—</p>';
            else html += state.days[i2].slots.map(function (s) { return '<button type="button" class="bk-time" data-s="' + s + '"><b>' + fmtTime(s) + '</b><small>to ' + fmtTime(new Date(Date.parse(s) + lenW).toISOString()) + '</small></button>'; }).join('');
            html += '</div>'; });
          wl.style.setProperty('--cols', cols.length);
          wl.innerHTML = html;
          if (firstFree >= 0) choose(firstFree); else { p.querySelector('.bk-month').textContent = 'No free times this week'; timesEl.innerHTML = '<p class="bk-empty">Nothing free this week. Try the next one.</p>'; }
        };
        var choose = function (i) {
          sel = i;
          daysEl.querySelectorAll('.bk-day').forEach(function (b) { b.setAttribute('aria-selected', String(+b.getAttribute('data-i') === i && b.hasAttribute('data-i'))); });
          p.querySelector('.bk-month').textContent = fmtDay(state.days[i].slots[0], { weekday: 'long', day: 'numeric', month: 'long' });
          var am = [], pm = [];
          state.days[i].slots.forEach(function (s) { (new Date(s).getHours() < 12 ? am : pm).push(s); });
          var len = (state.minutes || 20) * 60000;
          var grp = function (label, arr) { return arr.length ? '<div class="bk-tgroup"><p class="bk-tlabel">' + label + '</p><div class="bk-tgrid">' + arr.map(function (s, j) { return '<button type="button" class="bk-time" style="--i:' + j + '" data-s="' + s + '"><b>' + fmtTime(s) + '</b><small>to ' + fmtTime(new Date(Date.parse(s) + len).toISOString()) + '</small></button>'; }).join('') + '</div></div>' : ''; };
          var all = state.days[i].slots;
          // A, computers: grouped buttons
          var A = '<div class="bk-tA">' + grp('Morning', am) + grp('Afternoon & evening', pm) + '</div>';
          // C, tablets: a timeline through the day, with Mona's gaps
          var C = '<div class="bk-tC">' + all.map(function (s, j) { var g = '';
            if (j > 0) { var gapMin = (Date.parse(s) - Date.parse(all[j - 1])) / 60000; if (gapMin > 90) g = '<p class="bk-gap">Mona is away until ' + fmtTime(s) + '</p>'; }
            return g + '<button type="button" class="bk-time bk-tl" data-s="' + s + '"><b>' + fmtTime(s) + '</b><small>to ' + fmtTime(new Date(Date.parse(s) + len).toISOString()) + '</small></button>'; }).join('') + '</div>';
          // D, phones: a wheel
          var D = '<div class="bk-tD"><div class="bk-wheel" tabindex="0" aria-label="Times">' + '<div class="bk-wpad"></div>' + all.map(function (s) { return '<div class="bk-wi" data-s="' + s + '">' + fmtTime(s) + '</div>'; }).join('') + '<div class="bk-wpad"></div></div><button type="button" class="btn btn-solid bk-wgo">Choose this time</button></div>';
          timesEl.innerHTML = A + C + D;
          var wh = timesEl.querySelector('.bk-wheel'), items = [].slice.call(wh.querySelectorAll('.bk-wi')), cur = null;
          var paint = function () { var mid = wh.scrollTop + wh.clientHeight / 2, best = null, bd = 1e9;
            items.forEach(function (it) { var c = it.offsetTop + it.offsetHeight / 2, d = (c - mid) / it.offsetHeight;
              var ad = Math.abs(d); if (ad < bd) { bd = ad; best = it; }
              it.style.transform = 'perspective(400px) rotateX(' + Math.max(-70, Math.min(70, -d * 22)).toFixed(1) + 'deg) scale(' + (1 - Math.min(ad, 3) * 0.06).toFixed(3) + ')';
              it.style.opacity = String(Math.max(0.18, 1 - ad * 0.32).toFixed(2)); });
            items.forEach(function (it) { it.classList.toggle('on', it === best); }); cur = best; };
          var wt = false; wh.addEventListener('scroll', function () { if (!wt) { wt = true; requestAnimationFrame(function () { wt = false; paint(); }); } }, { passive: true });
          wh.addEventListener('click', function (e) { var it = e.target.closest('.bk-wi'); if (it) wh.scrollTo({ top: it.offsetTop - wh.clientHeight / 2 + it.offsetHeight / 2, behavior: 'smooth' }); });
          timesEl.querySelector('.bk-wgo').addEventListener('click', function () { if (!cur) return; state.slot = cur.getAttribute('data-s'); isSession ? confirmSession() : isMove ? confirmMove() : how(); });
          requestAnimationFrame(paint);
        };
        wrap.addEventListener('click', function (e) { var b = e.target.closest('.bk-wk'); if (!b || b.disabled) return; wk += +b.getAttribute('data-w'); drawWeek(); });
        daysEl.addEventListener('click', function (e) { var b = e.target.closest('.bk-day'); if (b && b.hasAttribute('data-i')) choose(+b.getAttribute('data-i')); });
        timesEl.addEventListener('click', function (e) {
          var b = e.target.closest('.bk-time'); if (!b) return; state.slot = b.getAttribute('data-s');
          b.classList.add('chosen'); setTimeout(function () { isSession ? confirmSession() : isMove ? confirmMove() : how(); }, 220);
        });
        drawWeek();
      });
    });
  }

  // ---------- 3. how to meet ----------
  function how() {
    var me = localMe() || {};
    show('<button class="bk-back" type="button">&larr; Change the time</button>' +
      '<p class="bk-eyebrow">' + esc(PROGRAMS[state.program]) + ' · discovery call</p><h2 class="me-title" id="bkTitle">' + esc(fmtFull(state.slot)) + '</h2>' +
      '<form class="me-form" novalidate><fieldset class="bk-methods"><legend>How would you like to meet?</legend><div>' +
      ['whatsapp', 'meet', 'zoom'].map(function (k, i) { return '<label class="bk-m"><input type="radio" name="method" value="' + k + '"' + (i ? '' : ' checked') + '>' + I(METHODS[k][1]) + '<span>' + METHODS[k][0] + '</span></label>'; }).join('') +
      '</div></fieldset><label class="bk-phone"><span>Your WhatsApp number</span><input name="phone" type="tel" inputmode="tel" value="' + esc(me.phone) + '" placeholder="+961"></label>' +
      '<label><span>Anything you\u2019d like Mona to know? (optional)</span><textarea name="notes" rows="2" maxlength="1000"></textarea></label>' +
      '<p class="me-err" role="alert"></p><button class="btn btn-solid me-save bk-go" type="submit"><span>Confirm my call</span></button></form>', function (p) {
      p.querySelector('.bk-back').addEventListener('click', function () { pick(); });
      var f = p.querySelector('form');
      f.addEventListener('change', function () { p.querySelector('.bk-phone').hidden = f.method.value !== 'whatsapp'; });
      f.addEventListener('submit', function (e) {
        e.preventDefault(); var err = f.querySelector('.me-err'), btn = f.querySelector('.bk-go'); err.textContent = '';
        var m = localMe() || {};
        var d = { email: state.me || m.email, first: m.first, last: m.last, phone: f.phone.value.trim() || m.phone, method: f.method.value, notes: f.notes.value, program: state.program, start: state.slot };
        if (d.method === 'whatsapp' && !d.phone) { err.textContent = 'Add your WhatsApp number so Mona can call you.'; return; }
        btn.classList.add('busy');
        try { var tr0 = JSON.parse(localStorage.getItem('monad-test-result') || 'null'); if (tr0 && tr0.title) d.test = tr0.title; } catch (x) {}
        var wa = d.method === 'whatsapp' ? window.open(waText(pre), '_blank') : null; if (LOCAL === true) { var pre = { first: d.first, last: d.last, email: d.email, phone: d.phone, program: d.program, start: d.start, method: d.method, notes: d.notes }; wa = null; }
        call('POST', 'call', d).then(function (r) {
          btn.classList.remove('busy');
          if (r._s === 401 && r.needPassword) { state.after = function () { how(); }; enter('Please enter MONAD again to confirm.'); return; }
          if (r._s === 409) { err.textContent = r.error; setTimeout(pick, 1400); return; }
          if (!r.token) { err.textContent = r.error || 'Something went wrong.'; return; }
          done(r, 'Discovery call confirmed');
        });
      });
    });
  }

  // ---------- 4. confirmed ----------
  function row(icon, label, value, cls) { return '<div class="r">' + I(icon) + '<div><small>' + label + '</small><span class="' + (cls || '') + '">' + value + '</span></div></div>'; }
  function done(b, eyebrow, quiet) {
    state.manage = b;
    var cx = b.status === 'cancelled';
    show('<div class="bk-done' + (quiet ? ' quick' : '') + '">' +
      (quiet ? '' : '<div class="bk-check" aria-hidden="true"><svg viewBox="0 0 120 120"><circle class="ring" cx="60" cy="60" r="52"/><path class="tick" d="M38 62 l15 15 l30 -32"/></svg></div>') +
      '<p class="bk-eyebrow">' + esc(cx ? 'Cancelled' : eyebrow) + '</p>' +
      '<h2 class="me-title" id="bkTitle">' + (cx ? 'This appointment is cancelled' : esc(b.first) + ', you\u2019re booked') + '</h2>' +
      '<div class="bk-summary">' +
        row('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', 'When', esc(fmtFull(b.start)), cx ? 'cx' : '') +
        row('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 'What', esc(b.title)) +
        row(METHODS[b.method] ? METHODS[b.method][1] : '', 'How', esc(b.where || b.methodName).replace(/(https?:\/\/[^\s<]+[^\s<.,])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')) +
      '</div>' +
      (cx ? '' : '<div class="bk-addcal"><span>Add to your calendar</span><a href="' + esc(b.links.apple) + '">Apple</a><a href="' + esc(b.links.google) + '" target="_blank" rel="noopener">Google</a><a href="' + esc(b.links.outlook) + '" target="_blank" rel="noopener">Outlook</a></div>' +
        (LOCAL === true ? (true ? '<a class="btn btn-solid bk-send" href="' + esc(b._wa || waText(b)) + '" target="_blank" rel="noopener"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg> Send it to Mona via WhatsApp</a>' : '')
          : '<p class="bk-note">You\u2019ll receive the ' + (b.kind === 'call' ? 'call' : 'session') + ' details by email shortly.' + (b.kind === 'call' ? '<br>Feel free to come with any questions or thoughts you\u2019d like to explore.' : '') + '</p>') +
        '<div class="bk-manage"><button type="button" class="bk-pill" data-a="edit">Edit info</button><button type="button" class="bk-pill" data-a="move">Reschedule</button><button type="button" class="bk-pill bk-cx" data-a="cancel">Cancel</button></div>') +
      (LOCAL === true && b._wa && cx ? '<p class="bk-note"><a class="bk-wa" href="' + esc(b._wa) + '" target="_blank" rel="noopener">Let Mona know on WhatsApp</a></p>' : '') +
      '<div class="bk-foot"><button type="button" class="bk-link" data-a="again">Book another appointment</button><button type="button" class="bk-link" data-a="mine">My appointments</button></div>' + (cx ? '' : '<p class="bk-note bk-end">Feel free to come with any questions or thoughts you\u2019d like to explore.</p>') + '</div>', function (p) {
      p.addEventListener('click', function (e) {
        var a = e.target.closest('[data-a]'); if (!a) return; var act = a.getAttribute('data-a');
        if (act === 'edit') edit(b);
        if (act === 'move') { state.mode = 'move'; pick(); }
        if (act === 'cancel') askCancel(b);
        if (act === 'again') start(state.program);
        if (act === 'mine') mine();
      });
    });
  }
  function confirmMove() {
    show('<div class="bk-loading"><i></i><i></i><i></i></div>');
    call('POST', 'manage/' + state.manage.token + '/move', { start: state.slot }).then(function (r) {
      if (!r.token) { show('<h2 class="me-title">That time was just taken</h2><p class="me-sub">' + esc(r.error || '') + '</p><button class="btn btn-solid me-save" type="button">Pick another time</button>', function (p) { p.querySelector('button').onclick = pick; }); return; }
      state.mode = 'call'; done(r, 'New time confirmed');
    });
  }
  function confirmSession() {
    show('<div class="bk-loading"><i></i><i></i><i></i></div>');
    call('POST', 'offer/' + state.offer.token + '/book', { start: state.slot }).then(function (r) {
      if (!r.token) { show('<h2 class="me-title">Not booked</h2><p class="me-sub">' + esc(r.error || '') + '</p><button class="btn btn-solid me-save" type="button">Pick another time</button>', function (p) { p.querySelector('button').onclick = pick; }); return; }
      state.mode = 'call'; done(r, 'Session confirmed');
    });
  }
  function askCancel(b) {
    show('<h2 class="me-title" id="bkTitle">Cancel this appointment?</h2><p class="me-sub">' + esc(fmtFull(b.start)) + '<br>Mona will be told straight away. You can always book a new time.</p>' +
      '<div class="bk-manage"><button type="button" class="bk-pill" data-k>Keep it</button><button type="button" class="btn btn-solid bk-danger" data-y>Yes, cancel</button></div>', function (p) {
      p.querySelector('[data-k]').onclick = function () { done(b, 'Your appointment', true); };
      p.querySelector('[data-y]').onclick = function () { call('POST', 'manage/' + b.token + '/cancel', {}).then(function (r) { done(r.token ? r : b, 'Cancelled', true); }); };
    });
  }
  function edit(b) {
    show('<button class="bk-back" type="button">&larr; Back</button><h2 class="me-title" id="bkTitle">Edit your info</h2>' +
      '<form class="me-form" novalidate><div class="me-row"><label><span>First name</span><input name="first" value="' + esc(b.first) + '"></label><label><span>Last name</span><input name="last" value="' + esc(b.last) + '"></label></div>' +
      '<label><span>Phone (WhatsApp)</span><input name="phone" type="tel" value="' + esc(b.phone) + '"></label>' +
      '<fieldset class="bk-methods"><legend>How would you like to meet?</legend><div>' + (b.kind === 'session' ? ['inperson', 'whatsapp', 'meet', 'zoom'] : ['whatsapp', 'meet', 'zoom']).map(function (k) {
        return '<label class="bk-m"><input type="radio" name="method" value="' + k + '"' + (k === b.method ? ' checked' : '') + '>' + I(METHODS[k][1]) + '<span>' + METHODS[k][0] + '</span></label>'; }).join('') + '</div></fieldset>' +
      '<label><span>Note for Mona</span><textarea name="notes" rows="2">' + esc(b.notes) + '</textarea></label>' +
      '<p class="me-err" role="alert"></p><button class="btn btn-solid me-save bk-go" type="submit"><span>Save</span></button></form>', function (p) {
      p.querySelector('.bk-back').onclick = function () { done(b, 'Your appointment', true); };
      var f = p.querySelector('form');
      f.addEventListener('submit', function (e) {
        e.preventDefault(); var btn = f.querySelector('.bk-go'); btn.classList.add('busy');
        if (LOCAL === true) setTimeout(function () {}, 0);
        call('POST', 'manage/' + b.token + '/edit', { first: f.first.value, last: f.last.value, phone: f.phone.value, method: f.method.value, notes: f.notes.value }).then(function (r) {
          btn.classList.remove('busy'); if (!r.token) { f.querySelector('.me-err').textContent = r.error || 'Not saved.'; return; } done(r, 'Saved', true);
        });
      });
    });
  }
  function mine() {
    show('<div class="bk-loading"><i></i><i></i><i></i></div>');
    call('GET', 'mine').then(function (r) {
      if (r._s === 401) { state.after = mine; enter('Enter MONAD to see your appointments.'); return; }
      var now = new Date().toISOString();
      var items = (r.offers || []).map(function (o) { return '<button type="button" class="bk-item bk-offer" data-o="' + o.token + '"><span><b>' + esc(o.title) + '</b><small>Mona confirmed this session. Choose your time</small></span><span class="st">Choose →</span></button>'; }).join('') +
        (r.bookings || []).map(function (b, i) { return '<button type="button" class="bk-item" data-b="' + i + '"><span><b>' + esc(b.title) + '</b><small>' + esc(fmtFull(b.start)) + '</small></span><span class="st' + (b.status === 'cancelled' ? ' cx' : '') + '">' + (b.status === 'cancelled' ? 'cancelled' : b.start < now ? 'past' : 'upcoming') + '</span></button>'; }).join('');
      show('<p class="bk-eyebrow">Your MONAD</p><h2 class="me-title" id="bkTitle">Hi, ' + esc(r.first || '') + '</h2>' +
        '<div class="bk-list">' + (items || '<p class="me-sub">No appointments yet.</p>') + '</div>' +
        '<div class="bk-foot"><button type="button" class="bk-link" data-a="again">Book a discovery call</button><button type="button" class="bk-link" data-a="out">Sign out</button></div>', function (p) {
        p.addEventListener('click', function (e) {
          var b = e.target.closest('[data-b]'), o = e.target.closest('[data-o]'), a = e.target.closest('[data-a]');
          if (b) done(r.bookings[+b.getAttribute('data-b')], 'Your appointment', true);
          if (o) sessionFlow(o.getAttribute('data-o'));
          if (a && a.getAttribute('data-a') === 'again') start('reset');
          if (a && a.getAttribute('data-a') === 'out') call('POST', 'logout', {}).then(function () { state.me = null; enter(); });
        });
      });
    });
  }
  function sessionFlow(token) {
    open(); show('<div class="bk-loading"><i></i><i></i><i></i></div>');
    call('GET', 'offer/' + token).then(function (o) {
      if (o.error) { show('<h2 class="me-title">Link expired</h2><p class="me-sub">' + esc(o.error) + '</p>'); return; }
      if (o.used) { show('<h2 class="me-title">Already booked</h2><p class="me-sub">This session is already booked. Check your email for the details.</p><button class="bk-link" type="button">My appointments</button>', function (p) { p.querySelector('button').onclick = mine; }); return; }
      state.mode = 'session'; state.offer = Object.assign({ token: token }, o); pick();
    });
  }


  // ---------- Monad Room: reserve a place ----------
  function reserve(room) {
    state.after = null; open(); show('<div class="bk-loading"><i></i><i></i><i></i></div>');
    call('GET', 'info').then(function (r) { if (r.me) { state.me = r.me; placeCard(room); } else { state.after = function () { placeCard(room); }; enter('Enter MONAD to reserve your place.'); } });
  }
  function placeCard(room) {
    var when = [room.dateText || room.date, room.timeText || room.time].filter(Boolean).join(' · ');
    show('<p class="bk-eyebrow">Monad Room</p><h2 class="me-title" id="bkTitle">' + esc(room.title || 'Monad Room') + '</h2>' + (room.short ? '<p class="me-sub">' + esc(room.short) + '</p>' : '') +
      '<div class="bk-summary">' + row('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', 'When', esc(when || 'To be announced')) +
        row('<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Z"/><circle cx="12" cy="10" r="2.5"/>', 'Where', esc(room.place || 'To be announced')) +
        row('<circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.4-.9-1.4-1.5-2.5-1.5-1.4 0-2.5.8-2.5 2s1.1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1.1 0-2.1-.6-2.5-1.5M12 6.5v11"/>', 'Price', esc(room.price || 'Mona will let you know')) +
        row('<circle cx="9" cy="8" r="3"/><path d="M3 20c.6-3.4 3-5 6-5s5.4 1.6 6 5M16 11a3 3 0 1 0 0-6M18 20c-.3-1.9-1.2-3.3-2.6-4.2"/>', 'Seats', esc(room.seats ? room.seats + ' places in total' : 'Limited')) + '</div>' +
      '<p class="me-err" role="alert"></p><button class="btn btn-solid me-save bk-go" type="button"><span>Reserve my place</span></button>' +
      '<p class="bk-note">Your seat is kept for 3 days while you pay. After that, it goes to someone else.</p>', function (p) {
      var btn = p.querySelector('.bk-go'), err = p.querySelector('.me-err');
      btn.addEventListener('click', function () { btn.classList.add('busy');
        call('POST', 'reserve', { id: room.id, title: room.title, date: room.date, time: room.time, place: room.place, price: room.price, seats: room.seats }).then(function (r) { btn.classList.remove('busy');
          if (r._s === 401) { state.after = function () { placeCard(room); }; enter('Please enter MONAD again to reserve.'); return; }
          if (!r.ok) { err.textContent = r.error || 'Something went wrong.'; return; }
          placeDone(r, room); }); });
    });
  }
  function placeDone(r, room) {
    var when = [room.dateText || r.date, room.timeText || r.time].filter(Boolean).join(' · ');
    show('<div class="bk-done"><div class="bk-check" aria-hidden="true"><svg viewBox="0 0 120 120"><circle class="ring" cx="60" cy="60" r="52"/><path class="tick" d="M38 62 l15 15 l30 -32"/></svg></div>' +
      '<p class="bk-eyebrow">Place reserved</p><h2 class="me-title" id="bkTitle">' + esc(r.first || '') + (r.first ? ', your' : 'Your') + ' place is kept</h2>' +
      '<div class="bk-summary">' + row('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', esc(r.title), esc(when || '')) +
        (r.price ? row('<circle cx="12" cy="12" r="9"/><path d="M12 6.5v11"/>', 'Price', esc(r.price)) : '') + '</div>' +
      '<p class="bk-note">You will get an email with how to pay. Please pay within ' + (r.days || 3) + ' days to keep your seat; after that, it goes to someone else.</p>' +
      (r._wa ? '<a class="btn btn-solid bk-send" href="' + esc(r._wa) + '" target="_blank" rel="noopener">Send it to Mona via WhatsApp</a>' : '') +
      '<div class="bk-foot"><button type="button" class="bk-link" data-bk-close>Back to the evenings</button></div></div>');
  }
  document.addEventListener('click', function (e) { var a = e.target.closest('[data-reserve]'); if (!a) return; e.preventDefault();
    var room = {}; try { room = JSON.parse(a.getAttribute('data-reserve')); } catch (x) {} reserve(room); });

  // ---------- links from emails, and the booking page ----------
  var q = new URLSearchParams(location.search);
  if (q.get('manage')) { open(); show('<div class="bk-loading"><i></i><i></i><i></i></div>'); call('GET', 'manage/' + q.get('manage')).then(function (b) { if (b.token) done(b, 'Your appointment', true); else show('<h2 class="me-title">Not found</h2><p class="me-sub">' + esc(b.error || '') + '</p>'); }); }
  else if (q.get('session')) sessionFlow(q.get('session'));
  else if (q.has('account')) { open(); mine(); }
  else if (document.body.classList.contains('bookpage')) start(q.get('for') || 'reset');
  // the profile button: the same Enter MONAD box as booking (I'm new / I have an account, with password); once in, it just closes
  function signin() { state.mode = 'call'; state.offer = null; state.manage = null; state.slot = null; open();
    state.after = function () { close(); }; enter(); }
  function signedIn() { var acc = lget(AK, null); return !!(acc && acc.signedIn && localMe()); }
  window.MonadBook = { reserve: reserve, start: start, signin: signin, signedIn: signedIn, mine: function () { open(); mine(); } };
})();
