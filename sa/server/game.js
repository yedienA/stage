'use strict';
/* Levels en beloningen. De instellingen staan in public/js/shared/gameconfig.json (dezelfde als in de browser). */
const cfg = require('../public/js/shared/gameconfig.json');
const { db } = require('./store');
const levelOf = xp => cfg.levels.reduce((l, x, i) => xp >= x[0] ? i + 1 : l, 1);
const xpOf = uid => (((db.data[uid] || {}).game) || {}).xp || 0;
const userLevel = uid => levelOf(xpOf(uid));
const levelName = lvl => cfg.levels[Math.min(lvl, cfg.levels.length) - 1][1];
module.exports = { cfg, levelOf, xpOf, userLevel, levelName };
