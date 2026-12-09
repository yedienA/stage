'use strict';
const { db } = require('./store');
const { str } = require('./http');

const INTERESTS = ['Gamen', 'Fiction', 'Normaal', 'Sports', 'IT'];
const AVATARS = ['🦸', '🦹', '🕷️', '🛡️', '⚡', '🐺', '🦊', '🐼', '🤖', '👾', '🎮', '🚀', '🦅', '🐉', '🧠', '💻'];
const COLORS = ['#ec1d24', '#f5c518', '#2f6fed', '#4cb944', '#6a3fd0', '#e87d1e', '#14a3a3', '#8a8f9e'];
const defaults = () => ({ interests: [], onboarded: false, avatar: { emoji: AVATARS[0], color: COLORS[0] }, note: '', links: [], photos: [], avatarPhoto: null, visibility: 'private' });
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
module.exports = { INTERESTS, AVATARS, COLORS, defaults, getProfile, avatarOf, cleanLinks, canView };
