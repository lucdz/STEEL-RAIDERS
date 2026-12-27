'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { credentials, guestSave, harness, receive, startDuel } = require('./harness.cjs');

test('guest import, upgrades and sessions survive restart and a fresh login', async t => {
  const { request, session, start, stop, dataDir } = await harness(t);
  const player = credentials('Raider_1');
  assert.deepEqual(await session(), { user: null });
  const progress = guestSave();
  const account = await request('register', 201, { ...player, progress });
  assert.match(account.setCookie, /;\s*HttpOnly/i);
  assert.match(account.setCookie, /;\s*SameSite=(Lax|Strict)/i);
  assert.deepEqual(account.data.user, { username: player.username, email: null });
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
    user: account.data.user, progress, revision: data.revision, granted: 0, duel: { wins: 0, losses: 0, draws: 0 }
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
  await request('progress', 400, { ...save, revision: '0' }, cookie);
  await request('progress', 400, { ...save, granted: 'all' }, cookie);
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

// Complete a private match. The second player forfeits.
async function duel(connect, hostCookie, peerCookie) {
  const { host, peer } = await startDuel(connect, hostCookie, peerCookie);
  try {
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

const address = 'pilot@example.test';

// Registers a player and saves a recovery email for the account.
async function recoverable(request, username, email = address) {
  const player = credentials(username);
  const { cookie, data } = await request('register', 201, player);
  await request('email', 200, { ...player, email }, cookie);
  return { ...player, cookie, data };
}

function tokensIn(message) {
  const tokens = [...message.text.matchAll(/^(\w+): https:\/\/game\.example\/#reset=([\w-]{43})$/gm)];
  assert.ok(tokens.length, 'expected a reset link');
  for (const [, , token] of tokens) assert.ok(message.html.includes(token));
  return Object.fromEntries(tokens.map(([, username, token]) => [username, token]));
}

test('the recovery email is optional, needs the password, and can be changed or removed', async t => {
  const { request, session, mail } = await harness(t);
  const player = credentials('Mover');
  const { cookie } = await request('register', 201, player);
  const change = { ...player, email: ' Pilot@Example.test ' };
  await request('email', 401, change);
  await request('email', 400, { ...change, email: 'nope' }, cookie);
  await request('email', 403, { ...change, password: 'wrong-password' }, cookie);
  await request('email', 409, { ...change, username: 'Other' }, cookie);
  assert.equal((await session(cookie)).user.email, null);
  const saved = await request('email', 200, change, cookie);
  assert.deepEqual(saved.data.user, { username: 'Mover', email: address });
  assert.deepEqual((await session(cookie)).user, saved.data.user);
  await request('login', 400, { username: address, password: player.password });
  await request('email', 200, { ...change, email: '' }, cookie);
  assert.equal((await session(cookie)).user.email, null);
  await request('forgot', 200, { email: address });
  assert.equal(mail.length, 0);
});

test('a reset link replaces the password once and signs out every device', async t => {
  const { request, session, mail, stop, dataDir } = await harness(t);
  const player = await recoverable(request, 'Forgetful');
  const known = await request('forgot', 200, { email: 'PILOT@example.test ' });
  const unknown = await request('forgot', 200, { email: 'nobody@example.test' });
  assert.deepEqual(known.data, unknown.data);
  assert.deepEqual(mail.map(message => message.to), [address]);
  const { Forgetful: token } = tokensIn(mail[0]);
  const password = randomBytes(24).toString('hex');
  await request('reset', 400, { token, password: 'short' });
  await request('reset', 400, { token: token.replace(/^./, c => c === 'A' ? 'B' : 'A'), password });
  const results = await Promise.all([1, 2].map(() => request('reset', [200, 400], { token, password })));
  assert.deepEqual(results.map(result => result.status).sort(), [200, 400]);
  const reset = results.find(result => result.status === 200);
  assert.deepEqual(reset.data.user, { username: 'Forgetful', email: address });
  assert.deepEqual(reset.data.progress, player.data.progress);
  assert.deepEqual(await session(player.cookie), { user: null });
  assert.deepEqual(await session(reset.cookie), reset.data);
  await request('login', 401, { username: 'Forgetful', password: player.password });
  await request('login', 200, { username: 'Forgetful', password });
  await stop();
  assert.ok(!fs.readFileSync(path.join(dataDir, 'players.sqlite')).includes(token));
});

test('one email recovers each of its accounts separately', async t => {
  const { request, session, mail } = await harness(t);
  const main = await recoverable(request, 'Main');
  const spare = await recoverable(request, 'Spare');
  await request('forgot', 200, { email: address });
  const tokens = tokensIn(mail[0]);
  assert.deepEqual(Object.keys(tokens).sort(), ['Main', 'Spare']);
  const reset = await request('reset', 200, { token: tokens.Spare, password: 'another-password' });
  assert.equal(reset.data.user.username, 'Spare');
  assert.deepEqual(await session(spare.cookie), { user: null });
  assert.equal((await session(main.cookie)).user.username, 'Main');
  await request('reset', 200, { token: tokens.Main, password: 'another-password' });
});

test('links expire, and changing the email cancels links sent to the old one', async t => {
  const { request, mail, database } = await harness(t);
  const player = await recoverable(request, 'Late');
  const password = 'another-password';
  await request('forgot', 200, { email: address });
  await request('email', 200, { ...player, email: 'new@example.test' }, player.cookie);
  await request('reset', 400, { token: tokensIn(mail[0]).Late, password });
  await request('forgot', 200, { email: address });
  assert.equal(mail.length, 1);
  await request('forgot', 200, { email: 'new@example.test' });
  assert.equal(mail[1].to, 'new@example.test');
  database('UPDATE reset_links SET expires = 1');
  await request('reset', 400, { token: tokensIn(mail[1]).Late, password });
});

test('one address cannot be flooded with reset emails', async t => {
  const { request, mail } = await harness(t);
  await recoverable(request, 'Target');
  for (let i = 0; i < 5; i++) await request('forgot', 200, { email: address });
  await request('forgot', 429, { email: address });
  assert.equal(mail.length, 5);
});

test('without a mail provider the email is saved and recovery points to the administrator', async t => {
  const { request, session } = await harness(t, { sendMail: null });
  const { cookie } = await recoverable(request, 'Offline');
  assert.equal((await session(cookie)).user.email, address);
  const { data } = await request('forgot', 503, { email: address });
  assert.match(data.error, /administrator/);
});

test('accounts from the previous release keep their password, save and session', async t => {
  const { request, session, start, stop, database } = await harness(t);
  const player = credentials('Veteran');
  const { cookie, data } = await request('register', 201, { ...player, progress: guestSave() });
  await stop();
  // Back to the tables of the release without recovery emails and administration.
  database('DROP TABLE reset_links; DROP TABLE admin_log; DROP INDEX players_by_email;' +
    ['email', 'created', 'last_seen', 'locked', 'granted'].map(name => `ALTER TABLE players DROP COLUMN ${name};`).join(''));
  await start();
  assert.deepEqual(await session(cookie), data);
  await request('login', 200, player);
  await request('email', 200, { ...player, email: address }, cookie);
  assert.equal((await session(cookie)).user.email, address);
});
