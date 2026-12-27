'use strict';

const { DatabaseSync } = require('node:sqlite');
const { mkdirSync } = require('node:fs');
const path = require('node:path');
const { createHash, randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const derive = require('node:util').promisify(scrypt);
const PAINT_COUNT = 6 + require('../public/game/skins.js').length;

const SESSION_SECONDS = 30 * 86400;
const MAX_BODY = 8192;
const KDF = { N: 32768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 };
const routes = new Map([
  ['/api/session', 'GET'], ['/api/register', 'POST'], ['/api/login', 'POST'],
  ['/api/logout', 'POST'], ['/api/progress', 'PUT']
]);

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function reply(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function record(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function readBody(req) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new RequestError(415, 'Send JSON data.');
  }
  const tooLarge = new RequestError(413, 'Request too large.');
  if (Number(req.headers['content-length']) > MAX_BODY) throw tooLarge;
  let size = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > MAX_BODY) throw tooLarge;
    chunks.push(chunk);
  }
  const invalid = new RequestError(400, 'Invalid JSON object.');
  let data;
  try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw invalid; }
  if (!record(data)) throw invalid;
  return data;
}

function stockProfile() {
  return {
    type: 0, paint: 0, gadget: 4, up: Array.from({ length: 5 }, () => [0, 0, 0, 0]),
    scrap: 350, vol: .58, mute: false, quality: 1, wins: 0
  };
}

function uint(n, max = 2147483647) {
  return Number.isInteger(n) && n >= 0 && n <= max;
}

// These are solo campaign saves. Duel combat never reads client-provided upgrades.
function cleanProgress(value) {
  const invalid = new RequestError(400, 'Invalid player progress.');
  if (!record(value)) throw invalid;
  const { type, paint, gadget, up, scrap, wins, vol, mute, quality, day, daily } = value;
  if (!uint(type, 4) || !uint(paint, PAINT_COUNT - 1) || !uint(gadget, 8) || !uint(scrap) || !uint(wins) ||
      !Array.isArray(up) || up.length !== 5 || !up.every(row =>
        Array.isArray(row) && row.length === 4 && row.every(v => uint(v, 4)))) throw invalid;
  if (vol !== undefined && !(Number.isFinite(vol) && vol >= 0 && vol <= 1) ||
      mute !== undefined && typeof mute !== 'boolean' ||
      quality !== undefined && !uint(quality, 1)) throw invalid;
  if (day !== undefined || daily !== undefined) {
    if (!uint(day, 365250) || !Array.isArray(daily) || daily.length !== 3 ||
        !daily.every(v => Number.isFinite(v) && v >= 0 && v <= 2000)) throw invalid;
  }
  return JSON.stringify({ type, paint, gadget, up, scrap, vol, mute, quality, wins, day, daily });
}

function openStore(dataDir) {
  mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path.join(dataDir, 'players.sqlite'));
  db.exec([
    'PRAGMA busy_timeout=3000;',
    'PRAGMA journal_mode=WAL;',
    'PRAGMA foreign_keys=ON;',
    'CREATE TABLE IF NOT EXISTS players (',
    '  id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE,',
    '  salt BLOB NOT NULL, password_hash BLOB NOT NULL,',
    '  progress TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0',
    ');',
    'CREATE TABLE IF NOT EXISTS sessions (',
    '  digest TEXT PRIMARY KEY, player INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,',
    '  expires INTEGER NOT NULL',
    ');',
    'CREATE TABLE IF NOT EXISTS duel_stats (',
    '  player INTEGER PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,',
    '  wins INTEGER NOT NULL, losses INTEGER NOT NULL, draws INTEGER NOT NULL',
    ');',
    'CREATE INDEX IF NOT EXISTS by_expiry ON sessions(expires);',
    'CREATE INDEX IF NOT EXISTS by_player ON sessions(player, expires);'
  ].join('\n'));
  return db;
}

