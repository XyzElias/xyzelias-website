// Tests the lights service: one light per browser, limits, stars, live stream, restart
import { spawn } from 'child_process';
import { mkdtempSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import { allowed, snap } from '../src/world.js';
const F = mkdtempSync(tmpdir() + '/li-') + '/l.json',
  P = +process.env.TEST_PORT || 8749,
  U = `http://127.0.0.1:${P}/api`,
  O = 'http://ok.test',
  start = async (more = {}) => {
    const c = spawn('node', ['server/dist/lights.mjs'], {
      env: { ...process.env, PORT: P, FILE: F, ORIGINS: O, GAP: 60, MAX: 6, PUSH: 40, ...more },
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
  ok('flood is capped', n <= 36 && n > 5);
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
  // Trying to break it
  c.kill();
  await wait(200);
  c = await start({ GAP: 0, MINUTE: 5, FRESH: 1000, MAX: 40, GLOBAL: 1000 });
  const before = JSON.stringify(await get()),
    k = '","key":"' + K('q') + '"}';
  const bad = [
    '{"at":[1e308,1,1],"key":"' + K('q') + '"}',
    '{"at":[0,1.5,218],"key":"' + K('q') + '"}',
    '{"at":[-1,0,218],"key":"' + K('q') + '"}',
    '{"at":[99,0,0],"key":"' + K('q') + '"}',
    '{"at":[0,-314],"key":"' + K('q') + '"}',
    '{"at":{"length":3,"0":0},"key":"' + K('q') + '"}',
    '{"at":[0,[1],218],"key":"' + K('q') + '"}',
    '{"at":["<img src=x onerror=alert(1)>",0,0' + k,
    '{"at":[0,0,0],"key":"../../../../etc/passwd"}',
    '{"at":[0,0,0],"key":{"$ne":null}}',
    '{"__proto__":{"at":[0,0,0]}}',
    '[]',
    '"x"',
    '',
    '{'.repeat(150),
    '\u0000\uffff',
  ];
  const codes = await Promise.all(bad.map((b, i) => raw(b, `5.5.${i}.1`)));
  ok(
    'garbage is refused: ' + codes.join(' '),
    codes.every(x => x === 400 || x === 422),
  );
  ok(
    'too long 413',
    (await raw('x'.repeat(161), '5.6.1.1')) === 413 && (await raw('ä'.repeat(5000), '5.6.2.1').catch(() => 413)) === 413,
  );
  ok(
    'other methods 404',
    (await Promise.all(['PUT', 'DELETE', 'PATCH'].map(m => fetch(U + '/lights', { method: m }).then(r => r.status)))).every(
      x => x === 404,
    ),
  );
  ok(
    'without origin 403',
    (await fetch(U + '/lights', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then(
      r => r.status,
    )) === 403,
  );
  ok('nothing changed by any of it', JSON.stringify(await get()) === before);
  const id = z.list[5][4],
    steal = await raw(JSON.stringify({ at: free[2], key: (id + 'x'.repeat(24)).slice(0, 24) }), '6.6.6.6');
  ok('the public id does not move a light', (await get()).list.some(l => l[4] === id && l[1] === z.list[5][1]) && steal !== 500);
  const spots = [];
  for (let X = -398; X < 60; X += 5) if (allowed(0, X, 206)) spots.push([0, X, 206]);
  const race = await Promise.all(Array.from({ length: 12 }, (_, i) => post(spots[0], 'race' + i, `8.${i}.1.1`)));
  ok(
    'twelve at once on one spot, one wins',
    race.filter(x => x === 201).length === 1 && race.filter(x => x === 409).length === 11,
  );
  const one = [];
  for (let i = 0; i < 9; i++) one.push(await post(spots[2 + (i % 2)], 'busy', '4.4.4.4'));
  ok('one visitor is slowed down', one.filter(x => x === 201).length === 5);
  ok('everybody else is not', (await post(spots[6], 'other', '4.9.4.4')) === 201);
  let nets = 0;
  for (let i = 0; i < 20; i++) if ((await post(spots[8 + i], 'net' + i, `2001:db9:7:${i}::1`)) === 201) nets++;
  ok('changing addresses inside one network stops at 6', nets === 6);
  // Taking a light away
  const T = '2.2.2.2',
    mine = () => get().then(d => d.total + ' ' + d.list.length),
    was = await mine(),
    at = spots[60];
  ok('leave one', (await post(at, 'away', T)) === 201);
  const kept = JSON.stringify(await get());
  ok('nobody else can take it away', (await post(null, 'guess', '2.3.2.2')) === 200 && JSON.stringify(await get()) === kept);
  ok('foreign origin cannot either', (await post(null, 'away', T, { origin: 'http://evil.test' })) === 403);
  ok('take it away, no star stays behind', (await post(null, 'away', T)) === 200 && (await mine()) === was);
  ok('put it back', (await post(at, 'away', T)) === 201);
  await wait(10);
  ok('twice is fine', (await post(null, 'away', T)) === 200 && (await post(null, 'away', T)) === 200 && (await mine()) === was);
  c.kill();
  await wait(200);
  c = await start({ GAP: 0, PUSH: 3 });
  const old = await get();
  let more = 0;
  for (let i = 0; i < 15; i++) if ((await post(spots[30 + i], 'wash' + i, `3.${i}.1.1`)) === 201) more++;
  ok(
    'a flood from everywhere cannot wash the lights away',
    more === 3 && (await get()).list.filter(l => old.list.some(o => o[4] === l[4])).length === old.list.length - 3,
  );
} finally {
  c.kill();
}
