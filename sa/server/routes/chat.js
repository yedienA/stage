'use strict';
/* Chat: docentenkanaal en privéberichten. Privéberichten zijn alleen zichtbaar voor de twee deelnemers. */
const { db, save, chat, saveChat, log } = require('../store');
const { str } = require('../http');
const U = require('../users');
const P = require('../profiles');
const F = require('../files');
const { MAX_CHAT } = require('../config');
const blocks = () => db.blocks || (db.blocks = {});
const iBlocked = (me, other) => (blocks()[me] || []).includes(other);
const blockedEither = (a, b) => iBlocked(a, b) || iBlocked(b, a);

const dmKey = (a, b) => 'dm:' + [a, b].sort().join(':');
const sent = new Map(); // eenvoudige rem tegen spam
function tooFast(uid) {
  const now = Date.now(), arr = (sent.get(uid) || []).filter(t => now - t < 60e3);
  if (arr.length >= 20) { sent.set(uid, arr); return true; }
  arr.push(now); sent.set(uid, arr); return false;
}
function resolve(me, conv) {
  if (conv === 'teachers') return me.role === 'admin' ? { key: 'teachers', type: 'teachers' } : null;
  const o = U.findById(conv); if (!o || o.id === me.id) return null;
  return { key: dmKey(me.id, o.id), type: 'dm', other: o };
}
const out = (m, me) => { const u = U.findById(m.from); return { id: m.id, from: m.from, fromName: u ? u.name : '(verwijderd)', ts: m.ts, text: m.del ? '' : m.text, file: m.del ? null : m.file || null, del: !!m.del, mine: m.from === me.id }; };
const lastRead = (uid, key) => (chat.reads[uid] || {})[key] || 0;
function markRead(uid, key) {
  const last = chat.messages.reduce((mx, m) => m.conv === key && m.id > mx ? m.id : mx, 0);
  (chat.reads[uid] || (chat.reads[uid] = {}))[key] = last; saveChat();
}

