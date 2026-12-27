'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { credentials, guestSave, harness, receive, startDuel } = require('./harness.cjs');

// The administrator registers in the game first and is listed afterwards.
async function office(t, options) {
  const game = await harness(t, options);
  const boss = credentials('Boss');
  await game.request('register', 201, boss);
  await game.stop();
  await game.start({ adminUsers: ' boss, Nobody ' });
  const { cookie } = await game.request('admin/login', 200, boss);
  const ask = (route, expected, body = {}) => game.request('admin/' + route, expected, body, cookie);
  const find = async username => (await ask('players', 200, { search: username })).data.players.find(p => p.username === username);
  const act = async (action, username, expected = 200, extra = {}) =>
    (await ask('action', expected, { action, username, id: (await find(username)).id, ...extra })).data;
  return { ...game, boss, cookie, ask, find, act };
}

test('only listed accounts can open the office and an unused listed name cannot be claimed', async t => {
  const { request, boss, cookie, page } = await office(t);
  const player = credentials('Player');
  const game = await request('register', 201, player);
  assert.equal((await request('admin/login', 403, player)).cookie, undefined);
  await request('admin/login', 401, { ...boss, password: player.password });
  await request('admin/login', 401, { username: ['Boss'], password: 1 });
  await request('register', 409, credentials('nobody'));
  // A game session is not an administrator session, even for the administrator.
  const own = await request('login', 200, boss);
  for (const route of ['overview', 'players', 'action', 'log']) {
    await request('admin/' + route, 401, {});
    await request('admin/' + route, 401, {}, game.cookie);
    await request('admin/' + route, 401, {}, own.cookie);
  }
  await request('admin/overview', 403, {}, cookie, { origin: 'https://other.invalid' });
  assert.equal((await request('admin/overview', 200, {}, cookie)).data.admin, 'Boss');
  const signIn = await request('admin/login', 200, boss);
  assert.match(signIn.setCookie, /HttpOnly; SameSite=Strict/);
  await request('admin/logout', 200, {}, signIn.cookie);
  await request('admin/overview', 401, {}, signIn.cookie);
  for (const route of ['/admin', '/admin/']) {
    const response = await page(route);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /noindex/);
  }
});

test('the office is closed until an administrator is listed', async t => {
  const { request } = await harness(t);
  const player = credentials('Player');
  await request('register', 201, player);
  await request('admin/login', 403, player);
  await request('admin/overview', 403, {});
});

test('a new password or a restart ends the administrator session', async t => {
  const { request, boss, cookie, act, stop, start } = await office(t);
  const { token } = await act('link', 'Boss');
  await request('admin/overview', 200, {}, cookie);
  const password = 'a-new-boss-password';
  await request('reset', 200, { token, password });
  await request('admin/overview', 401, {}, cookie);
  await request('admin/login', 401, boss);
  const again = await request('admin/login', 200, { username: 'Boss', password });
  await stop();
  await start();
  await request('admin/overview', 401, {}, again.cookie);
});