// Keep the number of counters and concurrent memory-intensive hashes bounded.
function rateLimiter() {
  const buckets = new Map();
  return (key, max, res) => {
    const now = Date.now();
    while (buckets.size) {
      const oldest = buckets.keys().next().value;
      if (buckets.get(oldest).until > now) break;
      buckets.delete(oldest);
    }
    if (!buckets.has(key)) {
      if (buckets.size >= 8192) throw new RequestError(429, 'Server busy. Try again shortly.');
      buckets.set(key, { count: 0, until: now + 60000 });
    }
    const bucket = buckets.get(key);
    if (++bucket.count > max) {
      res.setHeader('Retry-After', Math.ceil((bucket.until - now) / 1000));
      throw new RequestError(429, 'Too many requests. Try again in a minute.');
    }
  };
}

function digest(token) {
  return createHash('sha256').update(token).digest('hex');
}

function createAuth({ dataDir } = {}) {
  const onRailway = !!(process.env.RAILWAY_ENVIRONMENT_ID || process.env.RAILWAY_PROJECT_ID);
  const mount = process.env.RAILWAY_VOLUME_MOUNT_PATH;
  if (onRailway && !mount && !dataDir) {
    throw new Error('Mount a Railway volume before starting player accounts.');
  }
  const db = openStore(dataDir || mount || path.join(__dirname, '../.data'));
  const limit = rateLimiter();
  let hashing = 0;
  const fakeSalt = randomBytes(16);
  const fakeHash = randomBytes(32);
  const cookieName = onRailway ? '__Host-raiders' : 'raiders';
  const cookieFlags = '; HttpOnly; SameSite=Lax; Path=/' + (onRailway ? '; Secure' : '');
  const findPlayer = db.prepare('SELECT id, salt, password_hash FROM players WHERE username = ?');
  const insert = db.prepare('INSERT INTO players(username, salt, password_hash, progress) VALUES(?, ?, ?, ?) ON CONFLICT(username) DO NOTHING');
  const addSession = db.prepare('INSERT INTO sessions(digest, player, expires) VALUES(?, ?, ?)');
  const remove = db.prepare('DELETE FROM sessions WHERE digest = ?');
  const expire = db.prepare('DELETE FROM sessions WHERE expires <= ?');
  const trim = db.prepare('DELETE FROM sessions WHERE digest IN (SELECT digest FROM sessions WHERE player = ? ORDER BY expires DESC, rowid DESC LIMIT -1 OFFSET 10)');
  const findSession = db.prepare('SELECT id, username, revision, progress FROM players JOIN sessions ON player = id WHERE digest = ? AND expires > ?');
  const save = db.prepare('UPDATE players SET progress = ?, revision = revision + 1 WHERE id = ? AND revision = ?');
  const getStats = db.prepare('SELECT wins, losses, draws FROM duel_stats WHERE player = ?');
  const addStats = db.prepare(`
    INSERT INTO duel_stats(player, wins, losses, draws) VALUES(?, ?, ?, ?)
    ON CONFLICT(player) DO UPDATE SET wins = wins + excluded.wins,
      losses = losses + excluded.losses, draws = draws + excluded.draws
  `);
  expire.run(Date.now());

  function sessionKey(req) {
    const cookie = req.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(cookieName + '='));
    return cookie ? digest(cookie.slice(cookieName.length + 1)) : '';
  }

  function identify(req) {
    const key = sessionKey(req);
    return key ? findSession.get(key, Date.now())?.id ?? null : null;
  }

  // Arena results and solo saves are independent, so a duel cannot invalidate a solo save.
  function recordDuel(players, winner) {
    if (players[0] === players[1]) return; // Includes two guests or a self-match.
    db.exec('BEGIN IMMEDIATE');
    try {
      players.forEach((id, slot) => {
        if (id == null) return;
        addStats.run(id, Number(winner === slot), Number(winner === 1 - slot), Number(winner === -1));
      });
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  function sessionInfo(key) {
    const row = findSession.get(key, Date.now());
    if (!row) return { user: null };
    const duel = getStats.get(row.id) || { wins: 0, losses: 0, draws: 0 };
    return { user: { username: row.username }, revision: row.revision, progress: JSON.parse(row.progress), duel };
  }

  async function signIn(register, data, previous, res) {
    const { username, password } = data;
    if (typeof username !== 'string' || !/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
      throw new RequestError(400, 'Use 3–24 letters, digits or underscores for your username.');
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      throw new RequestError(400, 'Use a password with 8–128 characters.');
    }
    const progress = register ? cleanProgress(data.progress === undefined ? stockProfile() : data.progress) : null;
    limit('name:' + username.toLowerCase(), 30, res);
    if (hashing >= 4) throw new RequestError(429, 'Server busy. Try again shortly.');
    const player = register ? null : findPlayer.get(username);
    const salt = register ? randomBytes(16) : player?.salt || fakeSalt;
    let hash;
    hashing++;
    try { hash = await derive(password, salt, 32, KDF); }
    finally { hashing--; }
    if (res.destroyed) return;
    if (!register && (!timingSafeEqual(hash, player?.password_hash || fakeHash) || !player)) {
      throw new RequestError(401, 'Incorrect username or password.');
    }

    const token = randomBytes(32).toString('base64url');
    const key = digest(token);
    db.exec('BEGIN IMMEDIATE');
    try {
      let id = player?.id;
      if (register) {
        const result = insert.run(username, salt, hash, progress);
        if (!result.changes) throw new RequestError(409, 'That username is already taken.');
        id = result.lastInsertRowid;
      }
      remove.run(previous);
      expire.run(Date.now());
      addSession.run(key, id, Date.now() + SESSION_SECONDS * 1000);
      trim.run(id);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    res.setHeader('Set-Cookie', cookieName + '=' + token + '; Max-Age=' + SESSION_SECONDS + cookieFlags);
    reply(res, register ? 201 : 200, sessionInfo(key));
  }

  async function handle(route, req, res) {
    try {
      if (req.method !== routes.get(route)) {
        res.setHeader('Allow', routes.get(route));
        throw new RequestError(405, 'Method not allowed.');
      }
      const key = sessionKey(req);
      if (route === '/api/session') return reply(res, 200, sessionInfo(key));

      // All state changes are same-origin JSON requests, including sign-in.
      const scheme = onRailway || req.socket.encrypted ? 'https://' : 'http://';
      if (!req.headers.host || req.headers.origin !== scheme + req.headers.host) {
        throw new RequestError(403, 'Use the game website to manage your account.');
      }
      if (route === '/api/register' || route === '/api/login') {
        const ip = (onRailway && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;
        limit('auth:' + ip, 12, res);
        if (route === '/api/register') limit('register:' + ip, 8, res);
        return await signIn(route === '/api/register', await readBody(req), key, res);
      }

      const data = await readBody(req);
      if (route === '/api/logout') {
        const player = findSession.get(key, Date.now());
        if (player && data.username !== undefined && player.username !== data.username) {
          throw new RequestError(409, 'This tab is signed in to a different account. Reload to sync.');
        }
        remove.run(key);
        res.setHeader('Set-Cookie', cookieName + '=; Max-Age=0' + cookieFlags);
        return reply(res, 200, { user: null });
      }

      const player = findSession.get(key, Date.now());
      if (!player) throw new RequestError(401, 'Session expired. Sign in again.');
      limit('save:' + player.id, 240, res);
      if (!uint(data.revision, Number.MAX_SAFE_INTEGER) || typeof data.username !== 'string') {
        throw new RequestError(400, 'Missing username or save revision.');
      }
      // The cookie can change when a different account signs in from another tab.
      // Both the identity and the revision must still belong to this save.
      if (data.username !== player.username || !save.run(cleanProgress(data.progress), player.id, data.revision).changes) {
        throw new RequestError(409, 'Your account or progress changed on another device or tab. Reload to sync.');
      }
      return reply(res, 200, { revision: data.revision + 1 });
    } catch (err) {
      req.resume();
      if (res.destroyed || res.headersSent) return;
      if (err instanceof RequestError) return reply(res, err.status, { error: err.message });
      console.error('Account service failure:', err.code || err.name);
      return reply(res, 503, { error: 'Account service unavailable. Try again shortly.' });
    }
  }
  return { routes, handle, arena: { identify, recordDuel }, close: () => db.close() };
}

module.exports = { createAuth };
