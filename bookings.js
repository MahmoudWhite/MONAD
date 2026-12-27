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
        return '<button class="card wcard" type="button" data-w="' + i + '"><b>' + esc(w.name) + '</b><small>' + esc(w.program) + ' · call on ' + when(w.start) + '</small>' + (w.test ? '<small>Test result: ' + esc(w.test) + '</small>' : '') + '<small>' + esc(w.email) + (w.phone ? ' · ' + esc(w.phone) : '') + '</small>' + (w.notes ? '<small><i>“' + esc(w.notes) + '”</i></small>' : '') + '<small style="color:var(--blue);font-weight:600">Shape and confirm →</small></button>';
      }).join('') : '<p class="empty">Nobody is waiting. After each discovery call, the client shows up here.</p>';
      $('#upcoming').innerHTML = (r.upcoming || []).map(function (u) { return '<li><span>' + when(u.start) + ' · ' + esc(u.name) + '</span><span>' + esc(u.title) + ' · ' + esc(u.method || '') + '</span></li>'; }).join('') || '<li>Nothing booked yet</li>';
    });
  }
  var dlg = $('#shape'), sf = $('#shapeForm'), cur = null;
  $('#waiting').addEventListener('click', function (e) {
    var b = e.target.closest('[data-w]'); if (!b) return; cur = waiting[+b.getAttribute('data-w')];
    sf.reset(); sf.title.value = cur.program + ' session'; sf.minutes.value = 90; sf.querySelector('.err').textContent = '';
    $('#shapeWho').textContent = cur.name + ' · ' + cur.email; dlg.showModal();
  });
  sf.addEventListener('submit', function (e) {
    var v = e.submitter && e.submitter.value; if (v === 'cancel') return; e.preventDefault();
    if (v === 'decline' && !confirm('No session for ' + cur.name + '? They will not get a booking link.')) return;
    var d = v === 'decline' ? { decline: true } : { title: sf.title.value, minutes: +sf.minutes.value, format: sf.format.value, price: sf.price.value, note: sf.note.value };
    call('POST', 'booking/confirm/' + cur.id, d).then(function (r) { if (r.ok) { dlg.close(); loadBookings(); } else sf.querySelector('.err').textContent = r.error || 'Not saved'; });
  });
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], f = $('#setForm');
  function loadSettings() {
    call('GET', 'booking/settings').then(function (s) {
      if (s._s === 401) return location.reload();
      Object.keys(s).forEach(function (k) { if (f[k] && typeof s[k] !== 'object') f[k].value = s[k]; });
      $('#hoursRows').innerHTML = DAYS.map(function (d, i) { return '<label class="hrow"><span>' + d + '</span><input data-day="' + i + '" value="' + esc((s.hours[i] || []).map(function (r) { return r.join('-'); }).join(', ')) + '" placeholder="Closed"></label>'; }).join('');
      $('#setSaved').textContent = '';
    });
  }
  f.addEventListener('submit', function (e) {
    e.preventDefault(); var d = {}, bad = '';
    ['monaEmail', 'fromEmail', 'siteUrl', 'googleIcsUrl', 'whatsapp', 'meetLink', 'zoomLink', 'awkarAddress', 'resendKey', 'callMinutes', 'bufferMinutes', 'leadHours', 'daysAhead', 'confirmAfterMinutes'].forEach(function (k) { d[k] = f[k].value; });
    d.hours = {}; document.querySelectorAll('[data-day]').forEach(function (i) {
      d.hours[i.getAttribute('data-day')] = i.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) {
        var m = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(x); if (!m) { bad = x; return null; }
        var p = function (h, mi) { return ('0' + h).slice(-2) + ':' + mi; }; return [p(m[1], m[2]), p(m[3], m[4])]; }).filter(Boolean);
    });
    if (bad) { $('#setSaved').textContent = 'Check this time: ' + bad; return; }
    call('PUT', 'booking/settings', d).then(function (r) { $('#setSaved').textContent = r.ok ? 'Saved' : (r.error || 'Not saved'); });
  });
  // the existing Back button returns to Clients
  var back = $('#back'); if (back) back.addEventListener('click', function () { go('list'); });
  loadBookings();
})();
