'use strict';
const path = require('path');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
module.exports = {
  PORT: +process.env.PORT || 3000,
  HOST: process.env.HOST || '0.0.0.0',
  DATA_DIR,
  UPLOAD_DIR: path.join(DATA_DIR, 'uploads'),
  PUB: path.join(__dirname, '..', 'public'),
  SESSION_MS: 8 * 3600e3,
  MAX_LOGS: 100000,
  MAX_CHAT: 20000,
  TRUST_PROXY: process.env.TRUST_PROXY === '1'
};
