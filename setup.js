// One-time setup: run  node setup.js  on the server, in this folder.
// It asks for Mona's email and a password, and creates her 2-step code key.
// Nothing here is ever sent anywhere; it is saved in data/config.json on the server only.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const CONFIG = path.join(DATA_DIR, 'config.json');
fs.mkdirSync(path.join(DATA_DIR, 'clients'), { recursive: true, mode: 0o700 });

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q, hidden) => new Promise(ok => {
  if (!hidden) return rl.question(q, a => ok(a.trim()));
  process.stdout.write(q); const out = rl.output; const w = out.write.bind(out);
  out.write = s => (s.includes(q) ? w(s) : w(''));             // hide what is typed
  rl.question('', a => { out.write = w; process.stdout.write('\n'); ok(a); });
});

function base32(buf) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = '', s = '';
  for (const b of buf) bits += b.toString(2).padStart(8, '0');
  for (let i = 0; i < bits.length; i += 5) s += A[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];
  return s;
}

(async () => {
  const old = (() => { try { return JSON.parse(fs.readFileSync(CONFIG, 'utf8')); } catch { return {}; } })();
  console.log('\nMONAD private area setup\n');
  const email = (await ask(`Mona's email${old.email ? ' [' + old.email + ']' : ''}: `)) || old.email;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) { console.log('That email does not look right.'); process.exit(1); }
  let pw = '';
  if (!old.password || /^y/i.test(await ask('Set a new password? (y/n): '))) {
    pw = await ask('New password (at least 12 characters): ', true);
    if (pw.length < 12) { console.log('Too short. Use 12 or more characters.'); process.exit(1); }
    if (pw !== await ask('Type it again: ', true)) { console.log('They did not match.'); process.exit(1); }
  }
  let totp = old.totp;
  if (!totp || /^y/i.test(await ask('Make a new 2-step code key? (y/n): '))) totp = base32(crypto.randomBytes(20));
  const acuityUser = (await ask(`Acuity User ID (Integrations > API) ${old.acuityUser ? '[keep]' : '[skip]'}: `)) || old.acuityUser || '';
  const acuityKey = (await ask(`Acuity API Key ${old.acuityKey ? '[keep]' : '[skip]'}: `, true)) || old.acuityKey || '';

  const cfg = { email: email.toLowerCase(), totp, acuityUser, acuityKey, password: old.password };
  if (pw) { const salt = crypto.randomBytes(16); cfg.password = { salt: salt.toString('hex'),
    hash: crypto.scryptSync(pw, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString('hex') }; }
  fs.writeFileSync(CONFIG, JSON.stringify(cfg, null, 2), { mode: 0o600 });

  const label = encodeURIComponent('MONAD:' + cfg.email);
  console.log('\nSaved.\n\nOn Mona\'s phone, open an authenticator app (Google Authenticator, Microsoft Authenticator or 1Password),');
  console.log('choose "Add account" > "Enter a setup key", and type this key:\n');
  console.log('   ' + totp.match(/.{1,4}/g).join(' ') + '\n');
  console.log('Or open this link on the phone:  otpauth://totp/' + label + '?secret=' + totp + '&issuer=MONAD\n');
  rl.close();
})();
