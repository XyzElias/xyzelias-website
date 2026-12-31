import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync } from 'fs';
import { createHash } from 'crypto';
const F = 'node_modules/@fontsource-variable/';
const OUT = process.env.BAKE ? 'dist-bake' : 'dist';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
cpSync('public', OUT, { recursive: true });
cpSync(F + 'big-shoulders-display/files/big-shoulders-display-latin-wght-normal.woff2', OUT + '/display.woff2');
cpSync(F + 'hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2', OUT + '/text.woff2');
await build({
  entryPoints: ['src/main.js', 'src/style.css'],
  bundle: true,
  minify: true,
  format: 'esm',
  outdir: OUT,
  external: ['*.woff2'],
  legalComments: 'none',
  define: {
    BAKE: process.env.BAKE ? 'true' : 'false',
    // changes with the shadows, so no browser keeps an old one next to a new scene
    SHADE: JSON.stringify(
      ['wave', 'laptop', 'cool', 'goober']
        .reduce((h, n) => h.update(readFileSync(`public/shadow-${n}.webp`)), createHash('md5'))
        .digest('hex')
        .slice(0, 8),
    ),
  },
});
let h = readFileSync('src/index.html', 'utf8').replaceAll('%ORIGIN%', process.env.ORIGIN || '');
for (const f of ['main.js', 'style.css'])
  h = h.replace(
    '/' + f,
    `/${f}?v=${createHash('md5')
      .update(readFileSync(OUT + '/' + f))
      .digest('hex')
      .slice(0, 8)}`,
  );
writeFileSync(OUT + '/index.html', h);
if (process.env.ORIGIN) {
  const o = process.env.ORIGIN;
  writeFileSync(OUT + '/robots.txt', `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${o}/sitemap.xml\n`);
  writeFileSync(
    OUT + '/sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${o}/</loc></url></urlset>\n`,
  );
}

await build({
  entryPoints: ['server/lights.js'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: 'server/dist/lights.mjs',
  legalComments: 'none',
});
