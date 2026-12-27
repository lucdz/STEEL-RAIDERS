'use strict';

const { randomInt } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const { WebSocket, WebSocketServer } = require('ws');
const Duel = require('../public/game/duel-sim.js');
const PAINT_COUNT = 6 + require('../public/game/skins.js').length;

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const STEP = 1 / 60;
const COUNTDOWN = 3;
const ACTIVE_TIMEOUT = 20_000;
const MAX_PEERS = 256;
const MAX_BUFFER = 128 * 1024;
const OPEN = WebSocket.OPEN;

function newCode(rooms) {
  let code;
  do {
    code = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  } while (rooms.has(code));
  return code;
}

function clamp(value, lo, hi) {
  return Number.isFinite(value) ? Math.max(lo, Math.min(hi, value)) : 0;
}

// Never copy client state into the arena. Movement, armor, cooldowns and hits belong to Duel.
function readInput(msg) {
  return {
    throttle: clamp(msg.throttle, -1, 1),
    steer: clamp(msg.steer, -1, 1),
    brake: msg.brake === true,
    boost: msg.boost === true,
    aimYaw: Number.isFinite(msg.aimYaw) ? msg.aimYaw % (Math.PI * 2) : 0,
    aimPitch: clamp(msg.aimPitch, -.34, .58),
    fire: msg.fire === true
  };
}

