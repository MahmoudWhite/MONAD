(function () {
  'use strict';
  var base = location.pathname.replace(/\/[^/]*$/, '');
  var call = function (method, route, data) {
    return fetch(base + '/api/' + route, { method: method, credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Monad': '1' }, body: data ? JSON.stringify(data) : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); });
  };
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var when = function (d) { if (!d) return ''; var x = new Date(d); return isNaN(x) ? esc(d) : x.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); };

  // ---------- login ----------
  var s1 = $('#step1'), s2 = $('#step2');
  if (s1) {
    s1.addEventListener('submit', function (e) {
      e.preventDefault(); var err = s1.querySelector('.err'); err.textContent = '';
      call('POST', 'login', { email: s1.email.value, password: s1.password.value }).then(function (r) {
        if (r.next === 'code') { s1.hidden = true; s2.hidden = false; s2.code.focus(); }
        else err.textContent = r.error || 'Something went wrong.';
      });
    });
    s2.addEventListener('submit', function (e) {
      e.preventDefault(); var err = s2.querySelector('.err'); err.textContent = '';
      call('POST', 'code', { code: s2.code.value }).then(function (r) {
        if (r.ok) location.reload();
        else { err.textContent = r.error || 'Something went wrong.'; if (r._status === 401 && /again/.test(r.error || '')) { s2.hidden = true; s1.hidden = false; } }
      });
    });
    return;
  }

  // ---------- client files ----------
  var all = [], cur = null;
  var out = function (r) { if (r._status === 401) { location.reload(); return true; } return false; };
  function draw() {
    var q = ($('#q').value || '').toLowerCase();
    var rows = all.filter(function (c) { return !q || [c.first, c.last, c.email, c.phone].join(' ').toLowerCase().indexOf(q) > -1; });
    $('#grid').innerHTML = rows.length ? rows.map(function (c) {
      return '<button class="card" type="button" data-id="' + c.id + '"><span class="ic" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/></svg></span>' +
        '<b>' + esc(c.first + ' ' + c.last) + '</b><small>' + esc(c.email) + '</small><small>' + c.sessions + (c.sessions === 1 ? ' session' : ' sessions') +
        (c.next ? ' · next ' + when(c.next) : '') + '</small></button>';
    }).join('') : '<p class="empty">' + (all.length ? 'No file matches that search.' : 'No client files yet. A file appears here as soon as someone books.') + '</p>';
  }
  function load() { call('GET', 'clients').then(function (r) { if (out(r)) return; all = Array.isArray(r) ? r : []; draw(); }); }
  function open(id) {
    call('GET', 'clients/' + id).then(function (c) {
      if (out(c) || !c.id) return; cur = c;
      $('#name').textContent = c.first + ' ' + c.last;
      ['first', 'last', 'email', 'phone', 'notes'].forEach(function (k) { $('#f_' + k).value = c[k] || ''; });
      $('#appts').innerHTML = (c.appointments || []).slice().sort(function (a, b) { return (b.datetime || '').localeCompare(a.datetime || ''); }).map(function (a) {
        return '<li><span>' + when(a.datetime) + (a.type ? ' · ' + esc(a.type) : '') + '</span><span class="' + (a.status === 'cancelled' ? 'cx' : '') + '">' + esc(a.status) + '</span></li>';
      }).join('') || '<li>No appointments yet</li>';
      $('#saved').textContent = ''; $('#list').hidden = true; $('#one').hidden = false; scrollTo(0, 0);
    });
  }
  $('#grid').addEventListener('click', function (e) { var b = e.target.closest('.card'); if (b) open(b.getAttribute('data-id')); });
  $('#q').addEventListener('input', draw);
  $('#back').addEventListener('click', function () { $('#one').hidden = true; $('#list').hidden = false; load(); });
  $('#save').addEventListener('click', function () {
    call('PUT', 'clients/' + cur.id, { first: $('#f_first').value, last: $('#f_last').value, phone: $('#f_phone').value, notes: $('#f_notes').value })
      .then(function (c) { if (out(c)) return; $('#saved').textContent = c.id ? 'Saved' : (c.error || 'Not saved'); if (c.id) $('#name').textContent = c.first + ' ' + c.last; });
  });
  $('#del').addEventListener('click', function () {
    if (!confirm('Delete this client file for good?')) return;
    call('DELETE', 'clients/' + cur.id).then(function (r) { if (out(r)) return; $('#back').click(); });
  });
  $('#logout').addEventListener('click', function () { call('POST', 'logout').then(function () { location.reload(); }); });
  var dlg = $('#add'), af = $('#addForm');
  $('#addBtn').addEventListener('click', function () { af.reset(); af.querySelector('.err').textContent = ''; dlg.showModal(); });
  af.addEventListener('submit', function (e) {
    if (e.submitter && e.submitter.value === 'cancel') return;
    e.preventDefault();
    var d = {}; ['first', 'last', 'email', 'phone', 'type', 'datetime'].forEach(function (k) { d[k] = af[k].value; });
    if (d.datetime) d.datetime = new Date(d.datetime).toISOString();
    call('POST', 'clients', d).then(function (c) { if (out(c)) return; if (c.id) { dlg.close(); load(); } else af.querySelector('.err').textContent = c.error || 'Not saved'; });
  });
  load();
})();
