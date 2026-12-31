// Lights left by visitors. Every browser has at most one, a new click moves it and `at: null` takes it away. Only the newest stand in the world, the rest are counted as stars.
// Stored: position, time and the hash of a random key from the browser, never an address. Counters live in memory only, with a new secret every day.
import http from 'http';
import { createHmac, createHash, randomBytes } from 'crypto';
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'fs';
import { dirname } from 'path';
import { allowed, near, snap, ISLES } from '../src/world.js';
const PORT = +process.env.PORT || 8742,
  FILE = process.env.FILE || './data/lights.json',
  ORIGINS = (process.env.ORIGINS || '').split(',').filter(Boolean),
  GAP = +(process.env.GAP ?? 1000),
  MAX = +(process.env.MAX || 40);
const LIFE = 14 * 864e5,
  NEW = 3,
  MOVES = 200,
  // A script can send whatever the page can send, so no single visitor or network may use up what belongs to everybody
  MINUTE = +(process.env.MINUTE ?? 20),
  GLOBAL = +(process.env.GLOBAL ?? 150),
  WIDE = 6, // new lights a day from one wider network
  FRESH = +(process.env.FRESH ?? 40), // new lights an hour from everybody
  PUSH = +(process.env.PUSH ?? 10); // of those, how many may push out an older light once the world is full
// If an old light stands on a spot that got reserved later, it moves to the nearest free one
const keep = (o, l) => {
  if (!Number.isFinite(l[3])) return o;
  if (!allowed(l[0], l[1], l[2])) {
    const p =
      Number.isInteger(l[0]) && l[0] >= 0 && l[0] <= ISLES.length && Math.abs(l[1]) < 999 && Math.abs(l[2]) < 999
        ? snap(l[0], l[0] ? ISLES[l[0] - 1][0] + l[1] / 2 : l[1] / 2, l[0] ? ISLES[l[0] - 1][2] + l[2] / 2 : l[2] / 2, c =>
            o.some(q => near(q, c)),
          )
        : null;
    if (!p) return o;
    l = [...p, ...l.slice(3)];
  }
  o.push(l);
  return o;
};
let db = { v: 2, total: 0, list: [] };
try {
  const d = JSON.parse(readFileSync(FILE, 'utf8'));
  db = {
    v: 2,
    total: d.total | 0,
    list: (d.v === 2 ? d.list : d.list.map(([s, i, j, ...r]) => [s, 4 * i + (s ? 0 : 2), 4 * j + (s ? 0 : 2), ...r])).reduce(
      keep,
      [],
    ),
  };
} catch (e) {
  if (e.code !== 'ENOENT') {
    console.error('cannot read the file, stopping:', e.message);
    process.exit(1);
  }
}
mkdirSync(dirname(FILE), { recursive: true });
const save = d => {
    try {
      writeFileSync(FILE + '.tmp', JSON.stringify(d));
      renameSync(FILE + '.tmp', FILE);
      db = d;
      return true;
    } catch (e) {
      console.error('saving failed:', e.message);
      return false;
    }
  },
  streams = new Map(),
  pub = l => [...l.slice(0, 4), l[4].slice(0, 8)],
  state = () => JSON.stringify({ total: db.total, list: db.list.map(pub) });
const push = t => {
    for (const r of streams.keys())
      if (r.writableLength > 65536) r.destroy();
      else r.write(t);
  },
  tell = m => push(`event: change\ndata: ${JSON.stringify({ total: db.total, ...m })}\n\n`);
let key = randomBytes(32),
  day = 0,
  who = new Map(),
  taken = new Set(), // taken away today: putting that one back is a move, not a new light
  recent = [],
  born = [];
