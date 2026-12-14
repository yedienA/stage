'use strict';
const { db } = require('./store');
const { str } = require('./http');

const INTERESTS = ['Gamen', 'Fiction', 'Normaal', 'Sports', 'IT'];
const { cfg } = require('./game');
const AVATARS = cfg.avatars.map(a => a.e);
const COLORS = cfg.avatarColors.map(a => a.c);
const avatarMin = e => (cfg.avatars.find(a => a.e === e) || { min: 99 }).min;
const colorMin = c => (cfg.avatarColors.find(a => a.c === c) || { min: 99 }).min;
const defaults = () => ({ interests: [], onboarded: false, avatar: { emoji: cfg.avatars[0].e, color: cfg.avatarColors[0].c }, note: '', links: [], photos: [], avatarPhoto: null, visibility: 'private' });
const getProfile = uid => Object.assign(defaults(), db.profiles[uid] || {});
/* Avatar zoals deze kijker hem mag zien: de profielfoto alleen als de kijker het profiel mag zien. */
function avatarOf(uid, viewer) {
  const p = getProfile(uid), a = { emoji: p.avatar.emoji, color: p.avatar.color, photo: null };
  if (p.avatarPhoto && viewer && canView(viewer, uid)) a.photo = p.avatarPhoto;
  return a;
}

function cleanLinks(arr) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  for (const l of arr.slice(0, 5)) {
    if (!l || typeof l !== 'object') continue;
    const url = str(l.url, 300); let ok = false;
    try { ok = ['http:', 'https:'].includes(new URL(url).protocol); } catch (e) { /* ongeldig */ }
    if (ok) out.push({ title: str(l.title, 40) || new URL(url).hostname, url });
  }
  return out;
}
/* Zichtbaarheid: eigenaar en docenten zien alles, anderen alleen openbare profielen. */
function canView(viewer, ownerId) {
  if (viewer.id === ownerId || viewer.role === 'admin') return true;
  const p = db.profiles[ownerId]; return !!p && p.visibility === 'public';
}
module.exports = { avatarMin, colorMin, INTERESTS, AVATARS, COLORS, defaults, getProfile, avatarOf, cleanLinks, canView };
