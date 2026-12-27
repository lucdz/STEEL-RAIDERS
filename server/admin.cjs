'use strict';

const { randomBytes } = require('node:crypto');
const { RequestError, clientIp, cookieJar, digest, endpoint, readBody, reply } = require('./http.cjs');

const SESSION_SECONDS = 8 * 3600;
const LINK_MS = 24 * 3600000;
const DAY = 86400000;
const PLAYERS_PER_PAGE = 25;
const LOG_PER_PAGE = 50;
const MAX_CHANGE = 1000000;
const routes = new Map(['login', 'logout', 'overview', 'players', 'action', 'log']
  .map(name => ['/api/admin/' + name, 'POST']));

// The administrator page is in Vietnamese, so its messages are too.
function createAdmin({ office, arena }) {
  const { db, admins, mailReady, limit, transaction, checkPassword, issueReset, MAX_SCRAP } = office;
  db.exec(`CREATE TABLE IF NOT EXISTS admin_log (
    id INTEGER PRIMARY KEY, at INTEGER NOT NULL, admin TEXT NOT NULL,
    action TEXT NOT NULL, player TEXT NOT NULL, detail TEXT NOT NULL
  )`);
  // Separate from the game session. Restarting the server signs administrators out.
  const cookie = cookieJar('raiders-admin', 'Strict');
  const sessions = new Map();
  const findAccount = db.prepare('SELECT id, username, salt, locked FROM players WHERE id = ?');
  const findName = db.prepare('SELECT id FROM players WHERE username = ?');
  const totals = db.prepare(`
    SELECT count(*) AS players, count(email) AS recoverable, coalesce(sum(locked), 0) AS locked,
      coalesce(sum(created > ?), 0) AS recent, coalesce(sum(last_seen > ?), 0) AS active
    FROM players`);
  const columns = `
    SELECT players.id, username, email, created, last_seen AS seen, locked,
      json_extract(progress, '$.scrap') AS scrap, json_extract(progress, '$.wins') AS soloWins,
      coalesce(duel_stats.wins, 0) AS duelWins, coalesce(duel_stats.draws, 0) AS duelDraws,
      coalesce(duel_stats.losses, 0) AS duelLosses
    FROM players LEFT JOIN duel_stats ON player = players.id`;
  const matching = ` WHERE (username LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\') AND locked >= ?`;
  const count = db.prepare('SELECT count(*) AS total FROM players' + matching);
  const lists = new Map(Object.entries({
    new: 'players.id DESC', seen: 'last_seen DESC, players.id DESC', name: 'username',
    scrap: 'scrap DESC, players.id', duel: 'duelWins DESC, duelLosses, players.id'
  }).map(([sort, order]) => [sort, db.prepare(columns + matching + ' ORDER BY ' + order + ' LIMIT ? OFFSET ?')]));
  const findPlayer = db.prepare(columns + ' WHERE players.id = ?');
  const addScrap = db.prepare(`UPDATE players SET progress = json_set(progress, '$.scrap', ?), granted = granted + ? WHERE id = ?`);
  const setLocked = db.prepare('UPDATE players SET locked = ? WHERE id = ?');
  const endSessions = db.prepare('DELETE FROM sessions WHERE player = ?');
  const removeLinks = db.prepare('DELETE FROM reset_links WHERE player = ?');
  const removePlayer = db.prepare('DELETE FROM players WHERE id = ?');
  const addLog = db.prepare('INSERT INTO admin_log(at, admin, action, player, detail) VALUES(?, ?, ?, ?, ?)');
  const countLog = db.prepare('SELECT count(*) AS total FROM admin_log');
  const readLog = db.prepare('SELECT at, admin, action, player, detail FROM admin_log ORDER BY id DESC LIMIT ? OFFSET ?');

  for (const name of admins) {
    if (!findName.get(name)) console.warn(`ADMIN_USERS: ${name} has no account. Register it in the game before listing it.`);
  }

  const isAdmin = username => admins.has(username.toLowerCase());
  const fingerprint = salt => Buffer.from(salt).toString('hex');

  async function signIn({ username, password }, req, res) {
    limit('admin:' + clientIp(req), 8, res);
    const wrong = new RequestError(401, 'Sai tên đăng nhập hoặc mật khẩu.');
    if (typeof username !== 'string' || typeof password !== 'string' || password.length > 128) throw wrong;
    const refused = new RequestError(403, 'Tài khoản này không có quyền quản trị.');
    let account;
    try { account = (await checkPassword(username.trim(), password, res))(); }
    catch (err) { throw err.status === 401 ? wrong : err.status === 403 ? refused : err; }
    if (!isAdmin(account.username)) throw refused;
    const token = randomBytes(32).toString('base64url');
    sessions.set(digest(token), {
      id: account.id, salt: fingerprint(account.salt), expires: Date.now() + SESSION_SECONDS * 1000
    });
    if (sessions.size > 20) sessions.delete(sessions.keys().next().value);
    addLog.run(Date.now(), account.username, 'login', '', '');
    cookie.set(res, token, SESSION_SECONDS);
    reply(res, 200, { admin: account.username });
  }

  function currentAdmin(key) {
    const session = sessions.get(key);
    const account = session && session.expires > Date.now() ? findAccount.get(session.id) : null;
    // Changing the password also ends the administrator sessions opened with the old one.
    if (account && !account.locked && isAdmin(account.username) && fingerprint(account.salt) === session.salt) {
      return account.username;
    }
    sessions.delete(key);
    throw new RequestError(401, 'Phiên quản trị đã hết. Đăng nhập lại.');
  }

  function overview(admin) {
    const now = Date.now();
    return { admin, mailReady, arena: arena().stats(), ...totals.get(now - 7 * DAY, now - DAY) };
  }

  const page = value => Number.isInteger(value) && value > 0 && value < 1e6 ? value : 0;

  function players({ search = '', sort, locked, page: wanted }) {
    if (typeof search !== 'string' || search.length > 254) throw new RequestError(400, 'Từ khóa tìm kiếm quá dài.');
    const like = '%' + search.trim().replace(/[\\%_]/g, '\\$&') + '%';
    const filter = [like, like, locked === true ? 1 : 0];
    const { total } = count.get(...filter);
    const pages = Math.max(1, Math.ceil(total / PLAYERS_PER_PAGE));
    const current = Math.min(page(wanted), pages - 1);
    const rows = (lists.get(sort) || lists.get('new')).all(...filter, PLAYERS_PER_PAGE, current * PLAYERS_PER_PAGE);
    return { total, page: current, pages, players: rows.map(describe) };
  }

  function describe(row) {
    return { ...row, locked: !!row.locked, admin: isAdmin(row.username) };
  }

  // Each action returns the text for the log and, for a reset link, its one-time token.
  const actions = {
    scrap(player, { amount }) {
      if (!Number.isInteger(amount) || !amount || Math.abs(amount) > MAX_CHANGE) {
        throw new RequestError(400, 'Nhập số scrap từ 1 đến 1.000.000.');
      }
      const scrap = player.scrap + amount;
      if (scrap < 0) throw new RequestError(400, 'Người chơi chỉ còn ' + player.scrap.toLocaleString('vi-VN') + ' scrap.');
      if (scrap > MAX_SCRAP) throw new RequestError(400, 'Số scrap vượt quá giới hạn.');
      addScrap.run(scrap, amount, player.id);
      return { detail: (amount > 0 ? '+' : '−') + Math.abs(amount).toLocaleString('vi-VN') };
    },
    link(player) {
      if (player.locked) throw new RequestError(409, 'Mở khóa tài khoản trước khi tạo link.');
      return { detail: '', token: issueReset(player.id, LINK_MS) };
    },
    lock(player) {
      setLocked.run(1, player.id);
      endSessions.run(player.id);
      removeLinks.run(player.id);
      return { detail: '' };
    },
    unlock(player) {
      setLocked.run(0, player.id);
      return { detail: '' };
    },
    delete(player) {
      removePlayer.run(player.id);
      return { detail: player.scrap.toLocaleString('vi-VN') + ' scrap' };
    }
  };

  function act(admin, data) {
    if (!Object.hasOwn(actions, data.action)) throw new RequestError(400, 'Thao tác không hợp lệ.');
    const row = Number.isInteger(data.id) ? findPlayer.get(data.id) : null;
    // The name is sent too, so an outdated list can never change a different account.
    if (!row || row.username !== data.username) throw new RequestError(404, 'Không tìm thấy người chơi này. Tải lại danh sách.');
    if (data.action === 'lock' || data.action === 'delete') {
      if (isAdmin(row.username)) throw new RequestError(409, 'Không thể khóa hoặc xóa tài khoản quản trị.');
      // Ends a running duel while the account still exists, so the opponent's win is recorded.
      arena().kick(row.id, 'This account is no longer available.');
    }
    const { detail, token } = transaction(() => {
      const result = actions[data.action](row, data);
      addLog.run(Date.now(), admin, data.action, row.username, result.detail);
      return result;
    });
    const updated = findPlayer.get(row.id);
    return { player: updated ? describe(updated) : null, token };
  }

  function log({ page: wanted }) {
    const { total } = countLog.get();
    const pages = Math.max(1, Math.ceil(total / LOG_PER_PAGE));
    const current = Math.min(page(wanted), pages - 1);
    return { total, page: current, pages, entries: readLog.all(LOG_PER_PAGE, current * LOG_PER_PAGE) };
  }

  const handle = endpoint(routes, async (route, req, res) => {
    const data = await readBody(req);
    if (!admins.size) throw new RequestError(403, 'Trang quản trị chưa bật. Thêm tên tài khoản của bạn vào biến ADMIN_USERS trên máy chủ.');
    if (route === '/api/admin/login') return signIn(data, req, res);
    const key = cookie.key(req);
    if (route === '/api/admin/logout') {
      sessions.delete(key);
      cookie.clear(res);
      return reply(res, 200, {});
    }
    const admin = currentAdmin(key);
    limit('office:' + admin, 240, res);
    if (route === '/api/admin/overview') return reply(res, 200, overview(admin));
    if (route === '/api/admin/players') return reply(res, 200, players(data));
    if (route === '/api/admin/log') return reply(res, 200, log(data));
    reply(res, 200, act(admin, data));
  });

  return { routes, handle };
}

module.exports = { createAdmin };
