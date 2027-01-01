// The cube: grab a side and drag to turn a layer, drag next to it to turn the whole cube
import * as THREE from 'three';
import { box } from './scene.js';
import { hash } from './world.js';
const G = 1.58,
  HALF = 2.36,
  INK = [0.15, 0.13, 0.23],
  COL = {
    x1: [0.95, 0.34, 0.4],
    'x-1': [1, 0.6, 0.24],
    y1: [0.97, 0.95, 1],
    'y-1': [1, 0.84, 0.32],
    z1: [0.3, 0.8, 0.62],
    'z-1': [0.38, 0.54, 0.98],
  },
  AX = ['x', 'y', 'z'],
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// 26 pieces, 26 blocks: GG and an exclamation mark
const WORD = ['.###..###.#', '#....#.....', '#.##.#.##..', '#..#.#..#.#', '.###..###..'].flatMap((l, y) =>
  [...l].flatMap((c, x) => (c === '#' ? [x < 10 ? [x - 5, 2 - y] : y ? [5, -2] : [5, 0.75, 2.5]] : [])),
);
const smooth = t => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
export function makeCube(group, put, { gold, onSolved, onShow, screen }) {
  const all = [];
  for (let x = -1; x < 2; x++)
    for (let y = -1; y < 2; y++)
      for (let z = -1; z < 2; z++) {
        if (!x && !y && !z) continue;
        const m = new THREE.Group(),
          l = [box(0, 0.75, 0, 1.5, 1.5, 1.5, INK)],
          st = [];
        AX.forEach((a, k) => {
          const s = [x, y, z][k];
          if (!s) return;
          const c = COL[a + s],
            p = [0, 0, 0],
            d = [1.26, 1.26, 1.26];
          p[k] = s * 0.755;
          d[k] = 0.05;
          l.push(box(p[0], p[1] + d[1] / 2, p[2], ...d, c, { e: 0.45 }));
          st.push([V(...p).normalize(), a + s]);
        });
        const mesh = put(l, m);
        group.add(m);
        const n = all.length;
        all.push({
          m,
          ink: mesh.geometry.attributes.iC,
          lit: mesh.geometry.attributes.iM,
          pos: V(x, y, z),
          home: V(x, y, z),
          q: new THREE.Quaternion(),
          st,
          d: V((hash(n, 3) - 0.5) * 26, (hash(n, 5) - 0.3) * 16, (hash(n, 7) - 0.5) * 12),
          k: hash(n, 11),
        });
      }
  const q1 = new THREE.Quaternion(),
    v1 = V(),
    axis = k => V(k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0),
    commit = (k, layer, turns) => {
      q1.setFromAxisAngle(axis(k), (turns * Math.PI) / 2);
      for (const c of all)
        if (Math.round(c.pos.getComponent(k)) === layer) {
          c.pos.applyQuaternion(q1).round();
          c.q.premultiply(q1).normalize();
        }
    };
  const solved = () => {
    const f = {};
    for (const c of all)
      for (const [n, col] of c.st) {
        const w = v1.copy(n).applyQuaternion(c.q).round(),
          key = w.toArray().join();
        if ((f[key] ??= col) !== col) return false;
      }
    return true;
  };
  const scramble = () => {
    do
      for (let n = 0, last = -1; n < 22; n++) {
        let k = Math.floor(Math.random() * 3);
        if (k === last) k = (k + 1) % 3;
        last = k;
        commit(k, Math.random() < 0.5 ? -1 : 1, Math.random() < 0.5 ? 1 : -1);
      }
    while (solved());
  };
  scramble();
  const GOLD = [1, 0.72, 0.26],
    frame = t => {
      for (const c of all) {
        for (let i = 0; i < 3; i++) c.ink.array[i] = INK[i] + (GOLD[i] - INK[i]) * t;
        c.lit.array[2] = 0.62 * t;
        c.ink.needsUpdate = c.lit.needsUpdate = true;
      }
    };
  if (gold) frame(1);
  let show = -1,
    since = 0,
    turns = 0,
    done = false,
    from = null;
  const face = V(0, 0, 1),
    qa = new THREE.Quaternion(),
    qb = new THREE.Quaternion(),
    v2 = V();
  // Solved once is solved once: afterwards it is mixed again, with a fresh clock
  function again() {
    if (!done) return;
    done = false;
    since = turns = 0;
    scramble();
    dirty = true;
  }
  // 0 to 1.1 it spins up, then the pieces fly out into the word, hold, and return at 6.2
  function perform(dt, api) {
    const t0 = show;
    show += dt;
    const at = t => t0 < t && show >= t,
      T = show,
      out = T - 1.1,
      [sx, sy, cell] = api.stage;
    if (at(1.1)) onShow('burst');
    if (at(2.4)) onShow('spell');
    if (at(5)) again(); // nobody sees it while the pieces spell the word, so it comes back ready for another go
    q1.setFromAxisAngle(axis(1), Math.min(T, 1.1) ** 3 * 7);
    qa.copy(from).premultiply(q1);
    group.quaternion.copy(qa).slerp(qb.identity(), smooth(out / 0.7));
    if (T > 6.2) group.quaternion.identity().slerp(from, smooth((T - 6.2) / 1.6));
    if (!gold && out > 0) frame(smooth(out / 1.4));
    const pulse = 1 - 0.16 * smooth(T / 1) + 0.16 * smooth(out / 0.3);
    all.forEach((c, n) => {
      const go = smooth((out - c.k * 0.5) / 1.1),
        home = smooth((T - 6.2 - c.k * 0.5) / 1.2),
        e = go * (1 - home),
        [x, y, tall = 0] = WORD[n],
        arc = Math.sin(Math.PI * (home > 0 ? home : go)),
        wave = Math.sin(T * 3 - x * 0.55) * 0.16;
      c.m.position.copy(c.pos).multiplyScalar(G * pulse);
      v2.set(sx + x * cell, sy + y * cell + wave, 0);
      c.m.position.lerp(v2, e);
      c.m.position.x += c.d.x * 0.2 * arc;
      c.m.position.y += c.d.y * 0.22 * arc;
      c.m.position.z += (2 + c.k * 3) * arc;
      // in the word every piece shows a coloured side
      qb.setFromUnitVectors(c.st[0][0], face);
      c.m.quaternion.copy(c.q).slerp(qb, e);
      q1.setFromAxisAngle(axis(n % 3), arc * 3);
      c.m.quaternion.premultiply(q1);
      c.m.scale.setScalar(pulse + ((cell * 0.93) / 1.5 - pulse) * e);
      if (tall) {
        v2.set(0, 1, 0).applyQuaternion(qb.invert());
        c.m.scale.multiply(v2.set(1 + Math.abs(v2.x) * tall * e, 1 + Math.abs(v2.y) * tall * e, 1 + Math.abs(v2.z) * tall * e));
      }
    });
    if (T >= 8) finish();
  }
  function finish() {
    show = -1;
    again();
    frame(1);
    gold = true;
    group.quaternion.copy(from);
    dirty = true;
    onShow('end');
  }
  let turn = null,
    anim = null,
    mode = null,
    dirty = true,
    calm = 0,
    mixAt = 0,
    reduced = false,
    unit = 20, // pixels one unit of the cube covers on the screen
    vx = 0,
    vy = 0,
    at = 0,
    sx = 0,
    sy = 0;
  const inv = new THREE.Matrix4(),
    local = ray => {
      inv.copy(group.matrixWorld).invert();
      return ray.clone().applyMatrix4(inv);
    },
    B = new THREE.Box3(V(-HALF, -HALF, -HALF), V(HALF, HALF, HALF));
  group.quaternion.setFromEuler(new THREE.Euler(0.42, -0.6, 0));
  const hit = ray => {
    const r = local(ray),
      p = r.intersectBox(B, V());
    if (!p) return null;
    let k = 0;
    for (let a = 1; a < 3; a++) if (Math.abs(p.getComponent(a)) > Math.abs(p.getComponent(k))) k = a;
    return { p, k, s: Math.sign(p.getComponent(k)) };
  };
  const spin = (x, y) => {
    q1.setFromEuler(new THREE.Euler(y, x, 0));
    group.quaternion.premultiply(q1).normalize();
  };
  // A layer has arrived: count it, and see if that was the last one
  function land(still) {
    const { a, layer, n } = anim;
    anim = null;
    dirty = true;
    if (!(n % 4)) return;
    commit(a, layer, n);
    since ||= performance.now();
    turns++;
    if (!solved()) return;
    done = true;
    onSolved((performance.now() - since) / 1000, turns);
    if (still) {
      frame(1);
      mixAt = performance.now() + 4000;
    } else {
      from = group.quaternion.clone();
      show = 0;
    }
  }
  return {
    hover: false,
    group,
    stage: [0, 0, 1],
    get show() {
      return show < 0 ? 0 : smooth(show / 1.1) * (1 - smooth((show - 6.4) / 1.4));
    },
    get busy() {
      return !!mode;
    },
    get turned() {
      return calm > 0;
    },
    get clock() {
      return show;
    },
    set clock(t) {
      show = t;
    },
    finishTurn() {
      anim = { a: 1, layer: 1, w: 0, n: 1 };
    },
    over: ray => show < 0 && !!hit(ray),
    around: (ray, r = 4.6) => ray.distanceToPoint(group.getWorldPosition(v1)) < r,
    // whole: turn the whole cube, whatever is under the pointer
    down(ray, x, y, whole) {
      // a layer still on its way lands at once, so quick hands never grab into nothing
      if (anim) land(reduced);
      if (show >= 0 || done) return false;
      const h = whole ? null : hit(ray);
      sx = x;
      sy = y;
      vx = vy = 0;
      at = performance.now();
      calm = 1;
      group.getWorldPosition(v1);
      const o = screen(v1);
      v1.x += 1;
      unit = Math.max(4, o.distanceTo(screen(v1)));
      if (h) {
        // Both ways this side can move, as directions on the screen
        const ways = AX.flatMap((_, t) => {
          if (t === h.k) return [];
          // the point you hold moves on a circle, so this is the way it really goes, in pixels per radian
          const a = 3 - h.k - t,
            to = d => screen(group.localToWorld(h.p.clone().applyAxisAngle(axis(a), d))),
            dir = to(0.12).sub(to(-0.12)).divideScalar(0.24);
          return [
            {
              a,
              layer: Math.max(-1, Math.min(1, Math.round(h.p.getComponent(a) / G))),
              len: dir.length(),
              dir: dir.normalize(),
            },
          ];
        });
        mode = 'turn';
        turn = { ways, w: 0, v: 0 };
      } else mode = 'orbit';
      return true;
    },
    move(x, y) {
      const t = performance.now(),
        dt = Math.max(4, t - at) / 1000;
      if (mode === 'orbit') {
        // the side you hold follows the finger
        const k = 0.85 / (unit * 2.6),
          dx = (x - sx) * k,
          dy = (y - sy) * k,
          e = Math.min(1, dt * 25);
        spin(dx, dy);
        vx += (dx / dt - vx) * e;
        vy += (dy / dt - vy) * e;
        sx = x;
        sy = y;
        at = t;
        return;
      }
      if (mode !== 'turn') return;
      const dx = x - sx,
        dy = y - sy,
        along = q => dx * q.dir.x + dy * q.dir.y;
      if (!turn.way) {
        if (Math.hypot(dx, dy) < 7) return;
        const [p, q] = turn.ways;
        turn.way = Math.abs(along(p)) > Math.abs(along(q)) ? p : q;
        turn.from = along(turn.way); // starts from here, without a jump
      }
      const q = turn.way,
        w = THREE.MathUtils.clamp((along(q) - turn.from) / Math.max(q.len, unit * 1.5), -3.3, 3.3);
      turn.v += ((w - turn.w) / dt - turn.v) * Math.min(1, dt * 25);
      turn.w = w;
      at = t;
      dirty = true;
    },
    up(cancel) {
      const idle = performance.now() - at > 90;
      if (mode === 'turn' && turn.way) {
        const { a, layer } = turn.way,
          { w } = turn,
          // a flick carries on, a slow drag snaps to the nearest side
          to = w + (idle ? 0 : THREE.MathUtils.clamp(turn.v * 0.13, -1.2, 1.2));
        let n = Math.round(to / (Math.PI / 2));
        if (!n && Math.abs(w) > 0.45 && w * to > 0) n = Math.sign(w);
        anim = { a, layer, w, n: cancel ? 0 : n };
      }
      if (idle || cancel) vx = vy = 0;
      mode = null;
      turn = null;
    },
    rest() {
      if (show >= 0) finish();
      again();
      calm = vx = vy = 0;
    },
    tick(dt, ca, still) {
      reduced = still;
      if (show >= 0 && still) finish();
      if (show >= 0) return perform(dt, this);
      if (done && performance.now() > mixAt) again();
      if (!calm && !still && !this.hover) spin(dt * 0.28, 0);
      if (!mode && Math.abs(vx) + Math.abs(vy) > 0.02) {
        if (still) vx = vy = 0;
        spin(vx * dt, vy * dt);
        vx *= Math.exp(-dt * 4.5);
        vy *= Math.exp(-dt * 4.5);
      }
      let w = 0,
        a = -1,
        layer = 9;
      if (turn?.way) (({ a, layer } = turn.way), ({ w } = turn));
      if (anim) {
        const g = (anim.n * Math.PI) / 2;
        anim.w += (g - anim.w) * (1 - Math.exp(-dt * 18));
        if (still || Math.abs(g - anim.w) < 0.02) land(still);
        else ({ a, layer, w } = anim);
        dirty = true;
      }
      if (ca !== this.ca) {
        this.ca = ca;
        dirty = true;
      }
      if (!dirty) return;
      dirty = false;
      if (a >= 0) q1.setFromAxisAngle(axis(a), w);
      for (const c of all) {
        const e = 1 - (1 - Math.min(1, Math.max(0, ca * 1.6 - c.k * 0.6))) ** 3;
        c.m.position.copy(c.pos).multiplyScalar(G);
        c.m.quaternion.copy(c.q);
        if (a >= 0 && Math.round(c.pos.getComponent(a)) === layer) {
          c.m.position.applyQuaternion(q1);
          c.m.quaternion.premultiply(q1);
        }
        c.m.position.addScaledVector(c.d, 1 - e);
        c.m.scale.setScalar(0.35 + 0.65 * e);
      }
    },
    _test: {
      all,
      commit,
      solved,
      // everything in place except for one turn
      almost() {
        for (const c of all) {
          c.pos.copy(c.home);
          c.q.identity();
        }
        commit(1, 1, -1);
        dirty = true;
      },
    },
  };
}
