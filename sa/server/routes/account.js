'use strict';
/* Eigen gegevens: akkoord met de voorwaarden, gegevens downloaden en account verwijderen (AVG). */
const { db, save, chat, saveChat, logs, log } = require('../store');
const { send } = require('../http');
const A = require('../auth');
const U = require('../users');
const F = require('../files');
const P = require('../profiles');
const S = require('../settings');

const nameOf = id => (U.findById(id) || { name: '(verwijderd)' }).name;
module.exports = r => {
  r.add('POST', '/api/terms/accept', c => {
    c.me.termsAccepted = { v: S.settings().termsVersion, ts: new Date().toISOString() }; save();
    log('terms_accept', Object.assign({ detail: 'Versie ' + c.me.termsAccepted.v }, c.lc));
    c.json(200, { ok: true });
  });

  r.add('GET', '/api/me/export', c => {
    const me = c.me, ud = db.data[me.id] || {}, cv = db.cv[me.id];
    const convs = chat.messages.filter(m => (m.conv === 'teachers' && m.from === me.id) || (m.conv.startsWith('dm:') && m.conv.slice(3).split(':').includes(me.id)));
    const out = {
      gemaakt_op: new Date().toISOString(),
      account: { gebruikersnaam: me.username, naam: me.name, rol: me.role === 'admin' ? 'docent' : 'leerling', klas: U.pub(me).className, aangemaakt: me.createdAt, laatste_login: me.lastLogin, voorwaarden_geaccepteerd: me.termsAccepted || null },
      profiel: P.getProfile(me.id),
      dashboard: { sollicitaties: ud.apps || [], doel: ud.goal ?? null, spel: ud.game ?? null, opleiding: ud.cfg ?? null },
      cv: cv ? { bestandsnaam: cv.name, geupload: cv.ts, gedeeld_met: (cv.shares || []).map(nameOf) } : null,
      geblokkeerd: ((db.blocks || {})[me.id] || []).map(nameOf),
      berichten: convs.map(m => ({ tijd: m.ts, gesprek: m.conv === 'teachers' ? 'docentenchat' : nameOf(m.conv.slice(3).split(':').find(x => x !== me.id)), van: m.from === me.id ? 'jij' : nameOf(m.from), tekst: m.del ? '(verwijderd)' : m.text, foto: !!m.file })),
      logboek: logs.filter(e => e.uid === me.id || e.tid === me.id).map(e => ({ tijd: e.ts, actie: e.action, details: e.detail, ip: e.ip }))
    };
    log('data_export', Object.assign({ detail: 'Eigen gegevens gedownload' }, c.lc));
    send(c.res, 200, JSON.stringify(out, null, 2), { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="mijn-gegevens.json"', 'Cache-Control': 'no-store' });
  });

  r.add('POST', '/api/me/delete', c => {
    const me = c.me, b = c.body;
    if (typeof b.password !== 'string' || !A.checkPw(me, b.password)) return c.json(403, { error: 'Je wachtwoord klopt niet.' });
    if (b.confirm !== 'VERWIJDER') return c.json(400, { error: 'Typ VERWIJDER om te bevestigen.' });
    if (me.role === 'admin' && !me.disabled && U.activeAdmins().length <= 1) return c.json(400, { error: 'Je bent de enige actieve docent. Maak eerst een andere docent aan.' });
    chat.messages.forEach(m => { if (m.from === me.id && !m.del) { if (m.file) F.delFile(m.file); m.del = true; m.text = ''; delete m.file; } });
    saveChat();
    Object.keys(db.blocks || {}).forEach(k => { db.blocks[k] = db.blocks[k].filter(x => x !== me.id); });
    delete (db.blocks || {})[me.id];
    A.dropSessions(me.id); delete db.data[me.id]; F.purgeUser(me.id);
    db.users = db.users.filter(u => u.id !== me.id); save();
    log('user_delete', { user: me.username, detail: 'Account zelf verwijderd (' + me.name + ')', ip: c.ip });
    c.json(200, { ok: true }, { 'Set-Cookie': 'sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
  });
};
