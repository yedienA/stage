'use strict';
/* Het dashboard van de leerling: sollicitaties, spelvoortgang, instellingen. */
const crypto = require('crypto');
const { db, save, log } = require('../store');
const { str } = require('../http');

const STATUSES = { solicited: 'Gesolliciteerd', interview: 'Interview', offer: 'Aanbod', rejected: 'Afgewezen' };
const CHK_KEYS = ['cv', 'brief', 'port', 'mail'];
const CHK_LABELS = { cv: 'CV', brief: 'Brief', port: 'Portfolio', mail: 'Opvolgmail' };
const FIELD_LABELS = { company: 'bedrijf', position: 'functie', location: 'locatie', date: 'datum', priority: 'prioriteit', contact: 'contact', followup: 'opvolgdatum', interviewAt: 'gesprek', link: 'link', notes: 'notities' };
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function cleanApp(a) {
  if (!a || typeof a !== 'object') return null;
  const company = str(a.company, 120), position = str(a.position, 120);
  if (!company || !position) return null;
  const o = {
    id: str(a.id, 40) || crypto.randomUUID().slice(0, 12), company, position,
    location: str(a.location, 80), date: DATE_RE.test(a.date) ? a.date : new Date().toISOString().slice(0, 10),
    status: STATUSES[a.status] ? a.status : 'solicited', priority: [1, 2, 3].includes(+a.priority) ? +a.priority : 1,
    contact: str(a.contact, 120), followup: DATE_RE.test(a.followup) ? a.followup : '',
    interviewAt: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(a.interviewAt) ? str(a.interviewAt, 20) : '',
    link: str(a.link, 300), notes: str(a.notes, 3000)
  };
  if (a.chk && typeof a.chk === 'object') { o.chk = {}; CHK_KEYS.forEach(k => { if (k in a.chk) o.chk[k] = !!a.chk[k]; }); }
  ['p1', 'p2', 'p3'].forEach(k => { if (a[k]) o[k] = 1; });
  if (a.cx && typeof a.cx === 'object') { o.cx = {}; [...CHK_KEYS, 'all'].forEach(k => { if (a.cx[k]) o.cx[k] = 1; }); }
  return o;
}
function cleanGame(g) {
  if (!g || typeof g !== 'object' || !Number.isFinite(+g.xp)) return null;
  const o = { xp: Math.max(0, Math.min(1e7, Math.round(+g.xp))), ach: {}, skin: str(g.skin, 20) || 'default' };
  if (g.ach && typeof g.ach === 'object') Object.keys(g.ach).slice(0, 60).forEach(k => { if (g.ach[k]) o.ach[str(k, 10)] = 1; });
  const ev = g.ev && typeof g.ev === 'object' ? g.ev : {};
  o.ev = { d: str(ev.d, 10), apply: Math.max(0, +ev.apply | 0), status: Math.max(0, +ev.status | 0), q: {} };
  if (ev.q && typeof ev.q === 'object') Object.keys(ev.q).slice(0, 20).forEach(k => { if (ev.q[k]) o.ev.q[str(k, 20)] = 1; });
  if (g.wkDone) o.wkDone = str(g.wkDone, 10);
  if (g.v) o.v = +g.v === 2 ? 2 : 1;
  if (g.chosen) o.chosen = 1;
  return o;
}
function cleanCfg(c) {
  if (!c || typeof c !== 'object') return null;
  const name = str(c.name, 60), crebo = str(c.crebo, 6), term = str(c.term, 40);
  return name && /^\d{4,6}$/.test(crebo) ? { name, crebo, term: term || name } : null;
}
function diffApps(oldApps, newApps, lc) {
  const L = (a, d) => log(a, Object.assign({ detail: d }, lc));
  const om = new Map(oldApps.map(a => [a.id, a])), nm = new Map(newApps.map(a => [a.id, a]));
  const added = newApps.filter(a => !om.has(a.id)), removed = oldApps.filter(a => !nm.has(a.id));
  if (added.length > 5) L('app_import', added.length + ' sollicitaties toegevoegd');
  else added.forEach(a => L('app_add', a.company + ' – ' + a.position + (a.location ? ' (' + a.location + ')' : '')));
  removed.forEach(a => L('app_delete', a.company + ' – ' + a.position));
  newApps.forEach(a => {
    const o = om.get(a.id); if (!o) return;
    if (o.status !== a.status) L('app_status', a.company + ': ' + STATUSES[o.status] + ' → ' + STATUSES[a.status]);
    const ch = Object.keys(FIELD_LABELS).filter(k => String(o[k] ?? '') !== String(a[k] ?? ''));
    if (ch.length) L('app_edit', a.company + ': ' + ch.map(k => FIELD_LABELS[k]).join(', '));
    const oc = o.chk || {}, nc = a.chk || {}, cc = CHK_KEYS.filter(k => !!oc[k] !== !!nc[k]);
    if (cc.length) L('app_checklist', a.company + ': ' + cc.map(k => CHK_LABELS[k] + (nc[k] ? ' ✔' : ' ✘')).join(', '));
  });
}

module.exports = r => {
  r.add('GET', '/api/data', c => {
    const ud = db.data[c.me.id] || {};
    c.json(200, { fresh: !ud.savedAt, data: { apps: ud.apps || [], goal: ud.goal ?? null, game: ud.game ?? null, cfg: ud.cfg ?? null } });
  });
  r.add('PUT', '/api/data', c => {
    const d = c.body.data || {};
    if (!Array.isArray(d.apps) || d.apps.length > 2000) return c.json(400, { error: 'Ongeldige gegevens.' });
    const apps = d.apps.map(cleanApp).filter(Boolean);
    const ud = db.data[c.me.id] || (db.data[c.me.id] = {});
    diffApps(ud.apps || [], apps, c.lc);
    const cfg = cleanCfg(d.cfg);
    if (cfg && JSON.stringify(cfg) !== JSON.stringify(ud.cfg || null) && ud.savedAt)
      log('settings_change', Object.assign({ detail: 'Opleiding: ' + cfg.name + ' (' + cfg.crebo + ')' }, c.lc));
    ud.apps = apps; ud.game = cleanGame(d.game); ud.cfg = cfg;
    ud.goal = Number.isInteger(+d.goal) && +d.goal >= 1 && +d.goal <= 200 ? +d.goal : null;
    ud.savedAt = new Date().toISOString(); save();
    c.json(200, { ok: true, savedAt: ud.savedAt });
  });
  r.add('POST', '/api/log', c => {
    const ok = { export_csv: 'CSV-export gemaakt', export_json: 'Back-up gemaakt' };
    if (!ok[c.body.action]) return c.json(400, { error: 'Onbekende actie.' });
    log(c.body.action, Object.assign({ detail: ok[c.body.action] }, c.lc));
    c.json(200, { ok: true });
  });
};
