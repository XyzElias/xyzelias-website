// Tests the lights service: one light per browser, limits, stars, live stream, restart
import { spawn } from 'child_process';
import { mkdtempSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import { allowed, snap } from '../src/world.js';
const F = mkdtempSync(tmpdir() + '/li-') + '/l.json',
  P = 8743,
  U = `http://127.0.0.1:${P}/api`,
  O = 'http://ok.test',
  start = async () => {
    const c = spawn('node', ['server/dist/lights.mjs'], {
      env: { ...process.env, PORT: P, FILE: F, ORIGINS: O, GAP: 60, MAX: 6 },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    await new Promise(r => c.stdout.once('data', r));
    return c;
  };
const ok = (n, v) => {
    console.log(v ? 'ok  ' : 'FAIL', n);
    if (!v) process.exitCode = 1;
  },
  K = n => ('schluessel-' + n).padEnd(24, 'x'),
  raw = (b, ip = '1.1.1.1', h = {}) =>
    fetch(U + '/lights', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: O, 'x-real-ip': ip, ...h },
      body: b,
    }).then(r => r.status),
  post = (at, k, ip, h) => raw(JSON.stringify({ at, key: K(k) }), ip, h),
  wait = t => new Promise(r => setTimeout(r, t)),
  get = () => fetch(U + '/lights').then(r => r.json());
const free = [];
for (let X = -398; X < 60; X += 5) if (allowed(0, X, 218)) free.push([0, X, 218]);
let c = await start();
try {
  const ac = new AbortController(),
    es = await fetch(U + '/stream', { signal: ac.signal }),
    rd = es.body.getReader();
  let got = '';
  (async () => {
    try {
      for (;;) {
        const { value, done } = await rd.read();
        if (done) break;
        got += new TextDecoder().decode(value);
      }
    } catch {}
  })();
  ok('place', (await post(free[0], 'a')) === 201);
  ok('too fast 429', (await post(free[1], 'a')) === 429);
  await wait(80);
  ok('move', (await post(free[1], 'a')) === 201);
  let s = await get();
  ok('stays exactly one', s.list.length === 1 && s.total === 1 && s.list[0][1] === free[1][1]);
  await wait(80);
  ok('taken 409', (await post(free[1], 'b')) === 409);
  ok('blocked spot 422', (await post([0, 900, 218], 'b')) === 422);
  ok('text 400', (await raw('{"at":["x",1,2],"key":"' + K(1) + '"}')) === 400);
  ok('no key 400', (await raw('{"at":[0,1,2]}')) === 400);
  ok('null 400', (await raw('null')) === 400);
  ok('foreign origin 403', (await post(free[3], 'c', '9.9.9.9', { origin: 'http://evil.test' })) === 403);
  for (const k of ['b', 'c']) {
    await wait(80);
    ok('another device ' + k, (await post(free[k.charCodeAt(0) - 90], k)) === 201);
  }
  await wait(80);
  ok('fourth new light per address 429', (await post(free[14], 'd')) === 429);
  await wait(80);
  ok('IPv6', (await post(free[15], 'e', '2001:db8:1:2::5')) === 201);
  ok('same /64 429', (await post(free[16], 'f', '2001:db8:1:2:9::9')) === 429);
  let n = 0;
  for (let i = 0; i < 60; i++) if ((await post(free[(17 + i) % free.length], 'z' + i, `7.7.${i}.1`)) === 201) n++;
  s = await get();
  ok('flood is capped', n <= 37);
  ok('at most 6 in the world, rest are stars', s.list.length === 6 && s.total === n + 4);
  await wait(100);
  ok('stream reports everything', (got.match(/event: change/g) || []).length === n + 5 && /event: all/.test(got));
  const f = readFileSync(F, 'utf8');
  ok('no address and no key on disk', !/1\.1\.1|2001|7\.7\./.test(f));
  ok(
    'full key hash stays internal',
    s.list.every(l => l.length === 5 && l[4].length === 8),
  );
  ac.abort();
  c.kill();
  await wait(200);
  c = await start();
  const z = await get();
  ok('survives a restart', z.list.length === 6 && z.total === s.total);
  ok('snapping finds a spot', allowed(...snap(0, -157, 113, () => false)));
} finally {
  c.kill();
}
