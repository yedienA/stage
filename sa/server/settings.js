'use strict';
/* Instellingen die docenten kunnen aanpassen: thema's, standaardthema en school/privacy-gegevens. */
const { db, save } = require('./store');
const { cfg } = require('./game');

const HEX = /^#[0-9a-fA-F]{6}$/;
const DEFAULT_LEGAL = { school: '', contact: '', retentionLogsDays: 365, retentionChatDays: 365 };
function settings() {
  const s = db.settings || (db.settings = {});
  s.themes = s.themes || {}; s.defaultSkin = s.defaultSkin || 'default'; s.termsVersion = s.termsVersion || 1;
  s.legal = Object.assign({}, DEFAULT_LEGAL, s.legal || {});
  return s;
}
function getThemes() {
  const o = settings().themes;
  return cfg.skins.map(s => {
    const x = o[s.id] || {};
    const fixed = s.id === 'default' || s.id === 'normal';
    return { id: s.id, name: x.name || s.name, red: x.red || s.red, gold: x.gold || s.gold, min: fixed ? 1 : (x.min || s.min), enabled: fixed ? true : x.enabled !== false, custom: !!o[s.id] };
  });
}
function darken(hex, f = 0.72) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.round(v * f));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}
function themeCss() {
  return getThemes().map(t => {
    const sel = t.id === 'default' ? ':root,:root[data-skin="default"]' : `:root[data-skin="${t.id}"]`;
    return `${sel}{--red:${t.red};--red-d:${darken(t.red)};--gold:${t.gold}}`;
  }).join('\n');
}
function setTheme(id, b) {
  const base = cfg.skins.find(s => s.id === id); if (!base) return 'Onbekend thema.';
  const o = settings().themes, x = Object.assign({}, o[id] || {});
  if (b.name !== undefined) { const n = String(b.name).trim().slice(0, 20); if (!n) return 'Geef het thema een naam.'; x.name = n; }
  for (const k of ['red', 'gold']) if (b[k] !== undefined) { if (!HEX.test(b[k])) return 'Kies een geldige kleur.'; x[k] = b[k].toLowerCase(); }
  if (b.min !== undefined) { const m = Math.round(+b.min); if (!(m >= 1 && m <= cfg.levels.length)) return 'Level moet tussen 1 en ' + cfg.levels.length + ' liggen.'; x.min = m; }
  if (b.enabled !== undefined) x.enabled = !!b.enabled;
  o[id] = x; save(); return '';
}
function skinAllowed(id) { const t = getThemes().find(x => x.id === id); return !!t && t.enabled; }
module.exports = { settings, getThemes, themeCss, setTheme, skinAllowed, DEFAULT_LEGAL };
