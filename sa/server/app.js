'use strict';
/* Stage Assemble – server (geen externe packages nodig, alleen Node 18+) */
const http = require('http');
const { PORT, HOST } = require('./config');
const H = require('./http');
const router = require('./router');
const { getSession } = require('./auth');
const { ensureFirstAdmin } = require('./users');

['auth', 'data', 'admin', 'settings', 'account', 'profile', 'chat', 'files'].forEach(m => require('./routes/' + m)(router));
ensureFirstAdmin();
require('./files').cleanupOrphans();
setInterval(() => require('./files').cleanupOrphans(), 3600e3).unref();

/* Bewaartermijnen (AVG): oude logregels en chatberichten worden automatisch verwijderd. */
function retention() {
  const { settings } = require('./settings'), { pruneLogs, chat, saveChat } = require('./store'), F = require('./files'), l = settings().legal;
  pruneLogs(l.retentionLogsDays);
  const lim = new Date(Date.now() - l.retentionChatDays * 864e5).toISOString(), old = chat.messages.filter(m => m.ts < lim);
  if (old.length) { old.forEach(m => m.file && F.delFile(m.file)); chat.messages = chat.messages.filter(m => m.ts >= lim); saveChat(); }
}
retention(); setInterval(retention, 24 * 3600e3).unref();

async function handleApi(req, res, url) {
  const found = router.match(req.method === 'HEAD' ? 'GET' : req.method, url.pathname);
  if (!found) { if (req.method !== 'GET' && req.method !== 'HEAD') await H.readBody(req).catch(() => {}); return H.json(res, 404, { error: 'Niet gevonden.' }); }
  const { route, params } = found, o = route.opts, mode = o.auth || 'user';
  const body = req.method === 'GET' || req.method === 'HEAD' ? {} : await H.readBody(req, o.bodyLimit || 2e6);
  const c = { req, res, url, params, body, query: Object.fromEntries(url.searchParams), ip: H.ipOf(req), json: (code, obj, headers) => H.json(res, code, obj, headers) };
  if (mode !== 'none') {
    const sess = getSession(req);
    if (!sess) return H.json(res, 401, { error: 'Je bent niet ingelogd.' });
    c.sess = sess; c.me = sess.user; c.lc = { uid: c.me.id, user: c.me.username, ip: c.ip };
    if (c.me.mustChange && !o.allowMustChange) return H.json(res, 403, { error: 'Kies eerst een nieuw wachtwoord.', mustChange: true });
    if (mode === 'admin' && c.me.role !== 'admin') return H.json(res, 403, { error: 'Alleen docenten hebben hier toegang toe.' });
  }
  await route.handler(c);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return H.send(res, 405, 'Niet toegestaan');
    H.serveStatic(req, res, url.pathname);
  } catch (e) {
    if (e instanceof H.HttpError) return H.json(res, e.code, { error: e.message });
    console.error(e); H.json(res, 500, { error: 'Er ging iets mis op de server.' });
  }
});
server.listen(PORT, HOST, () => console.log(`Stage Assemble draait op http://localhost:${PORT}`));
