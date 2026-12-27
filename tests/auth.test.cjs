'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { on, once } = require('node:events');
const { WebSocket } = require('ws');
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
  const connect = cookie => new WebSocket(origin.replace('http:', 'ws:') + '/play', {
    origin, headers: cookie ? { Cookie: cookie } : {}
  });
  return { request, session, start, stop, dataDir, connect };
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
  assert.deepEqual(restored, {
    user: account.data.user, progress, revision: data.revision, duel: { wins: 0, losses: 0, draws: 0 }
  });

  const logout = await request('logout', 200, { username: player.username }, account.cookie);
  assert.match(logout.setCookie, /Max-Age=0/i);
  assert.deepEqual(await session(account.cookie), { user: null });
  await request('progress', 401, save, account.cookie);
  const login = await request('login', 200, { ...player, username: 'raider_1' });
  assert.notEqual(login.cookie, account.cookie);
  assert.deepEqual(login.data, restored);
});

test('skin selection survives guest import, switching back to a classic paint, and a fresh login', async t => {
  const { request, session, stop, start } = await harness(t);
  const player = credentials('Painter');
  const progress = { ...guestSave(), paint: 6 };
  const { cookie, data } = await request('register', 201, { ...player, progress });
  assert.equal(data.progress.paint, 6);
  let revision = data.revision;
  for (const paint of [5, 11]) {
    const result = await request('progress', 200, {
      username: player.username, revision, progress: { ...progress, paint }
    }, cookie);
    revision = result.data.revision;
    assert.deepEqual((await session(cookie)).progress, { ...progress, paint });
  }
  await stop();
  await start();
  const login = await request('login', 200, player);
  assert.deepEqual(login.data.progress, { ...progress, paint: 11 });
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
  for (const bad of [
    { scrap: -1 }, { type: 42 }, { up: [[0,0,0,0]] }, { daily: [0,0] },
    { paint: -1 }, { paint: 12 }, { paint: '6' }, { paint: 6.5 }
  ]) {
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

async function receive(ws, type) {
  for await (const [raw] of on(ws, 'message', { signal: AbortSignal.timeout(3000) })) {
    const packet = JSON.parse(raw);
    assert.notEqual(packet.type, 'error', packet.message);
    if (packet.type === type) return packet;
  }
}

// Complete a private match over the real /play transport. The second player forfeits.
async function duel(connect, hostCookie, peerCookie) {
  const host = connect(hostCookie), peer = connect(peerCookie);
  try {
    await Promise.all([once(host, 'open'), once(peer, 'open')]);
    const waiting = receive(host, 'waiting');
    host.send(JSON.stringify({ type: 'create', username: 'Bravo', player: 2, wins: 999 }));
    const { code } = await waiting;
    const starts = Promise.all([receive(host, 'start'), receive(peer, 'start')]);
    peer.send(JSON.stringify({ type: 'join', code, username: 'Alpha', player: 1, winner: 1 }));
    const [left, right] = await starts;
    assert.equal(left.slot, 0);
    assert.equal(right.slot, 1);
    const ended = receive(host, 'end');
    const closed = Promise.all([once(host, 'close'), once(peer, 'close')]);
    peer.close();
    const result = await ended;
    assert.equal(result.winner, 0);
    assert.equal(result.reason, 'disconnect');
    await closed;
  } finally {
    host.terminate();
    peer.terminate();
  }
}

test('verified duel results persist exactly once, independent of solo save revisions', async t => {
  const { request, session, start, stop, connect } = await harness(t);
  const fake = { wins: 999, losses: 0, draws: 999 };
  const a = await request('register', 201, { ...credentials('Alpha'), duel: fake });
  const b = await request('register', 201, credentials('Bravo'));
  assert.deepEqual(a.data.duel, { wins: 0, losses: 0, draws: 0 });
  await duel(connect, a.cookie, b.cookie);
  const win = { wins: 1, losses: 0, draws: 0 };
  const loss = { wins: 0, losses: 1, draws: 0 };
  assert.deepEqual(await session(a.cookie), { ...a.data, duel: win });
  assert.deepEqual(await session(b.cookie), { ...b.data, duel: loss });

  const progress = guestSave();
  await request('progress', 200, {
    username: 'Alpha', revision: a.data.revision, duel: fake, progress: { ...progress, duel: fake }
  }, a.cookie);
  await stop();
  await start();
  assert.deepEqual(await session(a.cookie), { ...a.data, duel: win, progress, revision: a.data.revision + 1 });
  assert.deepEqual(await session(b.cookie), { ...b.data, duel: loss });
});

test('self-play across devices is unscored and a guest can play a signed-in opponent', async t => {
  const { request, session, connect } = await harness(t);
  const player = credentials('Alpha');
  const a = await request('register', 201, player);
  const otherDevice = await request('login', 200, player);
  await duel(connect, a.cookie, otherDevice.cookie);
  assert.deepEqual(await session(a.cookie), a.data);
  await duel(connect, undefined, a.cookie);
  assert.deepEqual(await session(otherDevice.cookie), {
    ...a.data, duel: { wins: 0, losses: 1, draws: 0 }
  });
  assert.deepEqual(await session(), { user: null });
});
