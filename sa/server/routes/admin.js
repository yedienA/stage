'use strict';
/* Docentenpaneel: accounts, klassen en logboek. */
const { db, save, logs, log } = require('../store');
const { str, send } = require('../http');
const A = require('../auth');
const U = require('../users');
const { getProfile } = require('../profiles');
const F = require('../files');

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
  const st = ls[u.id] || { logins: 0, act7: 0, act30: 0, lastAct: null }, xp = ud.game ? ud.game.xp : 0, p = U.pub(u);
  return {
    id: u.id, username: u.username, name: u.name, role: u.role, disabled: !!u.disabled, mustChange: !!u.mustChange,
    classId: p.classId, className: p.className,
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
const A_ = { auth: 'admin' };

module.exports = r => {
  /* ----- accounts ----- */
  r.add('GET', '/api/admin/users', A_, c => { const ls = logStats(); c.json(200, { users: db.users.map(u => userRow(u, ls)) }); });
  r.add('POST', '/api/admin/users', A_, c => { const x = U.createFromInput(c.body, c.lc); c.json(x.ok ? 200 : 400, x); });
  r.add('POST', '/api/admin/users/bulk', A_, c => {
    const lines = String(c.body.text || '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 200);
    const results = lines.map(line => {
      const [name, un] = line.split(/[;\t]/).map(s => s.trim());
      const username = un || U.makeUsername(name);
      const x = U.createFromInput({ name, username, role: 'user', classId: c.body.classId }, c.lc);
      return { name, username, ok: x.ok, password: x.password, error: x.error };
    });
    c.json(200, { results });
  });
  r.add('GET', '/api/admin/users/:id', A_, c => {
    const target = U.findById(c.params.id); if (!target) return c.json(404, { error: 'Gebruiker niet gevonden.' });
    const ud = db.data[target.id] || {}, row = userRow(target, logStats());
    const since = Date.now() - 29 * 864e5, daily = {};
    for (let i = 0; i < 30; i++) daily[new Date(since + i * 864e5).toISOString().slice(0, 10)] = 0;
    logs.forEach(e => { if (e.uid === target.id && ACTIVITY.has(e.action)) { const d = e.ts.slice(0, 10); if (d in daily) daily[d]++; } });
    const recent = logs.filter(e => e.uid === target.id || e.tid === target.id).slice(-50).reverse();
    const lastView = logs.slice(-300).reverse().find(e => e.action === 'admin_view' && e.uid === c.me.id && e.tid === target.id);
    if (!lastView || Date.now() - new Date(lastView.ts).getTime() > 10 * 60e3) log('admin_view', Object.assign({ detail: 'Gegevens bekeken', target }, c.lc));
    const p = getProfile(target.id);
    c.json(200, { user: row, apps: ud.apps || [], cfg: ud.cfg || null, savedAt: ud.savedAt || null, profile: { interests: p.interests, avatar: require('../profiles').avatarOf(target.id, c.me), note: p.note, visibility: p.visibility },
      daily: Object.entries(daily).map(([d, n]) => ({ d, n })), recent });
  });
  r.add('PATCH', '/api/admin/users/:id', A_, c => {
    const target = U.findById(c.params.id), b = c.body, me = c.me; if (!target) return c.json(404, { error: 'Gebruiker niet gevonden.' });
    const changes = [];
    if (b.name !== undefined) { const n = str(b.name, 80); if (!n) return c.json(400, { error: 'Naam mag niet leeg zijn.' }); if (n !== target.name) { changes.push('naam'); target.name = n; } }
    const wasAdmin = target.role === 'admin' && !target.disabled;
    const nextRole = b.role === 'admin' ? 'admin' : b.role === 'user' ? 'user' : target.role;
    const nextDis = b.disabled === undefined ? target.disabled : !!b.disabled;
    if (wasAdmin && (nextRole !== 'admin' || nextDis) && U.activeAdmins().length <= 1) return c.json(400, { error: 'Er moet minimaal één actief docentaccount overblijven.' });
    if (target.id === me.id && nextDis) return c.json(400, { error: 'Je kunt jezelf niet uitschakelen.' });
    if (nextRole !== target.role) { changes.push('rol → ' + (nextRole === 'admin' ? 'docent' : 'leerling')); target.role = nextRole; if (nextRole === 'admin') target.classId = null; }
    if (nextDis !== !!target.disabled) {
      target.disabled = nextDis; if (nextDis) A.dropSessions(target.id);
      log(nextDis ? 'user_disable' : 'user_enable', Object.assign({ target }, c.lc));
    }
    if (b.classId !== undefined) {
      const cl = b.classId ? U.classById(b.classId) : null;
      if (b.classId && !cl) return c.json(400, { error: 'Klas niet gevonden.' });
      if (target.role === 'admin' && cl) return c.json(400, { error: 'Docenten kunnen niet in een klas.' });
      if ((target.classId || null) !== (cl ? cl.id : null)) {
        target.classId = cl ? cl.id : null;
        log(cl ? 'class_assign' : 'class_remove', Object.assign({ detail: cl ? 'Klas: ' + cl.name : 'Uit klas gehaald', target }, c.lc));
      }
    }
    if (changes.length) log('user_update', Object.assign({ detail: changes.join(', '), target }, c.lc));
    save(); c.json(200, { ok: true });
  });
  r.add('POST', '/api/admin/users/:id/reset', A_, c => {
    const target = U.findById(c.params.id); if (!target) return c.json(404, { error: 'Gebruiker niet gevonden.' });
    const pw = c.body.password ? String(c.body.password) : A.genPw();
    const prob = A.pwProblem(pw, target); if (prob) return c.json(400, { error: prob });
    Object.assign(target, A.hashPw(pw), { mustChange: true }); A.dropSessions(target.id); save();
    log('user_reset_password', Object.assign({ target }, c.lc));
    c.json(200, { password: pw });
  });
  r.add('DELETE', '/api/admin/users/:id', A_, c => {
    const target = U.findById(c.params.id); if (!target) return c.json(404, { error: 'Gebruiker niet gevonden.' });
    if (target.id === c.me.id) return c.json(400, { error: 'Je kunt jezelf niet verwijderen.' });
    if (target.role === 'admin' && !target.disabled && U.activeAdmins().length <= 1) return c.json(400, { error: 'Er moet minimaal één actief docentaccount overblijven.' });
    A.dropSessions(target.id); delete db.data[target.id]; F.purgeUser(target.id);
    db.users = db.users.filter(u => u.id !== target.id); save();
    log('user_delete', Object.assign({ detail: target.name + ' (' + target.username + ')', target }, c.lc));
    c.json(200, { ok: true });
  });

  /* ----- klassen ----- */
  const classView = (cl, ls) => ({ id: cl.id, name: cl.name, createdAt: cl.createdAt, members: db.users.filter(u => u.classId === cl.id).map(u => userRow(u, ls)) });
  const cleanName = n => str(n, 60);
  r.add('GET', '/api/admin/classes', A_, c => { const ls = logStats(); c.json(200, { classes: db.classes.map(cl => classView(cl, ls)) }); });
  r.add('POST', '/api/admin/classes', A_, c => {
    const name = cleanName(c.body.name);
    if (!name) return c.json(400, { error: 'Geef de klas een naam.' });
    if (db.classes.some(x => x.name.toLowerCase() === name.toLowerCase())) return c.json(400, { error: 'Er bestaat al een klas met deze naam.' });
    const cl = { id: require('crypto').randomUUID(), name, createdAt: new Date().toISOString(), createdBy: c.me.id };
    db.classes.push(cl); save(); log('class_create', Object.assign({ detail: 'Klas: ' + name }, c.lc));
    c.json(200, { class: cl });
  });
  r.add('PATCH', '/api/admin/classes/:id', A_, c => {
    const cl = U.classById(c.params.id); if (!cl) return c.json(404, { error: 'Klas niet gevonden.' });
    const name = cleanName(c.body.name);
    if (!name) return c.json(400, { error: 'Geef de klas een naam.' });
    if (db.classes.some(x => x.id !== cl.id && x.name.toLowerCase() === name.toLowerCase())) return c.json(400, { error: 'Er bestaat al een klas met deze naam.' });
    log('class_update', Object.assign({ detail: cl.name + ' → ' + name }, c.lc)); cl.name = name; save();
    c.json(200, { ok: true });
  });
  r.add('DELETE', '/api/admin/classes/:id', A_, c => {
    const cl = U.classById(c.params.id); if (!cl) return c.json(404, { error: 'Klas niet gevonden.' });
    const n = db.users.filter(u => u.classId === cl.id).length;
    db.users.forEach(u => { if (u.classId === cl.id) u.classId = null; });
    db.classes = db.classes.filter(x => x.id !== cl.id); save();
    log('class_delete', Object.assign({ detail: 'Klas ' + cl.name + ' verwijderd (' + n + ' leerlingen zonder klas)' }, c.lc));
    c.json(200, { ok: true });
  });
  r.add('POST', '/api/admin/classes/:id/members', A_, c => {
    const cl = U.classById(c.params.id); if (!cl) return c.json(404, { error: 'Klas niet gevonden.' });
    const ids = Array.isArray(c.body.userIds) ? c.body.userIds.slice(0, 500) : [];
    const users = ids.map(U.findById).filter(u => u && u.role === 'user' && u.classId !== cl.id);
    users.forEach(u => { u.classId = cl.id; });
    if (users.length) { save(); log('class_assign', Object.assign({ detail: users.length + ' leerling(en) in klas ' + cl.name + ': ' + users.map(u => u.name).join(', ') }, c.lc)); }
    c.json(200, { added: users.length });
  });
  r.add('DELETE', '/api/admin/classes/:id/members/:uid', A_, c => {
    const cl = U.classById(c.params.id), u = U.findById(c.params.uid);
    if (!cl || !u || u.classId !== cl.id) return c.json(404, { error: 'Niet gevonden.' });
    u.classId = null; save(); log('class_remove', Object.assign({ detail: 'Uit klas ' + cl.name, target: u }, c.lc));
    c.json(200, { ok: true });
  });

  /* ----- logboek ----- */
  r.add('GET', '/api/admin/logs', A_, c => {
    const all = filterLogs(c.query), limit = Math.min(500, +c.query.limit || 100), off = Math.max(0, +c.query.offset || 0);
    c.json(200, { total: all.length, entries: all.slice(off, off + limit) });
  });
  r.add('GET', '/api/admin/logs.csv', A_, c => {
    const all = filterLogs(c.query);
    log('logs_export', Object.assign({ detail: all.length + ' regels' }, c.lc));
    const rows = all.map(e => [e.ts, e.user, e.target, e.action, e.detail, e.ip].map(csvCell).join(';'));
    const csv = '\ufeff' + ['Tijd', 'Gebruiker', 'Betreft', 'Actie', 'Details', 'IP'].map(csvCell).join(';') + '\n' + rows.join('\n');
    send(c.res, 200, csv, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="logboek.csv"', 'Cache-Control': 'no-store' });
  });
};
