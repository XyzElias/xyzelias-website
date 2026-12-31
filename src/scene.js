// Turns the world data into instanced blocks
import * as THREE from 'three';
import {
  S,
  GY,
  I0,
  I1,
  J0,
  J1,
  top,
  ISLES,
  isleCell,
  TREES,
  ISLE_TREES,
  HOUSES,
  MILL,
  SLAB,
  STEP,
  BED,
  FIRE,
  bind,
  hash,
  noise,
} from './world.js';
export const PAL = {
  pink: [0.98, 0.6, 0.67],
  amber: [1, 0.72, 0.45],
  teal: [0.36, 0.76, 0.75],
  white: [0.97, 0.94, 1],
  coral: [0.98, 0.5, 0.42],
  gold: [1, 0.82, 0.45],
  ink: [0.24, 0.2, 0.34],
  wood: [0.5, 0.38, 0.52],
};
let T = {};
export const dress = t => {
  T = t;
  Object.assign(PAL, t.pal);
};
const base = (() => {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.translate(0, -0.5, 0);
  return g;
})();
// Block: x, z = centre, y = top. f: 0 fixed, 1 ground, 2 floating, 3 island (lifts when touched)
export const box = (x, y, z, w, h, d, c, o = {}) => ({
  x,
  y,
  z,
  w,
  h,
  d,
  c,
  a: o.a || [0, 0, 0, 0],
  ax: o.ax ?? x,
  az: o.az ?? z,
  e: o.e || 0,
  f: o.f || 0,
  l: o.l || 0,
  s: o.s || 0,
});
const cell = (s, i, j) => {
  const [ax, az, l] = bind(s, i, j);
  return { f: s ? 3 : 1, ax, az, l, s };
};
const slim = (() => {
  const g = base.clone(),
    i = [...base.index.array];
  g.setIndex([...i.slice(0, 18), ...i.slice(24, 30)]);
  return g;
})(); // Ground: bottom and back faces are never seen
export function mesh(list, mat, cap = list.length, ground = false) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = (ground ? slim : base).index;
  g.setAttribute('position', base.attributes.position);
  g.setAttribute('normal', base.attributes.normal);
  const at = (n, k) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k);
      g.setAttribute(n, a);
      return a;
    },
    A = { iP: at('iP', 3), iS: at('iS', 3), iC: at('iC', 3), iA: at('iA', 4), iM: at('iM', 4), iL: at('iL', 2) },
    m = new THREE.Mesh(g, mat);
  m.set = l => {
    const b = new THREE.Box3(),
      v = new THREE.Vector3();
    l.forEach((q, i) => {
      A.iP.setXYZ(i, q.x, q.y, q.z);
      A.iS.setXYZ(i, q.w, q.h, q.d);
      A.iC.setXYZ(i, ...q.c);
      A.iA.setXYZW(i, ...q.a);
      A.iM.setXYZW(i, q.ax, q.az, q.e, q.f);
      A.iL.setXY(i, q.l, q.s);
      b.expandByPoint(v.set(q.x - q.w / 2, q.y - q.h, q.z - q.d / 2));
      b.expandByPoint(v.set(q.x + q.w / 2, q.y + 1.5, q.z + q.d / 2));
    });
    for (const a of Object.values(A)) a.needsUpdate = true;
    g.instanceCount = l.length;
    g.boundingSphere = l.length ? b.getBoundingSphere(new THREE.Sphere()) : new THREE.Sphere();
    g.boundingSphere.radius += 3;
  };
  m.pos = A.iP;
  m.size = A.iS;
  m.set(list);
  return m;
}
const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const fir = (x, y, z, kind, s, o) => {
  const c = [PAL.pink, PAL.amber, PAL.teal][kind],
    sn = [0.95, 0.97, 1],
    b = (dx, dy, dz, w, h, q, e = 0) => box(x + dx * s, y + dy * s, z + dz * s, w * s, h * s, w * s, q, { ...o, e }),
    l = [b(0, 1.6, 0, 0.6, 1.7, PAL.wood)];
  [
    [3.5, 3],
    [2.7, 4.3],
    [1.9, 5.6],
    [1, 6.8],
  ].forEach(([w, h], k) => {
    l.push(b(0, h, 0, w, 1.4, c), b(0, h + 0.16, 0, w * 0.94, 0.18, sn));
    for (const q of k < 3 ? [-1, 1] : [])
      l.push(
        b(
          q * w * 0.3,
          h - 0.55 - 0.25 * q,
          w * 0.5,
          0.26,
          0.26,
          [
            [1, 0.78, 0.36],
            [1, 0.42, 0.42],
            [0.55, 0.82, 1],
          ][(k + (q > 0 ? 1 : 0) + kind) % 3],
          1,
        ),
      );
  });
  l.push(b(0, 7.45, 0, 0.5, 0.5, [1, 0.84, 0.4], 1));
  return l;
};
const bare = (x, y, z, kind, s, o) => {
  const c = [PAL.pink, PAL.amber, PAL.teal][kind],
    k = hash(Math.round(x * 3), Math.round(z * 5)) > 0.5 ? 1 : -1,
    l = (dx, dy, w, h, d, q, dz = 0) => box(x + dx * s, y + dy * s, z + dz * s, w * s, h * s, d * s, q, o);
  return [
    l(0, 4.8, 0.66, 4.9, 0.66, PAL.wood),
    l(0.95 * k, 3.7, 1.5, 0.42, 0.42, PAL.wood),
    l(1.6 * k, 4.9, 0.42, 1.5, 0.42, PAL.wood),
    l(-0.85 * k, 4.6, 1.2, 0.38, 0.38, PAL.wood),
    l(-1.35 * k, 5.6, 0.38, 1.2, 0.38, PAL.wood),
    l(0.2 * k, 6, 0.4, 1.4, 0.4, PAL.wood),
    l(1.6 * k, 5.7, 1.3, 1, 1.3, c),
    l(-1.35 * k, 6.2, 1, 0.8, 1, mixc(c, PAL.white, 0.12)),
    l(0.2 * k, 6.7, 1.5, 1, 1.5, mixc(c, PAL.ink, 0.12)),
  ];
};
const tree = (x, y, z, kind, s, o) => {
  if (T.tree === 'fir') return fir(x, y, z, kind, s, o);
  if (T.tree === 'bare') return bare(x, y, z, kind, s, o);
  const c = [PAL.pink, PAL.amber, PAL.teal][kind],
    r = hash(Math.round(x * 3), Math.round(z * 5)),
    k = r > 0.5 ? 1 : -1,
    l = (dx, dy, dz, w, h, d, q) => box(x + dx * s, y + dy * s, z + dz * s, w * s, h * s, d * s, q, o);
  return [
    l(0, 2.8, 0, 0.62, 2.9, 0.62, PAL.wood),
    l(0, 5.4, 0, 3.3, 3, 3.3, c),
    l(1.35 * k, 4.5, 0.9, 1.9, 1.8, 1.9, mixc(c, PAL.white, 0.16)),
    l(-0.5 * k, 6.9, -0.3, 1.9, 1.6, 1.9, mixc(c, PAL.white, 0.1)),
    l(-1.6 * k, 4.1, -0.5, 1.4, 1.3, 1.4, mixc(c, PAL.ink, 0.12)),
  ];
};
export function ground() {
  // in strips, so only the visible part is drawn
  const parts = [];
  for (let i0 = I0; i0 < I1; i0 += 28) {
    const l = [];
    for (let i = i0; i < Math.min(I1, i0 + 28); i++)
      for (let j = J1 - 1; j >= J0; j--) {
        const x = 2 * i + 1,
          z = 2 * j + 1,
          y = top(i, j),
          n = noise(x / 16 + 40, z / 11),
          q = hash(i * 7, j * 13),
          front = z > 106;
        let c = mixc(T.ground[0], T.ground[1], Math.min(1, Math.max(0, n * 1.5 - 0.25)));
        if (front) c = mixc(c, T.ground[2], 0.45);
        c = c.map(v => v * (0.965 + q * 0.06));
        if (q > 0.982 && z < 100) c = mixc(c, T.accent ? T.accent[q > 0.991 ? 1 : 0] : q > 0.991 ? PAL.teal : PAL.pink, 0.75);
        l.push(
          box(x, y, z, S, y - GY + 13, S, c, {
            ...cell(0, i, j),
            a: [top(i + 1, j) - y, top(i - 1, j) - y, top(i, j + 1) - y, top(i, j - 1) - y],
          }),
        );
      }
    parts.push(l);
  }
  return parts;
}
export function props() {
  const l = [];
  for (const [i, j, k, s] of TREES) l.push(...tree(2 * i + 1, top(i, j), 2 * j + 1, k, s, cell(0, i, j)));
  // Houses: simple bodies, one roof, warm windows
  for (const [x, z, w, h, c] of HOUSES) {
    const i = (x - 1) / 2,
      j = (z - 1) / 2,
      y = top(i, j),
      o = cell(0, i, j);
    l.push(
      box(x, y + h, z, w, h + 4, w, PAL[c], o),
      box(x, y + h + 0.7, z, w + 0.9, 0.7, w + 0.9, PAL[c === 'coral' ? 'white' : 'coral'], o),
    );
    for (let a = 0; a * 3 + 2.4 < h; a++)
      for (const b of [-1, 1])
        if (hash(x + b, a * 7) > 0.22)
          l.push(box(x + b * w * 0.23, y + 2.6 + a * 3, z + w / 2 + 0.02, 1.1, 1.4, 0.16, PAL.gold, { ...o, e: 1 }));
  }
  // The windmill stays put
  const [mx, mz] = MILL,
    my = top((mx - 1) / 2, (mz - 1) / 2),
    o = { ...cell(0, (mx - 1) / 2, (mz - 1) / 2), l: 0 };
  l.push(
    box(mx, my + 5, mz, 5, 9, 5, PAL.white, o),
    box(mx, my + 9.6, mz, 4.1, 4.6, 4.1, PAL.white, o),
    box(mx, my + 13.6, mz, 3.3, 4, 3.3, PAL.white, o),
    box(mx, my + 14.8, mz, 3.9, 1.2, 3.9, PAL.coral, o),
    box(mx, my + 3, mz + 2.5, 1.2, 3, 0.2, PAL.gold, { ...o, e: 1 }),
  );
  l.mill = [mx, my + 12.2, mz + 2.3];
  l.push(box(SLAB[0], GY + STEP, SLAB[1], SLAB[2], STEP, SLAB[3], PAL.white));
  return l;
}
export const sails = () => {
  const l = [box(0, 0.45, 0, 0.9, 0.9, 0.8, PAL.coral)];
  for (const [a, b] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    l.push(a ? box(a * 3.9, 0.55, 0.2, 6.6, 1.1, 0.16, PAL.white) : box(0, b * 3.9 + 3.3, 0.2, 1.1, 6.6, 0.16, PAL.white));
  return l;
};
export function isle(n) {
  const [cx, cy, cz, r] = ISLES[n],
    l = [],
    H = (i, j) => isleCell(n, i, j);
  for (let i = -9; i <= 9; i++)
    for (let j = -9; j <= 9; j++) {
      const h = H(i, j);
      if (!h) continue;
      const q = hash(i * 5 + n, j * 11),
        x = cx + i * S,
        z = cz + j * S;
      let c = mixc(T.isle[0], T.isle[1], noise(i * 0.4 + n * 3, j * 0.4)).map(v => v * (0.97 + q * 0.05));
      if (q > 0.975 && n > 1) c = T.accent ? T.accent[1] : PAL.teal;
      l.push(box(x, cy, z, S, h, S, c, cell(n + 1, i, j)));
    }
  for (const [i, j, k, s] of ISLE_TREES(n)) if (H(i, j)) l.push(...tree(cx + i * S, cy, cz + j * S, k, s, cell(n + 1, i, j)));
  if (n === 1) {
    l.push(box(BED[0], -1.2, BED[1], BED[2], 0.8, BED[3], PAL.white));
    for (const [a, b] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ])
      l.push(box(FIRE[0] + a * 0.75, cy + 0.34, FIRE[2] + b * 0.75, 0.62, 0.34, 0.62, PAL.ink));
  }
  return l;
}
export function air(way = []) {
  // floating blocks and long, flat clouds, none of them inside anything that stands in the way
  const l = [],
    m = 1.2, // they bob a little
    free = (...q) =>
      q.every(
        a =>
          !way.some(
            b =>
              Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m &&
              Math.abs(a.z - b.z) < (a.d + b.d) / 2 + m &&
              a.y + m > b.y - b.h &&
              a.y - a.h - m < b.y,
          ),
      ) && l.push(...q),
    R = (a, b) => hash(a * 17 + 3, b * 29 + 5);
  for (let n = 0; n < 46; n++) {
    const x = -124 + R(n, 1) * 150,
      s = 0.45 + R(n, 4) * 0.9;
    free(
      box(x, GY + 6 + R(n, 2) * 11, 70 + R(n, 3) * 30, s, s, s, [PAL.teal, PAL.pink, PAL.gold, PAL.white][n % 4], {
        f: 2,
        e: n % 4 === 2 ? 0.8 : 0,
      }),
    );
  }
  for (let n = 0; n < 34; n++) {
    const a = R(n, 6) * 6.28,
      d = 18 + R(n, 7) * 18,
      s = 0.5 + R(n, 9) * 1.1;
    free(
      box(Math.cos(a) * d, Math.sin(a) * d, 92 - R(n, 8) * 105, s, s, s, [PAL.teal, PAL.pink, PAL.gold, PAL.white][n % 4], {
        f: 2,
        e: n % 4 === 2 ? 0.8 : 0,
      }),
    );
  }
  for (let n = 0; n < 16; n++) {
    const x = -112 + R(n, 11) * 180,
      y = -52 + R(n, 12) * 40,
      w = 9 + R(n, 13) * 14;
    if (Math.abs(x) < w / 2 + 16 && Math.abs(y) < 18) continue;
    const z = 6 + R(n, 14) * 50;
    free(box(x, y, z, w, 1.3, 5, PAL.white, { f: 2 }), box(x + w * 0.16, y + 1.1, z, w * 0.5, 1.1, 3.6, PAL.white, { f: 2 }));
  }
  return l;
}
export const frame = c => {
  const o = 9.5,
    t = 0.9,
    k = { e: 0.92 };
  return [
    box(0, o, 0, 2 * o, t, t, c, k),
    box(0, -o + t, 0, 2 * o, t, t, c, k),
    box(-o + t / 2, o - t, 0, t, 2 * o - 2 * t, t, c, k),
    box(o - t / 2, o - t, 0, t, 2 * o - 2 * t, t, c, k),
  ];
};
