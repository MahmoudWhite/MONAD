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
    e.preventDefault(); e.stopImmediatePropagation();
    isMona(f.first.value, f.last.value, f.email.value).then(function (yes) {
      if (yes) {
        var mm = f.closest('.me-modal'); if (mm) { mm.classList.remove('show'); setTimeout(function () { mm.hidden = true; }, 300); }
        setTimeout(pinCard, mm ? 320 : 0);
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
  function frame(body) {
    panel.innerHTML = '<header class="sp-top"><span class="logo-img sp-logo" aria-hidden="true"></span><b>Mona\u2019s space</b><span class="sp-grow"></span>' +
      '<button type="button" class="sp-btn" data-x="backup">Download backup</button><label class="sp-btn">Restore<input type="file" accept=".json,application/json" hidden data-x="restore"></label>' +
      '<button type="button" class="sp-btn" data-x="pin">Change PIN</button><button type="button" class="sp-btn sp-solid" data-x="lock">Lock</button></header><main class="sp-main">' + body + '</main>';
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
})();
