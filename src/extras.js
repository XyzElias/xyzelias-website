// Music: public domain lo-fi by HoliznaCC0 (CC0 1.0), only loaded once it is switched on
const TRACKS = ['1', '2', '3'];
let el,
  on = false,
  n = 0,
  vol = 0.5,
  cur = 0;
try {
  const v = parseFloat(localStorage.getItem('xyz-volume'));
  if (v >= 0 && v <= 1) vol = v;
} catch {}
let turn = 0;
const play = () => {
  const t = ++turn;
  el.volume = cur * cur;
  el.play().catch(() => {
    if (t !== turn) return;
    on = false;
    music.changed?.();
  });
};
export const music = {
  get on() {
    return on;
  },
  get volume() {
    return vol;
  },
  set volume(v) {
    vol = v;
    if (on) cur = v;
    if (el) el.volume = cur * cur;
    try {
      localStorage.setItem('xyz-volume', v);
    } catch {}
  },
  // iOS only changes the volume with the hardware buttons
  settable: (() => {
    const a = new Audio();
    a.volume = 0.5;
    return a.volume === 0.5;
  })(),
  toggle() {
    on = !on;
    if (!el) {
      el = new Audio();
      el.preload = 'none';
      el.src = `/m/${TRACKS[n]}.mp3`;
      el.addEventListener('ended', () => {
        n = (n + 1) % TRACKS.length;
        el.src = `/m/${TRACKS[n]}.mp3`;
        if (on) play();
      });
    }
    if (on) play();
    return on;
  },
  tick(dt) {
    if (!el) return;
    const goal = on ? vol : 0;
    if (cur === goal) {
      if (!on && !el.paused) el.pause();
      return;
    }
    cur += Math.sign(goal - cur) * Math.min(Math.abs(goal - cur), dt * 0.8);
    el.volume = cur * cur;
  },
};
const pic = r => {
  const o = [];
  r.forEach((l, y) =>
    [...l].forEach((c, x) => c === '#' && o.push([(x - (l.length - 1) / 2) / 5, ((r.length - 1) / 2 - y) / 5])),
  );
  return o;
};
export const SHAPES = [
  // a five-pointed star: its outline, a smaller one inside and the centre
  [1.05, 0.62, 0.25].flatMap((k, n) =>
    Array.from({ length: [50, 30, 10][n] }, (_, i, N = [50, 30, 10][n]) => {
      const c = q => [Math.sin((q * Math.PI) / 5) * (q % 2 ? 0.42 : 1), Math.cos((q * Math.PI) / 5) * (q % 2 ? 0.42 : 1)],
        q = (i / N) * 10,
        [a, b] = [c(Math.floor(q)), c((Math.floor(q) + 1) % 10)],
        t = q % 1;
      return [(a[0] + (b[0] - a[0]) * t) * k, (a[1] + (b[1] - a[1]) * t) * k];
    }),
  ),
  pic([
    '.###...###.',
    '#####.#####',
    '###########',
    '###########',
    '.#########.',
    '..#######..',
    '...#####...',
    '....###....',
    '.....#.....',
  ]),
  Array.from({ length: 80 }, (_, i) => {
    const a = i * 2.39996,
      r = Math.sqrt(i / 80);
    return [Math.cos(a) * r, Math.sin(a) * r];
  }),
];
// The floating editor window
export function screens() {
  const mk = (w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return [c, c.getContext('2d')];
    },
    rr = (x, X, Y, W, H, r, f) => {
      x.fillStyle = f;
      x.beginPath();
      x.roundRect(X, Y, W, H, r);
      x.fill();
    };
  const [e, x] = mk(1024, 640),
    CODE = [
      ['const ', '#ff9db0'],
      ['world', '#ffe0a3'],
      [' = build({', '#efe9ff'],
      null,
      ['  blocks: ', '#a9b6ff'],
      ['4480', '#ffc46b'],
      [',', '#efe9ff'],
      null,
      ['  sky: ', '#a9b6ff'],
      ["'sunset'", '#7fe6d6'],
      [',', '#efe9ff'],
      null,
      ['  you: ', '#a9b6ff'],
      ["'right here'", '#7fe6d6'],
      [',', '#efe9ff'],
      null,
      ['});', '#efe9ff'],
      null,
      null,
      ['world', '#ffe0a3'],
      ['.', '#efe9ff'],
      ['open', '#ff9db0'],
      ['();', '#efe9ff'],
    ],
    len = CODE.reduce((a, c) => a + (c ? c[0].length : 1), 0);
  let last = -1;
  const drawEditor = t => {
    const n = Math.min(len + 1, Math.floor((t * 13) % (len + 70)));
    if (n === last) return false;
    last = n;
    x.clearRect(0, 0, 1024, 640);
    rr(x, 0, 0, 1024, 640, 44, '#1d1830');
    rr(x, 0, 0, 1024, 96, [44, 44, 0, 0], '#2a2342');
    ['#ff7f6b', '#ffcf6b', '#5fe0cf'].forEach((c, i) => {
      x.fillStyle = c;
      x.beginPath();
      x.arc(54 + i * 42, 48, 12, 0, 7);
      x.fill();
    });
    x.font = '600 44px Hanken';
    x.fillStyle = '#e6defa';
    x.textAlign = 'center';
    x.fillText('world.js', 512, 63);
    x.textAlign = 'left';
    x.font = '600 43px ui-monospace,Menlo,Consolas,monospace';
    let X = 60,
      Y = 166,
      k = n;
    for (const c of CODE) {
      if (k <= 0) break;
      if (!c) {
        X = 60;
        Y += 61;
        k--;
        continue;
      }
      const s = c[0].slice(0, k);
      x.fillStyle = c[1];
      x.fillText(s, X, Y);
      X += x.measureText(s).width;
      k -= c[0].length;
    }
    if (n % 10 < 6) rr(x, X + 4, Y - 34, 20, 44, 5, '#5fe0cf');
    return true;
  };
  return { editor: e, drawEditor };
}
