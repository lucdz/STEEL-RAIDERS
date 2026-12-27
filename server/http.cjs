'use strict';

const { createHash } = require('node:crypto');

const MAX_BODY = 8192;
const hosted = !!(process.env.RAILWAY_ENVIRONMENT_ID || process.env.RAILWAY_PROJECT_ID);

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

// Counts requests per key in a fixed window. The number of counters is bounded.
function rateLimiter(windowMs, wait) {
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
      buckets.set(key, { count: 0, until: now + windowMs });
    }
    const bucket = buckets.get(key);
    if (++bucket.count > max) {
      res.setHeader('Retry-After', Math.ceil((bucket.until - now) / 1000));
      throw new RequestError(429, 'Too many requests. Try again in ' + wait + '.');
    }
  };
}

function clientIp(req) {
  return (hosted && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;
}

function digest(token) {
  return createHash('sha256').update(token).digest('hex');
}

// A cookie that page scripts cannot read. The browser sends it back only to this host.
function cookieJar(name, sameSite) {
  const full = hosted ? '__Host-' + name : name;
  const flags = '; HttpOnly; SameSite=' + sameSite + '; Path=/' + (hosted ? '; Secure' : '');
  return {
    // The stored form of the token, or '' when the request has none.
    key(req) {
      const cookie = req.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(full + '='));
      return cookie ? digest(cookie.slice(full.length + 1)) : '';
    },
    set(res, token, seconds) {
      res.setHeader('Set-Cookie', full + '=' + token + '; Max-Age=' + seconds + flags);
    },
    clear(res) {
      res.setHeader('Set-Cookie', full + '=; Max-Age=0' + flags);
    }
  };
}

// Wraps a group of JSON routes with the method check, same-origin check and error replies.
function endpoint(routes, work) {
  return async (route, req, res) => {
    try {
      if (req.method !== routes.get(route)) {
        res.setHeader('Allow', routes.get(route));
        throw new RequestError(405, 'Method not allowed.');
      }
      // Everything except a plain read must come from this site, including sign-in.
      const scheme = hosted || req.socket.encrypted ? 'https://' : 'http://';
      if (req.method !== 'GET' && (!req.headers.host || req.headers.origin !== scheme + req.headers.host)) {
        throw new RequestError(403, 'Use the game website to manage your account.');
      }
      await work(route, req, res);
    } catch (err) {
      req.resume();
      if (res.destroyed || res.headersSent) return;
      if (err instanceof RequestError) return reply(res, err.status, { error: err.message });
      console.error('Account service failure:', err.code || err.name);
      reply(res, 503, { error: 'Account service unavailable. Try again shortly.' });
    }
  };
}

module.exports = { RequestError, clientIp, cookieJar, digest, endpoint, hosted, rateLimiter, readBody, record, reply };
