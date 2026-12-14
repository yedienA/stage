'use strict';
const crypto = require('crypto');
const { db, save, log } = require('./store');
const { hashPw, genPw, pwProblem } = require('./auth');
const { str } = require('./http');

const USERNAME_RE = /^[a-zA-Z0-9._@-]{3,40}$/;
const findByName = n => db.users.find(u => u.username.toLowerCase() === String(n || '').toLowerCase());
const findById = id => db.users.find(u => u.id === id);
const classById = id => db.classes.find(c => c.id === id);
const activeAdmins = () => db.users.filter(u => u.role === 'admin' && !u.disabled);
function pub(u) {
  const c = u.classId && classById(u.classId);
  const tv = (db.settings && db.settings.termsVersion) || 1;
  return { id: u.id, username: u.username, name: u.name, role: u.role, mustChange: !!u.mustChange, classId: c ? c.id : null, className: c ? c.name : null, termsOk: !!(u.termsAccepted && u.termsAccepted.v >= tv) };
}
function addUser({ username, name, role, password, classId }) {
  const { salt, hash } = hashPw(password);
  const u = {
    id: crypto.randomUUID(), username, name, role: role === 'admin' ? 'admin' : 'user', salt, hash,
    classId: role !== 'admin' && classById(classId) ? classId : null,
    mustChange: true, disabled: false, createdAt: new Date().toISOString(), lastLogin: null, lastSeen: null, pwChangedAt: null
  };
  db.users.push(u); save(); return u;
}
function makeUsername(name) {
  const base = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 30) || 'leerling';
  let u = base, i = 2; while (findByName(u) || u.length < 3) u = base + (i++);
  return u;
}
function createFromInput(b, lc) {
  const name = str(b.name, 80), username = str(b.username, 40);
  if (!name) return { ok: false, error: 'Vul een naam in.' };
  if (!USERNAME_RE.test(username)) return { ok: false, error: 'Gebruikersnaam: 3–40 tekens (letters, cijfers, . _ - @).' };
  if (findByName(username)) return { ok: false, error: 'Deze gebruikersnaam bestaat al.' };
  const generated = !b.password, password = generated ? genPw() : String(b.password);
  const prob = pwProblem(password, { username }); if (prob) return { ok: false, error: prob };
  const u = addUser({ username, name, role: b.role, password, classId: b.classId });
  log('user_create', Object.assign({ detail: (u.role === 'admin' ? 'Docent: ' : 'Leerling: ') + name + (u.classId ? ' (klas ' + classById(u.classId).name + ')' : ''), target: u }, lc));
  return { ok: true, user: pub(u), password };
}
function ensureFirstAdmin() {
  if (db.users.some(u => u.role === 'admin')) return;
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
module.exports = { USERNAME_RE, findByName, findById, classById, activeAdmins, pub, addUser, makeUsername, createFromInput, ensureFirstAdmin };
