'use strict';
const crypto = require('crypto');
const { db, save } = require('./store');
const { SESSION_MS } = require('./config');

/* wachtwoorden */
function hashPw(pw, salt = crypto.randomBytes(16).toString('hex')) { return { salt, hash: crypto.scryptSync(pw, salt, 64).toString('hex') }; }
function checkPw(u, pw) {
  const h = crypto.scryptSync(pw, u.salt, 64), b = Buffer.from(u.hash, 'hex');
  return b.length === h.length && crypto.timingSafeEqual(h, b);
}
const DUMMY = hashPw('dummy-wachtwoord');
const ALPHA = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
const genPw = () => Array.from({ length: 10 }, () => ALPHA[crypto.randomInt(ALPHA.length)]).join('');
function pwProblem(pw, u) {
  if (typeof pw !== 'string' || pw.length < 8) return 'Een wachtwoord moet minimaal 8 tekens hebben.';
  if (pw.length > 200) return 'Dat wachtwoord is te lang.';
  if (u && pw.toLowerCase() === u.username.toLowerCase()) return 'Je wachtwoord mag niet gelijk zijn aan je gebruikersnaam.';
  return '';
}

/* sessies */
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

/* inlogpogingen beperken */
const fails = new Map();
function lockLeft(key, max, ms) {
  const f = fails.get(key); if (!f) return 0;
  if (Date.now() - f.first > ms) { fails.delete(key); return 0; }
  return f.n >= max ? ms - (Date.now() - f.first) : 0;
}
function addFail(key) { const f = fails.get(key); if (f && Date.now() - f.first <= 15 * 60e3) f.n++; else fails.set(key, { n: 1, first: Date.now() }); }

module.exports = { hashPw, checkPw, DUMMY, genPw, pwProblem, createSession, getSession, dropSessions, lockLeft, addFail, fails };
