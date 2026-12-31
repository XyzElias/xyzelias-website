import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync } from 'fs';
import { createHash } from 'crypto';
const F = 'node_modules/@fontsource-variable/';
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
cpSync('public', 'dist', { recursive: true });
cpSync(F + 'big-shoulders-display/files/big-shoulders-display-latin-wght-normal.woff2', 'dist/display.woff2');
cpSync(F + 'hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2', 'dist/text.woff2');
await build({
  entryPoints: ['src/main.js', 'src/style.css'],
  bundle: true,
  minify: true,
  format: 'esm',
  outdir: 'dist',
  external: ['*.woff2'],
  legalComments: 'none',
});
let h = readFileSync('src/index.html', 'utf8').replaceAll('%ORIGIN%', process.env.ORIGIN || '');
for (const f of ['main.js', 'style.css'])
  h = h.replace(
    '/' + f,
    `/${f}?v=${createHash('md5')
      .update(readFileSync('dist/' + f))
      .digest('hex')
      .slice(0, 8)}`,
  );
writeFileSync('dist/index.html', h);

await build({
  entryPoints: ['server/lights.js'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: 'server/dist/lights.mjs',
  legalComments: 'none',
});
