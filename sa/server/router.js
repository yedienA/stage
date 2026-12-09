'use strict';
/* Piepkleine router: add(methode, pad, opties, handler). Pad mag :parameters bevatten. */
const routes = [];
function add(method, pattern, opts, handler) {
  if (typeof opts === 'function') { handler = opts; opts = {}; }
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/\./g, '\\.').replace(/:([a-zA-Z]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, re, keys, opts, handler });
}
function match(method, p) {
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = r.re.exec(p); if (!m) continue;
    const params = {}; r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
    return { route: r, params };
  }
  return null;
}
module.exports = { add, match };
