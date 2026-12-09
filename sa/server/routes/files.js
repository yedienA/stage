'use strict';
/* Uploads (chatfoto, profielfoto, cv) en het delen van je cv. */
const fs = require('fs');
const { db, save, log } = require('../store');
const { str } = require('../http');
const F = require('../files');
const U = require('../users');
const P = require('../profiles');

const LIMITS = { chat: 1.5e6, profile: 1.5e6, avatar: 1.5e6, cv: 3e6 };
const QUOTA = { n: 60, bytes: 30e6 };

module.exports = r => {
  r.add('POST', '/api/upload', { bodyLimit: 4.6e6 }, c => {
    const kind = c.body.kind, me = c.me;
    if (!LIMITS[kind]) return c.json(400, { error: 'Onbekend soort bestand.' });
    if (typeof c.body.data !== 'string') return c.json(400, { error: 'Geen bestand ontvangen.' });
    const buf = Buffer.from(c.body.data, 'base64');
    if (!buf.length) return c.json(400, { error: 'Leeg bestand.' });
    if (buf.length > LIMITS[kind]) return c.json(413, { error: 'Het bestand is te groot (max ' + (LIMITS[kind] / 1e6).toFixed(1).replace('.0', '') + ' MB).' });
    const ext = F.sniff(buf), isCv = kind === 'cv';
    if (!ext || (isCv ? ext !== 'pdf' : F.TYPES[ext].kind !== 'image')) return c.json(400, { error: isCv ? 'Alleen PDF-bestanden zijn toegestaan.' : 'Alleen afbeeldingen (jpg, png, webp, gif) zijn toegestaan.' });
    const use = F.usage(me.id);
    if (use.n >= QUOTA.n || use.bytes + buf.length > QUOTA.bytes) return c.json(400, { error: 'Je hebt je opslagruimte vol. Verwijder eerst een bestand.' });
    const p = P.getProfile(me.id);
    if (kind === 'profile' && p.photos.length >= 6) return c.json(400, { error: 'Je kunt maximaal 6 foto’s op je profiel zetten.' });
    const f = F.addFile(me.id, kind === 'avatar' ? 'profile' : kind, ext, buf, c.body.name);
    if (kind === 'avatar') {
      if (p.avatarPhoto) F.delFile(p.avatarPhoto);
      db.files[f.id].avatar = true; db.profiles[me.id] = Object.assign(p, { avatarPhoto: f.id }); save();
      log('profile_update', Object.assign({ detail: 'Gewijzigd: profielfoto' }, c.lc));
    }
    if (kind === 'profile') { db.profiles[me.id] = Object.assign(p, { photos: [...p.photos, f.id] }); save(); }
    if (isCv) {
      const old = db.cv[me.id]; if (old) F.delFile(old.fileId);
      db.cv[me.id] = { fileId: f.id, name: f.name, ts: f.ts, shares: old ? old.shares : [] }; save();
      log('cv_upload', Object.assign({ detail: f.name }, c.lc));
    }
    c.json(200, { id: f.id });
  });

  r.add('GET', '/api/files/:id', c => {
    const f = db.files[c.params.id];
    if (!f || !F.canOpen(c.me, f)) return c.json(404, { error: 'Bestand niet gevonden.' });
    fs.readFile(F.fileFull(f), (err, buf) => {
      if (err) return c.json(404, { error: 'Bestand niet gevonden.' });
      const h = { 'Content-Type': f.mime, 'Cache-Control': 'private, max-age=300', 'Content-Security-Policy': 'sandbox', 'X-Content-Type-Options': 'nosniff' };
      if (f.ext === 'pdf') h['Content-Disposition'] = "attachment; filename*=UTF-8''" + encodeURIComponent(f.name.replace(/\.pdf$/i, '') + '.pdf');
      require('../http').send(c.res, 200, buf, h);
    });
  });

  r.add('DELETE', '/api/files/:id', c => {
    const f = db.files[c.params.id];
    if (!f || f.owner !== c.me.id || f.kind === 'chat') return c.json(404, { error: 'Bestand niet gevonden.' });
    if (f.kind === 'profile') {
      const p = P.getProfile(c.me.id);
      db.profiles[c.me.id] = Object.assign(p, p.avatarPhoto === f.id ? { avatarPhoto: null } : { photos: p.photos.filter(x => x !== f.id) });
    }
    if (f.kind === 'cv') { delete db.cv[c.me.id]; log('cv_delete', c.lc); }
    F.delFile(f.id); save(); c.json(200, { ok: true });
  });

  /* cv delen met mensen die jij kiest */
  r.add('GET', '/api/cv', c => {
    const cv = db.cv[c.me.id];
    c.json(200, { cv: cv ? { id: cv.fileId, name: cv.name, ts: cv.ts, shares: cv.shares || [] } : null });
  });
  r.add('PUT', '/api/cv/shares', c => {
    const cv = db.cv[c.me.id]; if (!cv) return c.json(400, { error: 'Upload eerst een cv.' });
    const ids = [...new Set(Array.isArray(c.body.userIds) ? c.body.userIds : [])].filter(id => { const u = U.findById(id); return u && !u.disabled && u.id !== c.me.id; }).slice(0, 300);
    const before = new Set(cv.shares || []);
    cv.shares = ids; save();
    const names = a => a.map(id => (U.findById(id) || {}).name).filter(Boolean).join(', ');
    const added = ids.filter(i => !before.has(i)), removed = [...before].filter(i => !ids.includes(i));
    if (added.length) log('cv_share', Object.assign({ detail: 'Gedeeld met: ' + names(added) }, c.lc));
    if (removed.length) log('cv_unshare', Object.assign({ detail: 'Niet meer gedeeld met: ' + names(removed) }, c.lc));
    c.json(200, { shares: cv.shares });
  });
  r.add('GET', '/api/cv/shared', c => {
    const list = Object.entries(db.cv).filter(([uid, cv]) => (cv.shares || []).includes(c.me.id) && U.findById(uid))
      .map(([uid, cv]) => { const u = U.findById(uid); return { owner: { id: uid, name: u.name, className: U.pub(u).className, avatar: P.avatarOf(uid, c.me) }, fileId: cv.fileId, name: cv.name, ts: cv.ts }; })
      .sort((a, b) => a.owner.name.localeCompare(b.owner.name));
    c.json(200, { cvs: list });
  });
};
