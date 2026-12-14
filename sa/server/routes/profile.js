'use strict';
/* Profielen: eigen profiel, interesses, zichtbaarheid en de ledenlijst. */
const { db, save, log } = require('../store');
const { str } = require('../http');
const U = require('../users');
const P = require('../profiles');
const G = require('../game');

const view = (u, p, viewer) => ({
  id: u.id, name: u.name, role: u.role, className: U.pub(u).className, avatar: P.avatarOf(u.id, viewer),
  interests: p.interests, note: p.note, links: p.links, photos: p.photos, visibility: p.visibility,
  level: G.userLevel(u.id), levelName: G.levelName(G.userLevel(u.id)), frame: G.userLevel(u.id) >= G.cfg.frameLevel
});

module.exports = r => {
  r.add('GET', '/api/profile', c => {
    const p = P.getProfile(c.me.id);
    c.json(200, { profile: view(c.me, p, c.me), onboarded: p.onboarded, options: { interests: P.INTERESTS, avatars: G.cfg.avatars, colors: G.cfg.avatarColors, level: G.userLevel(c.me.id) } });
  });

  r.add('PUT', '/api/profile', c => {
    const b = c.body, old = P.getProfile(c.me.id), p = Object.assign({}, old), changed = [];
    if (b.interests !== undefined) {
      const list = Array.isArray(b.interests) ? [...new Set(b.interests.filter(i => P.INTERESTS.includes(i)))] : [];
      if (JSON.stringify(list) !== JSON.stringify(old.interests)) changed.push('interesses'); p.interests = list;
    }
    const lvl = G.userLevel(c.me.id);
    if (b.avatar && P.AVATARS.includes(b.avatar.emoji) && P.COLORS.includes(b.avatar.color)) {
      const changedAv = b.avatar.emoji !== old.avatar.emoji || b.avatar.color !== old.avatar.color;
      if (changedAv && (P.avatarMin(b.avatar.emoji) > lvl || P.colorMin(b.avatar.color) > lvl)) return c.json(403, { error: 'Deze avatar of kleur speel je vrij op een hoger level.' });
      if (b.avatar.emoji !== old.avatar.emoji || b.avatar.color !== old.avatar.color) changed.push('avatar'); p.avatar = { emoji: b.avatar.emoji, color: b.avatar.color };
    }
    if (b.note !== undefined) { p.note = str(b.note, 500); if (p.note !== old.note) changed.push('notitie'); }
    if (b.links !== undefined) { p.links = P.cleanLinks(b.links); if (JSON.stringify(p.links) !== JSON.stringify(old.links)) changed.push('links'); }
    if (b.visibility !== undefined && ['private', 'public'].includes(b.visibility) && b.visibility !== old.visibility) {
      p.visibility = b.visibility;
      log('profile_visibility', Object.assign({ detail: 'Profiel is nu ' + (p.visibility === 'public' ? 'openbaar' : 'privé') }, c.lc));
    }
    if (b.onboarded) p.onboarded = true;
    db.profiles[c.me.id] = p; save();
    if (changed.length) log('profile_update', Object.assign({ detail: 'Gewijzigd: ' + changed.join(', ') }, c.lc));
    c.json(200, { profile: view(c.me, p, c.me) });
  });

  /* Lijst met iedereen; alleen wat je mag zien wordt meegestuurd. */
  r.add('GET', '/api/profiles', c => {
    const q = String(c.query.q || '').toLowerCase(), interest = c.query.interest || '';
    const list = db.users.filter(u => !u.disabled && u.id !== c.me.id).map(u => {
      const p = P.getProfile(u.id), can = P.canView(c.me, u.id), base = { id: u.id, name: u.name, role: u.role, className: U.pub(u).className, avatar: P.avatarOf(u.id, c.me), canView: can };
      return can ? Object.assign(base, { interests: p.interests, note: p.note, visibility: p.visibility }) : base;
    }).filter(x => (!q || x.name.toLowerCase().includes(q) || (x.canView && (x.note || '').toLowerCase().includes(q))) && (!interest || (x.canView && x.interests.includes(interest))))
      .sort((a, b) => a.name.localeCompare(b.name));
    c.json(200, { profiles: list, interests: P.INTERESTS });
  });

  r.add('GET', '/api/profiles/:id', c => {
    const u = U.findById(c.params.id); if (!u || u.disabled) return c.json(404, { error: 'Profiel niet gevonden.' });
    if (!P.canView(c.me, u.id)) return c.json(403, { error: 'Dit profiel is privé.', name: u.name });
    const out = { profile: view(u, P.getProfile(u.id), c.me) };
    if (c.me.role === 'admin') {
      const ud = db.data[u.id] || {}, apps = ud.apps || [], p2 = U.pub(u);
      out.info = { username: u.username, classId: p2.classId, className: p2.className, disabled: !!u.disabled, lastLogin: u.lastLogin, lastSeen: u.lastSeen,
        apps: apps.length, interview: apps.filter(a => a.status === 'interview').length, offer: apps.filter(a => a.status === 'offer').length };
    }
    c.json(200, out);
  });

  /* Contactenlijst voor chat en cv delen: alleen naam, rol, klas en avatar. */
  r.add('GET', '/api/contacts', c => {
    const list = db.users.filter(u => !u.disabled && u.id !== c.me.id).map(u => ({ id: u.id, name: u.name, role: u.role, className: U.pub(u).className, avatar: P.avatarOf(u.id, c.me) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    c.json(200, { contacts: list });
  });
};
