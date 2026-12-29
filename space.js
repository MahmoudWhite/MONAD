/* Mona's space — her private client files, inside the website.
   How to enter: in "Enter MONAD", type Mona's first name, last name and email -> a PIN pop-up appears.
   The PIN is never written in any file. Mona creates it the first time, on her own device.
   Everything she saves is locked (AES-256) with a key made from her PIN and kept only on that device.
   Nothing is sent anywhere. Use "Download backup" regularly. */
(function () {
  'use strict';
  // fingerprint of "mona|demashkieh|hello@monadtherapy.com" (so the details aren't spelled out in the code)
  var WHO = '83a2e635';
  var VAULT = 'monad-space-vault', TRIES = 'monad-space-tries';
  var ITER = 600000;
  var enc = new TextEncoder(), dec = new TextDecoder();
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var b64 = function (u8) { var s = ''; u8.forEach(function (x) { s += String.fromCharCode(x); }); return btoa(s); };
  var unb64 = function (s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); };
  var norm = function (s) { return String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  function sha(s) { return crypto.subtle.digest('SHA-256', enc.encode(s)).then(function (h) { return Array.from(new Uint8Array(h)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join(''); }); }
  function isMona(first, last, email) {
    if (!window.crypto || !crypto.subtle) return Promise.resolve(false);
    return sha(norm(first) + '|' + norm(last) + '|' + norm(email)).then(function (h) { return h.slice(0, 8) === WHO; });
  }
  function keyFrom(pin, salt) {
    return crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey']).then(function (k) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: ITER, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); });
  }
  function seal(data, key, salt) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(JSON.stringify(data))).then(function (ct) {
      return { v: 1, salt: b64(salt), iv: b64(iv), ct: b64(new Uint8Array(ct)) }; });
  }
  function open_(box, pin) {
    var salt = unb64(box.salt);
    return keyFrom(pin, salt).then(function (key) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct)).then(function (pt) { return { data: JSON.parse(dec.decode(pt)), key: key, salt: salt }; }); });
  }
  var lget = function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  var lset = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  // ---------- the PIN card (same look as "Enter MONAD") ----------
  var modal = document.createElement('div');
  modal.className = 'me-modal bk-modal sp-pin'; modal.hidden = true;
  modal.innerHTML = '<div class="me-backdrop" data-sp-close></div><div class="me-card bk-card" role="dialog" aria-modal="true" aria-labelledby="spTitle">' +
    '<video class="me-bgv" muted loop playsinline preload="none" aria-hidden="true"></video><span class="me-veil" aria-hidden="true"></span>' +
    '<button class="me-x" type="button" aria-label="Close" data-sp-close>&times;</button><div class="sp-in"></div></div>';
  document.body.appendChild(modal);
  var inner = modal.querySelector('.sp-in');
  function showCard(html, after) {
    inner.innerHTML = '<div class="bk-pane">' + html + '</div>';
    modal.hidden = false; document.documentElement.classList.add('me-open'); requestAnimationFrame(function () { modal.classList.add('show'); });
    var v = modal.querySelector('.me-bgv'); if (!v.src) { v.src = 'https://videos.pexels.com/video-files/35040292/14844048_1280_720_30fps.mp4'; v.addEventListener('playing', function () { v.classList.add('on'); }, { once: true }); } var p = v.play(); if (p && p.catch) p.catch(function () {});
    if (after) after(inner);
    var f = inner.querySelector('input'); if (f) setTimeout(function () { f.focus(); }, 200);
  }
  function closeCard() { modal.classList.remove('show'); document.documentElement.classList.remove('me-open'); setTimeout(function () { modal.hidden = true; }, 350); }
  modal.addEventListener('click', function (e) { if (e.target.closest('[data-sp-close]')) closeCard(); });

  function phoneCard() {   // Mona's space opens on a laptop only; on a phone there is no PIN step at all
    showCard('<span class="logo-img me-logo" aria-hidden="true"></span><h2 class="me-title">Hi Mona</h2><p class="me-sub">Your space can\u2019t open on a phone. Open the website on your laptop to see your client files, rooms and the rest.</p><button type="button" class="btn btn-solid me-save" data-sp-close>Okay</button>');
  }
  function pinCard() {
    var box = lget(VAULT), first = !box;
    showCard('<span class="logo-img me-logo" aria-hidden="true"></span>' +
      '<p class="bk-eyebrow">Mona\u2019s space</p><h2 class="me-title" id="spTitle">' + (first ? 'Create your PIN' : 'Please enter your PIN') + '</h2>' +
      '<p class="me-sub">' + (first ? 'Choose a PIN of at least 6 numbers. It locks your client files on this device. It is never saved anywhere, so keep it safe: without it, the files cannot be opened.' : 'Your client files are locked on this device.') + '</p>' +
      '<form class="me-form" novalidate><label><span>PIN</span><input class="sp-pinbox" name="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="12"></label>' +
      (first ? '<label><span>Type it again</span><input class="sp-pinbox" name="pin2" type="password" inputmode="numeric" autocomplete="off" maxlength="12"></label>' : '') +
      '<p class="me-err" role="alert"></p><button class="btn btn-solid me-save bk-go" type="submit"><span>' + (first ? 'Create and enter' : 'Enter') + '</span></button></form>', function (el) {
      var f = el.querySelector('form'), err = el.querySelector('.me-err'), btn = el.querySelector('.bk-go');
      f.addEventListener('submit', function (e) {
        e.preventDefault(); err.textContent = '';
        var pin = f.pin.value.trim();
        var t = lget(TRIES) || { n: 0, until: 0 };
        if (t.until > Date.now()) { err.textContent = 'Too many tries. Please wait ' + Math.ceil((t.until - Date.now()) / 60000) + ' minutes.'; return; }
        if (!/^\d{6,12}$/.test(pin)) { err.textContent = 'Use 6 to 12 numbers.'; return; }
        if (first && pin !== f.pin2.value.trim()) { err.textContent = 'The two PINs are not the same.'; return; }
        btn.classList.add('busy');
        if (first) {
          var salt = crypto.getRandomValues(new Uint8Array(16));
          keyFrom(pin, salt).then(function (key) { var data = { clients: [], created: new Date().toISOString() };
            return seal(data, key, salt).then(function (bx) { lset(VAULT, bx); enterSpace({ data: data, key: key, salt: salt }); }); });
        } else {
          open_(box, pin).then(function (o) { lset(TRIES, { n: 0, until: 0 }); enterSpace(o); }).catch(function () {
            btn.classList.remove('busy'); t.n++; if (t.n >= 5) { t.until = Date.now() + 10 * 60000; t.n = 0; } lset(TRIES, t);
            err.textContent = 'That PIN is not right.'; f.pin.value = ''; f.pin.focus();
            var card = modal.querySelector('.me-card'); card.classList.remove('sp-shake'); void card.offsetWidth; card.classList.add('sp-shake');
          });
        }
      });
    });
  }

  // ---------- catch "Enter MONAD" when it's Mona ----------
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!f.matches || !f.matches('.me-form') || !f.first || !f.last || !f.email) return;
    if (f.__spChecked) { f.__spChecked = false; return; }
    if (norm(f.first.value) !== 'mona') return;   // only Mona's own details need the slower check; everyone else goes straight in
    e.preventDefault(); e.stopImmediatePropagation();
    isMona(f.first.value, f.last.value, f.email.value).then(function (yes) {
      if (yes) {
        var mm = f.closest('.me-modal'); if (mm) { mm.classList.remove('show'); setTimeout(function () { mm.hidden = true; }, 300); }
        var phone = Math.min(screen.width, screen.height) < 600 || innerWidth <= 760;
        setTimeout(phone ? phoneCard : pinCard, mm ? 320 : 0);
      } else { f.__spChecked = true; if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); }
    });
  }, true);

  // ---------- the space ----------
  var S = null, idle = null, panel = null;
  function save() { return seal(S.data, S.key, S.salt).then(function (bx) { if (!lset(VAULT, bx)) alert('Could not save on this device (storage full?). Download a backup now.'); }); }
  function lock() { S = null; if (panel) { panel.remove(); panel = null; } document.documentElement.classList.remove('sp-open'); clearTimeout(idle); }
  function poke() { clearTimeout(idle); idle = setTimeout(lock, 15 * 60000); }
  ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { if (S) poke(); }, { passive: true }); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && S) { S.hiddenAt = Date.now(); } else if (S && S.hiddenAt && Date.now() - S.hiddenAt > 5 * 60000) lock(); });

  function enterSpace(o) {
    S = o; closeCard(); poke();
    panel = document.createElement('div'); panel.className = 'sp'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Mona\u2019s space');
    document.body.appendChild(panel); document.documentElement.classList.add('sp-open');
    list();
  }
  var when = function (d) { if (!d) return ''; var x = new Date(d); return isNaN(x) ? esc(d) : x.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  function frame(body, tab) {
    tab = tab || 'clients';
    panel.innerHTML = '<header class="sp-top"><span class="logo-img sp-logo" aria-hidden="true"></span><b>Mona\u2019s space</b><span class="sp-grow"></span>' +
      '<button type="button" class="sp-btn" data-x="backup">Download backup</button><label class="sp-btn">Restore<input type="file" accept=".json,application/json" hidden data-x="restore"></label>' +
      '<button type="button" class="sp-btn" data-x="pin">Change PIN</button><button type="button" class="sp-btn sp-solid" data-x="lock">Lock</button></header><nav class="sp-tabs" aria-label="Sections"><button type="button" data-tab="clients"' + (tab === 'clients' ? ' aria-current="page"' : '') + '>Client files</button><button type="button" data-tab="rooms"' + (tab === 'rooms' ? ' aria-current="page"' : '') + '>Monad Room</button><button type="button" data-tab="guests"' + (tab === 'guests' ? ' aria-current="page"' : '') + '>Room guests</button><button type="button" data-tab="about"' + (tab === 'about' ? ' aria-current="page"' : '') + '>About me</button><button type="button" data-tab="test"' + (tab === 'test' ? ' aria-current="page"' : '') + '>The test</button><button type="button" data-tab="custom"' + (tab === 'custom' ? ' aria-current="page"' : '') + '>Customization</button></nav><main class="sp-main">' + body + '</main>';
    panel.querySelector('[data-tab="clients"]').onclick = function () { list(); };
    panel.querySelector('[data-tab="rooms"]').onclick = function () { rooms(); };
    panel.querySelector('[data-tab="guests"]').onclick = function () { guests(); };
    panel.querySelector('[data-tab="about"]').onclick = function () { aboutMe(); };
    panel.querySelector('[data-tab="test"]').onclick = function () { testEdit(); };
    panel.querySelector('[data-tab="custom"]').onclick = function () { customize(); };
    panel.querySelector('[data-x="lock"]').onclick = lock;
    panel.querySelector('[data-x="backup"]').onclick = backup;
    panel.querySelector('[data-x="pin"]').onclick = changePin;
    panel.querySelector('[data-x="restore"]').onchange = restore;
    panel.scrollTop = 0;
  }
  function list(q) {
    var cl = S.data.clients.slice().sort(function (a, b) { return (a.last + a.first).localeCompare(b.last + b.first); });
    var nq = norm(q || '');
    var rows = cl.filter(function (c) { return !nq || norm([c.first, c.last, c.email, c.phone].join(' ')).indexOf(nq) > -1; });
    var now = new Date().toISOString();
    frame('<div class="sp-head"><h1>Client files</h1><input class="sp-search" type="search" placeholder="Search name, email or phone" value="' + esc(q || '') + '"><button type="button" class="sp-btn sp-solid" data-x="add">Add a client</button></div>' +
      '<div class="sp-grid">' + (rows.map(function (c) {
        var next = (c.appts || []).map(function (a) { return a.when; }).filter(function (w) { return w >= now; }).sort()[0];
        return '<button type="button" class="sp-card" data-id="' + c.id + '"><b>' + esc(c.first + ' ' + c.last) + '</b><small>' + esc(c.email || c.phone || '') + '</small><small>' + (c.appts || []).length + ' appointments' + (next ? ' · next ' + when(next) : '') + '</small></button>';
      }).join('') || '<p class="sp-empty">' + (cl.length ? 'No file matches.' : 'No client files yet. Press "Add a client" to start.') + '</p>') + '</div>' +
      '<p class="sp-foot">Saved only on this device, locked with your PIN. Download a backup every week, and keep it somewhere safe.</p>');
    var s = panel.querySelector('.sp-search'); s.oninput = function () { var v = s.value, pos = s.selectionStart; list(v); var n = panel.querySelector('.sp-search'); n.focus(); n.setSelectionRange(pos, pos); };
    panel.querySelector('[data-x="add"]').onclick = function () { one(null); };
    panel.querySelectorAll('.sp-card').forEach(function (b) { b.onclick = function () { one(b.getAttribute('data-id')); }; });
  }
  function one(id) {
    var c = id ? S.data.clients.filter(function (x) { return x.id === id; })[0] : { id: '', first: '', last: '', email: '', phone: '', notes: '', appts: [] };
    frame('<button type="button" class="sp-back">&larr; All files</button><h1>' + (id ? esc(c.first + ' ' + c.last) : 'New client') + '</h1>' +
      '<div class="sp-two"><form class="sp-box" novalidate><div class="sp-row"><label>First name<input name="first" value="' + esc(c.first) + '"></label><label>Last name<input name="last" value="' + esc(c.last) + '"></label></div>' +
      '<label>Email<input name="email" type="email" value="' + esc(c.email) + '"></label><label>Phone<input name="phone" type="tel" value="' + esc(c.phone) + '"></label>' +
      '<h2>Appointments</h2><ul class="sp-appts">' + ((c.appts || []).slice().sort(function (a, b) { return b.when.localeCompare(a.when); }).map(function (a, i) {
        return '<li><span>' + when(a.when) + (a.what ? ' · ' + esc(a.what) : '') + '</span><button type="button" class="sp-x" data-del="' + esc(a.when) + '" aria-label="Remove">&times;</button></li>'; }).join('') || '<li class="sp-none">No appointments yet</li>') + '</ul>' +
      '<div class="sp-row"><label>Date and time<input name="aw" type="datetime-local"></label><label>Session<input name="aw2" placeholder="e.g. Personal Reset"></label></div><button type="button" class="sp-btn" data-x="addappt">Add appointment</button></form>' +
      '<div class="sp-box"><h2>Notes</h2><textarea name="notes" placeholder="Anything you want to remember about this client.">' + esc(c.notes) + '</textarea>' +
      '<div class="sp-acts"><button type="button" class="sp-btn sp-solid" data-x="save">Save</button><span class="sp-saved"></span><span class="sp-grow"></span>' + (id ? '<button type="button" class="sp-btn sp-danger" data-x="del">Delete file</button>' : '') + '</div></div></div>');
    var f = panel.querySelector('form'), notes = panel.querySelector('textarea'), saved = panel.querySelector('.sp-saved');
    panel.querySelector('.sp-back').onclick = function () { list(); };
    function collect() { ['first', 'last', 'email', 'phone'].forEach(function (k) { c[k] = f[k].value.trim().slice(0, 120); }); c.notes = notes.value.slice(0, 100000); }
    function commit(msg) {
      collect(); if (!c.first && !c.last) { saved.textContent = 'Add a name first.'; return Promise.resolve(false); }
      if (!c.id) { c.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); c.created = new Date().toISOString(); S.data.clients.push(c); }
      c.updated = new Date().toISOString();
      return save().then(function () { saved.textContent = msg || 'Saved'; return true; });
    }
    panel.querySelector('[data-x="save"]').onclick = function () { commit().then(function (ok) { if (ok && !id) one(c.id); }); };
    panel.querySelector('[data-x="addappt"]').onclick = function () {
      if (!f.aw.value) { saved.textContent = 'Pick the date and time.'; return; }
      c.appts = c.appts || []; c.appts.push({ when: new Date(f.aw.value).toISOString(), what: f.aw2.value.trim().slice(0, 120) });
      commit('Appointment added').then(function (ok) { if (ok) one(c.id); });
    };
    panel.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = function () { var w = b.getAttribute('data-del'); c.appts = c.appts.filter(function (a) { return a.when !== w; }); commit().then(function () { one(c.id); }); }; });
    var del = panel.querySelector('[data-x="del"]');
    if (del) del.onclick = function () { if (!confirm('Delete ' + c.first + ' ' + c.last + '\u2019s file for good?')) return; S.data.clients = S.data.clients.filter(function (x) { return x.id !== c.id; }); save().then(function () { list(); }); };
  }
  function backup() {
    var box = lget(VAULT); if (!box) return;
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(box)], { type: 'application/json' }));
    a.download = 'monad-space-backup-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function restore(e) {
    var file = e.target.files && e.target.files[0]; if (!file) return;
    var pin = prompt('Type the PIN this backup was made with:'); if (!pin) return;
    file.text().then(function (t) { var box = JSON.parse(t); return open_(box, pin.trim()).then(function (o) {
      if (!confirm('Replace the files on this device with this backup (' + o.data.clients.length + ' clients)?')) return;
      lset(VAULT, box); S = o; list(); }); }).catch(function () { alert('That backup could not be opened. Check the file and the PIN.'); });
  }
  function changePin() {
    var a = prompt('New PIN (6 to 12 numbers):'); if (!a) return; a = a.trim();
    if (!/^\d{6,12}$/.test(a)) { alert('Use 6 to 12 numbers.'); return; }
    if (prompt('Type the new PIN again:') !== a) { alert('The two PINs are not the same.'); return; }
    var salt = crypto.getRandomValues(new Uint8Array(16));
    keyFrom(a, salt).then(function (key) { S.key = key; S.salt = salt; return save(); }).then(function () { alert('Your PIN is changed. Old backups still open with the old PIN.'); });
  }

  // ---------- Monad Room: Mona sets up her evenings ----------
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  var blankRoom = function () { return { id: uid(), room: '', title: '', date: '', time: '19:00', mode: 'place', place: '', link: '', seats: '', short: '', lead: '', text: '', reserve: '',
    sections: [{ label: 'Details', title: 'About the evening', kind: 'list', items: [{ h: '', t: '' }] }, { label: 'What to expect', title: 'How the evening flows', kind: 'steps', items: [{ h: 'Arrive', t: '' }, { h: 'Gather', t: '' }, { h: 'Reflect', t: '' }] }] }; };
  function publicCopy() { var site = S.data.site || {}; return { updated: new Date().toISOString(), rooms: JSON.parse(JSON.stringify(S.data.rooms || [])), about: site.about || null, test: site.test || null, texts: site.texts || null, images: site.images || null, links: site.links || null, nav: site.nav || null }; }
  function preview() { try { localStorage.setItem('monad-content-preview', JSON.stringify(publicCopy())); } catch (e) {} }
  function getFile() { preview(); var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(publicCopy(), null, 2)], { type: 'application/json' })); a.download = 'content.json'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

  // ---------- Room guests: who reserved a seat at each evening (from the private server) ----------
  var ADMIN = '/mona-space/api/';
  function places() { return fetch(ADMIN + 'booking/rooms', { credentials: 'same-origin', headers: { 'X-Monad': '1' } }).then(function (r) { if (r.status === 401) throw { login: true }; if (!r.ok) throw {}; return r.json(); }); }
  function guests(openId) {
    var list = (S.data.rooms || []).slice().sort(function (a, b) { return (a.date || '9').localeCompare(b.date || '9'); });
    frame('<div class="sp-head"><h1>Room guests</h1></div><div id="spGuests"><p class="sp-empty">Loading…</p></div>', 'guests');
    var box = panel.querySelector('#spGuests');
    places().then(function (d) {
      var P = d.places || [], by = {}; P.forEach(function (p) { (by[p.roomId] = by[p.roomId] || []).push(p); });
      if (openId) { var r = list.filter(function (x) { return x.id === openId; })[0]; if (!r) return guests();
        var g = by[r.id] || [], seats = +r.seats || 0, full = seats && g.length >= seats;
        box.innerHTML = '<button type="button" class="sp-btn" data-x="gback">\u2190 All rooms</button><h2 class="sp-h2">' + esc(r.title || 'Untitled evening') + '</h2>' +
          '<p class="sp-count">' + g.length + (seats ? ' of ' + seats : '') + ' seats taken' + (full ? ' · <b class="sp-closed">Closed</b>' : '') + '</p>' +
          (g.length ? '<ol class="sp-guests">' + g.map(function (p) { return '<li><b>' + esc(p.name) + '</b><span>' + esc(p.email) + (p.phone ? ' · ' + esc(p.phone) : '') + '</span><em>' + (p.status === 'paid' ? 'Paid' : 'Waiting for payment') + '</em></li>'; }).join('') + '</ol>' : '<p class="sp-empty">Nobody has reserved yet.</p>');
        box.querySelector('[data-x="gback"]').onclick = function () { guests(); }; return; }
      box.innerHTML = '<div class="sp-grid">' + (list.map(function (r) { var n = (by[r.id] || []).length, seats = +r.seats || 0, full = seats && n >= seats;
        return '<button type="button" class="sp-card" data-g="' + r.id + '"><b>' + esc(r.title || 'Untitled evening') + (full ? ' · Closed' : '') + '</b><small>' + esc([r.date, r.time].filter(Boolean).join(' · ')) + '</small><small>' + n + (seats ? ' of ' + seats : '') + ' seats taken</small></button>'; }).join('') || '<p class="sp-empty">No rooms yet.</p>') + '</div>';
      box.querySelectorAll('[data-g]').forEach(function (b) { b.onclick = function () { guests(b.getAttribute('data-g')); }; });
    }).catch(function (e) {
      box.innerHTML = '<p class="sp-empty">' + (e && e.login ? 'To see who reserved, sign in to your private page first: <a href="/mona-space/" target="_blank" rel="noopener">open it</a>, then come back here.' : 'The guest list appears here once your private server is online. Until then, reservations come to you on WhatsApp.') + '</p>';
    });
  }

  function rooms() {
    S.data.rooms = S.data.rooms || [];
    // evenings that are over are removed for good
    var before = S.data.rooms.length;
    S.data.rooms = S.data.rooms.filter(function (r) { if (!r.date) return true; var end = new Date(r.date + 'T' + (r.time || '23:59')); end.setHours(end.getHours() + 3); return isNaN(end) || end >= new Date(); });
    if (S.data.rooms.length !== before) save().then(preview);
    var list = S.data.rooms.slice().sort(function (a, b) { return (a.date || '9').localeCompare(b.date || '9'); });
    frame('<div class="sp-head"><h1>Monad Room</h1><span class="sp-grow"></span><button type="button" class="sp-btn" data-x="publish">Get the file for the website</button><button type="button" class="sp-btn sp-solid" data-x="addroom">Add a room</button></div>' +
      '<div class="sp-grid">' + (list.map(function (r) {
        return '<button type="button" class="sp-card" data-room="' + r.id + '"><b>' + esc(r.title || 'Untitled evening') + (r.status === 'cancelled' ? ' · Cancelled' : r.status === 'postponed' ? ' · Postponed' : '') + '</b><small>' + esc([r.date, r.time].filter(Boolean).join(' · ')) + '</small><small>' + esc(r.mode === 'online' ? 'Online' : (r.place || 'No place yet')) + (r.seats ? ' · ' + esc(r.seats) + ' seats' : '') + '</small></button>';
      }).join('') || '<p class="sp-empty">No rooms yet. Press "Add a room" to set up your first evening.</p>') + '</div>' +
      '<p class="sp-foot">Your rooms show on this device straight away. To show them to everyone, press "Get the file for the website" and upload the content.json file with the rest of the site.</p>', 'rooms');
    panel.querySelector('[data-x="addroom"]').onclick = function () { var r = blankRoom(); S.data.rooms.push(r); save().then(function () { preview(); room(r.id); }); };
    panel.querySelector('[data-x="publish"]').onclick = getFile;
    panel.querySelectorAll('[data-room]').forEach(function (b) { b.onclick = function () { room(b.getAttribute('data-room')); }; });
  }
  function room(id) {
    var r = S.data.rooms.filter(function (x) { return x.id === id; })[0]; if (!r) return rooms();
    var inp = function (n, label, v, type, ph) { return '<label>' + label + '<input name="' + n + '"' + (type ? ' type="' + type + '"' : '') + ' value="' + esc(v) + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '></label>'; };
    var secHtml = function () { return (r.sections || []).map(function (s, k) {
      return '<div class="sp-sec" data-k="' + k + '"><div class="sp-row"><label>Small label<input data-f="label" value="' + esc(s.label) + '" placeholder="e.g. Details"></label><label>Section title<input data-f="title" value="' + esc(s.title) + '" placeholder="e.g. How the evening flows"></label>' +
        '<label>Shown as<select data-f="kind"><option value="steps"' + (s.kind !== 'list' ? ' selected' : '') + '>Numbered steps</option><option value="list"' + (s.kind === 'list' ? ' selected' : '') + '>A list of details</option></select></label></div>' +
        '<ol class="sp-items">' + (s.items || []).map(function (it, i) { return '<li data-i="' + i + '"><input data-f="h" value="' + esc(it.h) + '" placeholder="' + (s.kind === 'list' ? 'Detail' : 'Step name') + '"><input data-f="t" value="' + esc(it.t) + '" placeholder="A line about it"><button type="button" class="sp-x" data-delitem aria-label="Remove">&times;</button></li>'; }).join('') + '</ol>' +
        '<div class="sp-acts"><button type="button" class="sp-btn" data-additem>Add ' + (s.kind === 'list' ? 'a detail' : 'a step') + '</button><span class="sp-grow"></span><button type="button" class="sp-btn" data-up' + (k === 0 ? ' disabled' : '') + '>Move up</button><button type="button" class="sp-btn sp-danger" data-delsec>Remove section</button></div></div>'; }).join(''); };
    frame('<button type="button" class="sp-back">&larr; All rooms</button><h1>' + esc(r.title || 'New evening') + '</h1><form class="sp-box sp-roomf" novalidate>' +
      '<div class="sp-roompic"><div class="sp-photo">' + (r.photo ? '<img src="' + r.photo + '" alt="">' : '<span>No photo yet</span>') + '</div><label class="sp-btn">' + (r.photo ? 'Change photo' : 'Add a photo') + '<input type="file" accept="image/*" hidden name="pic"></label>' + (r.photo ? ' <button type="button" class="sp-btn sp-danger" data-x="nopic">Remove photo</button>' : '') + '</div>' +
      '<div class="sp-row">' + inp('room', 'Room name', r.room, '', 'e.g. The Listening Room') + inp('title', 'Title of the evening', r.title, '', 'e.g. Letting go of the year') + '</div>' +
      '<div class="sp-row">' + inp('date', 'Date', r.date, 'date') + inp('time', 'Time', r.time, 'time') + inp('seats', 'Seats', r.seats, 'number', 'e.g. 12') + inp('price', 'Price', r.price || '', 'text', 'e.g. $40') + '</div>' +
      '<div class="sp-row"><label>Where<select name="mode"><option value="place"' + (r.mode !== 'online' ? ' selected' : '') + '>In person</option><option value="online"' + (r.mode === 'online' ? ' selected' : '') + '>Online</option></select></label>' +
      inp('place', 'Place', r.place, '', 'e.g. MONAD, Awkar') + inp('link', 'Online link (only shared after they reserve)', r.link, 'url', 'https://') + '</div>' +
      inp('lead', 'One line under the title', r.lead, '', 'The feeling of this evening, in a line') + inp('short', 'Short title for the evening', r.short, '', 'e.g. A quiet evening to reset') +
      '<label>About the evening<textarea name="text" placeholder="Write as much as you like. Leave an empty line between paragraphs.">' + esc(r.text) + '</textarea></label>' +
      '<h2>Sections</h2><div class="sp-secs">' + secHtml() + '</div><button type="button" class="sp-btn" data-addsec>Add a section</button>' +
      '<h2>Save your place</h2><p class="sp-note">This part is always on the page, with a button that opens WhatsApp to you.</p>' + inp('reserve', 'One line on how to reserve and what it costs', r.reserve, '', 'e.g. $40, pay at the door. Places are limited.') +
      '<h2>Status</h2><p class="sp-note">' + (r.status === 'cancelled' ? 'This evening is <b>cancelled</b>. It shows as cancelled on the site until its date passes.' : r.status === 'postponed' ? 'This evening is <b>postponed</b> to ' + esc(r.date) + (r.oldDate ? ' (it was on ' + esc(r.oldDate) + ')' : '') + '. The site shows the new date with "Postponed".' : 'On as planned. Evenings disappear from the site by themselves once their date has passed.') + '</p>' +
      '<div class="sp-acts">' + (r.status ? '<button type="button" class="sp-btn" data-x="undo">Back to on as planned</button>' : '<label class="sp-pp">New date<input type="date" name="newdate"></label><button type="button" class="sp-btn" data-x="postpone">Postpone to this date</button><button type="button" class="sp-btn sp-danger" data-x="cancelev">Cancel the evening</button>') + '</div>' +
      '<div class="sp-acts"><button type="button" class="sp-btn sp-solid" data-x="saveroom">Save</button><span class="sp-saved"></span><span class="sp-grow"></span><button type="button" class="sp-btn sp-danger" data-x="delroom">Delete room</button></div></form>', 'rooms');
    var f = panel.querySelector('.sp-roomf'), saved = panel.querySelector('.sp-saved');
    function collect() {
      ['room', 'title', 'date', 'time', 'mode', 'place', 'link', 'seats', 'price', 'lead', 'short', 'reserve'].forEach(function (k) { r[k] = String(f[k].value || '').trim().slice(0, 300); });
      r.text = f.text.value.slice(0, 20000);
      panel.querySelectorAll('.sp-sec').forEach(function (el) { var s = r.sections[+el.getAttribute('data-k')]; if (!s) return;
        s.label = el.querySelector('[data-f="label"]').value.trim().slice(0, 80); s.title = el.querySelector('[data-f="title"]').value.trim().slice(0, 160); s.kind = el.querySelector('[data-f="kind"]').value;
        s.items = [].slice.call(el.querySelectorAll('.sp-items li')).map(function (li) { return { h: li.querySelector('[data-f="h"]').value.trim().slice(0, 160), t: li.querySelector('[data-f="t"]').value.trim().slice(0, 600) }; }); });
    }
    function commit(msg, again) { collect(); return save().then(function () { preview(); if (again) room(r.id); else saved.textContent = msg || 'Saved'; }); }
    panel.querySelector('.sp-back').onclick = function () { collect(); save().then(function () { preview(); rooms(); }); };
    panel.querySelector('[data-x="saveroom"]').onclick = function () { commit(); };
    var pp = panel.querySelector('[data-x="postpone"]'); if (pp) pp.onclick = function () { var nd = f.newdate.value; if (!nd) { saved.textContent = 'Pick the new date first.'; f.newdate.focus(); return; }
      collect(); r.oldDate = r.date; r.date = nd; r.status = 'postponed'; commit('', true); };
    var cc = panel.querySelector('[data-x="cancelev"]'); if (cc) cc.onclick = function () { if (!confirm('Cancel "' + (r.title || 'this evening') + '"? It will show as cancelled on the site.')) return; collect(); r.status = 'cancelled'; commit('', true); };
    var ud = panel.querySelector('[data-x="undo"]'); if (ud) ud.onclick = function () { collect(); r.status = ''; delete r.oldDate; commit('', true); };
    f.pic.onchange = function () { var file = f.pic.files[0]; if (!file) return; var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () { var k = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); collect(); r.photo = c.toDataURL('image/jpeg', 0.8); URL.revokeObjectURL(url); save().then(function () { preview(); room(r.id); }); };
      img.src = url; };
    var np = panel.querySelector('[data-x="nopic"]'); if (np) np.onclick = function () { collect(); r.photo = ''; save().then(function () { preview(); room(r.id); }); };
    panel.querySelector('[data-x="delroom"]').onclick = function () { if (!confirm('Delete "' + (r.title || 'this room') + '" for good?')) return; S.data.rooms = S.data.rooms.filter(function (x) { return x.id !== r.id; }); save().then(function () { preview(); rooms(); }); };
    panel.querySelector('[data-addsec]').onclick = function () { collect(); r.sections.push({ label: '', title: '', kind: 'steps', items: [{ h: '', t: '' }] }); commit('', true); };
    panel.querySelectorAll('.sp-sec').forEach(function (el) { var k = +el.getAttribute('data-k');
      el.querySelector('[data-additem]').onclick = function () { collect(); r.sections[k].items.push({ h: '', t: '' }); commit('', true); };
      el.querySelector('[data-delsec]').onclick = function () { collect(); r.sections.splice(k, 1); commit('', true); };
      el.querySelector('[data-up]').onclick = function () { if (!k) return; collect(); var x = r.sections.splice(k, 1)[0]; r.sections.splice(k - 1, 0, x); commit('', true); };
      el.querySelector('[data-f="kind"]').onchange = function () { commit('', true); };
      el.querySelectorAll('[data-delitem]').forEach(function (b) { b.onclick = function () { collect(); r.sections[k].items.splice(+b.closest('li').getAttribute('data-i'), 1); commit('', true); }; });
    });
  }

  // ---------- About me: the "Hi, I'm Mona" words and photo ----------
  function aboutMe() {
    S.data.site = S.data.site || {}; var a = S.data.site.about = S.data.site.about || { eyebrow: "Hi, I'm Mona", title: '', text: '', intro: '', photo: '' };
    frame('<div class="sp-head"><h1>About me</h1><span class="sp-grow"></span><button type="button" class="sp-btn" data-x="publish">Get the file for the website</button></div>' +
      '<form class="sp-box sp-aboutf" novalidate><div class="sp-two"><div>' +
      '<label>Small label<input name="eyebrow" value="' + esc(a.eyebrow) + '"></label>' +
      '<label>Your line on the homepage<input name="title" value="' + esc(a.title) + '" placeholder="A short, warm line about you"></label>' +
      '<label>A few sentences on the homepage<textarea name="text" placeholder="Two or three sentences introducing yourself.">' + esc(a.text) + '</textarea></label>' +
      '<label>Opening paragraph on the About page<textarea name="intro" placeholder="Who you are and why you do this work.">' + esc(a.intro) + '</textarea></label></div>' +
      '<div><p class="sp-note">Your photo</p><div class="sp-photo">' + (a.photo ? '<img src="' + a.photo + '" alt="">' : '<span>No photo yet</span>') + '</div>' +
      '<label class="sp-btn">Choose a photo<input type="file" accept="image/*" hidden name="pic"></label>' + (a.photo ? ' <button type="button" class="sp-btn sp-danger" data-x="nopic">Remove photo</button>' : '') + '</div></div>' +
      '<div class="sp-acts"><button type="button" class="sp-btn sp-solid" data-x="saveabout">Save</button><span class="sp-saved"></span></div></form>' +
      '<p class="sp-foot">Saved changes show on this device straight away. For everyone, press "Get the file for the website" and upload content.json.</p>', 'about');
    var f = panel.querySelector('.sp-aboutf'), saved = panel.querySelector('.sp-saved');
    var collect = function () { ['eyebrow', 'title', 'text', 'intro'].forEach(function (k) { a[k] = f[k].value.trim().slice(0, k === 'title' || k === 'eyebrow' ? 200 : 4000); }); };
    panel.querySelector('[data-x="publish"]').onclick = function () { collect(); save().then(getFile); };
    panel.querySelector('[data-x="saveabout"]').onclick = function () { collect(); save().then(function () { preview(); saved.textContent = 'Saved'; }); };
    var np = panel.querySelector('[data-x="nopic"]'); if (np) np.onclick = function () { collect(); a.photo = ''; save().then(function () { preview(); aboutMe(); }); };
    f.pic.onchange = function () { var file = f.pic.files[0]; if (!file) return; var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () { var k = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); collect(); a.photo = c.toDataURL('image/jpeg', 0.82); URL.revokeObjectURL(url); save().then(function () { preview(); aboutMe(); }); };
      img.src = url; };
  }

  // ---------- The test: questions, answers and results ----------
  var AI_HELP = 'Write a short self-discovery test for my hypnotherapy website. Reply with JSON only, in exactly this shape:\n' +
    '{"intro":"one or two lines shown before the test","results":[{"key":"a","title":"Result title","text":"What this result means and what could help next","next":"Personal Reset"}],' +
    '"questions":[{"q":"The question","answers":[{"a":"An answer","to":"a"}]}]}\n' +
    'Rules: "to" must be one of the result keys. Each answer counts one point for its result; the result with the most points wins. ' +
    '"next" is one of: Personal Reset, Monad Room, MONAD at Work, The Next Chapter. Use [N] questions and [M] results. The questions are: [paste or describe them].';
  function testEdit() {
    S.data.site = S.data.site || {};
    var T = S.data.site.test = S.data.site.test || { intro: '', results: [{ key: 'a', title: '', text: '', next: 'Personal Reset' }], questions: [{ q: '', answers: [{ a: '', to: 'a' }, { a: '', to: 'a' }] }] };
    var nexts = ['Personal Reset', 'Monad Room', 'MONAD at Work', 'The Next Chapter'];
    var resOpts = function (sel) { return T.results.map(function (r) { return '<option value="' + esc(r.key) + '"' + (r.key === sel ? ' selected' : '') + '>' + esc(r.title || ('Result ' + r.key.toUpperCase())) + '</option>'; }).join(''); };
    frame('<div class="sp-head"><h1>The test</h1><span class="sp-grow"></span><button type="button" class="sp-btn" data-x="publish">Get the file for the website</button></div>' +
      '<form class="sp-box sp-testf" novalidate><label>Intro before the test<input name="intro" value="' + esc(T.intro) + '" placeholder="How the test works and what you get at the end"></label>' +
      '<h2>Results</h2><div class="sp-secs">' + T.results.map(function (r, i) { return '<div class="sp-sec" data-r="' + i + '"><div class="sp-row"><label>Result title<input data-f="title" value="' + esc(r.title) + '"></label><label>Suggested next step<select data-f="next">' + nexts.map(function (n) { return '<option' + (n === r.next ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label></div>' +
        '<label>What it means<textarea data-f="text">' + esc(r.text) + '</textarea></label><div class="sp-acts"><span class="sp-grow"></span><button type="button" class="sp-btn sp-danger" data-delres' + (T.results.length < 2 ? ' disabled' : '') + '>Remove result</button></div></div>'; }).join('') + '</div>' +
      '<button type="button" class="sp-btn" data-addres>Add a result</button>' +
      '<h2>Questions <small class="sp-note">(' + T.questions.length + ')</small></h2><div class="sp-secs">' + T.questions.map(function (q, i) { return '<div class="sp-sec" data-q="' + i + '"><label>Question ' + (i + 1) + '<input data-f="q" value="' + esc(q.q) + '"></label>' +
        '<ol class="sp-items">' + q.answers.map(function (an, j) { return '<li data-a="' + j + '"><input data-f="a" value="' + esc(an.a) + '" placeholder="Answer"><select data-f="to">' + resOpts(an.to) + '</select><button type="button" class="sp-x" data-delans aria-label="Remove">&times;</button></li>'; }).join('') + '</ol>' +
        '<div class="sp-acts"><button type="button" class="sp-btn" data-addans>Add an answer</button><span class="sp-grow"></span><button type="button" class="sp-btn sp-danger" data-delq>Remove question</button></div></div>'; }).join('') + '</div>' +
      '<button type="button" class="sp-btn" data-addq>Add a question</button>' +
      '<h2>Or paste from an AI</h2><p class="sp-note">Copy the instructions, paste them into any AI with your questions, then paste its answer here.</p>' +
      '<div class="sp-acts"><button type="button" class="sp-btn" data-x="copyai">Copy the instructions for the AI</button></div><textarea name="paste" placeholder="Paste the AI\u2019s answer here"></textarea>' +
      '<div class="sp-acts"><button type="button" class="sp-btn" data-x="usepaste">Use what I pasted</button><span class="sp-grow"></span><button type="button" class="sp-btn sp-solid" data-x="savetest">Save</button><span class="sp-saved"></span></div></form>' +
      '<p class="sp-foot">Each answer gives one point to the result you pick for it; the result with the most points is shown. A result is kept in the person\u2019s booking when they book a discovery call.</p>', 'test');
    var f = panel.querySelector('.sp-testf'), saved = panel.querySelector('.sp-saved');
    function collect() {
      T.intro = f.intro.value.trim().slice(0, 400);
      panel.querySelectorAll('[data-r]').forEach(function (el) { var r = T.results[+el.getAttribute('data-r')]; r.title = el.querySelector('[data-f="title"]').value.trim().slice(0, 160); r.text = el.querySelector('[data-f="text"]').value.trim().slice(0, 3000); r.next = el.querySelector('[data-f="next"]').value; });
      panel.querySelectorAll('[data-q]').forEach(function (el) { var q = T.questions[+el.getAttribute('data-q')]; q.q = el.querySelector('[data-f="q"]').value.trim().slice(0, 300);
        q.answers = [].slice.call(el.querySelectorAll('[data-a]')).map(function (li) { return { a: li.querySelector('[data-f="a"]').value.trim().slice(0, 200), to: li.querySelector('[data-f="to"]').value }; }); });
    }
    var again = function () { save().then(function () { preview(); testEdit(); }); };
    panel.querySelector('[data-x="publish"]').onclick = function () { collect(); save().then(getFile); };
    panel.querySelector('[data-x="savetest"]').onclick = function () { collect(); save().then(function () { preview(); saved.textContent = 'Saved'; }); };
    panel.querySelector('[data-addres]').onclick = function () { collect(); var used = T.results.map(function (r) { return r.key; }), k = 'abcdefghijklmnop'.split('').filter(function (c) { return used.indexOf(c) < 0; })[0] || ('r' + Date.now()); T.results.push({ key: k, title: '', text: '', next: 'Personal Reset' }); again(); };
    panel.querySelectorAll('[data-delres]').forEach(function (b) { b.onclick = function () { collect(); var i = +b.closest('[data-r]').getAttribute('data-r'), gone = T.results.splice(i, 1)[0];
      T.questions.forEach(function (q) { q.answers.forEach(function (an) { if (an.to === gone.key) an.to = T.results[0].key; }); }); again(); }; });
    panel.querySelector('[data-addq]').onclick = function () { collect(); T.questions.push({ q: '', answers: [{ a: '', to: T.results[0].key }, { a: '', to: T.results[0].key }] }); again(); };
    panel.querySelectorAll('[data-q]').forEach(function (el) { var i = +el.getAttribute('data-q');
      el.querySelector('[data-addans]').onclick = function () { collect(); T.questions[i].answers.push({ a: '', to: T.results[0].key }); again(); };
      el.querySelector('[data-delq]').onclick = function () { collect(); T.questions.splice(i, 1); again(); };
      el.querySelectorAll('[data-delans]').forEach(function (b) { b.onclick = function () { collect(); T.questions[i].answers.splice(+b.closest('[data-a]').getAttribute('data-a'), 1); again(); }; }); });
    panel.querySelector('[data-x="copyai"]').onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(AI_HELP) : Promise.reject()).then(function () { saved.textContent = 'Instructions copied'; }, function () { f.paste.value = AI_HELP; saved.textContent = 'Copy the text in the box'; }); };
    panel.querySelector('[data-x="usepaste"]').onclick = function () {
      var txt = f.paste.value.trim().replace(/^```(json)?/i, '').replace(/```$/, ''), d;
      try { d = JSON.parse(txt); } catch (e) { saved.textContent = 'That doesn\u2019t look right. Paste only the AI\u2019s JSON answer.'; return; }
      if (!d || !Array.isArray(d.questions) || !Array.isArray(d.results) || !d.results.length) { saved.textContent = 'It needs questions and results.'; return; }
      var keys = d.results.map(function (r) { return String(r.key); });
      S.data.site.test = T = { intro: String(d.intro || '').slice(0, 400),
        results: d.results.map(function (r) { return { key: String(r.key), title: String(r.title || '').slice(0, 160), text: String(r.text || '').slice(0, 3000), next: nexts.indexOf(r.next) > -1 ? r.next : 'Personal Reset' }; }),
        questions: d.questions.map(function (q) { return { q: String(q.q || '').slice(0, 300), answers: (q.answers || []).map(function (an) { return { a: String(an.a || '').slice(0, 200), to: keys.indexOf(String(an.to)) > -1 ? String(an.to) : keys[0] }; }) }; }) };
      again(); };
  }

  // ---------- Customization: click any words on the site and type; click a photo to change it ----------
  var PAGES = [['index.html', 'Homepage'], ['personal-reset.html', 'Personal Reset'], ['monad-room.html', 'Monad Room'], ['companies.html', 'MONAD at Work'], ['next-chapter.html', 'The Next Chapter'], ['about.html', 'About'], ['test.html', 'The test']];
  function pathOf(el, root) { var de = el.getAttribute && el.getAttribute('data-e'); if (de) return 'e' + de; var p = []; while (el && el !== root && el.parentElement) { var t = el.tagName.toLowerCase(), i = 1, s = el; while ((s = s.previousElementSibling)) if (s.tagName === el.tagName) i++; p.unshift(t + ':nth-of-type(' + i + ')'); el = el.parentElement; } return p.join('>'); }
  var cleanHTML = function (h) { return String(h).replace(/<(?!\/?(em|strong|br)\b)[^>]*>/gi, '').replace(/&nbsp;/g, ' ').trim().slice(0, 4000); };
  var NAVI = [['personal-reset.html','Personal Reset'],['monad-room.html','Monad Room'],['companies.html','MONAD at Work'],['next-chapter.html','The Next Chapter'],['about.html','About'],['book.html','[Book a session]']];
  function customize(page) {
    S.data.site = S.data.site || {}; var TX = S.data.site.texts = S.data.site.texts || {}, IM = S.data.site.images = S.data.site.images || {}, LK = S.data.site.links = S.data.site.links || {};
    page = page || 'index.html';
    frame('<div class="sp-head"><h1>Customization</h1><span class="sp-grow"></span><select class="sp-page">' + PAGES.map(function (p) { return '<option value="' + p[0] + '"' + (p[0] === page ? ' selected' : '') + '>' + p[1] + '</option>'; }).join('') + '</select>' +
      '<select class="sp-dev" aria-label="Device"><option value="1440x900">Laptop</option><option value="1024x1366">iPad (upright)</option><option value="1180x820">iPad (sideways)</option><option value="390x844">Phone</option><option value="375x667">Small phone</option><option value="717x512">Fold phone (open)</option></select>' +
      '<button type="button" class="sp-btn" data-x="menu">Menu bar</button><button type="button" class="sp-btn" data-x="reset">Undo my changes on this page</button><button type="button" class="sp-btn" data-x="publish">Get the file for the website</button><button type="button" class="sp-btn sp-solid" data-x="savecust">Save</button><span class="sp-saved"></span></div>' +
      '<p class="sp-note">What you change shows on every device. Pick a device above to see how it looks there. Click any words and type to change them. Click a button to change its words and where it goes. Click a photo to choose a new one. Press Save when you\u2019re done.</p>' +
      '<div class="sp-navbox" hidden><h2>Menu bar</h2><p class="sp-note">Change the name of each page in the menu, or untick it to take it out of the menu. The page itself stays on the website.</p>' + NAVI.map(function (n) { var v = (S.data.site.nav || {})[n[0]] || {}; return '<label class="sp-navrow"><input type="checkbox" data-nav-show="' + n[0] + '"' + (v.hidden ? '' : ' checked') + '><input type="text" data-nav-name="' + n[0] + '" value="' + esc(v.label || n[1]) + '" placeholder="' + esc(n[1]) + '"></label>'; }).join('') + '<div class="sp-navacts"><button type="button" class="sp-btn" data-x="navback">Back to the original names</button><button type="button" class="sp-btn sp-solid" data-x="navsave">Save the menu</button></div></div>' +
      '<div class="sp-linkbar" hidden><span>This button goes to</span><select class="sp-linkpage"><option value="">Pick a page\u2026</option>' + PAGES.map(function (p) { return '<option value="' + p[0] + '">' + p[1] + '</option>'; }).join('') + '<option value="book.html">Book a session</option><option value="https://wa.me/96179164249">WhatsApp</option></select><span>or a web address</span><input class="sp-linkurl" type="url" placeholder="https://"></div>' +
      '<div class="sp-framewrap"><iframe class="sp-frame" src="' + page + '?edit=1" title="Your website"></iframe></div>', 'custom');
    // show the site at real laptop width, scaled down to fit, so it looks exactly like the live site on a laptop
    var dev = panel.querySelector('.sp-dev'); try { dev.value = sessionStorage.getItem('monad-sp-dev') || '1440x900'; } catch (x) {}
    function fit() { var w = panel.querySelector('.sp-framewrap'), f0 = panel.querySelector('.sp-frame'); if (!w || !f0) return;
      var wh = dev.value.split('x').map(Number), W = wh[0], H = wh[1], laptop = W >= 1300;
      var k = laptop ? Math.min(1, w.clientWidth / W) : Math.min(1, (w.clientHeight - 20) / H, (w.clientWidth - 20) / W);
      f0.style.width = W + 'px'; f0.style.height = (laptop ? Math.round(w.clientHeight / k) : H) + 'px'; f0.style.transform = 'scale(' + k + ')'; f0.style.transformOrigin = '0 0';
      f0.style.left = laptop ? '0' : Math.round((w.clientWidth - W * k) / 2) + 'px'; f0.style.top = laptop ? '0' : '10px';
      f0.classList.toggle('sp-device', !laptop); }
    fit(); dev.onchange = function () { try { sessionStorage.setItem('monad-sp-dev', dev.value); } catch (x) {} fit(); };
    if (!panel.__fitR) { panel.__fitR = true; addEventListener('resize', function () { if (panel && panel.querySelector('.sp-frame')) fit(); }); }
    var fr = panel.querySelector('.sp-frame'), saved = panel.querySelector('.sp-saved'), pend = {}, pimg = {}, plnk = {}, bar = panel.querySelector('.sp-linkbar'), curA = null;
    panel.querySelector('.sp-page').onchange = function (e) { customize(e.target.value); };
    panel.querySelector('[data-x="publish"]').onclick = function () { commit().then(getFile); };
    panel.querySelector('[data-x="reset"]').onclick = function () { if (!confirm('Put this page\u2019s words and photos back to how they were?')) return; delete TX[page]; delete IM[page]; delete LK[page]; save().then(function () { preview(); customize(page); }); };
    function commit() { if (Object.keys(pend).length) { TX[page] = Object.assign(TX[page] || {}, pend); pend = {}; } if (Object.keys(pimg).length) { IM[page] = Object.assign(IM[page] || {}, pimg); pimg = {}; } if (Object.keys(plnk).length) { LK[page] = Object.assign(LK[page] || {}, plnk); plnk = {}; }
      return save().then(function () { preview(); saved.textContent = 'Saved'; }); }
    panel.querySelector('[data-x="savecust"]').onclick = commit;
    var nb = panel.querySelector('.sp-navbox');
    panel.querySelector('[data-x="menu"]').onclick = function () { nb.hidden = !nb.hidden; };
    panel.querySelector('[data-x="navsave"]').onclick = function () { var N = {}; NAVI.forEach(function (n) { var t = nb.querySelector('[data-nav-name="' + n[0] + '"]').value.trim(), on = nb.querySelector('[data-nav-show="' + n[0] + '"]').checked; if ((t && t !== n[1]) || !on) N[n[0]] = { label: t && t !== n[1] ? t.slice(0, 40) : '', hidden: !on }; }); S.data.site.nav = N; save().then(function () { preview(); saved.textContent = 'Menu saved'; try { fr.contentWindow.location.reload(); } catch (e) {} }); };
    panel.querySelector('[data-x="navback"]').onclick = function () { NAVI.forEach(function (n) { nb.querySelector('[data-nav-name="' + n[0] + '"]').value = n[1]; nb.querySelector('[data-nav-show="' + n[0] + '"]').checked = true; }); };
    fr.onload = function () {
      var d = fr.contentDocument; if (!d) return; var body = d.body;
      var st = d.createElement('style'); st.textContent = '[data-cx]{outline:1px dashed rgba(27,141,197,.0);outline-offset:3px;transition:outline-color .2s;cursor:text}[data-cx]:hover{outline-color:rgba(27,141,197,.7)}[data-cx]:focus{outline:2px solid #1B8DC5;background:rgba(255,255,255,.6)}img[data-ci]{cursor:pointer}img[data-ci]:hover{outline:3px solid #1B8DC5;outline-offset:-3px}.nav-wrap,.me-modal,.sp,.pr-float{pointer-events:none}';
      d.head.appendChild(st);
      var fl = d.querySelector('.pr-float'); if (fl) { fl.classList.add('on'); fl.style.pointerEvents = 'auto'; }
      var picks = [].slice.call(d.querySelectorAll('main h1, main h2, main h3, main h4, main p, main li, main .btn, main a.link, main .chips span, main small, main strong, main .rc-more, .pr-float span, footer p, footer a, footer span.f-label, footer h2, footer h3'));
      picks = picks.filter(function (el) { return !el.closest('.nav-wrap, script, .sp, .me-modal, .bk-modal, svg, .rc-track, .rc-dots, [data-about], .test-card, .ev-facts') && !picks.some(function (o) { return o !== el && el.contains(o); }) && (el.textContent || '').trim(); });
      picks.forEach(function (el) { el.setAttribute('data-cx', ''); el.contentEditable = 'true'; el.spellcheck = true;
        el.addEventListener('input', function () { pend[pathOf(el, body)] = cleanHTML(el.innerHTML); saved.textContent = 'Not saved yet'; }); });
      var lsel = bar.querySelector('.sp-linkpage'), lurl = bar.querySelector('.sp-linkurl');
      var setLink = function (v) { if (!curA || !v) return; curA.setAttribute('href', v); plnk[pathOf(curA, body)] = v; saved.textContent = 'Not saved yet'; };
      lsel.onchange = function () { if (lsel.value) { lurl.value = ''; setLink(lsel.value); } };
      lurl.onchange = function () { var v = lurl.value.trim(); if (/^(https?:|mailto:|tel:)/.test(v)) { lsel.value = ''; setLink(v); } };
      d.addEventListener('focusin', function (e) { var a = e.target.closest && e.target.closest('a[href]'); curA = a || null; bar.hidden = !a; if (a) { var h = a.getAttribute('href') || ''; var hit = [].slice.call(lsel.options).some(function (o) { return o.value && h.indexOf(o.value) === 0; }); lsel.value = hit ? [].slice.call(lsel.options).filter(function (o) { return o.value && h.indexOf(o.value) === 0; })[0].value : ''; lurl.value = hit ? '' : h; } });
      d.addEventListener('click', function (e) { var a = e.target.closest('a'); if (a) e.preventDefault(); var img = e.target.closest('img[data-ci]'); if (!img) return; e.preventDefault();
        var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
        inp.onchange = function () { var file = inp.files[0]; if (!file) return; var im = new Image(), url = URL.createObjectURL(file);
          im.onload = function () { var k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
            c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); var data = c.toDataURL('image/jpeg', .8); URL.revokeObjectURL(url); img.removeAttribute('srcset'); img.src = data; pimg[pathOf(img, body)] = data; saved.textContent = 'Not saved yet'; };
          im.src = url; };
        inp.click(); }, true);
      [].slice.call(d.querySelectorAll('main img, footer img')).forEach(function (img) { if (!img.closest('.nav-wrap, .rc-track, [data-about]')) img.setAttribute('data-ci', ''); });
    };
  }
})();
