'use strict';

const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { on, once } = require('node:events');
const { DatabaseSync } = require('node:sqlite');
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
async function harness(t, options = {}) {
  const parent = fs.realpathSync(os.tmpdir());
  const dataDir = fs.mkdtempSync(path.join(parent, 'steel-raiders-test-'));
  const mail = [];
  let app, origin;
  // Options passed here stay in effect for later restarts.
  async function start(changes = {}) {
    Object.assign(options, changes);
    app = createApp({
      dataDir, publicUrl: 'https://game.example', adminUsers: '',
      sendMail: async (to, message) => { mail.push({ to, ...message }); }, ...options
    });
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
    const data = await response.json();
    assert.ok([expected].flat().includes(status), route + ' returned ' + status + ', expected ' + expected + ': ' + data.error);
    assert.match(response.headers.get('cache-control'), /no-store/);
    if (status >= 400) assert.equal(typeof data.error, 'string');
    const setCookie = response.headers.get('set-cookie');
    return { status, data, setCookie, cookie: setCookie?.split(';')[0] };
  }
  const session = async cookie => (await request('session', 200, undefined, cookie)).data;
  const connect = cookie => new WebSocket(origin.replace('http:', 'ws:') + '/play', {
    origin, headers: cookie ? { Cookie: cookie } : {}
  });
  const page = route => fetch(origin + route);
  // Runs SQL directly on the stored file, as another process would.
  function database(sql) {
    const db = new DatabaseSync(path.join(dataDir, 'players.sqlite'));
    try { db.exec(sql); } finally { db.close(); }
  }
  return { request, session, start, stop, dataDir, connect, mail, page, database };
}

async function receive(ws, type) {
  for await (const [raw] of on(ws, 'message', { signal: AbortSignal.timeout(3000) })) {
    const packet = JSON.parse(raw);
    if (type !== 'error') assert.notEqual(packet.type, 'error', packet.message);
    if (packet.type === type) return packet;
  }
}

// Starts a private match over the real /play transport. The host has slot 0.
async function startDuel(connect, hostCookie, peerCookie) {
  const host = connect(hostCookie), peer = connect(peerCookie);
  await Promise.all([once(host, 'open'), once(peer, 'open')]);
  const waiting = receive(host, 'waiting');
  host.send(JSON.stringify({ type: 'create', username: 'Bravo', player: 2, wins: 999 }));
  const { code } = await waiting;
  const starts = Promise.all([receive(host, 'start'), receive(peer, 'start')]);
  peer.send(JSON.stringify({ type: 'join', code, username: 'Alpha', player: 1, winner: 1 }));
  const [left, right] = await starts;
  assert.equal(left.slot, 0);
  assert.equal(right.slot, 1);
  return { host, peer };
}

module.exports = { credentials, guestSave, harness, receive, startDuel };
