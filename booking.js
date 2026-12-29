// MONAD booking: Mona's own replacement for Acuity.
// Discovery calls (20 min) -> Mona confirms a session after the call -> the client picks the session time.
// One shared calendar: Mona's weekly hours, minus her Google Calendar busy times, minus every booking.
// Plain Node.js 18+, no packages.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

module.exports = function booking(ctx) {
  const { DATA_DIR, send, json, body, clean, safeEq, addBooking, idFor, loadClient, saveClient, readConfig } = ctx;
  const BOOK_FILE = path.join(DATA_DIR, 'bookings.json');
  const ACC_DIR = path.join(DATA_DIR, 'accounts');
  const SET_FILE = path.join(DATA_DIR, 'booking-settings.json');
  const OUTBOX = path.join(DATA_DIR, 'outbox');
  const WELCOME = path.join(DATA_DIR, 'welcome.pdf');
  const gState = { v: '', until: 0 };
  const welcomePdf = () => { try { return fs.readFileSync(WELCOME); } catch { return null; } };
  fs.mkdirSync(ACC_DIR, { recursive: true, mode: 0o700 });

  // ---------------- settings (Mona edits these in her private page) ----------------
  const DEFAULTS = {
    monaEmail: 'hello@monadtherapy.com',
    fromEmail: 'MONAD <hello@monadtherapy.com>',
    siteUrl: 'https://monadtherapy.com',
    tz: 'Asia/Beirut',
    callMinutes: 20,
    confirmAfterMinutes: 20,
    reserveDays: 3,                   // a Monad Room place is kept this many days for payment
    payInfo: '',                      // how to pay for a Monad Room place (Whish number, bank, etc.)          // email Mona this many minutes after the call starts
    bufferMinutes: 10,                // breathing room between appointments
    leadHours: 12,                    // no bookings sooner than this
    daysAhead: 30,
    stepMinutes: 30,                  // a new start time every 30 minutes
    // Mona's open hours, by weekday (0 = Sunday). Same as her Acuity today.
    hours: { 0: [], 1: [['09:00', '10:30'], ['16:00', '18:00']], 2: [['09:00', '10:30'], ['16:00', '18:00']],
      3: [['09:00', '10:30'], ['16:00', '18:00']], 4: [['09:00', '10:30'], ['16:00', '18:00']], 5: [], 6: [] },
    sessionHours: null,               // optional separate hours for sessions; null = same as above
    googleIcsUrl: '',                 // Google Calendar > Settings > her calendar > "Secret address in iCal format"
    whatsapp: '+961 79 16 42 49',
    meetLink: '',                     // her Google Meet link
    zoomLink: '',                     // her Zoom personal meeting link
    resendKey: '',                    // resend.com API key (sends the emails)
    awkarAddress: 'Awkar, Lebanon'
  };
  const settings = () => { try { return Object.assign({}, DEFAULTS, JSON.parse(fs.readFileSync(SET_FILE, 'utf8'))); } catch { return Object.assign({}, DEFAULTS); } };
  const saveSettings = s => fs.writeFileSync(SET_FILE, JSON.stringify(s, null, 2), { mode: 0o600 });

  const PROGRAMS = { any: 'A first conversation', reset: 'Personal Reset', work: 'MONAD at Work', chapter: 'The Next Chapter' };
  const METHODS = { whatsapp: 'WhatsApp call', meet: 'Google Meet', zoom: 'Zoom', inperson: 'In person (Awkar)' };

  // ---------------- storage ----------------
  const loadAll = () => { try { return JSON.parse(fs.readFileSync(BOOK_FILE, 'utf8')); } catch { return []; } };
  const saveAll = list => { const tmp = BOOK_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(list, null, 2), { mode: 0o600 }); fs.renameSync(tmp, BOOK_FILE); };
  const tok = () => crypto.randomBytes(24).toString('hex');
  const accFile = email => path.join(ACC_DIR, idFor(email) + '.json');
  const loadAcc = email => { try { return JSON.parse(fs.readFileSync(accFile(email), 'utf8')); } catch { return null; } };
  const saveAcc = a => fs.writeFileSync(accFile(a.email), JSON.stringify(a, null, 2), { mode: 0o600 });
  const hashPw = (pw, salt) => crypto.scryptSync(String(pw), salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

  // ---------------- time zones (no libraries) ----------------
  function tzOffsetMin(utcMs, tz) {
    const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(new Date(utcMs)).forEach(x => p[x.type] = x.value);
    return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - utcMs) / 60000;
  }
  function zoned(y, mo, d, h, mi, tz) {            // wall time in tz -> UTC ms
    let guess = Date.UTC(y, mo - 1, d, h, mi);
    for (let i = 0; i < 3; i++) guess = Date.UTC(y, mo - 1, d, h, mi) - tzOffsetMin(guess, tz) * 60000;
    return guess;
  }
  function partsIn(ms, tz) {
    const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit' })
      .formatToParts(new Date(ms)).forEach(x => p[x.type] = x.value);
    return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) };
  }
  const nice = (ms, tz) => new Date(ms).toLocaleString('en-GB', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

  // ---------------- Mona's Google Calendar (busy times, read-only secret iCal address) ----------------
  let busyCache = { at: 0, url: '', list: [] };
  function icsDate(val, params, defTz) {
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(val.trim()); if (!m) return null;
    const allDay = !m[4];
    if (allDay) return { ms: zoned(+m[1], +m[2], +m[3], 0, 0, defTz), allDay: true };
    if (m[7]) return { ms: Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) };
    const tzm = /TZID=([^;:]+)/.exec(params || ''); let tz = tzm ? tzm[1].replace(/"/g, '') : defTz;
    try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); } catch { tz = defTz; }
    return { ms: zoned(+m[1], +m[2], +m[3], +m[4], +m[5], tz), tz };
  }
  function parseIcs(text, defTz, from, to) {
    const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/); const out = []; let ev = null;
    for (const line of lines) {
      if (line === 'BEGIN:VEVENT') { ev = { ex: [] }; continue; }
      if (line === 'END:VEVENT') { if (ev) expand(ev, defTz, from, to, out); ev = null; continue; }
      if (!ev) continue;
      const i = line.indexOf(':'); if (i < 0) continue;
      const head = line.slice(0, i), val = line.slice(i + 1), name = head.split(';')[0], params = head.slice(name.length);
      if (name === 'DTSTART') ev.start = icsDate(val, params, defTz);
      else if (name === 'DTEND') ev.end = icsDate(val, params, defTz);
      else if (name === 'DURATION') ev.dur = val;
      else if (name === 'RRULE') ev.rrule = val;
      else if (name === 'EXDATE') val.split(',').forEach(v => { const x = icsDate(v, params, defTz); if (x) ev.ex.push(x.ms); });
      else if (name === 'TRANSP') ev.transp = val;
      else if (name === 'STATUS') ev.status = val;
      else if (name === 'RECURRENCE-ID') ev.recur = true;
    }
    return out;
  }
  function durMs(ev) {
    if (ev.end) return ev.end.ms - ev.start.ms;
    const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/.exec(ev.dur || ''); if (!m) return ev.start.allDay ? 864e5 : 0;
    return ((+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0)) * 60000;
  }
  function expand(ev, defTz, from, to, out) {
    if (!ev.start || ev.transp === 'TRANSPARENT' || ev.status === 'CANCELLED') return;
    const len = durMs(ev); const push = s => { if (s + len > from && s < to && !ev.ex.includes(s)) out.push([s, s + len]); };
    if (!ev.rrule) return push(ev.start.ms);
    const r = {}; ev.rrule.split(';').forEach(kv => { const [k, v] = kv.split('='); r[k] = v; });
    const interval = +r.INTERVAL || 1, count = +r.COUNT || Infinity;
    const until = r.UNTIL ? (icsDate(r.UNTIL, '', defTz) || {}).ms : Infinity;
    const tz = ev.start.tz || defTz, p0 = partsIn(ev.start.ms, tz);
    const days = r.BYDAY ? r.BYDAY.split(',').map(x => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].indexOf(x.slice(-2))) : null;
    let n = 0;
    for (let k = 0; k < 800 && n < count; k++) {
      let cands = [];
      if (r.FREQ === 'DAILY') cands = [[p0.y, p0.m, p0.d + k * interval]];
      else if (r.FREQ === 'WEEKLY') { const base = p0.d + k * 7 * interval - p0.wd; (days || [p0.wd]).forEach(w => cands.push([p0.y, p0.m, base + w])); }
      else if (r.FREQ === 'MONTHLY') cands = [[p0.y, p0.m + k * interval, p0.d]];
      else if (r.FREQ === 'YEARLY') cands = [[p0.y + k * interval, p0.m, p0.d]];
      else break;
      let past = false;
      for (const c of cands.sort((a, b) => a[2] - b[2])) {
        const dt = new Date(Date.UTC(c[0], c[1] - 1, c[2]));
        const s = ev.start.allDay ? zoned(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), 0, 0, defTz) : zoned(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), p0.h, p0.mi, tz);
        if (s < ev.start.ms) continue; if (s > until || s > to) { past = true; break; }
        n++; push(s); if (n >= count) break;
      }
      if (past) break;
    }
  }
  async function googleBusy(s, from, to) {
    if (!s.googleIcsUrl) return [];
    if (busyCache.url === s.googleIcsUrl && Date.now() - busyCache.at < 5 * 60000) return busyCache.list;
    try {
      const r = await fetch(s.googleIcsUrl, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error('ics ' + r.status);
      const list = parseIcs(await r.text(), s.tz, from, to + 864e5);
      busyCache = { at: Date.now(), url: s.googleIcsUrl, list }; return list;
    } catch (e) { console.error('Google Calendar not reachable:', e.message); return busyCache.list; }
  }

  // ---------------- free times ----------------
  async function freeSlots(minutes, ignoreId) {
    const s = settings(), now = Date.now(), from = now + s.leadHours * 3600e3, to = now + s.daysAhead * 864e5;
    const buf = s.bufferMinutes * 60000, len = minutes * 60000;
    const busy = (await googleBusy(s, now, to)).slice();
    loadAll().forEach(b => { if ((b.status === 'booked' || b.status === 'held') && b.id !== ignoreId) busy.push([b.start, b.end]); });
    const hours = minutes > s.callMinutes && s.sessionHours ? s.sessionHours : s.hours;
    const days = [];
    for (let i = 0; i <= s.daysAhead; i++) {
      const p = partsIn(now + i * 864e5, s.tz); const ranges = hours[p.wd] || []; const slots = [];
      ranges.forEach(([a, b]) => {
        const [ah, am] = a.split(':').map(Number), [bh, bm] = b.split(':').map(Number);
        const end = zoned(p.y, p.m, p.d, bh, bm, s.tz);
        for (let t = zoned(p.y, p.m, p.d, ah, am, s.tz); t + len <= end; t += s.stepMinutes * 60000) {
          if (t < from || t > to) continue;
          if (busy.some(([x, y]) => t < y + buf && t + len + buf > x)) continue;
          slots.push(t);
        }
      });
      if (slots.length) days.push({ date: `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`, slots: slots.map(t => new Date(t).toISOString()) });
    }
    const seen = new Set(); return days.filter(d => !seen.has(d.date) && seen.add(d.date));
  }
  async function stillFree(startMs, minutes, ignoreId) {
    const iso = new Date(startMs).toISOString();
    return (await freeSlots(minutes, ignoreId)).some(d => d.slots.includes(iso));
  }

  // ---------------- calendar files & links ----------------
  const icsEsc = t => String(t || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const icsStamp = ms => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  function ics(b, method) {
    const s = settings();
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MONAD//Booking//EN', 'METHOD:' + (method || 'PUBLISH'), 'BEGIN:VEVENT',
      'UID:' + b.id + '@monadtherapy.com', 'SEQUENCE:' + (b.seq || 0), 'DTSTAMP:' + icsStamp(Date.now()), 'DTSTART:' + icsStamp(b.start), 'DTEND:' + icsStamp(b.end),
      'SUMMARY:' + icsEsc(title(b)), 'DESCRIPTION:' + icsEsc(where(b, s) + '\n\nManage: ' + s.siteUrl + '/book.html?manage=' + b.token),
      'LOCATION:' + icsEsc(b.method === 'inperson' ? s.awkarAddress : METHODS[b.method] || ''),
      'ORGANIZER;CN=Mona D:mailto:' + s.monaEmail, 'ATTENDEE;CN=' + icsEsc(b.first + ' ' + b.last) + ';RSVP=FALSE:mailto:' + b.email,
      'STATUS:' + (b.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED'), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  }
  const title = b => b.kind === 'call' ? 'Discovery call with Mona · ' + (PROGRAMS[b.program] || 'MONAD') : (b.offer && b.offer.title) || (PROGRAMS[b.program] || 'Session') + ' with Mona';
  function where(b, s) {
    if (b.method === 'whatsapp') return 'Mona will call you on WhatsApp at ' + (b.phone || 'your number') + '. Her WhatsApp: https://wa.me/' + String(s.whatsapp || '').replace(/\D/g, '');
    if (b.method === 'meet') return 'Google Meet: ' + (b.meetUrl || s.meetLink || 'your link is on its way by email.');
    if (b.method === 'zoom') return 'Zoom: ' + (b.zoomUrl || s.zoomLink || 'your link is on its way by email.');
    if (b.method === 'inperson') return 'In person: ' + s.awkarAddress;
    return '';
  }
  function calLinks(b) {
    const s = settings(), t = encodeURIComponent(title(b)), d = encodeURIComponent(where(b, s));
    const g = icsStamp(b.start) + '/' + icsStamp(b.end);
    return {
      google: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${t}&dates=${g}&details=${d}`,
      outlook: `https://outlook.live.com/calendar/0/deeplink/compose?subject=${t}&startdt=${new Date(b.start).toISOString()}&enddt=${new Date(b.end).toISOString()}&body=${d}`,
      apple: '/api/book/ics?token=' + b.token
    };
  }

  // ---------------- email (resend.com); without a key, emails are saved to data/outbox to check ----------------
  const escH = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function letter(heading, lines, button) {
    return `<!doctype html><html><body style="margin:0;background:#FBF4E6;font-family:-apple-system,Segoe UI,Inter,Arial,sans-serif;color:#0f2a3a">
<div style="max-width:520px;margin:0 auto;padding:40px 24px"><div style="font-size:13px;letter-spacing:.18em;color:#1B8DC5">MONAD</div>
<h1 style="font-weight:300;font-size:28px;line-height:1.2;margin:18px 0 16px">${escH(heading)}</h1>
${lines.map(l => `<p style="font-size:16px;line-height:1.6;margin:0 0 12px;font-weight:300">${l}</p>`).join('')}
${button ? `<p style="margin:28px 0"><a href="${escH(button[1])}" style="display:inline-block;background:#1B8DC5;color:#fff;text-decoration:none;padding:13px 24px;border-radius:999px;font-weight:500">${escH(button[0])}</a></p>` : ''}
<p style="font-size:13px;color:#5b7484;margin-top:32px">MONAD · Hypnotherapy &amp; RTT® · Awkar and online</p></div></body></html>`;
  }
  async function mail(to, subject, html, attach) {
    const s = settings(); const msg = { from: s.fromEmail, to: [to], subject, html, reply_to: s.monaEmail };
    if (Array.isArray(attach)) msg.attachments = attach;
    else if (attach) msg.attachments = [{ filename: 'invite.ics', content: Buffer.from(attach).toString('base64'), content_type: 'text/calendar; method=REQUEST' }];
    if (!s.resendKey) {
      fs.mkdirSync(OUTBOX, { recursive: true, mode: 0o700 });
      fs.writeFileSync(path.join(OUTBOX, Date.now() + '-' + to.replace(/[^a-z0-9@.]/gi, '') + '.json'), JSON.stringify(msg, null, 2), { mode: 0o600 });
      return true;
    }
    try {
      const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + s.resendKey, 'Content-Type': 'application/json' }, body: JSON.stringify(msg), signal: AbortSignal.timeout(10000) });
      if (!r.ok) console.error('Email not sent:', r.status, await r.text());
      return r.ok;
    } catch (e) { console.error('Email not sent:', e.message); return false; }
  }
  function detailsLines(b, s) {
    return [`<b>${escH(title(b))}</b>`, escH(nice(b.start, s.tz)) + ' (Beirut time)', escH(where(b, s))];
  }
  async function mailBoth(b, kind) {
    if (b.status !== 'cancelled') await zoomLink(b);
    await gcalSync(b);   // first, so a new Google Meet or Zoom link is in the emails
    const s = settings(), manage = s.siteUrl + '/book.html?manage=' + b.token, file = ics(b, b.status === 'cancelled' ? 'CANCEL' : 'REQUEST');
    const C = {
      booked: [`Your ${b.kind === 'call' ? 'discovery call' : 'session'} is confirmed`, ['Hi ' + escH(b.first) + ',', ...detailsLines(b, s), b.kind === 'call' ? 'Feel free to come with any questions or thoughts you\u2019d like to explore.' : 'Mona is looking forward to seeing you.']],
      moved: ['Your appointment has moved', ['Hi ' + escH(b.first) + ', here is the new time:', ...detailsLines(b, s)]],
      updated: ['Your appointment details are updated', ['Hi ' + escH(b.first) + ', here are your updated details:', ...detailsLines(b, s)]],
      cancelled: ['Your appointment is cancelled', ['Hi ' + escH(b.first) + ', this appointment is now cancelled:', ...detailsLines(b, s), 'You can book a new time whenever you like.']]
    }[kind];
    await mail(b.email, C[0], letter(C[0], C[1], [kind === 'cancelled' ? 'Book a new time' : 'Reschedule or cancel', kind === 'cancelled' ? s.siteUrl + '/book.html' : manage]), file);
    const who = escH(b.first + ' ' + b.last);
    const M = { booked: 'New ' + (b.kind === 'call' ? 'discovery call' : 'session') + ': ' + b.first + ' ' + b.last, moved: 'Moved: ' + b.first + ' ' + b.last, updated: 'Details updated: ' + b.first + ' ' + b.last, cancelled: 'Cancelled: ' + b.first + ' ' + b.last }[kind];
    await mail(s.monaEmail, M, letter(M, [who + ' · ' + escH(b.email) + (b.phone ? ' · ' + escH(b.phone) : ''), ...detailsLines(b, s), b.notes ? '<i>“' + escH(b.notes) + '”</i>' : '', b.test ? 'Test result: <b>' + escH(b.test) + '</b>' : ''].filter(Boolean)), file);
  }

  // ---------------- Google Calendar: every booking goes straight into Mona's calendar (after she connects it once) ----------------
  const gTok = { t: '', until: 0 };
  async function gAccess() {
    const s = settings(); if (!s.googleRefresh || !s.googleClientId || !s.googleClientSecret) return null;
    if (gTok.t && gTok.until > Date.now() + 60000) return gTok.t;
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: s.googleClientId, client_secret: s.googleClientSecret, refresh_token: s.googleRefresh, grant_type: 'refresh_token' }), signal: AbortSignal.timeout(10000) });
    if (!r.ok) { console.error('Google token:', r.status); return null; }
    const j = await r.json(); gTok.t = j.access_token; gTok.until = Date.now() + (j.expires_in || 3000) * 1000; return gTok.t;
  }
  // ---------------- Zoom: a meeting link made by itself for every Zoom booking (once Mona adds her Zoom account) ----------------
  const zTok = { t: '', until: 0 };
  async function zoomLink(b) {
    const s = settings(); if (b.method !== 'zoom' || b.zoomUrl || !s.zoomAccountId || !s.zoomClientId || !s.zoomClientSecret) return;
    try {
      if (!zTok.t || zTok.until < Date.now() + 60000) {
        const r = await fetch('https://zoom.us/oauth/token?grant_type=account_credentials&account_id=' + encodeURIComponent(s.zoomAccountId), { method: 'POST',
          headers: { Authorization: 'Basic ' + Buffer.from(s.zoomClientId + ':' + s.zoomClientSecret).toString('base64') }, signal: AbortSignal.timeout(10000) });
        if (!r.ok) { console.error('Zoom token:', r.status); return; } const j = await r.json(); zTok.t = j.access_token; zTok.until = Date.now() + (j.expires_in || 3000) * 1000;
      }
      const r = await fetch('https://api.zoom.us/v2/users/me/meetings', { method: 'POST', headers: { Authorization: 'Bearer ' + zTok.t, 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: title(b) + ' · ' + b.first, type: 2, start_time: new Date(b.start).toISOString(), duration: Math.round((b.end - b.start) / 60000), settings: { join_before_host: false, waiting_room: true } }), signal: AbortSignal.timeout(10000) });
      if (r.ok) { const j = await r.json(); if (j.join_url) { b.zoomUrl = j.join_url; const list = loadAll(), x = list.find(y => y.id === b.id); if (x) { x.zoomUrl = j.join_url; saveAll(list); } } }
      else console.error('Zoom meeting:', r.status, await r.text());
    } catch (e) { console.error('Zoom meeting:', e.message); }
  }
  async function gcalSync(b) {
    try {
      const t = await gAccess(); if (!t) return; const s = settings();
      const base = 'https://www.googleapis.com/calendar/v3/calendars/primary/events', H = { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' };
      if (b.status === 'cancelled') { if (b.gcal) await fetch(base + '/' + encodeURIComponent(b.gcal), { method: 'DELETE', headers: H, signal: AbortSignal.timeout(10000) }); return; }
      const ev = { summary: title(b) + ' · ' + b.first + ' ' + b.last, location: where(b, s),
        description: [where(b, s), 'Email: ' + b.email, b.phone ? 'Phone: ' + b.phone : '', 'Manage: ' + s.siteUrl + '/book.html?manage=' + b.token, b.notes ? '“' + b.notes + '”' : '', b.test ? 'Test result: ' + b.test : ''].filter(Boolean).join('\n'),
        start: { dateTime: new Date(b.start).toISOString() }, end: { dateTime: new Date(b.end).toISOString() } };
      if (b.method === 'meet' && !b.meetUrl) ev.conferenceData = { createRequest: { requestId: b.id + '-' + (b.seq || 0), conferenceSolutionKey: { type: 'hangoutsMeet' } } };   // Google makes the Meet link
      const r = await fetch((b.gcal ? base + '/' + encodeURIComponent(b.gcal) : base) + '?conferenceDataVersion=1', { method: b.gcal ? 'PATCH' : 'POST', headers: H, body: JSON.stringify(ev), signal: AbortSignal.timeout(10000) });
      if (r.ok) { const j = await r.json(); let ch = false;
        if (j.id && j.id !== b.gcal) { b.gcal = j.id; ch = true; }
        if (j.hangoutLink && j.hangoutLink !== b.meetUrl) { b.meetUrl = j.hangoutLink; ch = true; }
        if (ch) { const list = loadAll(), x = list.find(y => y.id === b.id); if (x) { x.gcal = b.gcal; if (b.meetUrl) x.meetUrl = b.meetUrl; saveAll(list); } } }
      else console.error('Google event:', r.status, await r.text());
    } catch (e) { console.error('Google event:', e.message); }
  }

  // ---------------- client file in Mona's private page ----------------
  function toFile(b) {
    const c = addBooking({ first: b.first, last: b.last, email: b.email, phone: b.phone, ref: b.id, type: title(b), datetime: new Date(b.start).toISOString(),
      status: b.status === 'cancelled' ? 'cancelled' : b.awaiting ? 'waiting for you' : b.status });
    return c;
  }

  // ---------------- after each call: ask Mona to confirm the session ----------------
  async function tick() {
    const s = settings(); const list = loadAll(); let changed = false;
    for (const b of list) {
      if (b.kind === 'call' && b.status === 'booked' && !b.asked && Date.now() >= b.start + s.confirmAfterMinutes * 60000) {
        b.asked = true; b.awaiting = true; changed = true; toFile(b);
        const admin = s.siteUrl + '/' + (process.env.ADMIN_PATH || 'mona-space') + '/';
        await mail(s.monaEmail, 'Confirm the session: ' + b.first + ' ' + b.last,
          letter('Confirm the session for ' + b.first, ['Your discovery call with ' + escH(b.first + ' ' + b.last) + ' (' + escH(PROGRAMS[b.program] || '') + ') has just ended.',
            'Open your private page to say whether you would like to accept them as a client.'], ['Open your private page', admin]));
      }
    }
    for (const b of list) {
      if (b.kind === 'room' && b.status === 'reserved' && b.until && Date.now() > b.until) {
        b.status = 'released'; changed = true;
        await mail(b.email, 'Your place at ' + b.title + ' was released', letter('Your place was released', ['Hi ' + escH(b.first) + ',', 'We did not receive the payment in time, so your seat at <b>' + escH(b.title) + '</b> went to someone else.', 'You are always welcome to reserve a place at the next evening.']));
      }
    }
    if (changed) saveAll(list);
  }
  setInterval(() => tick().catch(e => console.error(e)), 60000); setTimeout(() => tick().catch(() => {}), 5000);

  // ---------------- client sign-in (their account) ----------------
  const csess = new Map();
  const cTok = req => { const m = /(?:^|;\s*)monad_c=([a-f0-9]{64})/.exec(req.headers.cookie || ''); return m && m[1]; };
  const cUser = req => { const t = cTok(req), x = t && csess.get(t); return x && x.until > Date.now() ? x.email : null; };
  const cCookie = (t, age) => `monad_c=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}` + (process.env.INSECURE_COOKIE === '1' ? '' : '; Secure');
  const tries = new Map();
  const tooMany = k => { const t = tries.get(k) || { n: 0, at: Date.now() }; if (Date.now() - t.at > 15 * 60000) { t.n = 0; t.at = Date.now(); } t.n++; tries.set(k, t); return t.n > 8; };
  function signIn(res, email) { const t = crypto.randomBytes(32).toString('hex'); csess.set(t, { email, until: Date.now() + 30 * 864e5 }); return cCookie(t, 30 * 86400); }
  const pub = b => ({ where: where(b, settings()), meetUrl: b.meetUrl || '', zoomUrl: b.zoomUrl || '', token: b.token, kind: b.kind, program: b.program, programName: PROGRAMS[b.program] || '', title: title(b), start: new Date(b.start).toISOString(),
    end: new Date(b.end).toISOString(), method: b.method, methodName: METHODS[b.method] || '', where: where(b, settings()), status: b.status,
    first: b.first, last: b.last, email: b.email, phone: b.phone, notes: b.notes, links: calLinks(b) });

  // ---------------- public booking API ----------------
  async function publicApi(req, res, route, query) {
    if (req.method !== 'GET' && req.headers['x-monad'] !== '1') return json(res, 403, { error: 'forbidden' });
    const s = settings(); let b;
    const read = async () => { try { return JSON.parse(await body(req)); } catch { return null; } };

    if (route === 'info') return json(res, 200, { programs: PROGRAMS, methods: Object.fromEntries(Object.entries(METHODS).filter(([k]) => k !== 'inperson')), callMinutes: s.callMinutes, tz: s.tz, me: cUser(req) });
    if (route === 'slots') {
      let minutes = s.callMinutes, ignore = null;
      if (query.get('offer')) { const o = loadAll().find(x => x.offer && safeEq(x.offer.token, query.get('offer'))); if (!o) return json(res, 404, { error: 'This link has expired.' }); minutes = o.offer.minutes; }
      if (query.get('manage')) { const o = loadAll().find(x => safeEq(x.token, query.get('manage'))); if (o) { minutes = Math.round((o.end - o.start) / 60000); ignore = o.id; } }
      return json(res, 200, { tz: s.tz, minutes, days: await freeSlots(minutes, ignore) });
    }
    if (route === 'ics') { const o = loadAll().find(x => safeEq(x.token, query.get('token') || '')); if (!o) return send(res, 404, 'Not found');
      return send(res, 200, ics(o), { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="monad.ics"' }); }

    // Enter MONAD: create the account or sign in
    if (route === 'enter' && req.method === 'POST') {
      if (!(b = await read())) return json(res, 400, { error: 'bad request' });
      const email = clean(b.email, 160).toLowerCase(); if (!validEmail(email)) return json(res, 400, { error: 'Please check your email.' });
      if (tooMany('enter:' + email)) return json(res, 429, { error: 'Too many tries. Please wait 15 minutes.' });
      let acc = loadAcc(email);
      if (acc) {
        if (!b.password || !safeEq(hashPw(b.password, Buffer.from(acc.salt, 'hex')), acc.hash))
          return json(res, 401, { error: b.mode === 'new' ? 'You already have an account with this email. Type your password to enter.' : 'Email or password is not right.', switchTo: 'in' });
        if (b.mode === 'new') { if (clean(b.phone, 40)) acc.phone = clean(b.phone, 40); saveAcc(acc); }
      } else {
        if (b.mode !== 'new') return json(res, 401, { error: 'We could not find an account with this email. Are you new?', switchTo: 'new' });
        const first = clean(b.first, 80), last = clean(b.last, 80);
        if (!first || !last) return json(res, 400, { error: 'Please add your first and last name.' });
        if (String(b.password || '').length < 8) return json(res, 400, { error: 'Choose a password of at least 8 characters.' });
        const salt = crypto.randomBytes(16); acc = { email, first, last, phone: clean(b.phone, 40), salt: salt.toString('hex'), hash: hashPw(b.password, salt), created: new Date().toISOString() };
        saveAcc(acc);
      }
      return json(res, 200, { ok: true, first: acc.first, last: acc.last, phone: acc.phone, email }, { 'Set-Cookie': signIn(res, email) });
    }
    // book a discovery call (and create the account, or sign in)
    if (route === 'call' && req.method === 'POST') {
      if (tooMany('call:' + (req.socket.remoteAddress || ''))) return json(res, 429, { error: 'Too many tries. Please wait a little.' });
      if (!(b = await read())) return json(res, 400, { error: 'bad request' });
      const email = clean(b.email, 160).toLowerCase(), signed = cUser(req) === email && loadAcc(email);
      const first = clean(b.first, 80) || (signed && signed.first) || '', last = clean(b.last, 80) || (signed && signed.last) || '', phone = clean(b.phone, 40) || (signed && signed.phone) || '';
      if (!first || !last) return json(res, 400, { error: 'Please add your first and last name.' });
      if (!validEmail(email)) return json(res, 400, { error: 'Please check your email.' });
      const method = METHODS[b.method] && b.method !== 'inperson' ? b.method : 'whatsapp';
      if (method === 'whatsapp' && !phone) return json(res, 400, { error: 'Add your phone number so Mona can call you on WhatsApp.' });
      const program = PROGRAMS[b.program] ? b.program : 'any';
      const start = Date.parse(b.start); if (!start) return json(res, 400, { error: 'Please pick a time.' });
      // account: new, or existing with the right password, or already signed in
      let acc = loadAcc(email), cookie = null;
      if (cUser(req) !== email) {
        if (acc) { if (!b.password || !b.password.length) return json(res, 401, { error: 'Please enter MONAD again.', needPassword: true }); if (!b.password || !safeEq(hashPw(b.password, Buffer.from(acc.salt, 'hex')), acc.hash)) return json(res, 401, { error: 'You already have an account with this email. Please type your password.', needPassword: true }); }
        else { if (String(b.password || '').length < 8) return json(res, 400, { error: 'Choose a password of at least 8 characters for your account.' });
          const salt = crypto.randomBytes(16); acc = { email, salt: salt.toString('hex'), hash: hashPw(b.password, salt), created: new Date().toISOString() }; }
        cookie = signIn(res, email);
      }
      Object.assign(acc, { first, last, phone }); saveAcc(acc);
      if (!(await stillFree(start, s.callMinutes))) return json(res, 409, { error: 'Someone just took that time. Please pick another one.' });
      const bk = { id: 'c' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), token: tok(), kind: 'call', program, method, status: 'booked',
        start, end: start + s.callMinutes * 60000, first, last, email, phone, notes: clean(b.notes, 1000), test: clean(b.test, 200), created: new Date().toISOString() };
      const list = loadAll(); list.push(bk); saveAll(list); toFile(bk); mailBoth(bk, 'booked');
      return json(res, 200, pub(bk), cookie ? { 'Set-Cookie': cookie } : {});
    }
    if (route === 'login' && req.method === 'POST') {
      if (!(b = await read())) return json(res, 400, { error: 'bad request' });
      const email = clean(b.email, 160).toLowerCase(); if (tooMany('login:' + email)) return json(res, 429, { error: 'Too many tries. Please wait 15 minutes.' });
      const acc = loadAcc(email);
      if (!acc || !safeEq(hashPw(b.password || '', Buffer.from(acc.salt, 'hex')), acc.hash)) return json(res, 401, { error: 'Email or password is not right.' });
      return json(res, 200, { ok: true, first: acc.first, last: acc.last, phone: acc.phone, email }, { 'Set-Cookie': signIn(res, email) });
    }
    if (route === 'logout') { const t = cTok(req); if (t) csess.delete(t); return json(res, 200, { ok: true }, { 'Set-Cookie': cCookie('0'.repeat(64), 0) }); }
    // how many seats are taken at each Monad Room evening (numbers only, no names)
    if (route === 'places' && req.method === 'GET') {
      const c = {}; loadAll().forEach(x => { if (x.kind === 'room' && (x.status === 'reserved' || x.status === 'paid')) c[x.roomId] = (c[x.roomId] || 0) + 1; });
      return json(res, 200, { taken: c });
    }
    // Monad Room: reserve a place (kept for a few days until it is paid)
    if (route === 'reserve' && req.method === 'POST') {
      const email = cUser(req); if (!email) return json(res, 401, { error: 'Please enter MONAD first.', needPassword: true });
      if (!(b = await read())) return json(res, 400, { error: 'bad request' });
      const acc = loadAcc(email) || {}, roomId = clean(b.id, 60) || clean(b.title, 60), seats = Math.max(0, Math.min(500, +b.seats || 0));
      const list = loadAll();
      if (list.some(x => x.kind === 'room' && x.roomId === roomId && x.email === email && (x.status === 'reserved' || x.status === 'paid'))) return json(res, 409, { error: 'You already have a place at this evening.' });
      const taken = list.filter(x => x.kind === 'room' && x.roomId === roomId && (x.status === 'reserved' || x.status === 'paid')).length;
      if (seats && taken >= seats) return json(res, 409, { error: 'This evening is full. Please choose another one.' });
      const r = { id: 'r' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), token: tok(), kind: 'room', roomId, status: 'reserved', title: clean(b.title, 140) || 'Monad Room',
        date: clean(b.date, 20), time: clean(b.time, 10), place: clean(b.place, 200), price: clean(b.price, 60), first: acc.first || '', last: acc.last || '', email, phone: acc.phone || '',
        created: new Date().toISOString(), until: Date.now() + (s.reserveDays || 3) * 864e5 };
      list.push(r); saveAll(list);
      const when = [r.date, r.time].filter(Boolean).join(' at ');
      await mail(email, 'Your place at ' + r.title + ' is kept for you', letter('Your place is kept for you', ['Hi ' + escH(r.first) + ',', '<b>' + escH(r.title) + '</b>' + (when ? ' · ' + escH(when) : '') + (r.place ? ' · ' + escH(r.place) : ''),
        r.price ? 'Price: <b>' + escH(r.price) + '</b>' : '', s.payInfo ? 'How to pay:<br>' + escH(s.payInfo).replace(/\n/g, '<br>') : 'Mona will send you how to pay.',
        'Please pay within ' + (s.reserveDays || 3) + ' days to keep your seat. After that, it goes to someone else.'].filter(Boolean)));
      await mail(s.monaEmail, 'New Monad Room place: ' + r.first + ' ' + r.last, letter('New place reserved', [escH(r.first + ' ' + r.last) + ' · ' + escH(email) + (r.phone ? ' · ' + escH(r.phone) : ''), '<b>' + escH(r.title) + '</b>' + (when ? ' · ' + escH(when) : ''), r.price ? 'Price: ' + escH(r.price) : '', 'Mark it paid in your private page when they pay.'].filter(Boolean)));
      return json(res, 200, { ok: true, kind: 'room', title: r.title, date: r.date, time: r.time, place: r.place, price: r.price, days: s.reserveDays || 3, first: r.first, left: seats ? Math.max(0, seats - taken - 1) : null });
    }
    if (route === 'mine') {
      const email = cUser(req); if (!email) return json(res, 401, { error: 'Please sign in.' });
      const acc = loadAcc(email) || {};
      return json(res, 200, { first: acc.first, last: acc.last, phone: acc.phone, email, bookings: loadAll().filter(x => x.email === email).sort((a, c) => c.start - a.start).map(pub),
        offers: loadAll().filter(x => x.email === email && x.offer && !x.offer.used).map(x => ({ token: x.offer.token, title: x.offer.title, minutes: x.offer.minutes })) });
    }
    // manage one appointment with the link from the email
    let m = /^manage\/([a-f0-9]{48})(?:\/(edit|move|cancel))?$/.exec(route);
    if (m) {
      const list = loadAll(), bk = list.find(x => safeEq(x.token, m[1])); if (!bk) return json(res, 404, { error: 'We could not find this appointment.' });
      if (!m[2]) return json(res, 200, pub(bk));
      if (req.method !== 'POST' || !(b = await read())) return json(res, 400, { error: 'bad request' });
      if (bk.status === 'cancelled') return json(res, 400, { error: 'This appointment is already cancelled.' });
      if (m[2] === 'edit') {
        bk.first = clean(b.first, 80) || bk.first; bk.last = clean(b.last, 80) || bk.last; bk.phone = clean(b.phone, 40) || bk.phone;
        if (METHODS[b.method] && (b.method !== 'inperson' || bk.kind === 'session')) bk.method = b.method; if ('notes' in b) bk.notes = clean(b.notes, 1000);
        bk.seq = (bk.seq || 0) + 1; saveAll(list); toFile(bk); mailBoth(bk, 'updated'); return json(res, 200, pub(bk));
      }
      if (m[2] === 'move') {
        const start = Date.parse(b.start), len = bk.end - bk.start; if (!start) return json(res, 400, { error: 'Please pick a time.' });
        if (!(await stillFree(start, Math.round(len / 60000), bk.id))) return json(res, 409, { error: 'That time was just taken. Please pick another one.' });
        bk.start = start; bk.end = start + len; bk.seq = (bk.seq || 0) + 1; bk.asked = false; bk.awaiting = false;
        saveAll(list); toFile(bk); mailBoth(bk, 'moved'); return json(res, 200, pub(bk));
      }
      if (m[2] === 'cancel') { bk.status = 'cancelled'; bk.seq = (bk.seq || 0) + 1; saveAll(list); toFile(bk); mailBoth(bk, 'cancelled'); return json(res, 200, pub(bk)); }
    }
    // the client picks the time of the session Mona confirmed
    m = /^offer\/([a-f0-9]{48})(?:\/(book))?$/.exec(route);
    if (m) {
      const list = loadAll(), call = list.find(x => x.offer && safeEq(x.offer.token, m[1])); if (!call) return json(res, 404, { error: 'This link has expired.' });
      const o = call.offer;
      if (!m[2]) return json(res, 200, { title: o.title, minutes: o.minutes, format: METHODS[o.format] || '', note: o.note, price: o.price, first: call.first, used: !!o.used, program: PROGRAMS[call.program] || '' });
      if (o.used) return json(res, 400, { error: 'This session is already booked. Check your email for the details.' });
      if (req.method !== 'POST' || !(b = await read())) return json(res, 400, { error: 'bad request' });
      const start = Date.parse(b.start); if (!start || !(await stillFree(start, o.minutes))) return json(res, 409, { error: 'That time was just taken. Please pick another one.' });
      const bk = { id: 's' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), token: tok(), kind: 'session', program: call.program, method: o.format, status: 'booked',
        start, end: start + o.minutes * 60000, first: call.first, last: call.last, email: call.email, phone: call.phone, notes: '', offer: { title: o.title }, fromCall: call.id, created: new Date().toISOString() };
      o.used = true; list.push(bk); saveAll(list); toFile(bk); mailBoth(bk, 'booked');
      return json(res, 200, pub(bk));
    }
    return json(res, 404, { error: 'Not found' });
  }

  // ---------------- Mona's private page: waiting list, shaping a session, settings ----------------
  async function adminApi(req, res, route) {
    const s = settings(); let b;
    const read = async () => { try { return JSON.parse(await body(req)); } catch { return null; } };
    if (route === 'booking/waiting' && req.method === 'GET') {
      const list = loadAll();
      return json(res, 200, {
        waiting: list.filter(x => x.kind === 'call' && !x.declined && !x.offer && ((x.awaiting && !x.accepted) || (x.accepted && x.registered !== true)))
          .map(x => ({ id: x.id, first: x.first, name: x.first + ' ' + x.last, email: x.email, phone: x.phone, test: x.test || '', program: PROGRAMS[x.program], start: new Date(x.start).toISOString(), notes: x.notes,
            accepted: x.accepted || null, registered: x.registered === false ? false : null })),
        followups: list.filter(x => x.kind === 'session' && !x.isFollowup && x.status === 'booked' && !x.followup && !x.noFollowup && Date.now() >= x.start - 10 * 60000)
          .map(x => ({ id: x.id, first: x.first, name: x.first + ' ' + x.last, email: x.email, start: new Date(x.start).toISOString(), due: new Date(x.start + 21 * 864e5).toISOString() })),
        welcome: welcomePdf() ? { name: (settings().welcomeName || 'welcome.pdf') } : null,
        upcoming: list.filter(x => x.status === 'booked' && x.end > Date.now()).sort((a, c) => a.start - c.start).map(x => ({ id: x.id, kind: x.kind, name: x.first + ' ' + x.last, title: title(x), start: new Date(x.start).toISOString(), method: METHODS[x.method] }))
      });
    }
    let m = /^booking\/confirm\/([a-z0-9]{6,40})$/.exec(route);
    if (m && req.method === 'POST') {
      if (!(b = await read())) return json(res, 400, { error: 'bad request' });
      const list = loadAll(), call = list.find(x => x.id === m[1] && x.kind === 'call'); if (!call) return json(res, 404, { error: 'Not found' });
      if (b.decline) { call.awaiting = false; call.declined = true; saveAll(list); toFile(call); return json(res, 200, { ok: true }); }
      const minutes = Math.max(15, Math.min(480, +b.minutes || 60));
      call.offer = { token: tok(), title: clean(b.title, 120) || (PROGRAMS[call.program] + ' session'), minutes, format: METHODS[b.format] ? b.format : 'inperson',
        price: clean(b.price, 60), note: clean(b.note, 2000), created: new Date().toISOString() };
      call.awaiting = false; saveAll(list); toFile(call);
      const link = s.siteUrl + '/book.html?session=' + call.offer.token;
      await mail(call.email, 'Mona has confirmed your session', letter('Your session is ready to book', ['Hi ' + escH(call.first) + ',',
        'Thank you for the call. Mona has confirmed your <b>' + escH(call.offer.title) + '</b> (' + minutes + ' minutes, ' + escH(METHODS[call.offer.format]) + ').',
        call.offer.note ? '<i>' + escH(call.offer.note) + '</i>' : '', call.offer.price ? 'Price: ' + escH(call.offer.price) : '', 'Choose the time that suits you:'].filter(Boolean), ['Choose my time', link]));
      await mail(s.monaEmail, 'Session confirmed for ' + call.first + ' ' + call.last, letter('You confirmed ' + call.first + '\u2019s session', [escH(call.offer.title) + ' · ' + minutes + ' minutes · ' + escH(METHODS[call.offer.format]), 'They have been sent a link to choose their time. You will get another email when they book.']));
      return json(res, 200, { ok: true });
    }
    // free times for Mona to book a client into (her own private page)
    if (route.startsWith('booking/slots') && req.method === 'GET') {
      const q = new URL(req.url, 'http://x').searchParams, minutes = Math.max(15, Math.min(480, +q.get('minutes') || 90));
      return json(res, 200, { tz: s.tz, minutes, days: await freeSlots(minutes) });
    }
    // accept a client after the discovery call: Mona picks their session time, writes the email, and the welcome PDF goes with it
    m = /^booking\/accept\/([a-z0-9]{6,40})$/.exec(route);
    if (m && req.method === 'POST') {
      if (!(b = await read())) return json(res, 400, { error: 'bad request' });
      const list = loadAll(), call = list.find(x => x.id === m[1] && x.kind === 'call'); if (!call) return json(res, 404, { error: 'Not found' });
      const subject = clean(b.subject, 160) || 'Welcome to MONAD', text = String(b.message || '').slice(0, 6000).trim();
      if (!text) return json(res, 400, { error: 'Please write a few words for the email.' });
      const minutes = Math.max(15, Math.min(480, +b.minutes || 90)), start = Date.parse(b.start), method = METHODS[b.method] ? b.method : 'inperson';
      if (!start) return json(res, 400, { error: 'Please choose a time for the session.' });
      if (!(await stillFree(start, minutes))) return json(res, 409, { error: 'That time was just taken. Please choose another one.' });
      const bk = { id: 's' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), token: tok(), kind: 'session', program: call.program, method, status: 'booked',
        start, end: start + minutes * 60000, first: call.first, last: call.last, email: call.email, phone: call.phone, notes: '', from: call.id,
        offer: { title: clean(b.title, 120) || ((PROGRAMS[call.program] && call.program !== 'any' ? PROGRAMS[call.program] : 'Personal Reset') + ' session'), minutes, used: true }, created: new Date().toISOString() };
      bk.status = 'held';   // the time is kept for them; the time and details go out once Mona says they have registered
      const pdf = welcomePdf();
      const html = letter(subject, text.split(/\n{2,}/).map(p => escH(p).replace(/\n/g, '<br>')));
      const ok = await mail(call.email, subject, html, pdf ? [{ filename: s.welcomeName || 'MONAD.pdf', content: pdf.toString('base64'), content_type: 'application/pdf' }] : null);
      if (!ok) return json(res, 502, { error: 'The email could not be sent. Check the email settings and try again.' });
      list.push(bk); call.awaiting = false; call.accepted = new Date().toISOString(); call.registered = null; call.session = bk.id; saveAll(list);
      const c = loadClient(idFor(call.email)); if (c) { c.accepted = call.accepted; saveClient(c); }
      return json(res, 200, { ok: true });
    }
    // the follow-up session, 21 days after the session
    m = /^booking\/followup\/([a-z0-9]{6,40})$/.exec(route);
    if (m && req.method === 'POST') {
      if (!(b = await read())) return json(res, 400, { error: 'bad request' });
      const list = loadAll(), ses = list.find(x => x.id === m[1] && x.kind === 'session'); if (!ses) return json(res, 404, { error: 'Not found' });
      if (b.skip) { ses.noFollowup = true; saveAll(list); return json(res, 200, { ok: true }); }
      const minutes = Math.max(15, Math.min(480, +b.minutes || 60)), start = Date.parse(b.start), method = METHODS[b.method] ? b.method : ses.method;
      if (!start) return json(res, 400, { error: 'Please choose a time for the follow-up.' });
      if (!(await stillFree(start, minutes))) return json(res, 409, { error: 'That time was just taken. Please choose another one.' });
      const fu = { id: 'f' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), token: tok(), kind: 'session', isFollowup: true, program: ses.program, method, status: 'booked',
        start, end: start + minutes * 60000, first: ses.first, last: ses.last, email: ses.email, phone: ses.phone, notes: '', from: ses.id,
        offer: { title: clean(b.title, 120) || 'Follow-up session', minutes, used: true }, created: new Date().toISOString() };
      list.push(fu); ses.followup = fu.id; saveAll(list); toFile(fu); await mailBoth(fu, 'booked');
      return json(res, 200, { ok: true });
    }
    m = /^booking\/notnow\/([a-z0-9]{6,40})$/.exec(route);
    if (m && req.method === 'POST') {
      const list = loadAll(), call = list.find(x => x.id === m[1] && x.kind === 'call'); if (!call) return json(res, 404, { error: 'Not found' });
      call.awaiting = false; call.declined = true; saveAll(list); toFile(call); return json(res, 200, { ok: true });
    }
    // after the email: did they finish registering for the session? "No" keeps asking; "Yes" opens their whole file
    m = /^booking\/registered\/([a-z0-9]{6,40})$/.exec(route);
    if (m && req.method === 'POST') {
      if (!(b = await read())) return json(res, 400, { error: 'bad request' });
      const list = loadAll(), call = list.find(x => x.id === m[1] && x.kind === 'call'); if (!call || !call.accepted) return json(res, 404, { error: 'Not found' });
      call.registered = b.yes === true ? true : false; saveAll(list);
      const ses = call.session && list.find(x => x.id === call.session);
      if (call.registered && ses && ses.status === 'held') { ses.status = 'booked'; saveAll(list); toFile(ses); await mailBoth(ses, 'booked'); }
      const c = addBooking({ first: call.first, last: call.last, email: call.email, phone: call.phone, ref: call.id, type: title(call), datetime: new Date(call.start).toISOString(), status: call.registered ? 'registered' : 'accepted' });
      if (c) { c.registered = call.registered; if (call.registered) c.client = true; saveClient(c); }
      return json(res, 200, { ok: true, id: c && c.id });
    }
    // the welcome PDF that goes with every "accept" email
    if (route === 'booking/welcome' && req.method === 'PUT') {
      let raw; try { raw = JSON.parse(await body(req, 14 * 1024 * 1024)); } catch { return json(res, 400, { error: 'The file is too big (12 MB at most).' }); }
      const buf = Buffer.from(String(raw.data || ''), 'base64');
      if (buf.slice(0, 5).toString() !== '%PDF-') return json(res, 400, { error: 'Please choose a PDF file.' });
      fs.writeFileSync(WELCOME, buf, { mode: 0o600 });
      const n = Object.assign({}, s); n.welcomeName = clean(raw.name, 120).replace(/[^\w .()-]/g, '') || 'MONAD.pdf'; saveSettings(n);
      return json(res, 200, { ok: true, name: n.welcomeName });
    }
    if (route === 'booking/welcome' && req.method === 'DELETE') { try { fs.unlinkSync(WELCOME); } catch {} return json(res, 200, { ok: true }); }
    // connect Google Calendar once, so bookings are written into it
    if (route === 'booking/google/start' && req.method === 'GET') {
      if (!s.googleClientId || !s.googleClientSecret) return json(res, 400, { error: 'Add the Google client ID and secret in Settings first.' });
      const state = crypto.randomBytes(16).toString('hex'); gState.v = state; gState.until = Date.now() + 600000;
      const redirect = s.siteUrl + '/' + (process.env.ADMIN_PATH || 'mona-space') + '/api/booking/google/back';
      return json(res, 200, { url: 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: s.googleClientId, redirect_uri: redirect, response_type: 'code',
        scope: 'https://www.googleapis.com/auth/calendar.events', access_type: 'offline', prompt: 'consent', state }) });
    }
    if (route === 'booking/google/back' && req.method === 'GET') {
      const q = new URL(req.url, 'http://x').searchParams, home = s.siteUrl + '/' + (process.env.ADMIN_PATH || 'mona-space') + '/';
      if (!gState.v || !safeEq(q.get('state') || '', gState.v) || gState.until < Date.now() || !q.get('code')) { res.writeHead(302, { Location: home + '?google=no' }); return res.end(); }
      gState.v = '';
      const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code: q.get('code'), client_id: s.googleClientId, client_secret: s.googleClientSecret, redirect_uri: s.siteUrl + '/' + (process.env.ADMIN_PATH || 'mona-space') + '/api/booking/google/back', grant_type: 'authorization_code' }), signal: AbortSignal.timeout(10000) }).catch(() => null);
      const j = r && r.ok ? await r.json() : null;
      if (j && j.refresh_token) { const n = Object.assign({}, settings()); n.googleRefresh = j.refresh_token; saveSettings(n); gTok.t = ''; }
      res.writeHead(302, { Location: home + (j && j.refresh_token ? '?google=yes' : '?google=no') }); return res.end();
    }
    if (route === 'booking/google/off' && req.method === 'POST') { const n = Object.assign({}, s); n.googleRefresh = ''; saveSettings(n); gTok.t = ''; return json(res, 200, { ok: true }); }
    if (route === 'booking/rooms' && req.method === 'GET') {
      return json(res, 200, { places: loadAll().filter(x => x.kind === 'room' && (x.status === 'reserved' || x.status === 'paid')).sort((a, c) => (a.date || '').localeCompare(c.date || ''))
        .map(x => ({ id: x.id, roomId: x.roomId, name: x.first + ' ' + x.last, email: x.email, phone: x.phone, title: x.title, date: x.date, time: x.time, price: x.price, status: x.status, until: x.until ? new Date(x.until).toISOString() : null })) });
    }
    m = /^booking\/place\/([a-z0-9]{6,40})$/.exec(route);
    if (m && req.method === 'POST') {
      if (!(b = await read())) return json(res, 400, { error: 'bad request' });
      const list = loadAll(), p = list.find(x => x.id === m[1] && x.kind === 'room'); if (!p) return json(res, 404, { error: 'Not found' });
      if (b.paid) { p.status = 'paid'; p.paid = new Date().toISOString(); saveAll(list);
        await mail(p.email, 'Your place at ' + p.title + ' is confirmed', letter('Your place is confirmed', ['Hi ' + escH(p.first) + ',', 'Thank you, your payment is received. See you at <b>' + escH(p.title) + '</b>' + (p.date ? ' on ' + escH(p.date) + (p.time ? ' at ' + escH(p.time) : '') : '') + '.'])); }
      if (b.release) { p.status = 'released'; saveAll(list); }
      return json(res, 200, { ok: true });
    }
    if (route === 'booking/settings' && req.method === 'GET') { const x = Object.assign({}, s); x.resendKey = x.resendKey ? '••••' + x.resendKey.slice(-4) : ''; x.googleClientSecret = x.googleClientSecret ? '••••' + x.googleClientSecret.slice(-4) : ''; x.zoomClientSecret = x.zoomClientSecret ? '••••' + x.zoomClientSecret.slice(-4) : ''; x.googleConnected = !!x.googleRefresh; delete x.googleRefresh; return json(res, 200, x); }
    if (route === 'booking/settings' && req.method === 'PUT') {
      if (!(b = await read())) return json(res, 400, { error: 'bad request' });
      const n = Object.assign({}, s);
      ['monaEmail', 'fromEmail', 'siteUrl', 'googleIcsUrl', 'whatsapp', 'meetLink', 'zoomLink', 'awkarAddress', 'googleClientId', 'zoomAccountId', 'zoomClientId'].forEach(k => { if (k in b) n[k] = clean(b[k], 500); });
      if ('payInfo' in b) n.payInfo = clean(b.payInfo, 1000);
      if (b.zoomClientSecret && !/^•/.test(b.zoomClientSecret)) n.zoomClientSecret = clean(b.zoomClientSecret, 200);
      if (b.googleClientSecret && !/^•/.test(b.googleClientSecret)) n.googleClientSecret = clean(b.googleClientSecret, 200);
      ['callMinutes', 'bufferMinutes', 'leadHours', 'daysAhead', 'confirmAfterMinutes', 'reserveDays'].forEach(k => { if (k in b && +b[k] >= 0) n[k] = Math.min(10000, +b[k]); });
      if (b.resendKey && !/^•/.test(b.resendKey)) n.resendKey = clean(b.resendKey, 200);
      if (b.hours && typeof b.hours === 'object') { const h = {}; for (let d = 0; d < 7; d++) h[d] = (b.hours[d] || []).filter(r => Array.isArray(r) && /^\d\d:\d\d$/.test(r[0]) && /^\d\d:\d\d$/.test(r[1]) && r[0] < r[1]).slice(0, 6); n.hours = h; }
      saveSettings(n); busyCache.at = 0; return json(res, 200, { ok: true });
    }
    return null;
  }

  return { publicApi, adminApi, _test: { parseIcs, freeSlots, zoned, partsIn, tick, settings } };
};
