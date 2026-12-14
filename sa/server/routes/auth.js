'use strict';
const { db, save, log } = require('../store');
const { SESSION_MS } = require('../config');
const { str, isSecure } = require('../http');
const A = require('../auth');
const { findByName, pub } = require('../users');

module.exports = r => {
  r.add('POST', '/api/login', { auth: 'none' }, c => {
    const { body, ip } = c;
    const username = str(body.username, 60), password = typeof body.password === 'string' ? body.password.slice(0, 200) : '';
    const kU = 'u:' + username.toLowerCase() + '|' + ip, kI = 'i:' + ip;
    const left = Math.max(A.lockLeft(kU, 5, 15 * 60e3), A.lockLeft(kI, 30, 15 * 60e3));
    if (left) return c.json(429, { error: 'Te veel mislukte pogingen. Probeer het over ' + Math.ceil(left / 60e3) + ' minuut/minuten opnieuw.' });
    const u = findByName(username);
    const ok = u ? A.checkPw(u, password) : (A.checkPw(A.DUMMY, password), false);
    if (!ok) {
      A.addFail(kU); A.addFail(kI);
      log('login_failed', { user: username || '(leeg)', ip, detail: u ? 'Verkeerd wachtwoord' : 'Onbekende gebruikersnaam' });
      return c.json(401, { error: 'Gebruikersnaam of wachtwoord klopt niet.' });
    }
    if (u.disabled) {
      log('login_failed', { uid: u.id, user: u.username, ip, detail: 'Account is uitgeschakeld' });
      return c.json(403, { error: 'Dit account is uitgeschakeld. Neem contact op met je docent.' });
    }
    A.fails.delete(kU);
    const tok = A.createSession(u.id);
    u.lastLogin = u.lastSeen = new Date().toISOString(); save();
    log('login', { uid: u.id, user: u.username, ip });
    c.json(200, { user: pub(u) }, { 'Set-Cookie': `sid=${tok}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}${isSecure(c.req) ? '; Secure' : ''}` });
  });
  r.add('GET', '/api/me', { allowMustChange: true }, c => {
    const g = (db.data[c.me.id] || {}).game || {}, S = require('../settings'), s = S.settings();
    c.json(200, { user: pub(c.me), skin: g.chosen && S.skinAllowed(g.skin) ? g.skin : null, defaultSkin: S.skinAllowed(s.defaultSkin) ? s.defaultSkin : 'default' });
  });
  r.add('POST', '/api/logout', { allowMustChange: true }, c => {
    delete db.sessions[c.sess.key]; save(); log('logout', c.lc);
    c.json(200, { ok: true }, { 'Set-Cookie': 'sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
  });
  r.add('POST', '/api/password', { allowMustChange: true }, c => {
    const { me, body } = c;
    if (typeof body.current !== 'string' || !A.checkPw(me, body.current)) {
      log('password_change_failed', Object.assign({ detail: 'Huidig wachtwoord klopt niet' }, c.lc));
      return c.json(403, { error: 'Je huidige wachtwoord klopt niet.' });
    }
    const prob = A.pwProblem(body.next, me);
    if (prob) return c.json(400, { error: prob });
    if (body.next === body.current) return c.json(400, { error: 'Kies een ander wachtwoord dan je huidige.' });
    Object.assign(me, A.hashPw(body.next), { mustChange: false, pwChangedAt: new Date().toISOString() });
    A.dropSessions(me.id, c.sess.key); save();
    log('password_change', c.lc);
    c.json(200, { ok: true });
  });
};
