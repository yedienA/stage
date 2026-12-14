'use strict';
/* Thema's, school- en privacy-instellingen (openbaar lezen, alleen docenten wijzigen). */
const { db, save, log } = require('../store');
const { send, str } = require('../http');
const S = require('../settings');
const { cfg } = require('../game');

const A_ = { auth: 'admin' };
module.exports = r => {
  r.add('GET', '/api/settings', { auth: 'none' }, c => {
    const s = S.settings();
    c.json(200, { themes: S.getThemes().filter(t => t.enabled), defaultSkin: S.skinAllowed(s.defaultSkin) ? s.defaultSkin : 'default', levels: cfg.levels.length });
  });
  r.add('GET', '/api/theme.css', { auth: 'none' }, c => send(c.res, 200, S.themeCss(), { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'no-cache' }));
  r.add('GET', '/api/legal', { auth: 'none' }, c => { const s = S.settings(); c.json(200, { legal: s.legal, termsVersion: s.termsVersion }); });

  r.add('GET', '/api/admin/settings', A_, c => {
    const s = S.settings();
    c.json(200, { themes: S.getThemes(), defaultSkin: s.defaultSkin, legal: s.legal, termsVersion: s.termsVersion, levels: cfg.levels.length });
  });
  r.add('PUT', '/api/admin/themes/:id', A_, c => {
    const err = S.setTheme(c.params.id, c.body); if (err) return c.json(400, { error: err });
    const t = S.getThemes().find(x => x.id === c.params.id);
    if (!t.enabled && S.settings().defaultSkin === t.id) S.settings().defaultSkin = 'default';
    save(); log('theme_update', Object.assign({ detail: t.name + (t.enabled ? '' : ' (uitgeschakeld)') + ', vanaf level ' + t.min }, c.lc));
    c.json(200, { themes: S.getThemes() });
  });
  r.add('DELETE', '/api/admin/themes/:id', A_, c => {
    const s = S.settings(); if (!s.themes[c.params.id]) return c.json(200, { themes: S.getThemes() });
    delete s.themes[c.params.id]; save(); log('theme_update', Object.assign({ detail: 'Thema ' + c.params.id + ' teruggezet naar standaard' }, c.lc));
    c.json(200, { themes: S.getThemes() });
  });
  r.add('PUT', '/api/admin/settings', A_, c => {
    const s = S.settings(), b = c.body, changed = [];
    if (b.defaultSkin !== undefined) {
      if (!S.skinAllowed(b.defaultSkin)) return c.json(400, { error: 'Dit thema kan niet het standaardthema zijn.' });
      if (s.defaultSkin !== b.defaultSkin) { s.defaultSkin = b.defaultSkin; changed.push('standaardthema'); }
    }
    if (b.legal && typeof b.legal === 'object') {
      const l = b.legal, n = Object.assign({}, s.legal);
      n.school = str(l.school, 120); n.contact = str(l.contact, 160);
      for (const k of ['retentionLogsDays', 'retentionChatDays']) {
        const v = Math.round(+l[k]); if (!(v >= 7 && v <= 3650)) return c.json(400, { error: 'Een bewaartermijn moet tussen 7 en 3650 dagen liggen.' });
        n[k] = v;
      }
      if (JSON.stringify(n) !== JSON.stringify(s.legal)) { s.legal = n; changed.push('school- en privacygegevens'); }
    }
    if (b.renewTerms) { s.termsVersion++; changed.push('opnieuw akkoord gevraagd'); }
    save(); if (changed.length) log('settings_update', Object.assign({ detail: changed.join(', ') }, c.lc));
    c.json(200, { ok: true, termsVersion: s.termsVersion });
  });
};