test('totals and the player list search, sort and page without exposing secrets', async t => {
  const { request, ask, database } = await office(t);
  const names = ['Alpha', 'a_b', 'aXb'];
  for (const [i, name] of names.entries()) {
    const player = credentials(name);
    const { cookie } = await request('register', 201, { ...player, progress: { ...guestSave(), scrap: 100 * i } });
    if (name === 'Alpha') await request('email', 200, { ...player, email: 'alpha@example.test' }, cookie);
  }
  const { data } = await ask('overview', 200);
  assert.deepEqual(data, {
    admin: 'Boss', mailReady: true, arena: { online: 0, queued: 0, rooms: 0, matches: 0 },
    players: 4, recoverable: 1, locked: 0, recent: 4, active: 4
  });
  const list = async body => (await ask('players', 200, body)).data;
  const found = async body => (await list(body)).players.map(player => player.username);
  assert.deepEqual(await found({}), ['aXb', 'a_b', 'Alpha', 'Boss']);
  assert.deepEqual(await found({ sort: 'scrap' }), ['Boss', 'aXb', 'a_b', 'Alpha']);
  assert.deepEqual(await found({ sort: 'name' }), ['a_b', 'Alpha', 'aXb', 'Boss']);
  assert.deepEqual(await found({ sort: 'constructor' }), ['aXb', 'a_b', 'Alpha', 'Boss']);
  assert.deepEqual(await found({ search: 'a_b' }), ['a_b']);
  assert.deepEqual(await found({ search: '%' }), []);
  assert.deepEqual(await found({ search: ' ALPHA@ ' }), ['Alpha']);
  assert.deepEqual(await found({ locked: true }), []);
  const [alpha] = (await list({ search: 'alpha' })).players;
  assert.deepEqual(Object.keys(alpha).sort(), ['admin', 'created', 'duelDraws', 'duelLosses', 'duelWins',
    'email', 'id', 'locked', 'scrap', 'seen', 'soloWins', 'username']);
  assert.ok(Date.now() - alpha.created < 60000 && Date.now() - alpha.seen < 60000);
  await ask('players', 400, { search: 'x'.repeat(300) });

  database(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 30)
    INSERT INTO players(username, salt, password_hash, progress) SELECT 'old_' || i, x'00', x'00', '{"scrap":5,"wins":0}' FROM n`);
  const last = await list({ search: 'old_', page: 9 });
  assert.deepEqual([last.total, last.pages, last.page, last.players.length], [30, 2, 1, 5]);
  assert.equal(last.players[0].created, null);
});

test('scrap reaches a player who is playing exactly once and never as a conflict', async t => {
  const { request, session, act } = await office(t);
  const player = credentials('Miner');
  const { cookie, data } = await request('register', 201, { ...player, progress: { ...guestSave(), scrap: 300 } });
  assert.equal((await act('scrap', 'Miner', 200, { amount: 500 })).player.scrap, 800);
  assert.deepEqual(await session(cookie), { ...data, granted: 500, progress: { ...data.progress, scrap: 800 } });

  // The open game does not know about the gift yet: it earns 20 and saves its own total.
  const save = (revision, scrap, granted) => request('progress', 200, {
    username: 'Miner', revision, granted, progress: { ...data.progress, scrap }
  }, cookie);
  assert.deepEqual((await save(0, 320, 0)).data, { revision: 1, granted: 500 });
  assert.equal((await session(cookie)).progress.scrap, 820);
  // It has now added the gift. Later saves count it once.
  await save(1, 830, 500);
  assert.equal((await session(cookie)).progress.scrap, 830);
  // A tab opened before this release does not report the total and is stored as sent.
  await save(2, 840, undefined);
  assert.equal((await session(cookie)).progress.scrap, 840);

  assert.equal((await act('scrap', 'Miner', 200, { amount: -800 })).player.scrap, 40);
  await act('scrap', 'Miner', 400, { amount: -41 });
  for (const amount of [0, 1.5, '5', 1000001, null]) await act('scrap', 'Miner', 400, { amount });
  // Spending during play can leave less than was taken away. The balance stops at zero.
  await save(3, 700, 500);
  assert.equal((await session(cookie)).progress.scrap, 0);
});

test('locking signs a player out, ends their duel and blocks every way back', async t => {
  const { request, session, connect, act, find, mail, ask } = await office(t);
  const player = credentials('Cheater');
  const cheater = await request('register', 201, player);
  await request('email', 200, { ...player, email: 'cheater@example.test' }, cheater.cookie);
  const rival = await request('register', 201, credentials('Rival'));
  const { token } = await act('link', 'Cheater');
  const { host, peer } = await startDuel(connect, rival.cookie, cheater.cookie);
  t.after(() => { host.terminate(); peer.terminate(); });
  const ended = receive(host, 'end'), closed = once(peer, 'close');
  assert.equal((await act('lock', 'Cheater')).player.locked, true);
  assert.equal((await ended).winner, 0);
  await closed;
  assert.deepEqual((await session(rival.cookie)).duel, { wins: 1, losses: 0, draws: 0 });
  assert.deepEqual(await session(cheater.cookie), { user: null });
  assert.equal((await find('Cheater')).duelLosses, 1);
  assert.match((await request('login', 403, player)).data.error, /locked/);
  await request('login', 401, { ...player, password: 'not-the-password' });
  await request('reset', 400, { token, password: 'another-password' });
  await request('forgot', 200, { email: 'cheater@example.test' });
  assert.equal(mail.length, 0);
  await act('link', 'Cheater', 409);
  assert.equal((await ask('overview', 200)).data.locked, 1);
  assert.equal((await act('unlock', 'Cheater')).player.locked, false);
  await request('login', 200, player);
});

test('deleting removes only the confirmed account and administrators are protected', async t => {
  const { request, session, ask, act, find } = await office(t);
  const player = credentials('Leaver');
  const { cookie } = await request('register', 201, player);
  const { id } = await find('Leaver');
  await ask('action', 404, { action: 'delete', id, username: 'Boss' });
  await ask('action', 404, { action: 'delete', id: id + 1, username: 'Leaver' });
  await ask('action', 400, { action: 'toString', id, username: 'Leaver' });
  await act('delete', 'Boss', 409);
  await act('lock', 'Boss', 409);
  assert.deepEqual(await act('delete', 'Leaver'), { player: null });
  assert.equal(await find('Leaver'), undefined);
  assert.deepEqual(await session(cookie), { user: null });
  await request('login', 401, player);
  await request('register', 201, player);
});

test('a reset link made by hand works without a mail provider, and the log keeps every action', async t => {
  const { request, act, ask } = await office(t, { sendMail: null });
  const player = credentials('NoEmail');
  await request('register', 201, player);
  assert.equal((await ask('overview', 200)).data.mailReady, false);
  const { token } = await act('link', 'NoEmail');
  const reset = await request('reset', 200, { token, password: 'another-password' });
  assert.equal(reset.data.user.username, 'NoEmail');
  await request('reset', 400, { token, password: 'another-password' });
  await act('scrap', 'NoEmail', 200, { amount: 1500 });
  await act('scrap', 'NoEmail', 400, { amount: 0 });
  await act('delete', 'NoEmail');
  const { data } = await ask('log', 200);
  assert.deepEqual(data.entries.map(({ at, ...entry }) => entry), [
    { admin: 'Boss', action: 'delete', player: 'NoEmail', detail: '1.850 scrap' },
    { admin: 'Boss', action: 'scrap', player: 'NoEmail', detail: '+1.500' },
    { admin: 'Boss', action: 'link', player: 'NoEmail', detail: '' },
    { admin: 'Boss', action: 'login', player: '', detail: '' }
  ]);
  assert.ok(!JSON.stringify(data).includes(token));
});
