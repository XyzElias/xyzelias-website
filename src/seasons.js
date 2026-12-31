// Seasons: colours, weather and things to click. The visitor's date decides which one is active.
import { box, PAL } from './scene.js';
import { hash } from './world.js';
const easter = y => {
  const a = y % 19,
    b = Math.floor(y / 100),
    c = y % 100,
    d = Math.floor(b / 4),
    e = b % 4,
    g = Math.floor((8 * b + 13) / 25),
    h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4),
    k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451),
    n = h + l - 7 * m + 114;
  return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1);
};
const DEFAULT = {
  when: 'the rest of the year',
  sky: [
    [1, 0.74, 0.56],
    [0.95, 0.5, 0.46],
    [0.52, 0.29, 0.5],
    [0.27, 0.19, 0.42],
  ],
  night: [
    [0.19, 0.19, 0.39],
    [0.045, 0.05, 0.145],
  ],
  sun: [
    [1, 0.52, 0.4],
    [1, 0.86, 0.62],
    [0.34, 0.17, 0.06],
  ],
  light: [1, 1, 1],
  dusk: 0,
  ground: [
    [0.6, 0.58, 0.93],
    [0.86, 0.66, 0.86],
    [0.86, 0.81, 1],
  ],
  isle: [
    [0.66, 0.63, 0.95],
    [0.86, 0.72, 0.93],
  ],
  accent: null,
  tree: 'round',
  pal: {},
  title: ['#ffd9b0', [236, 104, 112], [150, 62, 128]],
  sparks: [0x4fe0cf, 0xffa86a, 0xffd87a, 0xff9ab0, 0xb9a8ff],
  css: {},
  say: {},
};
export const THEMES = {
  default: DEFAULT,
  newyear: {
    when: '28 Dec to 6 Jan',
    active: (m, d) => (m === 12 && d >= 28) || (m === 1 && d <= 6),
    dusk: 0.8,
    sky: [
      [0.62, 0.46, 0.62],
      [0.36, 0.28, 0.52],
      [0.17, 0.15, 0.38],
      [0.08, 0.07, 0.22],
    ],
    night: [
      [0.2, 0.18, 0.4],
      [0.035, 0.035, 0.12],
    ],
    sun: DEFAULT.sun,
    light: [1.04, 1, 1.02],
    ground: [
      [0.5, 0.5, 0.88],
      [0.68, 0.54, 0.84],
      [0.72, 0.68, 0.98],
    ],
    isle: [
      [0.56, 0.54, 0.9],
      [0.74, 0.62, 0.9],
    ],
    tree: 'round',
    pal: { pink: [0.86, 0.52, 0.78], amber: [1, 0.78, 0.42], teal: [0.42, 0.66, 0.9] },
    title: ['#ffd884', [226, 158, 62], [122, 70, 110]],
    sparks: [0xffd87a, 0xfff0c0, 0xff9ab0, 0x7fd8ff, 0xc9a8ff],
    css: { '--gold': '#ffd25e' },
    weather: 'confetti',
    toy: () => 'rocket',
    shape: 2,
    say: {
      wave: ['Happy New Year!', 'Click a rocket. Trust me.'],
      cool: ['New year, same cube. It turns.'],
      goober: ['Best seat for the fireworks.'],
    },
  },
  valentine: {
    when: '12 to 15 Feb',
    active: (m, d) => m === 2 && d >= 12 && d <= 15,
    sky: [
      [1, 0.8, 0.74],
      [1, 0.58, 0.62],
      [0.78, 0.36, 0.56],
      [0.42, 0.2, 0.44],
    ],
    night: [
      [0.27, 0.15, 0.36],
      [0.075, 0.04, 0.14],
    ],
    sun: [
      [1, 0.46, 0.52],
      [1, 0.86, 0.8],
      [0.34, 0.12, 0.12],
    ],
    light: [1.03, 0.98, 1],
    ground: [
      [0.84, 0.6, 0.84],
      [1, 0.7, 0.78],
      [1, 0.84, 0.9],
    ],
    isle: [
      [0.8, 0.58, 0.86],
      [0.98, 0.72, 0.84],
    ],
    tree: 'round',
    pal: { pink: [1, 0.5, 0.62], amber: [1, 0.74, 0.76], teal: [0.94, 0.36, 0.48] },
    title: ['#ffd0d6', [238, 72, 112], [140, 40, 110]],
    sparks: [0xff5f8a, 0xff9ab0, 0xffd0dc, 0xff7a6a, 0xffc0f0],
    css: { '--gold': '#ff9db4' },
    weather: 'petals',
    toy: () => 'heart',
    shape: 1,
    say: {
      wave: ['The hearts pop if you click them.', 'Leave a light for someone.'],
      goober: ['You scrolled all this way for me?'],
    },
  },
  easter: {
    when: 'the week before Easter to Easter Monday',
    active: (m, d, y) => {
      const e = easter(y),
        t = Math.round((new Date(y, m - 1, d) - e) / 864e5);
      return t >= -7 && t <= 1;
    },
    sky: [
      [1, 0.93, 0.8],
      [0.98, 0.8, 0.76],
      [0.68, 0.72, 0.9],
      [0.46, 0.58, 0.86],
    ],
    night: [
      [0.22, 0.24, 0.44],
      [0.055, 0.07, 0.17],
    ],
    sun: [
      [1, 0.8, 0.56],
      [1, 0.96, 0.8],
      [0.22, 0.16, 0.06],
    ],
    light: [1.02, 1.05, 0.98],
    ground: [
      [0.6, 0.82, 0.66],
      [0.8, 0.88, 0.62],
      [0.8, 0.93, 0.76],
    ],
    isle: [
      [0.62, 0.8, 0.7],
      [0.82, 0.88, 0.7],
    ],
    accent: [
      [1, 0.8, 0.88],
      [1, 0.9, 0.55],
    ],
    tree: 'round',
    pal: { pink: [1, 0.76, 0.86], amber: [1, 0.9, 0.62], teal: [0.96, 0.92, 1], coral: [0.72, 0.62, 0.96] },
    title: ['#fff0c8', [142, 122, 226], [74, 84, 160]],
    sparks: [0xffb3d1, 0xffe08a, 0xa8f0c0, 0xb9a8ff, 0x9fe0ff],
    css: { '--gold': '#ffdc7a' },
    weather: 'petals',
    toy: () => 'egg',
    shape: 2,
    say: {
      wave: ['I hid some eggs along the way.', 'Click an egg to collect it.'],
      cool: ['Eggs up here too? Maybe.'],
      goober: ['Did you find every egg?'],
    },
  },
  halloween: {
    when: '24 Oct to 1 Nov',
    active: (m, d) => (m === 10 && d >= 24) || (m === 11 && d === 1),
    sky: [
      [1, 0.56, 0.22],
      [0.8, 0.3, 0.24],
      [0.36, 0.15, 0.36],
      [0.13, 0.08, 0.22],
    ],
    night: [
      [0.2, 0.13, 0.3],
      [0.04, 0.025, 0.09],
    ],
    sun: [
      [1, 0.42, 0.14],
      [1, 0.74, 0.36],
      [0.38, 0.14, 0.02],
    ],
    light: [0.98, 0.92, 0.98],
    ground: [
      [0.36, 0.3, 0.56],
      [0.5, 0.34, 0.56],
      [0.52, 0.42, 0.68],
    ],
    isle: [
      [0.38, 0.33, 0.6],
      [0.52, 0.4, 0.64],
    ],
    accent: [
      [1, 0.56, 0.2],
      [0.56, 0.8, 0.36],
    ],
    tree: 'bare',
    pal: {
      pink: [0.92, 0.4, 0.2],
      amber: [1, 0.58, 0.18],
      teal: [0.5, 0.3, 0.58],
      white: [0.64, 0.58, 0.76],
      coral: [0.92, 0.42, 0.18],
      gold: [1, 0.74, 0.28],
      wood: [0.27, 0.2, 0.33],
    },
    title: ['#ffc27a', [228, 92, 30], [78, 34, 92]],
    sparks: [0xff8a2a, 0xffc04a, 0xa8f060, 0xb070ff, 0xff5a3a],
    css: { '--gold': '#ff9a3c', '--teal': '#a6e05a' },
    weather: 'embers',
    toy: n => (n % 4 === 2 ? 'ghost' : 'pumpkin'),
    bats: true,
    shape: 2,
    say: {
      wave: ['Boo. Did it work?', 'The pumpkins have a light switch.'],
      laptop: ['Scariest thing here is my code.'],
      goober: ['The ghosts are friendly. Mostly.'],
    },
  },
  christmas: {
    when: '1 to 27 Dec',
    active: (m, d) => m === 12 && d <= 27,
    sky: [
      [1, 0.84, 0.76],
      [0.86, 0.66, 0.76],
      [0.46, 0.46, 0.72],
      [0.2, 0.25, 0.5],
    ],
    night: [
      [0.18, 0.23, 0.43],
      [0.035, 0.055, 0.15],
    ],
    sun: [
      [1, 0.62, 0.5],
      [1, 0.92, 0.78],
      [0.26, 0.15, 0.08],
    ],
    light: [1.02, 1.05, 1.08],
    ground: [
      [0.82, 0.87, 1],
      [0.94, 0.92, 1],
      [0.96, 0.97, 1],
    ],
    isle: [
      [0.84, 0.88, 1],
      [0.95, 0.94, 1],
    ],
    accent: [
      [0.88, 0.92, 1],
      [0.9, 0.94, 1],
    ],
    tree: 'fir',
    pal: {
      pink: [0.24, 0.52, 0.45],
      amber: [0.3, 0.6, 0.47],
      teal: [0.2, 0.46, 0.48],
      white: [0.93, 0.92, 0.99],
      coral: [0.88, 0.34, 0.36],
    },
    title: ['#dcebff', [206, 62, 76], [70, 62, 122]],
    sparks: [0xffffff, 0xffd87a, 0xff7a7a, 0x9ff0c0, 0xa8d8ff],
    css: {},
    weather: 'snow',
    toy: n => (n % 4 === 1 ? 'snowman' : 'gift'),
    shape: 2,
    say: {
      wave: ['The gifts are real. Click one.', 'Click a tree to shake off the snow.'],
      laptop: ['Holidays mean more time to code.'],
      goober: ['Warm fire, cold paws.'],
    },
  },
};
export const nameFor = (t = new Date()) =>
  Object.keys(THEMES).find(k => THEMES[k].active?.(t.getMonth() + 1, t.getDate(), t.getFullYear())) || 'default';
