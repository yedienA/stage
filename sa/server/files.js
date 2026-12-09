'use strict';
/* Bestanden (foto's en cv's) staan in data/uploads. Toegang loopt altijd via de API. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { db, save, chat } = require('./store');
const { UPLOAD_DIR } = require('./config');
const { canView } = require('./profiles');

const TYPES = {
  jpg: { mime: 'image/jpeg', kind: 'image' }, png: { mime: 'image/png', kind: 'image' },
  webp: { mime: 'image/webp', kind: 'image' }, gif: { mime: 'image/gif', kind: 'image' }, pdf: { mime: 'application/pdf', kind: 'pdf' }
};
function sniff(b) {
  const s = (a, z) => b.slice(a, z).toString('latin1');
  if (b.length > 12) {
    if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return 'jpg';
    if (b[0] === 0x89 && s(1, 4) === 'PNG') return 'png';
    if (s(0, 4) === 'RIFF' && s(8, 12) === 'WEBP') return 'webp';
    if (s(0, 4) === 'GIF8') return 'gif';
    if (s(0, 5) === '%PDF-') return 'pdf';
  }
  return null;
}
const fileFull = f => path.join(UPLOAD_DIR, f.id + '.' + f.ext);
function usage(uid) { const fs_ = Object.values(db.files).filter(f => f.owner === uid); return { n: fs_.length, bytes: fs_.reduce((a, f) => a + f.size, 0) }; }
function addFile(owner, kind, ext, buf, name) {
  const id = crypto.randomBytes(12).toString('hex');
  const f = { id, owner, kind, ext, mime: TYPES[ext].mime, size: buf.length, name: String(name || '').replace(/[^\w .()\-À-ÿ]/g, '_').slice(0, 80) || 'bestand', ts: new Date().toISOString(), conv: null };
  fs.writeFileSync(fileFull(f), buf);
  db.files[id] = f; save(); return f;
}
function delFile(id) {
  const f = db.files[id]; if (!f) return;
  try { fs.unlinkSync(fileFull(f)); } catch (e) { /* bestond al niet meer */ }
  delete db.files[id]; save();
}
/* Mag deze gebruiker dit bestand openen? Docenten zien dus NIET zomaar alles: chats en cv's zijn alleen voor wie ze ontvangt. */
function canOpen(me, f) {
  if (f.owner === me.id) return true;
  if (f.kind === 'profile') return canView(me, f.owner);
  if (f.kind === 'chat') {
    if (!f.conv) return false;
    if (f.conv === 'teachers') return me.role === 'admin';
    return f.conv.startsWith('dm:') && f.conv.slice(3).split(':').includes(me.id);
  }
  if (f.kind === 'cv') { const c = db.cv[f.owner]; return !!c && c.fileId === f.id && (c.shares || []).includes(me.id); }
  return false;
}
/* Alles van een gebruiker opruimen (bij verwijderen van het account). */
function purgeUser(uid) {
  Object.values(db.files).filter(f => f.owner === uid).forEach(f => delFile(f.id));
  delete db.profiles[uid]; delete db.cv[uid]; delete chat.reads[uid];
  Object.values(db.cv).forEach(c => { c.shares = (c.shares || []).filter(x => x !== uid); });
  save();
}
/* Foto's die geüpload zijn maar nooit verstuurd, na een uur opruimen. */
function cleanupOrphans() {
  const lim = Date.now() - 3600e3;
  Object.values(db.files).filter(f => f.kind === 'chat' && !f.conv && new Date(f.ts).getTime() < lim).forEach(f => delFile(f.id));
}
module.exports = { cleanupOrphans, TYPES, sniff, addFile, delFile, canOpen, usage, purgeUser, fileFull };