function attachArena(httpServer, accounts) {
  const sockets = new WebSocketServer({
    noServer: true, maxPayload: 1024, perMessageDeflate: false, clientTracking: false
  });
  const peers = new Set();
  const queue = new Set();
  const rooms = new Map();
  const matches = new Set();
  let closed = false;

  function upgrade(req, socket, head) {
    const host = req.headers.host;
    const scheme = req.socket.encrypted || req.headers['x-forwarded-proto']?.split(',')[0].trim() === 'https' ? 'https' : 'http';
    const reject = status => socket.end('HTTP/1.1 ' + status + '\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    if (req.url !== '/play') return reject('404 Not Found');
    if (!host || req.headers.origin !== scheme + '://' + host) return reject('403 Forbidden');
    if (closed || peers.size >= MAX_PEERS) return reject('503 Service Unavailable');
    sockets.handleUpgrade(req, socket, head, connect);
  }

  function send(p, obj) {
    if (p.ws.readyState === OPEN) p.ws.send(JSON.stringify(obj));
  }

  function exit(p) {
    if (!peers.delete(p)) return;
    queue.delete(p);
    if (p.code && rooms.get(p.code) === p) rooms.delete(p.code);
    if (p.match && !closed) finish(p.match, 1 - p.slot, 'disconnect');
    p.match = null;
  }

  function fail(p, message) {
    send(p, { type: 'error', message });
    exit(p);
    p.ws.close(1008, 'Session ended');
  }

  function finish(game, winner, reason, events = []) {
    if (closed || !matches.delete(game)) return;
    game.state.winner = winner;
    try { accounts?.recordDuel(game.players.map(p => p.playerId), winner); }
    catch (err) { console.error('Failed to save duel result:', err.code || err.name); }
    const msg = { type: 'end', winner, reason, state: { ...game.state, events } };
    for (const p of game.players) {
      p.match = null;
      if (!peers.has(p)) continue;
      send(p, msg);
      exit(p);
      p.ws.close(1000, 'Match complete');
    }
  }

  function pair(a, b, now) {
    queue.delete(a);
    if (a.code) rooms.delete(a.code);
    const game = {
      players: [a, b], state: Duel.create(), begins: now + COUNTDOWN * 1000, ticks: 0
    };
    matches.add(game);
    const paints = [a.paint, b.paint];
    game.players.forEach((p, slot) => {
      p.slot = slot;
      p.match = game;
      p.lastInput = now;
      p.input = readInput({ aimYaw: game.state.tanks[slot].yaw });
      send(p, { type: 'start', slot, paints, countdown: COUNTDOWN });
    });
  }

  function message(p, raw, binary) {
    if (!peers.has(p)) return;
    const now = performance.now();
    p.tokens = Math.min(48, p.tokens + (now - p.lastMessage) * .075);
    p.lastMessage = now;
    if (--p.tokens < 0) return fail(p, 'Too many commands. Reconnect to play.');
    if (binary) return fail(p, 'Expected a text command.');
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return fail(p, 'Invalid command.'); }
    if (!msg || typeof msg.type !== 'string') return fail(p, 'Invalid command.');
    if (p.match && msg.type === 'input') {
      p.input = readInput(msg);
      p.lastInput = now;
      // Preserve a short tap that starts and ends between simulation steps.
      if (p.input.fire && now >= p.match.begins) p.tap = true;
      return;
    }
    if (p.enrolled) return fail(p, 'This connection already has a session.');
    p.enrolled = true;
    p.paint = Number.isInteger(msg.paint) && msg.paint >= 0 && msg.paint < PAINT_COUNT ? msg.paint : 0;
    if (msg.type === 'queue') {
      for (const opponent of queue) {
        if (opponent.ws.readyState === OPEN) return pair(opponent, p, now);
        exit(opponent);
      }
      p.expires = now + 180_000;
      queue.add(p);
      return send(p, { type: 'waiting' });
    }
    if (msg.type === 'create') {
      p.code = newCode(rooms);
      p.expires = now + 600_000;
      rooms.set(p.code, p);
      return send(p, { type: 'waiting', code: p.code });
    }
    if (msg.type === 'join') {
      const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
      const host = rooms.get(code);
      if (!host || host.expires <= now || host.ws.readyState !== OPEN) {
        return fail(p, 'Room unavailable. Check the code or ask for a new one.');
      }
      return pair(host, p, now);
    }
    fail(p, 'Choose a game mode first.');
  }

  function connect(ws, req) {
    const now = performance.now();
    const p = { ws, expires: now + 12_000, lastMessage: now, tokens: 48, pingAt: now + 10_000, alive: true };
    // Resolve once from the upgrade request. No player identity travels in game packets.
    try { p.playerId = accounts?.identify(req); }
    catch (err) { console.error('Failed to identify duel player:', err.code || err.name); }
    peers.add(p);
    ws.on('message', (raw, binary) => message(p, raw, binary));
    ws.on('pong', () => { p.alive = true; });
    ws.on('close', () => exit(p));
    ws.on('error', () => { exit(p); ws.terminate(); });
  }

  function advance(game, now) {
    const countdown = Math.max(0, (game.begins - now) / 1000);
    const due = Math.floor((now - game.begins) / (1000 * STEP));
    const events = [];
    // Bound catch-up work if the host briefly stalls. Simulate individual steps for shell collisions.
    if (due > game.ticks + 12) game.ticks = due - 12;
    while (game.ticks < due) {
      const inputs = game.players.map(p => {
        if (now - p.lastInput > 300) {
          p.tap = false;
          return readInput({ aimYaw: p.input.aimYaw, aimPitch: p.input.aimPitch, brake: true });
        }
        if (!p.tap) return p.input;
        p.tap = false;
        return { ...p.input, fire: true };
      });
      Duel.step(game.state, inputs, STEP);
      game.ticks++;
      events.push(...game.state.events);
      const { winner, tanks } = game.state;
      if (winner != null) {
        const reason = winner < 0 ? 'draw' : tanks.some(t => t.dead) ? 'destroyed' : 'time';
        return finish(game, winner, reason, events);
      }
    }
    const packet = JSON.stringify({ type: 'state', countdown, state: { ...game.state, events } });
    for (const p of game.players) if (p.ws.readyState === OPEN) p.ws.send(packet);
  }

  function tick() {
    const now = performance.now();
    for (const p of peers) {
      if (p.ws.readyState !== OPEN || p.ws.bufferedAmount > MAX_BUFFER || (now >= p.pingAt && !p.alive)) {
        exit(p);
        p.ws.terminate();
      } else if (!p.match && p.expires <= now) {
        fail(p, 'Waiting time expired. Please try again.');
      } else if (p.match && now - p.lastInput > ACTIVE_TIMEOUT) {
        fail(p, 'Disconnected for inactivity.');
      } else if (now >= p.pingAt) {
        p.alive = false;
        p.ws.ping();
        p.pingAt = now + 10_000;
      }
    }
    for (const game of matches) advance(game, now);
  }

  const timer = setInterval(tick, 50);
  timer.unref();
  httpServer.on('upgrade', upgrade);
  httpServer.once('close', close);
  function close() {
    if (closed) return;
    closed = true;
    clearInterval(timer);
    httpServer.off('upgrade', upgrade);
    httpServer.off('close', close);
    for (const p of peers) { exit(p); p.ws.terminate(); }
    matches.clear();
    sockets.close();
  }
  // Used when an administrator locks or removes an account. A duel opponent wins.
  function kick(playerId, message) {
    for (const p of peers) if (p.playerId === playerId) fail(p, message);
  }
  return {
    close, kick,
    stats: () => ({ online: peers.size, queued: queue.size, rooms: rooms.size, matches: matches.size })
  };
}

module.exports = { attachArena };
