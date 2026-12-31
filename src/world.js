// The block world as plain data. The browser and the lights service work with the same numbers.
export const S = 2,
  GY = -72;
export const hash = (a, b) => {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const ss = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
export const noise = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = ss(0, 1, x - i),
    v = ss(0, 1, y - j),
    m = (a, b, t) => a + (b - a) * t;
  return m(m(hash(i, j), hash(i + 1, j), u), m(hash(i, j + 1), hash(i + 1, j + 1), u), v);
};
export const I0 = -110,
  I1 = 30,
  J0 = 30,
  J1 = 62; // Ground grid, cell (i, j) is centred at (2i + 1, 2j + 1)
// Ground height: a flat stage in front, calm steps behind it
export const rise = (x, z) => {
  if (z > 106) return 0;
  const t = ss(106, 44, z),
    n = noise(x / 19, z / 15) * 0.65 + noise(x / 8 + 9, z / 8) * 0.35,
    v =
      t * (n * 17 - 2.5) * (1 - 0.45 * Math.exp(-(((x + 162) / 42) ** 2))) +
      ss(107, 96, z) * hash(Math.round(x), Math.round(z)) * 1.2;
  return Math.round(v * 2) / 2;
};
const FLAT = new Map(); // Foundations: the ground is level under the houses and the mill
export const top = (i, j) => GY + (FLAT.get(i + ',' + j) ?? rise(2 * i + 1, 2 * j + 1));
// Floating islands: x, y (top), z, radius
export const ISLES = [
  [5, -37, 109, 8.5],
  [1, -2, -14, 15],
  [-28, -52, 86, 6], // clear of the windmill's sails
  [21, -47, 90, 7],
  [-19, -30, 82, 8],
  [25, -21, 78, 8],
  [-23, -8, 58, 7],
  [24, 6, 36, 7],
  [-25, 2, 14, 6],
  [27, -9, 2, 6],
];
export const isleCell = (n, i, j) => {
  const [, , , r] = ISLES[n],
    q = (Math.hypot(i, j) * S) / r + (noise(i * 0.7 + n * 9, j * 0.7) - 0.5) * 0.4;
  return q > 1 ? 0 : Math.round((1 + Math.pow(1 - q, 0.8) * r * (0.7 + 0.7 * hash(i + n * 31, j))) * 2) / 2;
};
// Trees: [x, z, kind, size] on the ground
export const TREES = (() => {
  const o = [
    [-71, 50, 2, 1.15],
    [-66, 51, 0, 0.85],
    [-60, 50, 1, 1],
    [-52, 51, 0, 1.2],
    [-47, 49, 2, 0.9],
    [-28, 50, 1, 1.05],
    [-22, 51, 2, 1.1],
    [-15, 50, 0, 1],
    [4, 50, 1, 1],
  ].map(([i, j, k, s]) => [i, j, k, s]);
  for (let j = J0 + 2; j < 50; j++)
    for (let i = I0 + 3; i < I1 - 3; i++) {
      if (hash(i * 3, j * 7) > 0.05 * (0.4 + 1.3 * noise(i / 7, j / 7))) continue;
      const d = 120 - 2 * j,
        a = Math.abs(2 * i + 161);
      if (a < d * 0.8 + 4 && rise(2 * i + 1, 2 * j + 1) + 8 > d * 0.11) continue;
      if (o.some(t => Math.abs(t[0] - i) < 3 && Math.abs(t[1] - j) < 3)) continue;
      o.push([i, j, Math.floor(hash(j, i) * 3), 0.75 + hash(i, j) * 0.6]);
    }
  return o;
})();
// Houses: [x, z, width, height, colour]. Cells under a tree or house always move as one piece
export const HOUSES = [
    [-128, 87, 5.6, 6, 'white'],
    [-119, 81, 5, 9, 'amber'],
    [-104, 88, 5.6, 5, 'white'],
    [-59, 88, 5.6, 7, 'white'],
    [-50, 83, 5, 11, 'coral'],
    [-42, 89, 5.6, 5, 'white'],
    [4, 84, 5.6, 8, 'white'],
  ].map(([x, z, ...r]) => [2 * Math.floor(x / 2) + 1, 2 * Math.floor(z / 2) + 1, ...r]),
  MILL = [-19, 91];
for (const [x, z] of [...HOUSES, MILL]) {
  const i = (x - 1) / 2,
    j = (z - 1) / 2,
    y = rise(x, z);
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) FLAT.set(i + a + ',' + (j + b), y);
}
for (let n = TREES.length - 1; n >= 0; n--) {
  const x = 2 * TREES[n][0] + 1,
    z = 2 * TREES[n][1] + 1;
  if (
    HOUSES.some(h => Math.abs(x - h[0]) < h[2] / 2 + 3.2 && Math.abs(z - h[1]) < h[2] / 2 + 3.2) ||
    Math.hypot(x - MILL[0], z - MILL[1]) < 7 ||
    (Math.abs(x + 146) < 12 && Math.abs(z - 84) < 5)
  )
    TREES.splice(n, 1);
}
export const ISLE_TREES = n =>
  n === 0
    ? [
        [4, -1, 0, 1],
        [-4, 0, 1, 0.7],
      ]
    : n === 1
      ? [
          [4, -2, 0, 1.75],
          [-4, -2, 1, 1.35],
          [-1, -4, 2, 1.7],
          [6, 2, 1, 0.8],
          [-6, 1, 0, 0.9],
        ]
      : [[-1, 0, n % 3, 0.8 + (n % 2) * 0.3]];
