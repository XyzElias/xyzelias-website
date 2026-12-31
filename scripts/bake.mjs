// Paints public/shadow-*.webp. Only needed after changing a pose or the sun. Needs playwright-core and a Chromium:
// CHROMIUM=/usr/bin/chromium node scripts/bake.mjs
import { execSync } from 'child_process';
import { createReadStream, existsSync, rmSync, writeFileSync } from 'fs';
import http from 'http';
import { createRequire } from 'module';
const { chromium } = createRequire(process.env.PLAYWRIGHT || import.meta.url)('playwright-core'),
  type = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml' };
execSync('node build.mjs', { env: { ...process.env, BAKE: '1' } });
const server = http
    .createServer((q, r) => {
      const f = 'dist-bake' + q.url.split('?')[0].replace(/\/$/, '/index.html');
      if (!existsSync(f)) return r.writeHead(404).end();
      r.writeHead(200, { 'content-type': type[f.split('.').pop()] || 'application/octet-stream' });
      createReadStream(f).pipe(r);
    })
    .listen(0),
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  }),
  page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.goto(`http://localhost:${server.address().port}/`);
await page.waitForFunction(() => Object.keys(window.__bake || {}).length === 4, null, { timeout: 120000 });
for (const [n, d] of Object.entries(await page.evaluate(() => window.__bake))) {
  const b = Buffer.from(d.split(',')[1], 'base64');
  writeFileSync(`public/shadow-${n}.webp`, b);
  console.log(n, b.length);
}
await browser.close();
server.close();
rmSync('dist-bake', { recursive: true });
