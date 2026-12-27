'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../server/index.cjs');

function credentials(username) {
  return { username, password: randomBytes(24).toString('hex') };
}

function guestSave() {
  return {
    type: 2, paint: 3, gadget: 8, scrap: 225, wins: 1,
    up: [[0,0,0,0], [0,0,0,0], [1,0,0,0], [0,0,0,0], [0,0,0,0]],
    vol: .4, mute: false, quality: 1,
    day: Math.floor(Date.now() / 86400000), daily: [1, .625, 0]
  };
}

// Exercise the real HTTP and SQLite lifecycle without touching a developer's saves.
async function harness(t) {
  const parent = fs.realpathSync(os.tmpdir());
  const dataDir = fs.mkdtempSync(path.join(parent, 'steel-raiders-test-'));
  let app, origin;
  async function start() {
    app = createApp({ dataDir });
    app.server.listen(0, '127.0.0.1');
    await once(app.server, 'listening');
    origin = 'http://127.0.0.1:' + app.server.address().port;
  }
  async function stop() {
    if (!app?.server.listening) return;
    const closed = once(app.server, 'close');
    app.close();
    await closed;
  }
  t.after(async () => {
    await stop();
    assert.equal(path.dirname(fs.realpathSync(dataDir)), parent);
    fs.rmSync(dataDir, { recursive: true });
  });
  await start();

  async function request(route, expected, body, cookie, overrides = {}) {
    const headers = { origin, 'content-type': 'application/json', ...overrides };
    if (cookie) headers.cookie = cookie;
    const response = await fetch(origin + '/api/' + route, {
      method: route === 'session' ? 'GET' : route === 'progress' ? 'PUT' : 'POST',
      headers, body: JSON.stringify(body)
    });
    const { status } = response;
    assert.ok([expected].flat().includes(status), route + ' returned ' + status + ', expected ' + expected);
    assert.match(response.headers.get('cache-control'), /no-store/);
    const data = await response.json();
    if (status >= 400) assert.equal(typeof data.error, 'string');
    const setCookie = response.headers.get('set-cookie');
    return { status, data, setCookie, cookie: setCookie?.split(';')[0] };
  }
  const session = async cookie => (await request('session', 200, undefined, cookie)).data;
  return { request, session, start, stop, dataDir };
}

test('guest import, upgrades and sessions survive restart and a fresh login', async t => {
  const { request, session, start, stop, dataDir } = await harness(t);
  const player = credentials('Raider_1');
  assert.deepEqual(await session(), { user: null });
  const progress = guestSave();
  const account = await request('register', 201, { ...player, progress });
  assert.match(account.setCookie, /;\s*HttpOnly/i);
  assert.match(account.setCookie, /;\s*SameSite=(Lax|Strict)/i);
  assert.deepEqual(account.data.user, { username: player.username });
  assert.deepEqual(account.data.progress, progress);
  assert.ok(Number.isSafeInteger(account.data.revision));
  assert.deepEqual(await session(account.cookie), account.data);

  progress.up[2][0]++;
  progress.scrap -= 225;
  const save = { username: player.username, revision: account.data.revision, progress };
  const { data } = await request('progress', 200, save, account.cookie);
  assert.equal(data.revision, save.revision + 1);
  await stop();
  const database = fs.readFileSync(path.join(dataDir, 'players.sqlite'));
  assert.ok(!database.includes(player.password));
  assert.ok(!database.includes(account.cookie.split('=')[1]));
  await start();
  const restored = await session(account.cookie);
  assert.deepEqual(restored, { user: account.data.user, progress, revision: data.revision });

  const logout = await request('logout', 200, { username: player.username }, account.cookie);
  assert.match(logout.setCookie, /Max-Age=0/i);
  assert.deepEqual(await session(account.cookie), { user: null });
  await request('progress', 401, save, account.cookie);
  const login = await request('login', 200, { ...player, username: 'raider_1' });
  assert.notEqual(login.cookie, account.cookie);
  assert.deepEqual(login.data, restored);
});

test('accounts stay isolated across cookie changes and simultaneous saves', async t => {
  const { request, session } = await harness(t);
  const a = await request('register', 201, credentials('First'));
  const b = await request('register', 201, credentials('Second'));
  assert.equal(b.data.progress.scrap, 350);
  const save = { username: 'First', revision: a.data.revision, progress: guestSave() };
  await request('progress', 401, save);
  await request('progress', 409, save, b.cookie);
  await request('logout', 409, { username: 'First' }, b.cookie);
  assert.deepEqual(await session(b.cookie), b.data);

  const competing = [save, { ...save, progress: { ...save.progress, wins: 2 } }];
  const results = await Promise.all(competing.map(body => request('progress', [200,409], body, a.cookie)));
  assert.deepEqual(results.map(result => result.status).sort(), [200,409]);
  const winner = results.findIndex(result => result.status === 200);
  const current = await session(a.cookie);
  assert.deepEqual(current.progress, competing[winner].progress);
  assert.equal(current.revision, a.data.revision + 1);
  await request('progress', 409, save, a.cookie);
  assert.deepEqual(await session(b.cookie), b.data);
});

test('login rejects duplicate names and invalid credentials without disclosing a save', async t => {
  const { request } = await harness(t);
  const player = credentials('Player_A');
  await request('register', 400, { ...player, username: 'x!' });
  await request('register', 400, { ...player, password: 'short' });
  await request('register', 201, player);
  await request('register', 409, credentials('player_a'));
  const wrong = await request('login', 401, credentials('Player_A'));
  const unknown = await request('login', 401, credentials('Player_B'));
  assert.deepEqual(wrong.data, unknown.data);
  assert.equal(wrong.cookie, undefined);
  assert.deepEqual(Object.keys(wrong.data), ['error']);
});

test('cross-site, oversized and invalid saves cannot corrupt the current profile', async t => {
  const { request, session } = await harness(t);
  const { cookie, data } = await request('register', 201, credentials('Guard'));
  const save = { username: 'Guard', revision: data.revision, progress: guestSave() };
  await request('progress', 403, save, cookie, { origin: 'https://other.invalid' });
  await request('progress', 415, save, cookie, { 'content-type': 'text/plain' });
  await request('progress', 413, { ...save, padding: 'x'.repeat(8192) }, cookie);
  for (const bad of [{ scrap: -1 }, { type: 42 }, { up: [[0,0,0,0]] }, { daily: [0,0] }]) {
    await request('progress', 400, { ...save, progress: { ...save.progress, ...bad } }, cookie);
  }
  assert.deepEqual(await session(cookie), data);
});

test('login request limits apply before password hashing and leave guest play available', async t => {
  const { request, session } = await harness(t);
  for (let i = 0; i < 12; i++) await request('login', 400, {});
  await request('login', 429, {});
  assert.deepEqual(await session(), { user: null });
});
