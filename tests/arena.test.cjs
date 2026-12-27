'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const http = require('node:http');
const { WebSocket } = require('ws');
const { attachArena } = require('../server/arena.cjs');

// Use the real transport and a new ephemeral server for each case.
async function harness(t) {
  const server = http.createServer();
  const arena = attachArena(server);
  const clients = new Set();
  t.after(async () => {
    for (const ws of clients) ws.terminate();
    arena.close();
    await new Promise(resolve => server.close(resolve));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const host = '127.0.0.1:' + server.address().port;
  function connect(path = '/play', options = {}) {
    const ws = new WebSocket('ws://' + host + path, { origin: 'http://' + host, ...options });
    ws.on('error', () => {});
    clients.add(ws);
    return ws;
  }
  async function player() {
    const ws = connect();
    const inbox = [];
    const waiting = [];
    ws.on('message', data => {
      const packet = JSON.parse(data);
      const index = waiting.findIndex(entry => entry.match(packet));
      if (index < 0) inbox.push(packet);
      else waiting.splice(index, 1)[0].resolve(packet);
    });
    await once(ws, 'open');
    return {
      ws,
      send: packet => ws.send(JSON.stringify(packet)),
      receive(type, check = () => true) {
        const match = packet => packet.type === type && check(packet);
        const index = inbox.findIndex(match);
        if (index >= 0) return Promise.resolve(inbox.splice(index, 1)[0]);
        return new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('No ' + type + ' packet received')), 6500);
          waiting.push({ match, resolve(packet) { clearTimeout(timer); resolve(packet); } });
        });
      }
    };
  }
  return { arena, connect, player };
}

test('only same-origin upgrades at /play are accepted', async t => {
  const { connect, arena } = await harness(t);
  for (const [path, options, expected] of [
    ['/play', { origin: 'https://other.invalid' }, 403],
    ['/other', {}, 404],
    ['/play', { origin: undefined }, 403]
  ]) {
    const ws = connect(path, options);
    const [, response] = await once(ws, 'unexpected-response');
    assert.equal(response.statusCode, expected);
    response.resume();
    ws.terminate();
  }
  assert.equal(arena.stats().online, 0);
});

test('quick pair gets server-owned slots, a countdown, synchronized hits and a forfeit result', async t => {
  const { arena, player } = await harness(t);
  const a = await player(), b = await player();
  a.send({ type: 'queue', paint: 1, slot: 1 });
  assert.deepEqual(await a.receive('waiting'), { type: 'waiting' });
  b.send({ type: 'queue', paint: 4, slot: 0 });
  assert.deepEqual(await a.receive('start'), { type: 'start', slot: 0, paints: [1, 4], countdown: 3 });
  assert.equal((await b.receive('start')).slot, 1);
  const first = await a.receive('state');
  assert.ok(first.countdown > 0 && first.countdown <= 3);
  assert.equal(first.state.time, 0);
  assert.equal(arena.stats().matches, 1);
  const shoot = setInterval(() => a.send({
    type: 'input', fire: true, aimYaw: 0, aimPitch: .03,
    slot: 1, hp: 99999, tanks: [{}, { hp: 0 }], winner: 0
  }), 50);
  t.after(() => clearInterval(shoot));
  const hit = packet => packet.state.events.some(e => e.kind === 'hit' && e.owner === 0 && e.target === 1);
  const [left, right] = await Promise.all([a.receive('state', hit), b.receive('state', hit)]);
  clearInterval(shoot);
  assert.equal(left.countdown, 0);
  assert.deepEqual(left.state, right.state);
  assert.equal(left.state.winner, null);
  assert.equal(left.state.tanks[0].hp, 240);
  assert.ok(left.state.tanks[1].hp < 240 && left.state.tanks[1].hp > 0);
  const ended = a.receive('end');
  b.ws.close();
  const end = await ended;
  assert.equal(end.winner, 0);
  assert.equal(end.reason, 'disconnect');
  assert.equal(end.state.winner, 0);
  assert.deepEqual(arena.stats(), { online: 0, queued: 0, rooms: 0, matches: 0 });
});

test('invite rooms are private, case-insensitive and single-use', async t => {
  const { player, arena } = await harness(t);
  const host = await player(), stranger = await player(), guest = await player();
  host.send({ type: 'create', paint: 42 });
  const { code } = await host.receive('waiting');
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
  stranger.send({ type: 'queue' });
  await stranger.receive('waiting');
  assert.deepEqual(arena.stats(), { online: 3, queued: 1, rooms: 1, matches: 0 });
  guest.send({ type: 'join', code: code.toLowerCase(), paint: 3 });
  const begin = await guest.receive('start');
  assert.deepEqual(begin.paints, [0, 3]);
  assert.equal(begin.slot, 1);
  assert.equal((await host.receive('start')).slot, 0);
  assert.deepEqual(arena.stats(), { online: 3, queued: 1, rooms: 0, matches: 1 });
  const late = await player();
  late.send({ type: 'join', code });
  assert.match((await late.receive('error')).message, /unavailable/i);
  assert.equal(arena.stats().matches, 1);
});

test('both duel clients see the same paints and skins in private rooms and matchmaking', async t => {
  const { player } = await harness(t);
  for (const [privateRoom, left, right, expected] of [
    [false, 6, 5, [6, 5]],
    [true, 11, 8, [11, 8]],
    [false, 12, -1, [0, 0]],
    [true, '11', 6.5, [0, 0]]
  ]) {
    const a = await player(), b = await player();
    a.send({ type: privateRoom ? 'create' : 'queue', paint: left });
    const { code } = await a.receive('waiting');
    b.send({ type: privateRoom ? 'join' : 'queue', code, paint: right });
    const starts = await Promise.all([a.receive('start'), b.receive('start')]);
    for (const start of starts) assert.deepEqual(start.paints, expected);
    const ended = b.receive('end');
    a.ws.close();
    await ended;
  }
});

test('cancelling a room or queue frees its seat', async t => {
  const { player, arena } = await harness(t);
  const p = await player(), q = await player();
  p.send({ type: 'queue' });
  q.send({ type: 'create' });
  await Promise.all([p.receive('waiting'), q.receive('waiting')]);
  const done = Promise.all([once(p.ws, 'close'), once(q.ws, 'close')]);
  p.ws.close();
  q.ws.close();
  await done;
  await new Promise(resolve => setTimeout(resolve, 60));
  assert.deepEqual(arena.stats(), { online: 0, queued: 0, rooms: 0, matches: 0 });
});

test('reject malformed commands or double enrollment and clean up waiting peers', async t => {
  const { player, arena } = await harness(t);
  const malformed = await player();
  malformed.ws.send('{');
  assert.equal((await malformed.receive('error')).message, 'Invalid command.');
  const repeated = await player();
  repeated.send({ type: 'create' });
  await repeated.receive('waiting');
  repeated.send({ type: 'queue' });
  assert.match((await repeated.receive('error')).message, /session/);
  assert.equal(arena.stats().rooms, 0);
  assert.equal(arena.stats().queued, 0);
});
