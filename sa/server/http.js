'use strict';
const fs = require('fs'), path = require('path');
const { PUB, TRUST_PROXY } = require('./config');

const SEC = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
};
class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const ipOf = req => (TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '';
const isSecure = req => process.env.COOKIE_SECURE === '1' || req.socket.encrypted || req.headers['x-forwarded-proto'] === 'https';
const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);

function send(res, code, body, headers = {}) { res.writeHead(code, Object.assign({}, SEC, headers)); res.end(body); }
function json(res, code, obj, headers = {}) {
  send(res, code, JSON.stringify(obj), Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, headers));
}
function readBody(req, limit = 2e6) {
  return new Promise((resolve, reject) => {
    if (!/application\/json/i.test(req.headers['content-type'] || '')) return reject(new HttpError(415, 'Alleen JSON is toegestaan.'));
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(new HttpError(413, 'Het bestand is te groot.')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(new HttpError(400, 'Ongeldige JSON.')); } });
    req.on('error', reject);
  });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
function serveStatic(req, res, p) {
  if (p === '/') p = '/index.html';
  let f; try { f = decodeURIComponent(p); } catch (e) { return send(res, 400, 'Ongeldig adres'); }
  const full = path.join(PUB, path.normalize(f));
  if (!full.startsWith(PUB + path.sep)) return send(res, 404, 'Niet gevonden');
  fs.readFile(full, (err, buf) => {
    if (err) return send(res, 404, 'Niet gevonden', { 'Content-Type': 'text/plain; charset=utf-8' });
    send(res, 200, buf, { 'Content-Type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  });
}
module.exports = { SEC, HttpError, ipOf, isSecure, str, send, json, readBody, serveStatic };
