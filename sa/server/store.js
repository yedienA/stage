'use strict';
/* Opslag in JSON-bestanden + het logboek. Alles staat in de map data/. */
const fs = require('fs'), path = require('path');
const { DATA_DIR, UPLOAD_DIR, MAX_LOGS } = require('./config');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const stores = [];
function jsonStore(name, defaults) {
  const file = path.join(DATA_DIR, name);
  const data = JSON.parse(JSON.stringify(defaults));
  try { Object.assign(data, JSON.parse(fs.readFileSync(file, 'utf8'))); }
  catch (e) { if (e.code !== 'ENOENT') { console.error(name + ' is onleesbaar:', e.message); process.exit(1); } }
  let timer = null;
  const s = {
    data,
    saveNow() { clearTimeout(timer); timer = null; const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(data)); fs.renameSync(tmp, file); },
    save() { if (!timer) timer = setTimeout(() => s.saveNow(), 250); },
    pending() { return !!timer; }
  };
  stores.push(s);
  return s;
}
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { stores.forEach(s => s.pending() && s.saveNow()); process.exit(0); });

const dbStore = jsonStore('db.json', { users: [], data: {}, sessions: {}, classes: [], profiles: {}, cv: {}, files: {}, blocks: {}, settings: {} });
const chatStore = jsonStore('chat.json', { seq: 0, messages: [], reads: {} });
const db = dbStore.data, chat = chatStore.data;

/* ----- logboek ----- */
const LOG_FILE = path.join(DATA_DIR, 'logbook.jsonl');
let logs = [];
try { logs = fs.readFileSync(LOG_FILE, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean); } catch (e) { /* nog geen logboek */ }
if (logs.length > MAX_LOGS) { logs = logs.slice(-MAX_LOGS); fs.writeFileSync(LOG_FILE, logs.map(l => JSON.stringify(l)).join('\n') + '\n'); }
let logSeq = logs.length ? logs[logs.length - 1].id : 0;
function log(action, o = {}) {
  const e = {
    id: ++logSeq, ts: new Date().toISOString(), uid: o.uid || null, user: o.user || null,
    tid: o.target ? o.target.id : null, target: o.target ? o.target.username : null,
    action, detail: String(o.detail || '').slice(0, 300), ip: o.ip || ''
  };
  logs.push(e);
  fs.appendFile(LOG_FILE, JSON.stringify(e) + '\n', () => {});
}

/* Bewaartermijnen: oude logregels en berichten worden verwijderd. */
function pruneLogs(days) {
  if (!(days > 0)) return 0;
  const lim = new Date(Date.now() - days * 864e5).toISOString(), keep = logs.filter(e => e.ts >= lim), n = logs.length - keep.length;
  if (n) { logs.splice(0, logs.length, ...keep); fs.writeFileSync(LOG_FILE, logs.map(l => JSON.stringify(l)).join('\n') + (logs.length ? '\n' : '')); }
  return n;
}
module.exports = { pruneLogs, db, save: dbStore.save, chat, saveChat: chatStore.save, logs, log };