module.exports = r => {
  r.add('GET', '/api/chat/conversations', c => {
    const me = c.me, groups = {};
    for (const m of chat.messages) {
      const ok = m.conv === 'teachers' ? me.role === 'admin' : m.conv.startsWith('dm:') && m.conv.slice(3).split(':').includes(me.id);
      if (ok) (groups[m.conv] || (groups[m.conv] = [])).push(m);
    }
    const convs = []; let total = 0;
    const mk = (key, name, extra) => {
      const ms = groups[key] || [], last = ms[ms.length - 1], lr = lastRead(me.id, key);
      const unread = ms.filter(m => m.id > lr && m.from !== me.id && !m.del).length; total += unread;
      convs.push(Object.assign({ key, name, unread, last: last ? { text: last.del ? 'Bericht verwijderd' : (last.text || '📷 Foto'), ts: last.ts, mine: last.from === me.id } : null }, extra));
    };
    if (me.role === 'admin') mk('teachers', 'Docentenchat', { conv: 'teachers', type: 'teachers' });
    Object.keys(groups).filter(k => k.startsWith('dm:')).forEach(k => {
      const oid = k.slice(3).split(':').find(x => x !== me.id), o = U.findById(oid);
      mk(k, o ? o.name : '(verwijderd)', { conv: oid, type: 'dm', avatar: o ? P.avatarOf(o.id, me) : null, role: o ? o.role : null });
    });
    convs.sort((a, b) => ((b.last && b.last.ts) || '').localeCompare((a.last && a.last.ts) || ''));
    c.json(200, { conversations: convs, unread: total });
  });

  r.add('GET', '/api/chat/messages', c => {
    const t = resolve(c.me, String(c.query.conv || '')); if (!t) return c.json(404, { error: 'Gesprek niet gevonden.' });
    const after = +c.query.after || 0;
    let ms = chat.messages.filter(m => m.conv === t.key && m.id > after);
    if (!after) ms = ms.slice(-100);
    markRead(c.me.id, t.key);
    c.json(200, { blockedByMe: !!t.other && iBlocked(c.me.id, t.other.id), canSend: !t.other || !blockedEither(c.me.id, t.other.id), messages: ms.map(m => out(m, c.me)), other: t.other ? { id: t.other.id, name: t.other.name, role: t.other.role, avatar: P.avatarOf(t.other.id, c.me) } : null });
  });

  r.add('POST', '/api/chat/messages', c => {
    const t = resolve(c.me, String(c.body.conv || '')); if (!t) return c.json(404, { error: 'Gesprek niet gevonden.' });
    if (t.other && t.other.disabled) return c.json(400, { error: 'Deze gebruiker is niet meer actief.' });
    if (t.other && iBlocked(c.me.id, t.other.id)) return c.json(403, { error: 'Je hebt deze persoon geblokkeerd. Deblokkeer eerst om weer te kunnen chatten.' });
    if (t.other && iBlocked(t.other.id, c.me.id)) return c.json(403, { error: 'Je kunt deze persoon geen berichten sturen.' });
    const text = str(c.body.text, 2000), fid = c.body.file ? String(c.body.file) : null;
    if (!text && !fid) return c.json(400, { error: 'Typ een bericht of voeg een foto toe.' });
    if (tooFast(c.me.id)) return c.json(429, { error: 'Rustig aan: je stuurt te veel berichten tegelijk.' });
    if (fid) {
      const f = db.files[fid];
      if (!f || f.owner !== c.me.id || f.kind !== 'chat' || f.conv) return c.json(400, { error: 'Foto niet gevonden.' });
      f.conv = t.key;
    }
    const m = { id: ++chat.seq, conv: t.key, from: c.me.id, text, ts: new Date().toISOString() };
    if (fid) m.file = fid;
    chat.messages.push(m);
    if (chat.messages.length > MAX_CHAT) chat.messages.splice(0, chat.messages.length - MAX_CHAT).forEach(o => o.file && F.delFile(o.file));
    markRead(c.me.id, t.key); saveChat();
    c.json(200, { message: out(m, c.me) });
  });

  r.add('DELETE', '/api/chat/messages/:id', c => {
    const m = chat.messages.find(x => x.id === +c.params.id);
    if (!m || m.from !== c.me.id) return c.json(404, { error: 'Bericht niet gevonden.' });
    if (m.file) F.delFile(m.file);
    m.del = true; m.text = ''; delete m.file; saveChat();
    c.json(200, { ok: true });
  });

  /* Blokkeren: een geblokkeerde persoon kan je geen berichten meer sturen (jij hem ook niet, tot je deblokkeert). */
  r.add('GET', '/api/blocks', c => {
    c.json(200, { blocked: (blocks()[c.me.id] || []).map(U.findById).filter(Boolean).map(u => ({ id: u.id, name: u.name, role: u.role, avatar: P.avatarOf(u.id, c.me) })) });
  });
  r.add('POST', '/api/blocks', c => {
    const u = U.findById(String(c.body.userId || ''));
    if (!u || u.id === c.me.id) return c.json(400, { error: 'Je kunt deze persoon niet blokkeren.' });
    const l = blocks()[c.me.id] || (blocks()[c.me.id] = []);
    if (!l.includes(u.id)) { l.push(u.id); save(); log('user_block', Object.assign({ target: u }, c.lc)); }
    c.json(200, { ok: true });
  });
  r.add('DELETE', '/api/blocks/:id', c => {
    const l = blocks()[c.me.id] || [], u = U.findById(c.params.id);
    if (l.includes(c.params.id)) { blocks()[c.me.id] = l.filter(x => x !== c.params.id); save(); log('user_unblock', Object.assign({ target: u || { id: c.params.id, username: '(verwijderd)' } }, c.lc)); }
    c.json(200, { ok: true });
  });
};
