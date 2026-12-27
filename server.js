// MONAD private area: Mona's client files, behind password + 2-step code.
// Plain Node.js (version 18 or newer), no packages to install.
// Start:  node server.js      (first run: node setup.js)
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const SITE_DIR = process.env.SITE_DIR || path.join(ROOT, 'site');      // the public website files (from the website zip)
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');      // private data, never inside the public site
const CLIENTS_DIR = path.join(DATA_DIR, 'clients');
const CONFIG = path.join(DATA_DIR, 'config.json');
const PORT = +process.env.PORT || 3000;
const SECURE_COOKIE = process.env.INSECURE_COOKIE !== '1';                 // keep on in production (https)
const SESSION_HOURS = 8;
const ADMIN_PATH = '/' + (process.env.ADMIN_PATH || 'mona-space');          // secret-ish address of the private area

fs.mkdirSync(CLIENTS_DIR, { recursive: true, mode: 0o700 });

// ---------- helpers ----------
const readConfig = () => { try { return JSON.parse(fs.readFileSync(CONFIG, 'utf8')); } catch { return null; } };
const send = (res, code, body, headers = {}) => {
  res.writeHead(code, Object.assign({
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY',
    'Cache-Control': 'no-store'
  }, headers));
  res.end(body);
};
const json = (res, code, obj, h) => send(res, code, JSON.stringify(obj), Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, h));
const body = (req, max = 64 * 1024) => new Promise((ok, bad) => {
  let n = 0; const parts = [];
  req.on('data', c => { n += c.length; if (n > max) { bad(new Error('too big')); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts).toString('utf8'))); req.on('error', bad);
});
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const clean = (v, n = 200) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
const ip = req => (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '?';

// ---------- passwords (scrypt) ----------
function checkPassword(pw, rec) {
  const hash = crypto.scryptSync(String(pw), Buffer.from(rec.salt, 'hex'), 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return crypto.timingSafeEqual(hash, Buffer.from(rec.hash, 'hex'));
}

// ---------- 2-step codes (TOTP, works with Google Authenticator, Microsoft Authenticator, 1Password...) ----------
function base32decode(s) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = '', out = [];
  for (const ch of s.replace(/=+$/, '').toUpperCase()) { const v = A.indexOf(ch); if (v < 0) continue; bits += v.toString(2).padStart(5, '0'); }
  for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(out);
}
function totp(secret, step) {
  const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', base32decode(secret)).update(b).digest();
  const o = h[h.length - 1] & 15;
  return String(((h.readUInt32BE(o) & 0x7fffffff) % 1e6)).padStart(6, '0');
}
const usedSteps = new Set();
function checkCode(secret, code) {
  code = String(code).replace(/\s/g, ''); if (!/^\d{6}$/.test(code)) return false;
  const now = Math.floor(Date.now() / 30000);
  for (const s of [now - 1, now, now + 1]) if (safeEq(totp(secret, s), code)) { const k = s + ':' + code; if (usedSteps.has(k)) return false; usedSteps.add(k); return true; }
  return false;
}

// ---------- sessions & lockout ----------
const sessions = new Map();           // token -> { stage: 'password'|'in', until }
const fails = new Map();              // ip -> { n, until }
function locked(req) { const f = fails.get(ip(req)); return f && f.until > Date.now(); }
function failed(req) {
  const k = ip(req), f = fails.get(k) || { n: 0, until: 0 }; f.n++;
  if (f.n >= 5) { f.until = Date.now() + 15 * 60 * 1000; f.n = 0; }
  fails.set(k, f);
}
function cookieToken(req) { const m = /(?:^|;\s*)monad_s=([a-f0-9]{64})/.exec(req.headers.cookie || ''); return m && m[1]; }
function session(req) { const t = cookieToken(req), s = t && sessions.get(t); if (!s || s.until < Date.now()) { if (t) sessions.delete(t); return null; } return Object.assign({ token: t }, s); }
function setCookie(token, maxAge) {
  return `monad_s=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}` + (SECURE_COOKIE ? '; Secure' : '');
}

// ---------- client files ----------
const idFor = email => crypto.createHash('sha256').update(email.toLowerCase()).digest('hex').slice(0, 20);
const fileOf = id => /^[a-f0-9]{20}$/.test(id) ? path.join(CLIENTS_DIR, id + '.json') : null;
const loadClient = id => { const f = fileOf(id); try { return f && JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
function saveClient(c) { c.updated = new Date().toISOString(); fs.writeFileSync(fileOf(c.id), JSON.stringify(c, null, 2), { mode: 0o600 }); return c; }
function listClients() {
  return fs.readdirSync(CLIENTS_DIR).filter(f => f.endsWith('.json')).map(f => loadClient(f.slice(0, -5))).filter(Boolean)
    .map(c => ({ id: c.id, first: c.first, last: c.last, email: c.email, phone: c.phone, sessions: (c.appointments || []).length,
      next: (c.appointments || []).map(a => a.datetime).filter(d => d && d >= new Date().toISOString()).sort()[0] || null, updated: c.updated }))
    .sort((a, b) => (a.last + a.first).localeCompare(b.last + b.first));
}
// A client file is only created from a real booking
function addBooking(b) {
  const email = clean(b.email, 160).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  const id = idFor(email);
  const c = loadClient(id) || { id, first: '', last: '', email, phone: '', notes: '', appointments: [], created: new Date().toISOString() };
  c.first = clean(b.first, 80) || c.first; c.last = clean(b.last, 80) || c.last; c.phone = clean(b.phone, 40) || c.phone;
  const appt = { ref: clean(b.ref, 40), type: clean(b.type, 120), datetime: clean(b.datetime, 40), status: clean(b.status || 'booked', 20) };
  const i = c.appointments.findIndex(a => appt.ref && a.ref === appt.ref);
  if (i > -1) c.appointments[i] = Object.assign(c.appointments[i], appt); else c.appointments.push(appt);
  return saveClient(c);
}

// ---------- Acuity: every new or changed booking creates/updates the client's file ----------
// In Acuity: Integrations > API > set the webhook URL to  https://monadtherapy.com/hooks/acuity
async function acuityHook(req, res) {
  const cfg = readConfig(); const raw = await body(req);
  if (!cfg || !cfg.acuityKey) return send(res, 503, 'not set up');
  const sig = req.headers['x-acuity-signature'] || '';
  const want = crypto.createHmac('sha256', cfg.acuityKey).update(raw).digest('base64');
  if (!sig || !safeEq(sig, want)) return send(res, 401, 'bad signature');
  const p = new URLSearchParams(raw); const id = p.get('id'); const action = p.get('action') || '';
  if (!/^\d+$/.test(id || '')) return send(res, 400, 'no id');
  try {
    const r = await fetch('https://acuityscheduling.com/api/v1/appointments/' + id, {
      headers: { Authorization: 'Basic ' + Buffer.from(cfg.acuityUser + ':' + cfg.acuityKey).toString('base64') } });
    if (!r.ok) return send(res, 502, 'acuity ' + r.status);
    const a = await r.json();
    addBooking({ first: a.firstName, last: a.lastName, email: a.email, phone: a.phone, ref: a.id, type: a.type,
      datetime: a.datetime, status: /cancel/.test(action) || a.canceled ? 'cancelled' : 'booked' });
    send(res, 200, 'ok');
  } catch (e) { send(res, 502, 'acuity unreachable'); }
}

// ---------- booking (replaces Acuity) ----------
const bookingApp = require('./booking')({ DATA_DIR, send, json, body, clean, safeEq, addBooking, idFor, loadClient, saveClient, readConfig });

// ---------- public website ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain', '.mp4': 'video/mp4' };
function staticFile(req, res, dir, urlPath, extraHeaders = {}) {
  let p = decodeURIComponent(urlPath.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.normalize(path.join(dir, p));
  if (!f.startsWith(dir + path.sep) || path.basename(f).startsWith('.')) return send(res, 404, 'Not found');
  fs.readFile(f, (err, buf) => {
    if (err) return send(res, 404, 'Not found');
    send(res, 200, buf, Object.assign({ 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'public, max-age=300' }, extraHeaders));
  });
}

// ---------- private area ----------
const ADMIN_DIR = path.join(ROOT, 'admin');
const PRIVATE_HEADERS = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" };

async function api(req, res, route) {
  // every private API call must come from our own page
  if (req.method !== 'GET' && req.headers['x-monad'] !== '1') return json(res, 403, { error: 'forbidden' });
  const cfg = readConfig(); if (!cfg) return json(res, 503, { error: 'Run setup first' });

  if (route === 'login' && req.method === 'POST') {
    if (locked(req)) return json(res, 429, { error: 'Too many tries. Wait 15 minutes.' });
    let b; try { b = JSON.parse(await body(req)); } catch { return json(res, 400, { error: 'bad request' }); }
    const okEmail = safeEq(clean(b.email, 160).toLowerCase(), cfg.email);
    const okPw = checkPassword(String(b.password || '').slice(0, 200), cfg.password);
    if (!(okEmail && okPw)) { failed(req); return json(res, 401, { error: 'Email or password is not right.' }); }
    const t = crypto.randomBytes(32).toString('hex');
    sessions.set(t, { stage: 'password', until: Date.now() + 5 * 60 * 1000 });
    return json(res, 200, { next: 'code' }, { 'Set-Cookie': setCookie(t, 300) });
  }
  if (route === 'code' && req.method === 'POST') {
    const s = session(req); if (!s || s.stage !== 'password') return json(res, 401, { error: 'Start again.' });
    if (locked(req)) return json(res, 429, { error: 'Too many tries. Wait 15 minutes.' });
    let b; try { b = JSON.parse(await body(req)); } catch { return json(res, 400, { error: 'bad request' }); }
    if (!checkCode(cfg.totp, b.code)) { failed(req); return json(res, 401, { error: 'That code is not right.' }); }
    sessions.delete(s.token); fails.delete(ip(req));
    const t = crypto.randomBytes(32).toString('hex');
    sessions.set(t, { stage: 'in', until: Date.now() + SESSION_HOURS * 3600 * 1000 });
    return json(res, 200, { ok: true }, { 'Set-Cookie': setCookie(t, SESSION_HOURS * 3600) });
  }
  if (route === 'logout') { const s = session(req); if (s) sessions.delete(s.token); return json(res, 200, { ok: true }, { 'Set-Cookie': setCookie('0'.repeat(64), 0) }); }

  const s = session(req); if (!s || s.stage !== 'in') return json(res, 401, { error: 'Please log in.' });
  if (route.startsWith('booking/')) { const r = await bookingApp.adminApi(req, res, route); if (r !== null) return; return json(res, 404, { error: 'Not found' }); }
  if (route === 'clients' && req.method === 'GET') return json(res, 200, listClients());
  let m = /^clients\/([a-f0-9]{20})$/.exec(route);
  if (m && req.method === 'GET') { const c = loadClient(m[1]); return c ? json(res, 200, c) : json(res, 404, { error: 'Not found' }); }
  if (m && req.method === 'PUT') {
    const c = loadClient(m[1]); if (!c) return json(res, 404, { error: 'Not found' });
    let b; try { b = JSON.parse(await body(req, 256 * 1024)); } catch { return json(res, 400, { error: 'bad request' }); }
    ['first', 'last', 'phone'].forEach(k => { if (k in b) c[k] = clean(b[k], 80); });
    if ('notes' in b) c.notes = String(b.notes || '').slice(0, 100000);
    return json(res, 200, saveClient(c));
  }
  if (m && req.method === 'DELETE') { const f = fileOf(m[1]); try { fs.unlinkSync(f); } catch {} return json(res, 200, { ok: true }); }
  if (route === 'clients' && req.method === 'POST') {           // Mona adds a booking by hand (phone or in person)
    let b; try { b = JSON.parse(await body(req)); } catch { return json(res, 400, { error: 'bad request' }); }
    if (!clean(b.datetime)) return json(res, 400, { error: 'Add the appointment date.' });
    const c = addBooking(Object.assign({}, b, { ref: 'manual-' + Date.now() }));
    return c ? json(res, 200, c) : json(res, 400, { error: 'Check the email.' });
  }
  json(res, 404, { error: 'Not found' });
}

http.createServer(async (req, res) => {
  try {
    const url = req.url.split('?')[0];
    if (url === '/hooks/acuity' && req.method === 'POST') return await acuityHook(req, res);
    if (url.startsWith('/api/book/')) return await bookingApp.publicApi(req, res, url.slice(10), new URLSearchParams(req.url.split('?')[1] || ''));
    if (url.startsWith(ADMIN_PATH + '/api/')) return await api(req, res, url.slice(ADMIN_PATH.length + 5));
    if (url === ADMIN_PATH) return send(res, 301, '', { Location: ADMIN_PATH + '/' });
    if (url.startsWith(ADMIN_PATH + '/')) {
      const rest = url.slice(ADMIN_PATH.length);
      if (rest === '/') { const s = session(req); return staticFile(req, res, ADMIN_DIR, s && s.stage === 'in' ? '/files.html' : '/login.html', PRIVATE_HEADERS); }
      if (/^\/(admin\.css|admin\.js|bookings\.js|logo\.svg)$/.test(rest)) return staticFile(req, res, ADMIN_DIR, rest, PRIVATE_HEADERS);
      return send(res, 404, 'Not found');
    }
    if (url === '/robots.txt') return send(res, 200, `User-agent: *\nDisallow: ${ADMIN_PATH}/\n`, { 'Content-Type': 'text/plain' });
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, '');
    return staticFile(req, res, SITE_DIR, url);
  } catch (e) { console.error(e); send(res, 500, 'Something went wrong'); }
}).listen(PORT, () => console.log(`MONAD running on port ${PORT}. Private area: ${ADMIN_PATH}/`));