const hash16 = v => createHmac('sha256', key).update(v).digest('base64url').slice(0, 16);
// [the visitor: an IPv4 address or an IPv6 /64, the network around it: /24 or /48]
const visitor = q => {
  const d = Math.floor(Date.now() / 864e5);
  if (d !== day) {
    day = d;
    key = randomBytes(32);
    who = new Map();
    taken = new Set();
  }
  let ip = String(q.headers['x-real-ip'] || q.socket.remoteAddress || '');
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  let part = ip.split('.').slice(0, 3);
  if (ip.includes(':')) {
    const [a, b] = ip.split('::'),
      l = a ? a.split(':') : [],
      r = b ? b.split(':') : [];
    part = [...l, ...Array(b === undefined ? 0 : Math.max(0, 8 - l.length - r.length)).fill('0'), ...r]
      .slice(0, 4)
      .map(x => parseInt(x, 16) || 0);
    ip = part.join(':');
    part.pop();
  }
  return [hash16(ip), hash16('net ' + part.join(':'))];
};
const prune = () => {
  const t = Date.now() - LIFE,
    old = db.list.filter(l => l[3] < t);
  if (old.length && save({ ...db, list: db.list.filter(l => l[3] >= t) })) tell({ del: old.map(l => l[4].slice(0, 8)) });
};
setInterval(prune, 36e5);
setInterval(() => push(': \n\n'), 25e3);
prune();
const server = http
  .createServer((q, r) => {
    const o = q.headers.origin,
      okO = !o || ORIGINS.includes(o),
      cors = o && okO ? { 'access-control-allow-origin': o, vary: 'origin' } : {},
      end = (c, b) => {
        r.writeHead(c, { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors });
        r.end(b || '');
      },
      u = q.url.split('?')[0];
    if (q.method === 'OPTIONS' && okO) {
      r.writeHead(204, { ...cors, 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' });
      return r.end();
    }
    if (q.method === 'GET' && u === '/api/lights') return end(200, state());
    if (q.method === 'GET' && u === '/api/stream') {
      const [v] = visitor(q);
      if (streams.size >= 300 || [...streams.values()].filter(x => x === v).length >= 6) return end(503);
      r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no', ...cors });
      r.write(`retry: 8000\nevent: all\ndata: ${state()}\n\n`);
      streams.set(r, v);
      return r.on('close', () => streams.delete(r));
    }
    if (q.method !== 'POST' || u !== '/api/lights') return end(404);
    if (!o || !okO || !/^application\/json/.test(q.headers['content-type'] || '')) return end(403);
    const parts = [];
    let size = 0;
    q.on('error', () => {});
    q.on('data', d => {
      size += d.length;
      if (size <= 160) parts.push(d);
      else if (!r.writableEnded) {
        r.setHeader('connection', 'close');
        end(413);
      }
    });
    q.on('end', () => {
      if (r.writableEnded) return;
      let a;
      try {
        a = JSON.parse(Buffer.concat(parts).toString());
      } catch {
        return end(400);
      }
      const at = a?.at,
        k = a?.key;
      if (
        (at !== null && (!Array.isArray(at) || at.length !== 3 || !at.every(Number.isInteger))) ||
        typeof k !== 'string' ||
        !/^[\w-]{20,40}$/.test(k)
      )
        return end(400);
      const t = Date.now(),
        [v, net] = visitor(q),
        w = who.get(v) || { n: 0, m: 0, t: 0, min: [] },
        g = who.get(net) || { n: 0 },
        h = createHash('sha256').update(k).digest('base64url').slice(0, 22),
        old = db.list.find(l => l[4] === h);
      recent = recent.filter(x => x > t - 6e4);
      born = born.filter(x => x > t - 36e5);
      w.min = w.min.filter(x => x > t - 6e4);
      if (t - w.t < GAP || w.min.length >= MINUTE || recent.length >= GLOBAL) return end(429);
      const full = db.list.length >= MAX,
        again = !old && taken.has(h),
        done = () => {
          w.min.push(t);
          w.t = t;
          who.set(v, w);
          recent.push(t);
        };
      if (at === null) {
        // Taking a light away always works, it only frees space
        if (old) {
          if (!save({ v: 2, total: Math.max(0, db.total - 1), list: db.list.filter(x => x !== old) })) return end(503);
          taken.add(h);
          tell({ del: [h.slice(0, 8)] });
        }
        done();
        return end(200, '{"at":null}');
      }
      if (
        old || again
          ? w.m >= MOVES || (again && full && born.length >= PUSH)
          : w.n >= NEW || g.n >= WIDE || born.length >= (full ? PUSH : FRESH)
      )
        return end(429);
      if (!allowed(...at)) return end(422);
      if (db.list.some(l => l !== old && near(l, at))) return end(409);
      const l = [...at.map(x => x + 0), t, h],
        next = [...db.list.filter(x => x !== old), l],
        gone = next.length > MAX ? [next.shift()] : [];
      if (!save({ v: 2, total: db.total + (old ? 0 : 1), list: next })) return end(503);
      taken.delete(h);
      if (old || again) {
        w.m++;
        if (gone.length) born.push(t);
      } else {
        w.n++;
        g.n++;
        born.push(t);
        who.set(net, g);
      }
      done();
      tell({ del: gone.map(l => l[4].slice(0, 8)), add: pub(l) });
      end(201, JSON.stringify({ at: pub(l) }));
    });
  })
  .listen(PORT, '127.0.0.1', () => console.log('lights on', PORT));
// Nobody gets to hold a half-sent request open
server.headersTimeout = 8000;
server.requestTimeout = 10000;
