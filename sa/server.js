'use strict';
/* Stage Assemble – server (geen externe packages nodig, alleen Node 18+) */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const PORT = +process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUB = path.join(__dirname, 'public');
const SESSION_MS = 8 * 3600e3;
const MAX_LOGS = 100000;
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_FILE = path.join(DATA_DIR, 'db.json');
const LOG_FILE = path.join(DATA_DIR, 'logbook.jsonl');

/* ---------- opslag ---------- */
let db = { users: [], data: {}, sessions: {} };
try { db = Object.assign(db, JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))); }
catch (e) { if (e.code !== 'ENOENT') { console.error('db.json is onleesbaar:', e.message); process.exit(1); } }
let saveTimer = null;
function saveNow() {
  clearTimeout(saveTimer); saveTimer = null;
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, DB_FILE);
}
function save() { if (!saveTimer) saveTimer = setTimeout(saveNow, 250); }
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { if (saveTimer) saveNow(); process.exit(0); });

let logs = [];
try {
  logs = fs.readFileSync(LOG_FILE, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
} catch (e) { /* nog geen logboek */ }
if (logs.length > MAX_LOGS) { logs = logs.slice(-MAX_LOGS); fs.writeFileSync(LOG_FILE, logs.map(l => JSON.stringify(l)).join('\n') + '\n'); }
let logSeq = logs.length ? logs[logs.length - 1].id : 0;
function log(action, o = {}) {
  const e = {
    id: ++logSeq, ts: new Date().toISOString(), uid: o.uid || null, user: o.user || null,
    tid: o.target ? o.target.id : null, target: o.target ? o.target.username : null,
    action, detail: String(o.detail || '').slice(0, 300), ip: o.ip || ''
  };
  logs.push(e);
  fs.appendFile(LOG_FILE, JSON.stringify(e) + '\n', () => {});
}

/* ---------- wachtwoorden ---------- */
function hashPw(pw, salt = crypto.randomBytes(16).toString('hex')) {
  return { salt, hash: crypto.scryptSync(pw, salt, 64).toString('hex') };
}
function checkPw(u, pw) {
  const h = crypto.scryptSync(pw, u.salt, 64), b = Buffer.from(u.hash, 'hex');
  return b.length === h.length && crypto.timingSafeEqual(h, b);
}
const DUMMY = Object.assign(hashPw('dummy-wachtwoord'));
const ALPHA = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
const genPw = () => Array.from({ length: 10 }, () => ALPHA[crypto.randomInt(ALPHA.length)]).join('');
function pwProblem(pw, u) {
  if (typeof pw !== 'string' || pw.length < 8) return 'Een wachtwoord moet minimaal 8 tekens hebben.';
  if (pw.length > 200) return 'Dat wachtwoord is te lang.';
  if (u && pw.toLowerCase() === u.username.toLowerCase()) return 'Je wachtwoord mag niet gelijk zijn aan je gebruikersnaam.';
  return '';
}

/* ---------- gebruikers ---------- */
const USERNAME_RE = /^[a-zA-Z0-9._@-]{3,40}$/;
const findByName = n => db.users.find(u => u.username.toLowerCase() === String(n || '').toLowerCase());
function addUser({ username, name, role, password }) {
  const { salt, hash } = hashPw(password);
  const u = {
    id: crypto.randomUUID(), username, name, role: role === 'admin' ? 'admin' : 'user', salt, hash,
    mustChange: true, disabled: false, createdAt: new Date().toISOString(), lastLogin: null, lastSeen: null, pwChangedAt: null
  };
  db.users.push(u); save(); return u;
}
const pub = u => ({ id: u.id, username: u.username, name: u.name, role: u.role, mustChange: !!u.mustChange });
const activeAdmins = () => db.users.filter(u => u.role === 'admin' && !u.disabled);

if (!activeAdmins().length && !db.users.some(u => u.role === 'admin')) {
  const pw = process.env.ADMIN_PASSWORD || genPw();
  addUser({ username: 'admin', name: 'Docent (admin)', role: 'admin', password: pw });
  log('user_create', { user: 'systeem', detail: 'Eerste admin-account aangemaakt' });
  console.log('\n==============================================');
  console.log(' Eerste start: admin-account aangemaakt');
  console.log('   gebruikersnaam: admin');
  console.log('   wachtwoord:     ' + pw);
  console.log(' Je moet dit bij de eerste login wijzigen.');
  console.log('==============================================\n');
}

/* ---------- sessies ---------- */
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
function parseCookies(req) {
  const o = {};
  String(req.headers.cookie || '').split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i).trim()] = p.slice(i + 1).trim(); });
  return o;
}
function createSession(uid) {
  const tok = crypto.randomBytes(32).toString('hex');
  db.sessions[sha(tok)] = { uid, exp: Date.now() + SESSION_MS };
  save(); return tok;
}
function getSession(req) {
  const c = parseCookies(req).sid; if (!c) return null;
  const key = sha(c), s = db.sessions[key]; if (!s) return null;
  if (s.exp < Date.now()) { delete db.sessions[key]; return null; }
  const u = db.users.find(x => x.id === s.uid);
  if (!u || u.disabled) return null;
  s.exp = Date.now() + SESSION_MS;
  if (!u.lastSeen || Date.now() - new Date(u.lastSeen).getTime() > 60e3) { u.lastSeen = new Date().toISOString(); save(); }
  return { key, user: u };
}
function dropSessions(uid, exceptKey) {
  for (const k of Object.keys(db.sessions)) if (db.sessions[k].uid === uid && k !== exceptKey) delete db.sessions[k];
  save();
}
setInterval(() => { const n = Date.now(); for (const k of Object.keys(db.sessions)) if (db.sessions[k].exp < n) delete db.sessions[k]; save(); }, 3600e3).unref();

