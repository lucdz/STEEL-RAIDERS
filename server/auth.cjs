'use strict';

const { DatabaseSync } = require('node:sqlite');
const { mkdirSync } = require('node:fs');
const path = require('node:path');
const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const derive = require('node:util').promisify(scrypt);
const PAINT_COUNT = 6 + require('../public/game/skins.js').length;
const { createMailer, resetMessage } = require('./mail.cjs');
const { RequestError, clientIp, cookieJar, digest, endpoint, hosted, rateLimiter, readBody, record, reply } = require('./http.cjs');

const SESSION_SECONDS = 30 * 86400;
const RESET_MS = 30 * 60000;
const SEEN_MS = 5 * 60000;
const MAX_SCRAP = 2147483647;
const KDF = { N: 32768, r: 8, p: 3, maxmem: 48 * 1024 * 1024 };
const routes = new Map([
  ['/api/session', 'GET'], ['/api/register', 'POST'], ['/api/login', 'POST'],
  ['/api/logout', 'POST'], ['/api/progress', 'PUT'],
  ['/api/email', 'POST'], ['/api/forgot', 'POST'], ['/api/reset', 'POST']
]);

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
  if (!uint(type, 4) || !uint(paint, PAINT_COUNT - 1) || !uint(gadget, 8) || !uint(scrap, MAX_SCRAP) || !uint(wins) ||
      !Array.isArray(up) || up.length !== 5 || !up.every(row =>
        Array.isArray(row) && row.length === 4 && row.every(v => uint(v, 4)))) throw invalid;
  if (vol !== undefined && !(Number.isFinite(vol) && vol >= 0 && vol <= 1) ||
      mute !== undefined && typeof mute !== 'boolean' ||
      quality !== undefined && !uint(quality, 1)) throw invalid;
  if (day !== undefined || daily !== undefined) {
    if (!uint(day, 365250) || !Array.isArray(daily) || daily.length !== 3 ||
        !daily.every(v => Number.isFinite(v) && v >= 0 && v <= 2000)) throw invalid;
  }
  return { type, paint, gadget, up, scrap, vol, mute, quality, wins, day, daily };
}

function cleanUsername(value) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_]{3,24}$/.test(value)) {
    throw new RequestError(400, 'Use 3–24 letters, digits or underscores for your username.');
  }
  return value;
}

function cleanPassword(value) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128) {
    throw new RequestError(400, 'Use a password with 8–128 characters.');
  }
  return value;
}

function cleanEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email)) {
    throw new RequestError(400, 'Enter a valid email address.');
  }
  return email;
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
    'CREATE TABLE IF NOT EXISTS reset_links (',
    '  digest TEXT PRIMARY KEY, player INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,',
    '  expires INTEGER NOT NULL',
    ');',
    'CREATE INDEX IF NOT EXISTS by_expiry ON sessions(expires);',
    'CREATE INDEX IF NOT EXISTS by_player ON sessions(player, expires);',
    'CREATE INDEX IF NOT EXISTS links_by_player ON reset_links(player);'
  ].join('\n'));
  // Every added column has a default, so the previous release can still run on this database.
  const existing = new Set(db.prepare('PRAGMA table_info(players)').all().map(column => column.name));
  for (const [name, type] of Object.entries({
    email: 'TEXT', created: 'INTEGER', last_seen: 'INTEGER',
    locked: 'INTEGER NOT NULL DEFAULT 0', granted: 'INTEGER NOT NULL DEFAULT 0'
  })) if (!existing.has(name)) db.exec(`ALTER TABLE players ADD COLUMN ${name} ${type}`);
  db.exec('CREATE INDEX IF NOT EXISTS players_by_email ON players(email)');
  return db;
}