// A theme picked by hand lasts for exactly one page load, then the date decides again
export function choose() {
  let n;
  try {
    n = sessionStorage.getItem('xyz-theme');
    sessionStorage.removeItem('xyz-theme');
  } catch {}
  if (!Object.hasOwn(THEMES, n || '')) n = nameFor();
  return { ...DEFAULT, ...THEMES[n], name: n };
}

// Building kits: origin at the bottom centre. lid is the part that jumps up on click.
const C = {
  white: [0.98, 0.97, 1],
  ink: [0.17, 0.14, 0.26],
  red: [0.9, 0.3, 0.34],
  green: [0.26, 0.62, 0.48],
  gold: [1, 0.8, 0.36],
  blue: [0.38, 0.56, 0.95],
  lilac: [0.7, 0.58, 0.96],
  orange: [1, 0.54, 0.16],
  mint: [0.58, 0.9, 0.74],
  rose: [1, 0.62, 0.76],
};
const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
export const TOYS = {
  gift(n) {
    const [a, b] = [
      [C.red, C.gold],
      [C.green, C.white],
      [C.blue, C.gold],
      [C.lilac, C.white],
    ][n % 4];
    return {
      h: 1.5,
      body: [box(0, 0.95, 0, 1.1, 0.95, 1.1, a), box(0, 0.952, 0, 0.22, 0.95, 1.13, b), box(0, 0.951, 0, 1.13, 0.95, 0.22, b)],
      lid: [
        box(0, 1.2, 0, 1.24, 0.26, 1.24, a),
        box(0, 1.215, 0, 0.24, 0.27, 1.27, b),
        box(0, 1.214, 0, 1.27, 0.27, 0.24, b),
        box(-0.19, 1.46, 0, 0.3, 0.25, 0.2, b),
        box(0.19, 1.46, 0, 0.3, 0.25, 0.2, b),
      ],
      turn: (hash(n, 5) - 0.5) * 0.9,
    };
  },
  snowman() {
    return {
      h: 2.6,
      body: [
        box(0, 0.95, 0, 1.3, 0.95, 1.2, C.white),
        box(0, 1.7, 0, 1, 0.75, 0.92, C.white),
        box(0, 1.84, 0, 1.04, 0.2, 0.96, C.red),
        box(0.3, 1.72, 0.5, 0.2, 0.5, 0.12, C.red),
        box(0, 2.34, 0, 0.74, 0.5, 0.7, C.white),
        box(-0.17, 2.22, 0.35, 0.1, 0.1, 0.06, C.ink),
        box(0.17, 2.22, 0.35, 0.1, 0.1, 0.06, C.ink),
        box(0, 2.1, 0.44, 0.1, 0.1, 0.26, C.orange),
      ],
      lid: [
        box(0, 2.42, 0, 0.98, 0.1, 0.94, C.ink),
        box(0, 2.82, 0, 0.62, 0.42, 0.6, C.ink),
        box(0, 2.54, 0, 0.65, 0.12, 0.63, C.red),
      ],
      turn: -0.2,
    };
  },
  pumpkin(n, on = true) {
    const e = { e: on ? 1 : 0 },
      f = on ? [1, 0.86, 0.4] : [0.22, 0.12, 0.16];
    return {
      h: 1.25,
      body: [
        box(0, 0.96, 0, 1.36, 0.86, 1.0, C.orange),
        box(0, 1.0, 0, 0.84, 0.96, 1.14, [1, 0.6, 0.22]),
        box(0, 0.92, 0, 1.0, 0.82, 1.09, [0.97, 0.5, 0.14]),
        box(-0.25, 0.74, 0.56, 0.2, 0.2, 0.06, f, e),
        box(0.25, 0.74, 0.56, 0.2, 0.2, 0.06, f, e),
        box(0, 0.4, 0.56, 0.62, 0.12, 0.06, f, e),
        box(-0.2, 0.47, 0.56, 0.12, 0.08, 0.06, f, e),
        box(0.2, 0.47, 0.56, 0.12, 0.08, 0.06, f, e),
      ],
      lid: [box(0.03, 1.26, 0, 0.2, 0.28, 0.2, [0.42, 0.62, 0.3])],
      turn: (hash(n, 5) - 0.5) * 0.5,
      glow: 0xff8a2a,
    };
  },
  ghost() {
    return {
      h: 2.1,
      float: 1,
      body: [
        box(0, 1.7, 0, 0.7, 0.3, 0.6, C.white),
        box(0, 1.45, 0, 1, 0.95, 0.8, C.white),
        box(-0.36, 0.52, 0, 0.24, 0.3, 0.7, C.white),
        box(0, 0.52, 0, 0.24, 0.22, 0.7, C.white),
        box(0.36, 0.52, 0, 0.24, 0.3, 0.7, C.white),
        box(-0.2, 1.22, 0.4, 0.15, 0.24, 0.06, C.ink),
        box(0.2, 1.22, 0.4, 0.15, 0.24, 0.06, C.ink),
        box(0, 0.92, 0.4, 0.14, 0.14, 0.06, C.ink),
      ],
      turn: -0.15,
    };
  },
  egg(n) {
    const [a, b] = [
      [C.rose, C.white],
      [C.lilac, C.gold],
      [C.mint, C.white],
      [C.gold, C.rose],
      [C.blue, C.white],
    ][n % 5];
    return {
      h: 1.4,
      body: [
        box(0, 0.2, 0, 0.56, 0.2, 0.56, a),
        box(0, 0.46, 0, 0.86, 0.27, 0.86, a),
        box(0, 0.72, 0, 0.98, 0.27, 0.98, b),
        box(0, 0.97, 0, 0.88, 0.26, 0.88, a),
        box(0, 1.17, 0, 0.66, 0.21, 0.66, b),
        box(0, 1.31, 0, 0.38, 0.15, 0.38, a),
      ],
      turn: 0.5,
    };
  },
  heart(n) {
    const c = [
        [1, 0.36, 0.5],
        [1, 0.6, 0.7],
        [0.95, 0.26, 0.42],
      ][n % 3],
      l = [];
    HEART.forEach((r, y) =>
      [...r].forEach((q, x) => q === '#' && l.push(box((x - 3) * 0.24, 1.44 - y * 0.24, 0, 0.24, 0.24, 0.42, c, { e: 0.35 }))),
    );
    return { h: 1.6, float: 1, spin: 1, body: l };
  },
  rocket(n) {
    const c = [C.red, C.blue, C.lilac][n % 3];
    return {
      h: 2.1,
      body: [
        box(-0.42, 0.5, 0, 0.16, 0.5, 0.5, C.gold),
        box(0.42, 0.5, 0, 0.16, 0.5, 0.5, C.gold),
        box(0, 0.18, 0, 1.1, 0.18, 0.9, C.ink),
      ],
      lid: [
        box(0, 1.5, 0, 0.54, 1.25, 0.54, c),
        box(0, 1.14, 0, 0.57, 0.2, 0.57, C.white),
        box(0, 1.72, 0, 0.38, 0.22, 0.38, C.gold),
        box(0, 1.9, 0, 0.2, 0.18, 0.2, C.gold),
      ],
      turn: 0.3,
    };
  },
};
export const bat = () => ({
  body: [
    box(0, 0.16, 0, 0.34, 0.4, 0.3, C.ink),
    box(-0.1, 0.3, 0, 0.1, 0.16, 0.1, C.ink),
    box(0.1, 0.3, 0, 0.1, 0.16, 0.1, C.ink),
  ],
  wing: [box(0.36, 0.1, 0, 0.6, 0.08, 0.42, [0.23, 0.17, 0.33]), box(0.82, 0.1, 0, 0.4, 0.08, 0.26, [0.23, 0.17, 0.33])],
});
// The year, built from floating gold blocks
const DIG = [
  '###/#.#/#.#/#.#/###',
  '.#./##./.#./.#./###',
  '###/..#/###/#../###',
  '###/..#/###/..#/###',
  '#.#/#.#/###/..#/..#',
  '###/#../###/..#/###',
  '###/#../###/#.#/###',
  '###/..#/..#/..#/..#',
  '###/#.#/###/#.#/###',
  '###/#.#/###/..#/###',
];
export const year = (t = new Date()) => t.getFullYear() + (t.getMonth() > 5 ? 1 : 0);
export function yearBlocks(x, y, z) {
  const l = [],
    u = 0.95;
  [...String(year())].forEach((c, k) =>
    DIG[c]
      .split('/')
      .forEach((r, j) =>
        [...r].forEach(
          (q, i) =>
            q === '#' && l.push(box(x + ((k - 1.5) * 4 + i - 1) * u, y + (5 - j) * u, z, u, u, u, [1, 0.8, 0.38], { e: 0.72 })),
        ),
      ),
  );
  return l;
}
