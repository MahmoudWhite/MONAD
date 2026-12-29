(function () {
  'use strict';
  var base = location.pathname.replace(/\/[^/]*$/, '');
  var call = function (m, r, d) { return fetch(base + '/api/' + r, { method: m, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Monad': '1' }, body: d ? JSON.stringify(d) : undefined })
    .then(function (x) { return x.json().catch(function () { return {}; }).then(function (j) { j._s = x.status; return j; }); }); };
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var when = function (d) { return new Date(d).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
  if (!$('#bookings')) return;
  var views = ['list', 'one', 'bookings', 'settings'], waiting = [];
  function go(v) {
    views.forEach(function (k) { var el = $('#' + k); if (el) el.hidden = k !== v; });
    document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('on', t.getAttribute('data-view') === v); });
    if (v === 'bookings') loadBookings(); if (v === 'settings') loadSettings();
  }
  document.querySelectorAll('.tab').forEach(function (t) { t.addEventListener('click', function () { go(t.getAttribute('data-view')); }); });
  function loadBookings() {
    call('GET', 'booking/waiting').then(function (r) {
      if (r._s === 401) return location.reload();
      waiting = r.waiting || [];
      var c = $('#waitCount'); c.hidden = !waiting.length; c.textContent = waiting.length;
      $('#waiting').innerHTML = waiting.length ? waiting.map(function (w, i) {
        var top = '<b>' + esc(w.name) + '</b><small>Discovery call on ' + when(w.start) + ' · ' + esc(w.email) + (w.phone ? ' · ' + esc(w.phone) : '') + '</small>' + (w.test ? '<small>Test result: ' + esc(w.test) + '</small>' : '') + (w.notes ? '<small>“' + esc(w.notes) + '”</small>' : '');
        if (!w.accepted) return '<div class="card wcard">' + top + '<p class="ask">Would you like to accept ' + esc(w.first) + ' as a client?</p><div class="actions"><button class="btn" type="button" data-acc="' + i + '">Accept</button><button class="btn ghost" type="button" data-no="' + i + '">Not now</button></div></div>';
        return '<div class="card wcard">' + top + '<small>Welcome email sent ' + when(w.accepted) + '</small><p class="ask">Did ' + esc(w.first) + ' finish their registration for the session?</p>' + (w.registered === false ? '<small>You said not yet. Change it when they have.</small>' : '') + '<div class="actions"><button class="btn" type="button" data-reg="' + i + '">Yes</button><button class="btn ghost" type="button" data-unreg="' + i + '"' + (w.registered === false ? ' disabled' : '') + '>Not yet</button></div></div>';
      }).join('') : '<p class="empty">Nobody is waiting. After each discovery call, the person shows up here.</p>';
      fups = r.followups || [];
      if (fups.length) $('#waiting').insertAdjacentHTML('beforeend', fups.map(function (u, i) {
        var left = Math.ceil((new Date(u.due) - Date.now()) / 864e5);
        return '<div class="card wcard fcard"><b>' + esc(u.name) + '</b><small>Session on ' + when(u.start) + '</small><p class="ask">Follow-up session</p><p class="count">' + (left > 0 ? left + ' day' + (left === 1 ? '' : 's') + ' left' : 'Due now') + ' · 21 days after the session: ' + new Date(u.due).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) + '</p><div class="actions"><button class="btn" type="button" data-fu="' + i + '">Book the follow-up</button></div></div>';
      }).join(''));
      if (c) { var n = waiting.length + fups.length; c.hidden = !n; c.textContent = n; }
      welcome = r.welcome; var pn = $('#pdfName'); if (pn) pn.textContent = welcome ? 'Attached to every welcome email: ' + welcome.name : 'No PDF yet';
      call('GET', 'booking/rooms').then(function (p) {
        var el = $('#places'); if (!el) return; var L = p.places || [];
        el.innerHTML = L.length ? L.map(function (x) { return '<li><span>' + esc(x.title) + (x.date ? ' · ' + esc(x.date) + (x.time ? ' ' + esc(x.time) : '') : '') + ' · <b>' + esc(x.name) + '</b> · ' + esc(x.email) + (x.phone ? ' · ' + esc(x.phone) : '') + '</span><span>' +
          (x.status === 'paid' ? 'Paid' : (x.price ? esc(x.price) + ' · ' : '') + 'waiting for payment' + (x.until ? ' until ' + when(x.until) : '') + ' <button type="button" class="btn" data-paid="' + esc(x.id) + '">Mark paid</button> <button type="button" class="btn ghost" data-rel="' + esc(x.id) + '">Release</button>') + '</span></li>'; }).join('') : '<li>No places reserved yet</li>';
      });
      $('#upcoming').innerHTML = (r.upcoming || []).map(function (u) { return '<li><span>' + when(u.start) + ' · ' + esc(u.name) + '</span><span>' + esc(u.title) + ' · ' + esc(u.method || '') + '</span></li>'; }).join('') || '<li>Nothing booked yet</li>';
    });
  }
  var welcome = null, ad = $('#acceptDlg'), af = $('#acceptForm'), cur = null, fups = [], mode = 'accept';
  $('#waiting').addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    var k = ['acc', 'no', 'reg', 'unreg', 'fu'].filter(function (x) { return t.hasAttribute('data-' + x); })[0]; if (!k) return;
    cur = (k === 'fu' ? fups : waiting)[+t.getAttribute('data-' + k)];
    if (k === 'fu') { mode = 'fu'; af.reset(); setMode(); af.title.value = 'Follow-up session'; af.minutes.value = 60; picked = null; $('#accPicked').textContent = 'No time chosen yet.';
      $('#accWho').textContent = cur.name + ' \u00b7 21 days after the session: ' + new Date(cur.due).toLocaleDateString(); af.querySelector('.err').textContent = ''; ad.showModal(); loadSlots(cur.due); return; }
    mode = 'accept'; setMode();
    if (k === 'acc') { af.reset(); af.subject.value = 'Welcome to MONAD, ' + cur.first;
      af.message.value = 'Hi ' + cur.first + ',\n\nThank you for our call. I would love to work with you.\n\nPlease find attached everything you need to get ready for your session. Once you have registered, I will send you the time and details.\n\nWarmly,\nMona';
      $('#accWho').textContent = cur.name + ' · ' + cur.email; $('#accPdf').textContent = welcome ? 'Attached: ' + welcome.name : 'No PDF is attached yet. You can add one in Settings.';
      af.title.value = (cur.program && cur.program !== 'A first conversation' ? cur.program : 'Personal Reset') + ' session'; picked = null; $('#accPicked').textContent = 'No time chosen yet.';
      af.querySelector('.err').textContent = ''; ad.showModal(); loadSlots(); }
    if (k === 'no' && confirm('Not now for ' + cur.name + '? They will not get an email.')) call('POST', 'booking/notnow/' + cur.id).then(loadBookings);
    if (k === 'reg') call('POST', 'booking/registered/' + cur.id, { yes: true }).then(function (r) { if (r.ok) { loadBookings(); if (window.__openClient && r.id) window.__openClient(r.id); } });
    if (k === 'unreg') call('POST', 'booking/registered/' + cur.id, { yes: false }).then(loadBookings);
  });
  function setMode() { var fu = mode === 'fu';
    ad.querySelectorAll('.only-accept').forEach(function (x) { x.hidden = fu; }); $('#accTitle').textContent = fu ? 'Book the follow-up' : 'Accept as a client';
    af.querySelector('[value=send]').textContent = fu ? 'Confirm the follow-up' : 'Keep the time and send the welcome email'; }
  var picked = null, days = [], dayI = 0;
  var dayName = function (d) { return new Date(d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); };
  var hm = function (d) { return new Date(d).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); };
  function drawSlots() {
    $('#accDays').innerHTML = days.map(function (d, i) { return '<button type="button" class="chip' + (i === dayI ? ' on' : '') + '" data-day="' + i + '">' + dayName(d.slots[0]) + '</button>'; }).join('') || '';
    var d = days[dayI]; $('#accTimes').innerHTML = d ? d.slots.map(function (t) { return '<button type="button" class="chip' + (t === picked ? ' on' : '') + '" data-t="' + t + '">' + hm(t) + '</button>'; }).join('') : '<p class="hint">No free times in your open hours. You can change them in Settings.</p>';
  }
  function loadSlots(due) { $('#accTimes').innerHTML = '<p class="hint">Loading your free times…</p>'; $('#accDays').innerHTML = '';
    call('GET', 'booking/slots?minutes=' + (+af.minutes.value || 90)).then(function (r) { days = (r.days || []).filter(function (d) { return d.slots && d.slots.length; }); dayI = 0;
      if (due) { var dd = new Date(due).setHours(0, 0, 0, 0); days.some(function (d, i) { if (new Date(d.slots[0]).setHours(0, 0, 0, 0) >= dd) { dayI = i; return true; } }); } drawSlots(); }); }
  af.minutes.addEventListener('change', function () { picked = null; $('#accPicked').textContent = 'No time chosen yet.'; loadSlots(mode === 'fu' && cur ? cur.due : null); });
  $('#accDays').addEventListener('click', function (e) { var b = e.target.closest('[data-day]'); if (!b) return; dayI = +b.getAttribute('data-day'); drawSlots(); });
  $('#accTimes').addEventListener('click', function (e) { var b = e.target.closest('[data-t]'); if (!b) return; picked = b.getAttribute('data-t'); $('#accPicked').textContent = 'Chosen: ' + dayName(picked) + ' at ' + hm(picked); drawSlots(); });
  af.addEventListener('submit', function (e) {
    var v = e.submitter && e.submitter.value; if (v === 'cancel') return; e.preventDefault();
    var btn = e.submitter; btn.disabled = true;
    (!picked ? Promise.resolve({ error: 'Please choose a time first.' }) : mode === 'fu' ? call('POST', 'booking/followup/' + cur.id, { title: af.title.value, minutes: +af.minutes.value, method: af.method.value, start: picked }) : call('POST', 'booking/accept/' + cur.id, { subject: af.subject.value, message: af.message.value, title: af.title.value, minutes: +af.minutes.value, method: af.method.value, start: picked })).then(function (r) { btn.disabled = false;
      if (r.ok) { ad.close(); loadBookings(); } else { af.querySelector('.err').textContent = r.error || 'Not sent'; if (r._s === 409) { picked = null; loadSlots(); } } });
  });
  var pin = $('#pdfIn'); if (pin) pin.addEventListener('change', function () {
    var f0 = pin.files[0]; if (!f0) return; if (f0.size > 12 * 1024 * 1024) { alert('This PDF is bigger than 12 MB.'); return; }
    var rd = new FileReader(); rd.onload = function () { call('PUT', 'booking/welcome', { name: f0.name, data: String(rd.result).split(',')[1] }).then(function (r) {
      if (r.ok) { welcome = { name: r.name }; $('#pdfName').textContent = 'Attached to every welcome email: ' + r.name; } else alert(r.error || 'Not saved'); pin.value = ''; }); };
    rd.readAsDataURL(f0);
  });
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], f = $('#setForm');
  function loadSettings() {
    call('GET', 'booking/settings').then(function (s) {
      if (s._s === 401) return location.reload();
      Object.keys(s).forEach(function (k) { if (f[k] && typeof s[k] !== 'object') f[k].value = s[k]; });
      $('#hoursRows').innerHTML = DAYS.map(function (d, i) { return '<label class="hrow"><span>' + d + '</span><input data-day="' + i + '" value="' + esc((s.hours[i] || []).map(function (r) { return r.join('-'); }).join(', ')) + '" placeholder="Closed"></label>'; }).join('');
      $('#setSaved').textContent = ''; $('#gState').textContent = s.googleConnected ? 'Connected: bookings go into your calendar' : 'Not connected yet';
    });
  }
  f.addEventListener('submit', function (e) {
    e.preventDefault(); var d = {}, bad = '';
    ['monaEmail', 'fromEmail', 'siteUrl', 'googleIcsUrl', 'whatsapp', 'meetLink', 'zoomLink', 'awkarAddress', 'resendKey', 'googleClientId', 'googleClientSecret', 'zoomAccountId', 'zoomClientId', 'zoomClientSecret', 'payInfo', 'reserveDays', 'callMinutes', 'bufferMinutes', 'leadHours', 'daysAhead', 'confirmAfterMinutes'].forEach(function (k) { d[k] = f[k].value; });
    d.hours = {}; document.querySelectorAll('[data-day]').forEach(function (i) {
      d.hours[i.getAttribute('data-day')] = i.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) {
        var m = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(x); if (!m) { bad = x; return null; }
        var p = function (h, mi) { return ('0' + h).slice(-2) + ':' + mi; }; return [p(m[1], m[2]), p(m[3], m[4])]; }).filter(Boolean);
    });
    if (bad) { $('#setSaved').textContent = 'Check this time: ' + bad; return; }
    call('PUT', 'booking/settings', d).then(function (r) { $('#setSaved').textContent = r.ok ? 'Saved' : (r.error || 'Not saved'); });
  });
  var gc = $('#gConnect'); if (gc) gc.addEventListener('click', function () {
    var d = { googleClientId: f.googleClientId.value, googleClientSecret: f.googleClientSecret.value };
    call('PUT', 'booking/settings', d).then(function () { return call('GET', 'booking/google/start'); }).then(function (r) { if (r.url) location.href = r.url; else $('#gState').textContent = r.error || 'Could not start'; });
  });
  if (/[?&]google=(yes|no)/.test(location.search)) { go('settings'); setTimeout(function () { $('#gState').textContent = /google=yes/.test(location.search) ? 'Connected: bookings go into your calendar' : 'Not connected. Please try again.'; }, 600); history.replaceState(null, '', location.pathname); }
  var pl = $('#places'); if (pl) pl.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-paid')) call('POST', 'booking/place/' + b.getAttribute('data-paid'), { paid: true }).then(loadBookings);
    if (b.hasAttribute('data-rel') && confirm('Release this seat? It becomes free for someone else.')) call('POST', 'booking/place/' + b.getAttribute('data-rel'), { release: true }).then(loadBookings); });
  // the existing Back button returns to Clients
  var back = $('#back'); if (back) back.addEventListener('click', function () { go('list'); });
  loadBookings();
})();