function createAuth({ dataDir, sendMail, publicUrl, adminUsers = process.env.ADMIN_USERS } = {}) {
  const mount = process.env.RAILWAY_VOLUME_MOUNT_PATH;
  if (hosted && !mount && !dataDir) {
    throw new Error('Mount a Railway volume before starting player accounts.');
  }
  const db = openStore(dataDir || mount || path.join(__dirname, '../.data'));
  const limit = rateLimiter(60000, 'a minute');
  const limitMail = rateLimiter(3600000, 'an hour');
  const mailer = sendMail === undefined ? createMailer({ local: !hosted }) : sendMail;
  // Never build links from the Host header: a forged one would leak tokens to another site.
  const site = publicUrl || process.env.PUBLIC_URL ||
    (process.env.RAILWAY_PUBLIC_DOMAIN ? 'https://' + process.env.RAILWAY_PUBLIC_DOMAIN :
      hosted ? '' : 'http://localhost:' + (process.env.PORT || 3180));
  const mailReady = !!(mailer && site);
  if (!mailReady) console.warn('Password emails are off. Set BREVO_API_KEY, MAIL_FROM and a public domain.');
  const admins = new Set((adminUsers || '').toLowerCase().split(/[\s,;]+/).filter(Boolean));
  const cookie = cookieJar('raiders', 'Lax');
  let hashing = 0;
  const fakeSalt = randomBytes(16);
  const fakeHash = randomBytes(32);
  const findPlayer = db.prepare('SELECT id, username, salt, password_hash, locked FROM players WHERE username = ?');
  const findByEmail = db.prepare('SELECT id, username FROM players WHERE email = ? AND locked = 0 ORDER BY last_seen DESC LIMIT 10');
  const insert = db.prepare('INSERT INTO players(username, salt, password_hash, progress, created) VALUES(?, ?, ?, ?, ?) ON CONFLICT(username) DO NOTHING');
  const setEmail = db.prepare('UPDATE players SET email = ? WHERE id = ?');
  const setPassword = db.prepare('UPDATE players SET salt = ?, password_hash = ? WHERE id = ?');
  const markSeen = db.prepare('UPDATE players SET last_seen = ? WHERE id = ? AND coalesce(last_seen, 0) < ?');
  const addLink = db.prepare('INSERT INTO reset_links(digest, player, expires) VALUES(?, ?, ?)');
  const findLink = db.prepare('SELECT player FROM reset_links JOIN players ON id = player WHERE digest = ? AND expires > ? AND locked = 0');
  const removeLinks = db.prepare('DELETE FROM reset_links WHERE player = ?');
  const expireLinks = db.prepare('DELETE FROM reset_links WHERE expires <= ?');
  const addSession = db.prepare('INSERT INTO sessions(digest, player, expires) VALUES(?, ?, ?)');
  const remove = db.prepare('DELETE FROM sessions WHERE digest = ?');
  const removeSessions = db.prepare('DELETE FROM sessions WHERE player = ?');
  const expire = db.prepare('DELETE FROM sessions WHERE expires <= ?');
  const trim = db.prepare('DELETE FROM sessions WHERE digest IN (SELECT digest FROM sessions WHERE player = ? ORDER BY expires DESC, rowid DESC LIMIT -1 OFFSET 10)');
  const findSession = db.prepare('SELECT id, username, email, salt, password_hash, revision, progress, granted FROM players JOIN sessions ON player = id WHERE digest = ? AND expires > ? AND locked = 0');
  const save = db.prepare('UPDATE players SET progress = ?, revision = revision + 1 WHERE id = ? AND revision = ?');
  const getStats = db.prepare('SELECT wins, losses, draws FROM duel_stats WHERE player = ?');
  const addStats = db.prepare(`
    INSERT INTO duel_stats(player, wins, losses, draws) VALUES(?, ?, ?, ?)
    ON CONFLICT(player) DO UPDATE SET wins = wins + excluded.wins,
      losses = losses + excluded.losses, draws = draws + excluded.draws
  `);
  expire.run(Date.now());

  function transaction(work) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  function identify(req) {
    const key = cookie.key(req);
    return key ? findSession.get(key, Date.now())?.id ?? null : null;
  }

  // Arena results and solo saves are independent, so a duel cannot invalidate a solo save.
  function recordDuel(players, winner) {
    if (players[0] === players[1]) return; // Includes two guests or a self-match.
    transaction(() => players.forEach((id, slot) => {
      if (id == null) return;
      addStats.run(id, Number(winner === slot), Number(winner === 1 - slot), Number(winner === -1));
    }));
  }

  function changedElsewhere() {
    return new RequestError(409, 'Your account or progress changed on another device or tab. Reload to sync.');
  }

  function seen(id) {
    const now = Date.now();
    markSeen.run(now, id, now - SEEN_MS);
  }

  function sessionInfo(key) {
    const row = findSession.get(key, Date.now());
    if (!row) return { user: null };
    seen(row.id);
    const duel = getStats.get(row.id) || { wins: 0, losses: 0, draws: 0 };
    return {
      user: { username: row.username, email: row.email }, revision: row.revision,
      progress: JSON.parse(row.progress), granted: row.granted, duel
    };
  }

  // The cookie can change when a different account signs in from another tab, so the session
  // must also belong to the account that this tab is showing.
  function ownSession(key, username) {
    const player = findSession.get(key, Date.now());
    if (!player) throw new RequestError(401, 'Session expired. Sign in again.');
    if (username !== player.username) throw changedElsewhere();
    return player;
  }

  // Keep the number of concurrent memory-intensive hashes bounded.
  async function hashPassword(password, salt) {
    if (hashing >= 4) throw new RequestError(429, 'Server busy. Try again shortly.');
    hashing++;
    try { return await derive(password, salt, 32, KDF); }
    finally { hashing--; }
  }

  // Resolves to a function that returns the account, or throws. Call it again right before
  // using the result: the account may be reset, locked or deleted while a password is hashed.
  async function checkPassword(username, password, res) {
    limit('name:' + username.toLowerCase(), 30, res);
    const player = findPlayer.get(username);
    const hash = await hashPassword(password, player?.salt || fakeSalt);
    return () => {
      const current = findPlayer.get(username);
      if (!timingSafeEqual(hash, current?.password_hash || fakeHash) || !current) {
        throw new RequestError(401, 'Incorrect username or password.');
      }
      if (current.locked) throw new RequestError(403, 'This account is locked. Contact the administrator.');
      return current;
    };
  }

  // Call inside a transaction. Returns the cookie token for the new session.
  function startSession(id, previous) {
    const token = randomBytes(32).toString('base64url');
    remove.run(previous);
    expire.run(Date.now());
    addSession.run(digest(token), id, Date.now() + SESSION_SECONDS * 1000);
    trim.run(id);
    return token;
  }

  function welcome(res, status, token) {
    cookie.set(res, token, SESSION_SECONDS);
    reply(res, status, sessionInfo(digest(token)));
  }

  async function register(data, previous, res) {
    const username = cleanUsername(data.username), password = cleanPassword(data.password);
    const progress = data.progress === undefined ? stockProfile() : cleanProgress(data.progress);
    // Nobody may claim an administrator name that has no account yet.
    if (admins.has(username.toLowerCase())) throw new RequestError(409, 'That username is not available.');
    limit('name:' + username.toLowerCase(), 30, res);
    const salt = randomBytes(16);
    const hash = await hashPassword(password, salt);
    if (res.destroyed) return;
    const token = transaction(() => {
      const result = insert.run(username, salt, hash, JSON.stringify(progress), Date.now());
      if (!result.changes) throw new RequestError(409, 'That username is already taken.');
      return startSession(result.lastInsertRowid, previous);
    });
    welcome(res, 201, token);
  }

  async function signIn(data, previous, res) {
    const account = await checkPassword(cleanUsername(data.username), cleanPassword(data.password), res);
    if (res.destroyed) return;
    welcome(res, 200, transaction(() => startSession(account().id, previous)));
  }

  // The recovery address is optional. An empty one removes it. The password protects players
  // who leave their account open on a shared computer.
  async function changeEmail(data, key, res) {
    const { username } = ownSession(key, data.username);
    const email = data.email === '' ? null : cleanEmail(data.email);
    const account = await checkPassword(username, cleanPassword(data.password), res);
    transaction(() => {
      const { id } = ownSession(key, username);
      try { account(); }
      // A 401 here would look like an expired session.
      catch (err) { throw err.status === 401 ? new RequestError(403, 'Incorrect password.') : err; }
      setEmail.run(email, id);
      // Links sent to the previous address must stop working.
      removeLinks.run(id);
    });
    reply(res, 200, { user: sessionInfo(key).user });
  }

  // Only a digest is stored, so a copy of the database does not contain working links.
  function issueReset(id, life) {
    const token = randomBytes(32).toString('base64url');
    expireLinks.run(Date.now());
    addLink.run(digest(token), id, Date.now() + life);
    return token;
  }

  async function mailResets(email) {
    const players = findByEmail.all(email);
    if (!players.length) return;
    // A fragment is never sent to the server, so tokens stay out of request logs.
    await mailer(email, resetMessage(players.map(({ id, username }) => ({
      username, url: new URL('/#reset=' + issueReset(id, RESET_MS), site).href
    }))));
  }

  function forgotPassword(data, ip, res) {
    const email = cleanEmail(data.email);
    if (!mailReady) throw new RequestError(503, 'Password emails are not available yet. Ask the administrator for a reset link.');
    limitMail('ip:' + ip, 30, res);
    limitMail('to:' + email, 5, res);
    // Answer first: neither the text nor the timing may reveal whether an account uses this address.
    reply(res, 200, { ok: true });
    setImmediate(() => mailResets(email).catch(err => console.error('Password email failure:', err.code || err.name)));
  }

  async function resetPassword(data, previous, res) {
    const password = cleanPassword(data.password);
    const owner = () => {
      const link = typeof data.token === 'string' && data.token.length < 100 && findLink.get(digest(data.token), Date.now());
      if (!link) throw new RequestError(400, 'This link has expired or was already used. Request a new one.');
      return link.player;
    };
    owner();
    const salt = randomBytes(16);
    const hash = await hashPassword(password, salt);
    const token = transaction(() => {
      const id = owner();
      setPassword.run(salt, hash, id);
      removeLinks.run(id);
      removeSessions.run(id);
      return startSession(id, previous);
    });
    welcome(res, 200, token);
  }

  function saveProgress(data, key, res) {
    const player = ownSession(key, data.username);
    limit('save:' + player.id, 240, res);
    if (!uint(data.revision, Number.MAX_SAFE_INTEGER)) throw new RequestError(400, 'Missing save revision.');
    const progress = cleanProgress(data.progress);
    // Scrap changed by an administrator is a running total. The browser reports how much of it
    // this save already counts, so a gift made during play is neither lost nor added twice.
    const { granted = player.granted } = data;
    if (!Number.isSafeInteger(granted)) throw new RequestError(400, 'Invalid player progress.');
    progress.scrap = Math.max(0, Math.min(MAX_SCRAP, progress.scrap + player.granted - granted));
    if (!save.run(JSON.stringify(progress), player.id, data.revision).changes) throw changedElsewhere();
    seen(player.id);
    reply(res, 200, { revision: data.revision + 1, granted: player.granted });
  }

  const handle = endpoint(routes, async (route, req, res) => {
    const key = cookie.key(req);
    if (route === '/api/session') return reply(res, 200, sessionInfo(key));
    if (route === '/api/progress') return saveProgress(await readBody(req), key, res);
    if (route === '/api/logout') {
      const data = await readBody(req);
      if (data.username !== undefined && findSession.get(key, Date.now())) ownSession(key, data.username);
      remove.run(key);
      cookie.clear(res);
      return reply(res, 200, { user: null });
    }
    const ip = clientIp(req);
    limit('auth:' + ip, 12, res);
    if (route === '/api/register') limit('register:' + ip, 8, res);
    const data = await readBody(req);
    if (route === '/api/register') return register(data, key, res);
    if (route === '/api/login') return signIn(data, key, res);
    if (route === '/api/email') return changeEmail(data, key, res);
    if (route === '/api/forgot') return forgotPassword(data, ip, res);
    return resetPassword(data, key, res);
  });

  return {
    routes, handle, arena: { identify, recordDuel }, close: () => db.close(),
    // Used only by the administrator service in admin.cjs.
    office: { db, admins, mailReady, limit, transaction, checkPassword, issueReset, MAX_SCRAP }
  };
}

module.exports = { createAuth };