/* ---------- hulpfuncties HTTP ---------- */
const ipOf = req => (TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '';
const isSecure = req => process.env.COOKIE_SECURE === '1' || req.socket.encrypted || req.headers['x-forwarded-proto'] === 'https';
const SEC = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
};
function send(res, code, body, headers = {}) { res.writeHead(code, Object.assign({}, SEC, headers)); res.end(body); }
function json(res, code, obj, headers = {}) {
  send(res, code, JSON.stringify(obj), Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, headers));
}
class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
function readBody(req, limit = 2e6) {
  return new Promise((resolve, reject) => {
    if (!/application\/json/i.test(req.headers['content-type'] || '')) return reject(new HttpError(415, 'Alleen JSON is toegestaan.'));
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(new HttpError(413, 'Te veel gegevens.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(new HttpError(400, 'Ongeldige JSON.')); } });
    req.on('error', reject);
  });
}
const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);

/* ---------- inlogpogingen beperken ---------- */
const fails = new Map();
function lockLeft(key, max, ms) {
  const f = fails.get(key); if (!f) return 0;
  if (Date.now() - f.first > ms) { fails.delete(key); return 0; }
  return f.n >= max ? ms - (Date.now() - f.first) : 0;
}
function addFail(key) { const f = fails.get(key); if (f && Date.now() - f.first <= 15 * 60e3) f.n++; else fails.set(key, { n: 1, first: Date.now() }); }

/* ---------- gegevens van een leerling ---------- */
const STATUSES = { solicited: 'Gesolliciteerd', interview: 'Interview', offer: 'Aanbod', rejected: 'Afgewezen' };
const CHK_KEYS = ['cv', 'brief', 'port', 'mail'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function cleanApp(a) {
  if (!a || typeof a !== 'object') return null;
  const company = str(a.company, 120), position = str(a.position, 120);
  if (!company || !position) return null;
  const o = {
    id: str(a.id, 40) || crypto.randomUUID().slice(0, 12), company, position,
    location: str(a.location, 80), date: DATE_RE.test(a.date) ? a.date : new Date().toISOString().slice(0, 10),
    status: STATUSES[a.status] ? a.status : 'solicited', priority: [1, 2, 3].includes(+a.priority) ? +a.priority : 1,
    contact: str(a.contact, 120), followup: DATE_RE.test(a.followup) ? a.followup : '',
    interviewAt: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(a.interviewAt) ? str(a.interviewAt, 20) : '',
    link: str(a.link, 300), notes: str(a.notes, 3000)
  };
  if (a.chk && typeof a.chk === 'object') { o.chk = {}; CHK_KEYS.forEach(k => { if (k in a.chk) o.chk[k] = !!a.chk[k]; }); }
  ['p1', 'p2', 'p3'].forEach(k => { if (a[k]) o[k] = 1; });
  if (a.cx && typeof a.cx === 'object') { o.cx = {}; [...CHK_KEYS, 'all'].forEach(k => { if (a.cx[k]) o.cx[k] = 1; }); }
  return o;
}
function cleanGame(g) {
  if (!g || typeof g !== 'object' || !Number.isFinite(+g.xp)) return null;
  const o = { xp: Math.max(0, Math.min(1e7, Math.round(+g.xp))), ach: {}, skin: str(g.skin, 20) || 'default' };
  if (g.ach && typeof g.ach === 'object') Object.keys(g.ach).slice(0, 60).forEach(k => { if (g.ach[k]) o.ach[str(k, 10)] = 1; });
  const ev = g.ev && typeof g.ev === 'object' ? g.ev : {};
  o.ev = { d: str(ev.d, 10), apply: Math.max(0, +ev.apply | 0), status: Math.max(0, +ev.status | 0), q: {} };
  if (ev.q && typeof ev.q === 'object') Object.keys(ev.q).slice(0, 20).forEach(k => { if (ev.q[k]) o.ev.q[str(k, 20)] = 1; });
  if (g.wkDone) o.wkDone = str(g.wkDone, 10);
  return o;
}
function cleanCfg(c) {
  if (!c || typeof c !== 'object') return null;
  const name = str(c.name, 60), crebo = str(c.crebo, 6), term = str(c.term, 40);
  return name && /^\d{4,6}$/.test(crebo) ? { name, crebo, term: term || name } : null;
}
const FIELD_LABELS = { company: 'bedrijf', position: 'functie', location: 'locatie', date: 'datum', priority: 'prioriteit', contact: 'contact', followup: 'opvolgdatum', interviewAt: 'gesprek', link: 'link', notes: 'notities' };
const CHK_LABELS = { cv: 'CV', brief: 'Brief', port: 'Portfolio', mail: 'Opvolgmail' };

function diffApps(oldApps, newApps, ctx) {
  const om = new Map(oldApps.map(a => [a.id, a])), nm = new Map(newApps.map(a => [a.id, a]));
  const added = newApps.filter(a => !om.has(a.id)), removed = oldApps.filter(a => !nm.has(a.id));
  if (added.length > 5) log('app_import', Object.assign({ detail: added.length + ' sollicitaties toegevoegd' }, ctx));
  else added.forEach(a => log('app_add', Object.assign({ detail: a.company + ' – ' + a.position + (a.location ? ' (' + a.location + ')' : '') }, ctx)));
  removed.forEach(a => log('app_delete', Object.assign({ detail: a.company + ' – ' + a.position }, ctx)));
  newApps.forEach(a => {
    const o = om.get(a.id); if (!o) return;
    if (o.status !== a.status) log('app_status', Object.assign({ detail: a.company + ': ' + STATUSES[o.status] + ' → ' + STATUSES[a.status] }, ctx));
    const ch = Object.keys(FIELD_LABELS).filter(k => String(o[k] ?? '') !== String(a[k] ?? ''));
    if (ch.length) log('app_edit', Object.assign({ detail: a.company + ': ' + ch.map(k => FIELD_LABELS[k]).join(', ') }, ctx));
    const oc = o.chk || {}, nc = a.chk || {};
    const cc = CHK_KEYS.filter(k => !!oc[k] !== !!nc[k]);
    if (cc.length) log('app_checklist', Object.assign({ detail: a.company + ': ' + cc.map(k => CHK_LABELS[k] + (nc[k] ? ' ✔' : ' ✘')).join(', ') }, ctx));
  });
}

/* ---------- statistieken voor docenten ---------- */
const LEVELS = [0, 50, 120, 250, 450, 700, 1000];
const levelOf = xp => LEVELS.reduce((l, x, i) => xp >= x ? i + 1 : l, 1);
const ACTIVITY = new Set(['app_add', 'app_edit', 'app_delete', 'app_status', 'app_checklist', 'app_import']);
function logStats() {
  const m = {}, now = Date.now();
  for (const e of logs) {
    if (!e.uid) continue;
    const s = m[e.uid] || (m[e.uid] = { logins: 0, act7: 0, act30: 0, lastAct: null });
    if (e.action === 'login') s.logins++;
    if (ACTIVITY.has(e.action)) {
      const age = now - new Date(e.ts).getTime();
      if (age <= 7 * 864e5) s.act7++;
      if (age <= 30 * 864e5) s.act30++;
      s.lastAct = e.ts;
    }
  }
  return m;
}
function userRow(u, ls) {
  const ud = db.data[u.id] || {}, apps = ud.apps || [], c = s => apps.filter(a => a.status === s).length;
  const st = ls[u.id] || { logins: 0, act7: 0, act30: 0, lastAct: null }, xp = ud.game ? ud.game.xp : 0;
  return {
    id: u.id, username: u.username, name: u.name, role: u.role, disabled: !!u.disabled, mustChange: !!u.mustChange,
    createdAt: u.createdAt, lastLogin: u.lastLogin, lastSeen: u.lastSeen, lastActivity: st.lastAct,
    logins: st.logins, act7: st.act7, act30: st.act30, apps: apps.length,
    solicited: c('solicited'), interview: c('interview'), offer: c('offer'), rejected: c('rejected'), xp, level: levelOf(xp)
  };
}
function filterLogs(q) {
  const text = String(q.q || '').toLowerCase();
  return logs.filter(e =>
    (!q.uid || e.uid === q.uid || e.tid === q.uid) && (!q.action || e.action === q.action) &&
    (!q.from || e.ts >= q.from) && (!q.to || e.ts <= q.to) &&
    (!text || [e.user, e.target, e.detail, e.ip, e.action].join(' ').toLowerCase().includes(text))
  ).reverse();
}
const csvCell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };

/* ---------- API ---------- */
async function api(req, res, url) {
  const p = url.pathname, m = req.method, ip = ipOf(req);
  const body = m === 'GET' || m === 'HEAD' ? {} : await readBody(req);

  if (p === '/api/login' && m === 'POST') {
    const username = str(body.username, 60), password = typeof body.password === 'string' ? body.password.slice(0, 200) : '';
    const kU = 'u:' + username.toLowerCase() + '|' + ip, kI = 'i:' + ip;
    const left = Math.max(lockLeft(kU, 5, 15 * 60e3), lockLeft(kI, 30, 15 * 60e3));
    if (left) return json(res, 429, { error: 'Te veel mislukte pogingen. Probeer het over ' + Math.ceil(left / 60e3) + ' minuut/minuten opnieuw.' });
    const u = findByName(username);
    const ok = u ? checkPw(u, password) : (checkPw(DUMMY, password), false);
    if (!ok) {
      addFail(kU); addFail(kI);
      log('login_failed', { user: username || '(leeg)', ip, detail: u ? 'Verkeerd wachtwoord' : 'Onbekende gebruikersnaam' });
      return json(res, 401, { error: 'Gebruikersnaam of wachtwoord klopt niet.' });
    }
    if (u.disabled) {
      log('login_failed', { uid: u.id, user: u.username, ip, detail: 'Account is uitgeschakeld' });
      return json(res, 403, { error: 'Dit account is uitgeschakeld. Neem contact op met je docent.' });
    }
    fails.delete(kU);
    const tok = createSession(u.id);
    u.lastLogin = u.lastSeen = new Date().toISOString(); save();
    log('login', { uid: u.id, user: u.username, ip });
    return json(res, 200, { user: pub(u) }, { 'Set-Cookie': `sid=${tok}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}${isSecure(req) ? '; Secure' : ''}` });
  }

  const sess = getSession(req);
  if (!sess) return json(res, 401, { error: 'Je bent niet ingelogd.' });
  const me = sess.user, ctx = { uid: me.id, user: me.username, ip };

  if (p === '/api/me' && m === 'GET') return json(res, 200, { user: pub(me) });

  if (p === '/api/logout' && m === 'POST') {
    delete db.sessions[sess.key]; save(); log('logout', ctx);
    return json(res, 200, { ok: true }, { 'Set-Cookie': 'sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
  }

  if (p === '/api/password' && m === 'POST') {
    if (typeof body.current !== 'string' || !checkPw(me, body.current)) {
      log('password_change_failed', Object.assign({ detail: 'Huidig wachtwoord klopt niet' }, ctx));
      return json(res, 403, { error: 'Je huidige wachtwoord klopt niet.' });
    }
    const prob = pwProblem(body.next, me);
    if (prob) return json(res, 400, { error: prob });
    if (body.next === body.current) return json(res, 400, { error: 'Kies een ander wachtwoord dan je huidige.' });
    Object.assign(me, hashPw(body.next), { mustChange: false, pwChangedAt: new Date().toISOString() });
    dropSessions(me.id, sess.key); save();
    log('password_change', ctx);
    return json(res, 200, { ok: true });
  }

  if (me.mustChange) return json(res, 403, { error: 'Kies eerst een nieuw wachtwoord.', mustChange: true });

  if (p === '/api/data' && m === 'GET') {
    const ud = db.data[me.id] || {};
    return json(res, 200, { fresh: !ud.savedAt, data: { apps: ud.apps || [], goal: ud.goal ?? null, game: ud.game ?? null, cfg: ud.cfg ?? null } });
  }
  if (p === '/api/data' && m === 'PUT') {
    const d = body.data || {};
    if (!Array.isArray(d.apps) || d.apps.length > 2000) return json(res, 400, { error: 'Ongeldige gegevens.' });
    const apps = d.apps.map(cleanApp).filter(Boolean);
    const ud = db.data[me.id] || (db.data[me.id] = {});
    diffApps(ud.apps || [], apps, ctx);
    const cfg = cleanCfg(d.cfg);
    if (cfg && JSON.stringify(cfg) !== JSON.stringify(ud.cfg || null) && ud.savedAt)
      log('settings_change', Object.assign({ detail: 'Opleiding: ' + cfg.name + ' (' + cfg.crebo + ')' }, ctx));
    ud.apps = apps; ud.game = cleanGame(d.game); ud.cfg = cfg;
    ud.goal = Number.isInteger(+d.goal) && +d.goal >= 1 && +d.goal <= 200 ? +d.goal : null;
    ud.savedAt = new Date().toISOString(); save();
    return json(res, 200, { ok: true, savedAt: ud.savedAt });
  }
  if (p === '/api/log' && m === 'POST') {
    const ok = { export_csv: 'CSV-export gemaakt', export_json: 'Back-up gemaakt' };
    if (!ok[body.action]) return json(res, 400, { error: 'Onbekende actie.' });
    log(body.action, Object.assign({ detail: ok[body.action] }, ctx));
    return json(res, 200, { ok: true });
  }

  /* --- alleen docenten --- */
  if (p.startsWith('/api/admin/')) {
    if (me.role !== 'admin') return json(res, 403, { error: 'Alleen docenten hebben hier toegang toe.' });
    const parts = p.split('/').slice(3); // na /api/admin/

    if (parts[0] === 'users' && !parts[1] && m === 'GET') {
      const ls = logStats();
      return json(res, 200, { users: db.users.map(u => userRow(u, ls)) });
    }
    if (parts[0] === 'users' && !parts[1] && m === 'POST') {
      const r = createFromInput(body, ctx);
      return json(res, r.ok ? 200 : 400, r);
    }
    if (parts[0] === 'users' && parts[1] === 'bulk' && m === 'POST') {
      const lines = String(body.text || '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 200);
      const results = lines.map(line => {
        const [name, un] = line.split(/[;\t]/).map(s => s.trim());
        const username = un || makeUsername(name);
        const r = createFromInput({ name, username, role: body.role }, ctx);
        return { name, username, ok: r.ok, password: r.password, error: r.error };
      });
      return json(res, 200, { results });
    }
    const target = db.users.find(u => u.id === parts[1]);
    if (parts[0] === 'users' && parts[1] && !target) return json(res, 404, { error: 'Gebruiker niet gevonden.' });

    if (parts[0] === 'users' && target && !parts[2] && m === 'GET') {
      const ud = db.data[target.id] || {};
      const row = userRow(target, logStats());
      const since = Date.now() - 29 * 864e5, daily = {};
      for (let i = 0; i < 30; i++) daily[new Date(since + i * 864e5).toISOString().slice(0, 10)] = 0;
      logs.forEach(e => { if (e.uid === target.id && ACTIVITY.has(e.action)) { const d = e.ts.slice(0, 10); if (d in daily) daily[d]++; } });
      const recent = logs.filter(e => e.uid === target.id || e.tid === target.id).slice(-50).reverse();
      const lastView = logs.slice(-300).reverse().find(e => e.action === 'admin_view' && e.uid === me.id && e.tid === target.id);
      if (!lastView || Date.now() - new Date(lastView.ts).getTime() > 10 * 60e3)
        log('admin_view', Object.assign({ detail: 'Gegevens bekeken', target }, ctx));
      return json(res, 200, { user: row, apps: ud.apps || [], cfg: ud.cfg || null, savedAt: ud.savedAt || null, daily: Object.entries(daily).map(([d, n]) => ({ d, n })), recent });
    }
    if (parts[0] === 'users' && target && !parts[2] && m === 'PATCH') {
      const changes = [];
      if (body.name !== undefined) { const n = str(body.name, 80); if (!n) return json(res, 400, { error: 'Naam mag niet leeg zijn.' }); if (n !== target.name) { changes.push('naam'); target.name = n; } }
      const wasAdmin = target.role === 'admin' && !target.disabled;
      const nextRole = body.role === 'admin' ? 'admin' : body.role === 'user' ? 'user' : target.role;
      const nextDis = body.disabled === undefined ? target.disabled : !!body.disabled;
      if (wasAdmin && (nextRole !== 'admin' || nextDis) && activeAdmins().length <= 1)
        return json(res, 400, { error: 'Er moet minimaal één actief docentaccount overblijven.' });
      if (target.id === me.id && nextDis) return json(res, 400, { error: 'Je kunt jezelf niet uitschakelen.' });
      if (nextRole !== target.role) { changes.push('rol → ' + (nextRole === 'admin' ? 'docent' : 'leerling')); target.role = nextRole; }
      if (nextDis !== !!target.disabled) {
        target.disabled = nextDis; if (nextDis) dropSessions(target.id);
        log(nextDis ? 'user_disable' : 'user_enable', Object.assign({ target }, ctx));
      }
      if (changes.length) log('user_update', Object.assign({ detail: changes.join(', '), target }, ctx));
      save(); return json(res, 200, { ok: true });
    }
    if (parts[0] === 'users' && target && parts[2] === 'reset' && m === 'POST') {
      const pw = body.password ? String(body.password) : genPw();
      const prob = pwProblem(pw, target); if (prob) return json(res, 400, { error: prob });
      Object.assign(target, hashPw(pw), { mustChange: true }); dropSessions(target.id); save();
      log('user_reset_password', Object.assign({ target }, ctx));
      return json(res, 200, { password: pw });
    }
    if (parts[0] === 'users' && target && !parts[2] && m === 'DELETE') {
      if (target.id === me.id) return json(res, 400, { error: 'Je kunt jezelf niet verwijderen.' });
      if (target.role === 'admin' && !target.disabled && activeAdmins().length <= 1) return json(res, 400, { error: 'Er moet minimaal één actief docentaccount overblijven.' });
      dropSessions(target.id); delete db.data[target.id]; db.users = db.users.filter(u => u.id !== target.id); save();
      log('user_delete', Object.assign({ detail: target.name + ' (' + target.username + ')', target }, ctx));
      return json(res, 200, { ok: true });
    }
    if (parts[0] === 'logs' && !parts[1] && m === 'GET') {
      const q = Object.fromEntries(url.searchParams), all = filterLogs(q);
      const limit = Math.min(500, +q.limit || 100), off = Math.max(0, +q.offset || 0);
      return json(res, 200, { total: all.length, entries: all.slice(off, off + limit) });
    }
    if (parts[0] === 'logs.csv' && m === 'GET') {
      const all = filterLogs(Object.fromEntries(url.searchParams));
      log('logs_export', Object.assign({ detail: all.length + ' regels' }, ctx));
      const rows = all.map(e => [e.ts, e.user, e.target, e.action, e.detail, e.ip].map(csvCell).join(';'));
      const csv = '\ufeff' + ['Tijd', 'Gebruiker', 'Betreft', 'Actie', 'Details', 'IP'].map(csvCell).join(';') + '\n' + rows.join('\n');
      return send(res, 200, csv, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="logboek.csv"', 'Cache-Control': 'no-store' });
    }
  }
  return json(res, 404, { error: 'Niet gevonden.' });
}
function makeUsername(name) {
  const base = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 30) || 'leerling';
  let u = base, i = 2; while (findByName(u) || u.length < 3) u = base + (i++);
  return u;
}
function createFromInput(b, ctx) {
  const name = str(b.name, 80), username = str(b.username, 40);
  if (!name) return { ok: false, error: 'Vul een naam in.' };
  if (!USERNAME_RE.test(username)) return { ok: false, error: 'Gebruikersnaam: 3–40 tekens (letters, cijfers, . _ - @).' };
  if (findByName(username)) return { ok: false, error: 'Deze gebruikersnaam bestaat al.' };
  const generated = !b.password, password = generated ? genPw() : String(b.password);
  const prob = pwProblem(password, { username }); if (prob) return { ok: false, error: prob };
  const u = addUser({ username, name, role: b.role, password });
  log('user_create', Object.assign({ detail: (u.role === 'admin' ? 'Docent: ' : 'Leerling: ') + name, target: u }, ctx));
  return { ok: true, user: pub(u), password };
}

/* ---------- statische bestanden ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
function serveStatic(req, res, p) {
  if (p === '/') p = '/index.html';
  let f; try { f = decodeURIComponent(p); } catch (e) { return send(res, 400, 'Ongeldig adres'); }
  const full = path.join(PUB, path.normalize(f));
  if (!full.startsWith(PUB + path.sep)) return send(res, 404, 'Niet gevonden');
  fs.readFile(full, (err, buf) => {
    if (err) return send(res, 404, 'Niet gevonden', { 'Content-Type': 'text/plain; charset=utf-8' });
    send(res, 200, buf, { 'Content-Type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Niet toegestaan');
    serveStatic(req, res, url.pathname);
  } catch (e) {
    if (e instanceof HttpError) return json(res, e.code, { error: e.message });
    console.error(e); json(res, 500, { error: 'Er ging iets mis op de server.' });
  }
});
server.listen(PORT, HOST, () => console.log(`Stage Assemble draait op http://localhost:${PORT}`));
