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
export function makeCube(group, put, { gold, onSolved, onShow }) {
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
  for (let n = 0, last = -1; n < 22; n++) {
    let k = Math.floor(Math.random() * 3);
    if (k === last) k = (k + 1) % 3;
    last = k;
    commit(k, Math.random() < 0.5 ? -1 : 1, Math.random() < 0.5 ? 1 : -1);
  }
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
  return {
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
    around: ray => ray.distanceToPoint(group.getWorldPosition(v1)) < 4.6,
    down(ray, x, y) {
      if (show >= 0) return false;
      if (anim) return true;
      const h = hit(ray);
      sx = x;
      sy = y;
      calm = 1;
      if (h) {
        const c = h.p.toArray().map(v => Math.max(-1, Math.min(1, Math.round(v / G))));
        mode = 'turn';
        turn = { ...h, c, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(axis(h.k), h.p) };
      } else mode = 'orbit';
      return true;
    },
    move(ray, x, y) {
      if (mode === 'orbit') {
        q1.setFromEuler(new THREE.Euler((y - sy) * 0.009, (x - sx) * 0.009, 0));
        group.quaternion.premultiply(q1).normalize();
        sx = x;
        sy = y;
        return;
      }
      if (mode !== 'turn') return;
      const p = local(ray).intersectPlane(turn.plane, V());
      if (!p) return;
      const d = p.sub(turn.p);
      if (turn.a === undefined) {
        let t = -1;
        for (let a = 0; a < 3; a++)
          if (a !== turn.k && (t < 0 || Math.abs(d.getComponent(a)) > Math.abs(d.getComponent(t)))) t = a;
        if (Math.abs(d.getComponent(t)) < 0.28) return;
        const a = 3 - turn.k - t;
        turn.t = t;
        turn.a = a;
        turn.layer = turn.c[a];
        turn.sg = axis(a).cross(axis(turn.k)).getComponent(t) * turn.s;
      }
      turn.w = THREE.MathUtils.clamp((d.getComponent(turn.t) * turn.sg) / 2.1, -3.3, 3.3);
      dirty = true;
    },
    up() {
      if (mode === 'turn' && turn.a !== undefined) {
        const w = turn.w || 0,
          n = Math.abs(w) < 0.3 ? 0 : Math.sign(w) * Math.max(1, Math.round(Math.abs(w) / (Math.PI / 2)));
        anim = { a: turn.a, layer: turn.layer, w, n };
      }
      mode = null;
      turn = null;
    },
    rest() {
      if (show >= 0) finish();
      calm = 0;
    },
    tick(dt, ca, still) {
      if (show >= 0 && still) finish();
      if (show >= 0) return perform(dt, this);
      if (!calm && !still) {
        q1.setFromAxisAngle(axis(1), dt * 0.28);
        group.quaternion.premultiply(q1).normalize();
      }
      let w = 0,
        a = -1,
        layer = 9;
      if (mode === 'turn' && turn.a !== undefined) (({ a, layer } = turn), (w = turn.w || 0));
      if (anim) {
        const g = (anim.n * Math.PI) / 2;
        anim.w += (g - anim.w) * (1 - Math.exp(-dt * 16));
        if (still || Math.abs(g - anim.w) < 0.03) {
          if (anim.n) {
            commit(anim.a, anim.layer, anim.n);
            since ||= performance.now();
            turns++;
            if (solved() && !done) {
              done = true;
              onSolved((performance.now() - since) / 1000, turns);
              if (still) frame(1);
              else {
                from = group.quaternion.clone();
                show = 0;
              }
              since = turns = 0;
            } else if (!solved()) done = false;
          }
          anim = null;
        } else ({ a, layer, w } = anim);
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