export const SLAB = [-77.4, 110.4, 6.2, 5],
  STEP = 0.3, // its height
  BED = [2.9, -8.3, 4, 4],
  FIRE = [-0.1, -2, -10];
// Areas with calm ground: [surface, x, z, half width, half depth]
const REST = [
  [0, -157.4, 113, 0.9, 0.5],
  [0, SLAB[0], SLAB[1], 3.1, 2.5],
  [0, ...MILL, 2.6, 2.6],
  [1, 2.6, 112.4, 0.9, 0.5],
  [2, BED[0], BED[1], 2, 2],
  [2, FIRE[0], FIRE[2], 1.1, 1.1],
];
// Spots for seasonal things, lights never stand here: [surface, x, z, 1 = landscape only, 2 = portrait only]
export const SPOTS = [
  [0, -153, 109],
  [0, -141, 107],
  [0, -121, 109],
  [0, -103, 107],
  [0, -69, 109],
  [0, -57, 107],
  [0, -37, 109],
  [0, -13, 107],
  [1, -1, 107],
  [2, 1, -14],
  [2, 7, -14, 1],
  [1, 5, 105, 2],
  [2, 5, -14, 2],
];
const spot = new Set(
  SPOTS.map(([s, x, z]) =>
    s
      ? [s, Math.round((x - ISLES[s - 1][0]) / S), Math.round((z - ISLES[s - 1][2]) / S)].join()
      : [0, Math.floor(x / 2), Math.floor(z / 2)].join(),
  ),
);
const CALM = [...REST, [0, -158.4, 114, 2, 1.3], [1, 1.6, 113.4, 2, 1.3]]; // the character's shadow falls here as well
const ground = new Map(),
  isles = new Map();
for (const [x, z, w] of HOUSES)
  for (let i = Math.floor((x - w / 2 - 0.5) / 2); i <= Math.floor((x + w / 2 + 0.49) / 2); i++)
    for (let j = Math.floor((z - w / 2 - 0.5) / 2); j <= Math.floor((z + w / 2 + 0.49) / 2); j++)
      ground.set(i + ',' + j, [x, z, 0.4]);
for (const [i, j] of TREES) ground.set(i + ',' + j, [2 * i + 1, 2 * j + 1, 0.8]);
ISLES.forEach(([cx, , cz], n) => {
  for (const [i, j] of ISLE_TREES(n)) isles.set(n + 1 + ',' + i + ',' + j, [cx + i * S, cz + j * S, 0.8]);
});
// How a cell moves: anchor x, anchor z, amount from 0 to 1
export function bind(s, i, j) {
  const [x, , z] = cellAt(s, i, j),
    o = (s ? isles.get([s, i, j].join()) : ground.get(i + ',' + j)) || [x, z, 1];
  let l = o[2];
  for (const [t, a, b, w, d] of CALM)
    if (t === s) l = Math.min(l, ss(0, 3.2, Math.max(Math.abs(o[0] - a) - w - 1, Math.abs(o[1] - b) - d - 1)));
  return [o[0], o[1], l];
}
export const cellAt = (s, i, j) =>
  s ? [ISLES[s - 1][0] + i * S, ISLES[s - 1][1], ISLES[s - 1][2] + j * S] : [2 * i + 1, top(i, j), 2 * j + 1];
// Lights sit on half units: (surface, X, Z). Three by three spots per cell, always fully on one block
export const cellOf = (s, X, Z) => (s ? [Math.round(X / 4), Math.round(Z / 4)] : [Math.floor(X / 4), Math.floor(Z / 4)]);
export function place(s, X, Z) {
  const [i, j] = cellOf(s, X, Z),
    c = cellAt(s, i, j);
  return s ? [ISLES[s - 1][0] + X / 2, c[1], ISLES[s - 1][2] + Z / 2] : [X / 2, c[1], Z / 2];
}
export function allowed(s, X, Z) {
  if (![s, X, Z].every(Number.isInteger) || s < 0 || s > ISLES.length || Math.abs(X) > 999 || Math.abs(Z) > 999) return false;
  const [i, j] = cellOf(s, X, Z),
    m = v => ((v % 4) + 4) % 4;
  if (m(X) === (s ? 2 : 0) || m(Z) === (s ? 2 : 0)) return false;
  const [x, , z] = place(s, X, Z);
  if (
    s
      ? !isleCell(s - 1, i, j) || isles.has([s, i, j].join())
      : i <= I0 + 2 || i >= I1 - 2 || j < 36 || z > 115.2 || ground.has(i + ',' + j)
  )
    return false;
  if ((s === 1 && z > 115.5) || (s === 2 && z > -3.6)) return false;
  if (spot.has([s, i, j].join())) return false;
  return !REST.some(([t, a, b, w, d]) => t === s && Math.abs(x - a) < w + 0.6 && Math.abs(z - b) < d + 0.6);
}
export const near = (a, b) => a[0] === b[0] && Math.hypot(a[1] - b[1], a[2] - b[2]) < 2.3;
// Nearest free spot around a click, in world units
export function snap(s, x, z, used) {
  const X0 = s ? (x - ISLES[s - 1][0]) * 2 : x * 2,
    Z0 = s ? (z - ISLES[s - 1][2]) * 2 : z * 2;
  let best,
    bd = 1e9;
  for (let X = Math.round(X0) - 9; X <= X0 + 9; X++)
    for (let Z = Math.round(Z0) - 9; Z <= Z0 + 9; Z++) {
      const d = (X - X0) ** 2 + (Z - Z0) ** 2,
        c = [s, X, Z];
      if (d < bd && allowed(...c) && !used(c)) {
        bd = d;
        best = c;
      }
    }
  return best;
}
