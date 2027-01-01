import * as THREE from 'three';
import {
  S,
  GY,
  ISLES,
  isleCell,
  top,
  place,
  allowed,
  near,
  snap,
  hash,
  bind,
  cellOf,
  cellAt,
  FIRE,
  SPOTS,
  STEP,
  HOUSES,
  TREES,
  ISLE_TREES,
  I0,
  I1,
  J0,
  J1,
} from './world.js';
import * as W from './scene.js';
import { music, SHAPES, screens } from './extras.js';
import { bake } from './bake.js';
import * as SH from './shaders.js';
import { makeCube } from './cube.js';
import { THEMES, TOYS, choose, nameFor, bat, year, yearBlocks } from './seasons.js';
THREE.ColorManagement.enabled = false;
const $ = (s, r = document) => r.querySelector(s),
  $$ = (s, r = document) => [...r.querySelectorAll(s)],
  root = document.documentElement,
  store = {
    get: k => {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    },
    set: (k, v) => {
      try {
        localStorage.setItem(k, v);
      } catch {}
    },
  };
const still = matchMedia('(prefers-reduced-motion: reduce)'),
  fine = matchMedia('(hover: hover) and (pointer: fine)');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  ss = (a, b, x) => {
    x = clamp((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  },
  mix = (a, b, t) => a + (b - a) * t,
  now = () => performance.now() / 1000,
  R = Math.random;
// The route: x first, then y, then z. The camera rests at every station.
const PATH = [
  [
    [0.035, 0.16, -160, -80],
    [0.23, 0.35, -80, 0],
  ],
  [
    [0.38, 0.48, -70, -35],
    [0.55, 0.65, -35, 0],
  ],
  [
    [0.685, 0.79, 120, 66],
    [0.82, 0.935, 66, 0],
  ],
];
const camAt = p =>
    PATH.map(l => {
      let v = l[0][2];
      for (const [a, b, f, t] of l) if (p > a) v = mix(f, t, ss(a, b, p));
      return v;
    }),
  STOPS = { start: 0, x: 0.195, y: 0.515, z: 0.805, origin: 1 },
  OFF = 2.6;

// The season follows the date. In the console: xyz.themes() lists them, xyz.theme('halloween') switches, a reload switches back.
const T0 = choose();
W.dress(T0);
root.dataset.theme = T0.name;
for (const [k, v] of Object.entries(T0.css)) root.style.setProperty(k, v);
window.xyz = {
  themes() {
    console.table(
      Object.fromEntries(Object.entries(THEMES).map(([k, t]) => [k, { when: t.when, now: k === T0.name ? 'showing' : '' }])),
    );
    return `Switch with xyz.theme('halloween'). Reload the page to go back to ${nameFor()}.`;
  },
  theme(n) {
    if (!Object.hasOwn(THEMES, n)) return `No theme called "${n}". Try xyz.themes()`;
    try {
      sessionStorage.setItem('xyz-theme', n);
      sessionStorage.setItem('xyz-pos', scrollY / Math.max(1, root.scrollHeight - innerHeight));
    } catch {
      return 'Needs session storage';
    }
    location.reload();
    return `Loading ${n}`;
  },
};
console.log(
  '%cXyzElias%c  You found the console. Try xyz.themes()',
  'font:900 22px sans-serif;color:#f7c95f;background:#2b2045;padding:6px 12px;border-radius:8px',
  'font:14px sans-serif',
);

// Context menu and F12 are off. The key combination still works.
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.key === 'F12') e.preventDefault();
});
addEventListener('dragstart', e => e.preventDefault());

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('#world'), antialias: true, powerPreference: 'high-performance' });
} catch {
  root.classList.add('flat');
}
if (renderer)
  boot().catch(e => {
    console.error(e);
    root.classList.remove('live');
    root.classList.add('flat');
  });

async function boot() {
  root.classList.add('live');
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  progress(0.1);
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(45, 1, 0.3, 700),
    stage = $('#world'),
    small = Math.min(screen.width, screen.height) < 700;
  const lights = Array.from({ length: 8 }, () => new THREE.Vector4(0, -999, 0, 0)),
    lcol = Array.from({ length: 8 }, () => new THREE.Vector3(1, 0.62, 0.3));
  // Characters are drawn with depth, so a paw further back sits higher in the picture. base lists where the drawing
  // meets the ground (fraction of width, fraction of height), at is the camera's distance and height it was placed for,
  // rest is how far up the drawing still lies on the ground. flat keeps the drawing in one piece where the camera passes
  // sideways; its shadow then follows the drawing instead.
  const FIG = {
    wave: {
      flat: true,
      body: 0.02,
      h: 2.5,
      x: -160 + OFF,
      y: GY,
      z: 113,
      at: [7, 2],
      rest: 0.02,
      base: [
        [0, 0.004],
        [0.47, 0.004],
        [0.66, 0.036],
        [1, 0.036],
      ],
    },
    laptop: {
      flat: true,
      seat: 1,
      body: 0.11,
      h: 1.85,
      x: -80 + OFF,
      y: GY + STEP,
      z: 111.6,
      at: [8.4, 2 - STEP],
      rest: 0.12,
      edge: [-80.5, -74.3, 107.9, 112.9],
      base: [
        [0, 0.075],
        [0.05, 0.05],
        [0.12, 0.02],
        [0.4, 0.007],
        [0.6, 0.003],
        [0.7, 0.04],
        [0.88, 0.037],
        [1, 0.07],
      ],
    },
    cool: {
      flat: true,
      body: 0.02,
      h: 2.5,
      x: OFF,
      y: -37,
      z: 112.4,
      at: [7.6, 2],
      rest: 0.02,
      base: [
        [0, 0.004],
        [0.54, 0.004],
        [0.74, 0.037],
        [1, 0.037],
      ],
    },
    goober: {
      h: 1.62,
      x: 3,
      y: -1.2,
      z: -7.4,
      at: [7.4, 1.2],
      rest: 0.035,
      edge: [0.9, 4.9, -10.3, -6.3],
      base: [
        [0, 0.05],
        [0.1, 0.055],
        [0.25, 0.06],
        [0.33, 0.006],
        [0.39, 0.006],
        [0.47, 0.08],
        [0.55, 0.115],
        [0.75, 0.15],
        [0.9, 0.165],
        [1, 0.2],
      ],
    },
  };
  const SHARP = { value: -0.5 }, // how crisp drawings are sampled, follows the resolution
    uRip = [0, 1, 2].map(() => new THREE.Vector4(0, -999, 0, 99)),
    uPtr = new THREE.Vector4(0, -999, 0, 0),
    KEY = new THREE.Vector3(0.5, 0.62, -0.42).normalize(),
    SN = small ? 1024 : 1536,
    SR = 44;
  const srt = new THREE.WebGLRenderTarget(SN, SN, { depthBuffer: true, generateMipmaps: false });
  srt.depthTexture = new THREE.DepthTexture(SN, SN);
  srt.depthTexture.compareFunction = THREE.LessEqualCompare;
  srt.depthTexture.minFilter = srt.depthTexture.magFilter = THREE.LinearFilter;
  // The world stands still, so its shadow map is only redrawn now and then. Everything that moves by itself has its
  // own small one, redrawn in every frame.
  const DN = small ? 768 : 1024,
    DR = 32,
    drt = new THREE.WebGLRenderTarget(DN, DN, { depthBuffer: true, generateMipmaps: false });
  drt.depthTexture = new THREE.DepthTexture(DN, DN);
  drt.depthTexture.compareFunction = THREE.LessEqualCompare;
  drt.depthTexture.minFilter = drt.depthTexture.magFilter = THREE.LinearFilter;
  // Both maps have to exist before the first block is drawn, an empty one would make the graphics card drop every face
  for (const r of [srt, drt]) {
    renderer.setRenderTarget(r);
    renderer.clear();
  }
  renderer.setRenderTarget(null);
  const sunD = new THREE.OrthographicCamera(-DR, DR, DR, -DR, 1, 190);
  const sun = new THREE.OrthographicCamera(-SR, SR, SR, -SR, 1, 190),
    U = {
      uNight: { value: 0 },
      uTime: { value: 0 },
      uFar: { value: 118 },
      uL: { value: lights },
      uLn: { value: 8 },
      uAny: { value: 0 },
      uLc: { value: lcol },
      uDisc: { value: new THREE.Vector4(0.38, 0.1, 0.17, 0) },
      uAur: { value: 0 },
      uCx: { value: 0 },
      uPtr: { value: uPtr },
      uRip: { value: uRip },
      uRecv: { value: 1 },
      uSh: { value: srt.depthTexture },
      uShM: { value: new THREE.Matrix4() },
      uSd: { value: drt.depthTexture },
      uSdM: { value: new THREE.Matrix4() },
      uDx: { value: 1 / DN },
      uDy: { value: new THREE.Vector4(9, 9, -9, -9) },
      uKey: { value: KEY },
      uTx: { value: 1 / SN },
      uSk: { value: [...T0.sky, ...T0.night].map(c => new THREE.Vector3(...c)) },
      uSn: { value: T0.sun.map(c => new THREE.Vector3(...c)) },
      uTint: { value: new THREE.Vector3(...T0.light) },
    };
  const mat = (vs, fs, u = {}, o = {}) =>
      new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...U, ...u }, ...o }),
    add = (g, m, x = 0, y = 0, z = 0, to = scene) => {
      const o = g.isObject3D ? g : new THREE.Mesh(g, m);
      o.position.set(x, y, z);
      to.add(o);
      return o;
    };
  const solid = mat(SH.boxVS, SH.boxFS),
    lone = mat(SH.boxVS, SH.boxFS, { uRecv: { value: 0 } }),
    depth = mat(SH.boxVS, SH.depthFS, {}, { colorWrite: false, side: THREE.DoubleSide }),
    casters = [],
    put = (l, to = scene, cast = true, cap, slim, own = solid) => {
      const m = W.mesh(l, own, cap, slim);
      m.userData.own = own;
      to.add(m);
      if (cast) casters.push(m);
      return m;
    };

  for (const l of W.ground()) put(l, scene, true, undefined, true);
  const pr = W.props();
  put(pr);
  const isles = ISLES.map((_, n) => W.isle(n));
  for (const l of isles) put(l);
  const [mx, my, mz] = pr.mill,
    inTheWay = [...pr, ...isles.flat(), { x: mx, y: my + 7.5, z: mz, w: 15, h: 15, d: 1.4 }]; // the last one is where the sails turn
  put(W.air(inTheWay), scene, false);
  progress(0.4);
  const mill = new THREE.Group();
  put(W.sails(), mill);
  add(mill, null, ...pr.mill);
  mill.userData.cast = true;
  mill.userData.reach = 9;
  const cA = [1, 0.52, 0.42],
    cB = [1, 0.82, 0.45],
    cC = [0.3, 0.86, 0.8],
    mx3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t)),
    gates = [];
  for (let i = 0; i < 11; i++) {
    const t = i / 10,
      g = new THREE.Group();
    put(W.frame(t < 0.5 ? mx3(cA, cB, t * 2) : mx3(cB, cC, t * 2 - 1)), g, false);
    add(g, null, 0, 0, 103 - i * 9);
    if (i === 10) g.userData.k = 0.8;
    gates.push(g);
  }
  // Solving the cube: it bursts apart, its 26 pieces spell GG! between the fireworks and come back framed in gold
  let solvedText = '';
  function onShow(e) {
    const c = cubeG.position;
    cubeG.userData.reach = e === 'end' ? 4.4 : 14;
    if (e === 'burst') {
      ripple(OFF + 2, -37, 108, 1);
      burst(new THREE.Vector3(c.x, c.y, c.z - 2), 0, 2, true);
    } else if (e === 'spell')
      for (let i = 0; i < 9; i++)
        setTimeout(
          () =>
            burst(
              new THREE.Vector3(c.x + (wide ? mix(-15, 5, R()) : mix(-5, 5, R())), c.y + mix(0, wide ? 5 : 9, R()), c.z - 7),
              i % 3 ? undefined : 0,
              mix(0.9, 1.5, R()),
            ),
          i * 330,
        );
    else {
      say(solvedText);
      peek('gg');
      if (!still.matches) burst(new THREE.Vector3(c.x, c.y, c.z - 3), 0, 2.2, true);
    }
  }
  // The cube puts itself together when you arrive
  const cubeG = add(new THREE.Group()),
    cube = makeCube(cubeG, (l, m) => put(l, m, true, undefined, false, lone), {
      gold: store.get('xyz-gold') === '1',
      onSolved(sec, turns) {
        const best = +store.get('xyz-record') || 0,
          m = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
        store.set('xyz-gold', '1');
        if (!best || sec < best) store.set('xyz-record', String(Math.round(sec)));
        solvedText = `Solved in ${m(sec)} with ${turns} ${turns === 1 ? 'turn' : 'turns'}${best && sec < best ? ', your new best' : ''}. The gold cube is yours`;
        if (still.matches) onShow('end');
      },
      onShow: e => onShow(e),
      screen: w => {
        const q = w.clone().project(cam);
        return new THREE.Vector2(((q.x + 1) / 2) * innerWidth, ((1 - q.y) / 2) * stage.clientHeight);
      },
    });
  cubeG.userData.cast = true;
  cubeG.userData.reach = 4.4;
  const skyM = mat(
      'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=p.xyww;}',
      SH.skyFS,
      {},
      { side: THREE.BackSide, depthWrite: false },
    ),
    sky = add(new THREE.SphereGeometry(300, 24, 16), skyM);
  sky.frustumCulled = false;
  sky.renderOrder = 1;

  const loader = new THREE.TextureLoader(),
    sprites = {},
    // The same tones the shadows of the blocks have
    TONE = 'mix(vec3(.58,.62,.74),vec3(.70,.67,.69),uNight)',
    multiply = {
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.ZeroFactor,
      blendDst: THREE.SrcColorFactor,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    },
    CLIP = 'if(vP.x<uE.x||vP.x>uE.y||vP.y<uE.z||vP.y>uE.w)discard;';
  // Every column of the drawing is pushed back to the point where it really touches the ground. Seen from the station it
  // looks exactly as drawn, but paws, tail and body all stand on the floor, from any height, and cast their shadow from there.
  function foot(f, u) {
    let n = 1;
    while (n < f.base.length - 1 && f.base[n][0] < u) n++;
    const [a, A] = f.base[n - 1],
      [b, B] = f.base[n];
    return mix(A, B, clamp((u - a) / (b - a)));
  }
  function stand(f, w) {
    const nx = 64,
      ny = 20,
      g = new THREE.PlaneGeometry(1, 1, nx, ny),
      P = g.attributes.position,
      T = g.attributes.uv,
      [D, H] = f.at;
    for (let i = 0; i < P.count; i++) {
      const u = T.getX(i),
        v = T.getY(i);
      const lo = foot(f, u) * f.h,
        // for the shadow: legs start at different depths but share one body
        k = H / (H - (f.body === undefined ? lo : mix(lo, f.body * f.h, f.seat ? ss(0.03, 0.16, v) : ss(0.02, 0.34, v)))),
        // the camera stands to the left of the character, so columns move along its line of sight
        cx = 0.5 - OFF;
      P.setXYZ(i, cx + ((u - 0.5) * w - cx) * k, H + (v * f.h - H) * k, D * (1 - k));
    }
    g.computeBoundingSphere();
    return g;
  }
  // One upright sheet, optionally a strip of it that reaches a little beyond the drawing
  function sheet(f, w, [u0, u1, v0, v1] = [0, 1, 0, 1]) {
    const g = new THREE.PlaneGeometry(1, 1, 40, 40), // rows, because laid on the ground the heights are no longer even
      P = g.attributes.position,
      T = g.attributes.uv,
      drop = new Float32Array(P.count); // how much higher a paw is drawn because it stands further back
    for (let i = 0; i < P.count; i++) {
      const u = mix(u0, u1, T.getX(i)),
        v = mix(v0, v1, T.getY(i));
      T.setXY(i, u, v);
      P.setXYZ(i, (u - 0.5) * w, v * f.h, 0);
      drop[i] = foot(f, clamp(u)) * f.h * (1 - ss(0.05, 0.34, v));
    }
    g.setAttribute('drop', new THREE.BufferAttribute(drop, 1));
    g.computeBoundingSphere();
    return g;
  }
  const ready = Object.entries(FIG).map(async ([n, f]) => {
    const t = await loader.loadAsync(`/${n}.webp`),
      el = t.image,
      w = (f.h * el.width) / el.height,
      geo = stand(f, w),
      uE = { value: new THREE.Vector4(...(f.edge || [-1e4, 1e4, -1e4, 1e4])) },
      uA = { value: el.width / el.height };
    t.premultiplyAlpha = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    const body = add(
      f.flat ? sheet(f, w) : geo,
      new THREE.ShaderMaterial({
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        uniforms: { m: { value: t }, a: { value: 1 }, uL: { value: 0 }, uNight: U.uNight, uB: SHARP },
        // The lower the camera, the closer both paws come to one line. At ground level they share it.
        vertexShader: f.flat
          ? 'attribute float drop;uniform float uL;varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position-vec3(0.,drop*uL,0.),1.);}'
          : SH.plainVS,
        fragmentShader:
          'varying vec2 vU;uniform sampler2D m;uniform float a,uNight,uB;void main(){vec4 c=texture2D(m,vU,uB);if(c.a<.01)discard;c.rgb*=mix(vec3(1.,.965,.955),vec3(.80,.81,.95),uNight);gl_FragColor=c*a;}',
      }),
      f.x,
      f.y,
      f.z,
    );
    body.renderOrder = 4;
    // The shadow: the outline laid down along the same sun that lights the blocks, softer the higher the part is.
    // Sun and pose never change, so it is painted ahead of time by bake.js, seen from above, and simply lies on the ground.
    const P = geo.attributes.position,
      box = [1e9, 1e9, -1e9, -1e9];
    for (let i = 0; i < P.count; i++) {
      const h = Math.max(0, P.getY(i)),
        x = f.x + P.getX(i) - (h * KEY.x) / KEY.y,
        z = f.z + P.getZ(i) - (h * KEY.z) / KEY.y;
      box[0] = Math.min(box[0], x - 0.1);
      box[1] = Math.min(box[1], z - 1);
      box[2] = Math.max(box[2], x + 0.1);
      box[3] = Math.max(box[3], z + 0.1);
    }
    if (f.edge) box.forEach((v, i) => (box[i] = clamp(v, f.edge[i % 2 ? 2 : 0], f.edge[i % 2 ? 3 : 1])));
    let shade;
    if (BAKE) shade = bake(renderer, { n, el, t, geo, f, box, KEY, A: uA.value });
    else {
      shade = await loader.loadAsync(`/shadow-${n}.webp?v=${SHADE}`);
      shade.minFilter = THREE.LinearMipmapLinearFilter;
      shade.anisotropy = 8;
    }
    const cast = add(
      new THREE.PlaneGeometry(box[2] - box[0], box[3] - box[1]).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        ...multiply,
        uniforms: { m: { value: shade }, a: { value: 0 }, uE, uNight: U.uNight },
        vertexShader:
          'varying vec2 vU,vP;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: `varying vec2 vU,vP;uniform sampler2D m;uniform vec4 uE;uniform float a,uNight;void main(){${CLIP}gl_FragColor=vec4(mix(vec3(1.),${TONE},a*texture2D(m,vec2(vU.x,1.-vU.y)).r),1.);}`,
      }),
      (box[0] + box[2]) / 2,
      f.y + 0.012,
      (box[1] + box[3]) / 2,
    );
    cast.renderOrder = 2;
    cast.userData.at = cast.position.toArray();
    // Where something rests on the ground no light gets in: a soft dark seam along the lower outline when lying, an even
    // pool under the seat when sitting. Standing needs neither, there the shadow already meets the soles.
    const seam = add(
      f.flat ? sheet(f, w, [-0.12, 1.12, -0.1, 0.3]) : geo,
      new THREE.ShaderMaterial({
        ...multiply,
        defines: f.seat ? { SEAT: 1 } : {},
        uniforms: {
          m: { value: t },
          a: { value: 0 },
          uA,
          uE,
          uR: { value: f.rest },
          uH: { value: f.h },
          uF: { value: f.y + 0.014 },
          uNight: U.uNight,
        },
        vertexShader:
          'varying vec2 vU,vP;varying float vH;uniform float uF;void main(){vU=uv;vH=position.y;vec4 w=modelMatrix*vec4(position,1.);float H=max(cameraPosition.y-uF,.02),k=H/max(H*.25,cameraPosition.y-w.y);w.xyz=cameraPosition+(w.xyz-cameraPosition)*k;vP=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: `varying vec2 vU,vP;varying float vH;uniform sampler2D m;uniform float a,uA,uH,uR,uNight;uniform vec4 uE;void main(){float h=vH/uH;if(h>uR+.05)discard;${CLIP}float s=0.;
#ifdef SEAT
s=.35*(1.-smoothstep(.4,1.,length((vU-vec2(.46,.1))/vec2(.2,.1))))*smoothstep(.042,.062,vU.y);
#define DEEP .92
#else
for(int i=0;i<16;i++){float k=float(i)+.5,q=sqrt(k/16.),g=k*2.39996;s+=texture2D(m,vU+vec2(cos(g)*.018/uA,sin(g)*.015+.011)*q,1.).a;}s=smoothstep(0.,.75,s/16.)*(1.-smoothstep(uR,uR+.05,h));
#define DEEP .66
#endif
gl_FragColor=vec4(mix(vec3(1.),${TONE}*DEEP,a*s),1.);}`,
      }),
      f.x,
      f.y,
      f.z,
    );
    seam.renderOrder = 3;
    seam.frustumCulled = cast.frustumCulled = false;
    sprites[n] = { n, f, el, w, hop: 0, visible: false, body, cast, seam, fade: 1, px: [0, 0, 1] };
  });
  function ground(s) {
    const { f, body, cast, seam } = s,
      H = cam.position.y - f.y;
    body.material.uniforms.uL.value = 1 - clamp(H / f.at[1]);
    cast.visible = s.visible && H > 0.02 && cam.position.z > f.z + 1;
    seam.visible = cast.visible && (!f.flat || !!f.seat);
    cast.material.uniforms.a.value = s.fade;
    seam.material.uniforms.a.value = s.fade * ss(0.02, 0.4, H);
    if (f.flat) {
      // Lay the shadow so that every point of it stays right under the same point of the drawing
      const D = f.at[0],
        k = (cam.position.z - f.z) / D,
        q = (cam.position.x - (f.x + 0.5 - OFF)) / D,
        [x, , z] = cast.userData.at;
      cast.matrixAutoUpdate = false;
      cast.matrix.set(1, 0, q, x + q * (z - f.z), 0, 1, 0, cast.position.y, 0, 0, k, f.z + k * (z - f.z), 0, 0, 0, 1);
      cast.matrixWorldNeedsUpdate = true;
    }
  }
  const fa = new THREE.Vector3(),
    fb = new THREE.Vector3();
  function pose(s, t, dt, sm) {
    const { f, body } = s,
      W_ = innerWidth,
      H_ = stage.clientHeight;
    fa.set(f.x, f.y, f.z).project(cam);
    fb.set(f.x, f.y + f.h, f.z).project(cam);
    const ax = ((fa.x + 1) / 2) * W_,
      ay = ((1 - fa.y) / 2) * H_,
      by = ((1 - fb.y) / 2) * H_;
    let q = 0;
    if (s.hop) {
      s.hop += dt / 0.45;
      if (s.hop >= 1 || sm) s.hop = 0;
      q = Math.sin(s.hop * Math.PI * 2) * 0.035 * (1 - s.hop);
    }
    s.px = [ax, ay, Math.max(1, ay - by)];
    body.material.uniforms.a.value = s.fade;
    body.scale.set(1 + q * 0.7, 1 - q + (sm ? 0 : 0.004 * Math.sin(t * 1.7)), 1);
  }

  // The editor window
  await Promise.all([
    document.fonts.load('800 100px Name', 'XyzElias'),
    document.fonts.load('900 100px "Big Shoulders Display Variable"'),
    document.fonts.load('600 26px Hanken'),
  ]);
  const scr = screens();
  scr.drawEditor(3);
  const pane = (c, w) => {
      const t = new THREE.CanvasTexture(c);
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.anisotropy = 4;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, (w * c.height) / c.width),
        new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }),
      );
      m.material.onBeforeCompile = s => {
        s.uniforms.uB = SHARP;
        s.fragmentShader =
          'uniform float uB;' +
          s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor*=texture2D(map,vMapUv,uB-.25);');
      };
      // It floats, but it still blocks the sun
      const c2 = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }));
      c2.visible = false;
      c2.userData.shadowOf = m;
      c2.userData.reach = 4;
      scene.add(c2);
      m.renderOrder = 3;
      scene.add(m);
      return m;
    },
    panes = [pane(scr.editor, 5.2)];

  // Fire made of glowing cubes, sparks, pollen
  const fire = Array.from({ length: 9 }, (_, i) => add(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 0, 0, 0)),
    glowT = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const x = c.getContext('2d'),
        g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,.55)');
      g.addColorStop(0.35, 'rgba(255,255,255,.16)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();
  const glow = (x, y, z, s, c) => {
      const o = add(
        new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: glowT,
            color: c,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            transparent: true,
          }),
        ),
        null,
        x,
        y,
        z,
      );
      o.scale.setScalar(s);
      o.renderOrder = 6;
      return o;
    },
    fireGlow = glow(FIRE[0], FIRE[1] + 0.9, FIRE[2] + 0.5, 5.5, 0xff9a50),
    PXU = { value: 1 };
  const pts = (n, f, vs, fs, o = {}) => {
    const g = new THREE.BufferGeometry(),
      a = new Float32Array(n * 3),
      r = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      a.set(f(i), i * 3);
      r[i] = R();
    }
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    g.setAttribute('r', new THREE.BufferAttribute(r, 1));
    const p = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { ...U, uPx: PXU, uT: { value: 0 }, uC: { value: new THREE.Color(1, 1, 1) } },
        vertexShader: `attribute float r;uniform float uTime,uPx,uT,uNight;varying float a;void main(){vec3 p=position;float S=1.;${vs}vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(uPx*S/-m.z,1.5,40.);gl_Position=projectionMatrix*m;}`,
        fragmentShader: `varying float a;uniform vec3 uC;void main(){float d=smoothstep(.5,.3,length(gl_PointCoord-.5));${fs}}`,
        ...o,
      }),
    );
    p.frustumCulled = false;
    p.renderOrder = 7;
    scene.add(p);
    return p;
  };
  const motes = pts(
      90,
      () => [mix(-175, 12, R()), mix(-71, -62, R()), mix(98, 116, R())],
      'p.x+=sin(uTime*.3+r*40.)*1.4;p.y+=sin(uTime*.4+r*70.)*.7;a=.5*(.5+.5*sin(uTime*1.1+r*50.));S=.06+.04*r;',
      'gl_FragColor=vec4(vec3(1.,.86,.72)*a*d,1.);',
    ),
    stream = pts(
      160,
      () => [(R() - 0.5) * 15, (R() - 0.5) * 15, R() * 100],
      'p.z=mod(p.z+uTime*(1.5+r*3.),100.);p.xy*=1.+.1*sin(uTime*.3+r*20.);a=.75*smoothstep(0.,12.,p.z);S=.07+.07*r;',
      'gl_FragColor=vec4(vec3(.62,.95,.92)*a*d,1.);',
    );
  // Older lights become stars
  const starN = 400,
    stars = pts(
      starN,
      i => {
        const x = mix(-1.25, 1.25, hash(i, 71)),
          y = mix(0.1, 0.95, hash(i * 3, 17));
        return [x * 200, y * 200, -200];
      },
      'p+=cameraPosition;a=uNight*(.75+.25*sin(uTime*(.8+r)+r*60.));S=2.6;',
      'gl_FragColor=vec4(vec3(1.,.80,.48)*a*d,1.);',
    );
  stars.geometry.setDrawRange(0, 0);

  // The name in the sky, letters rise from behind the horizon one by one
  const FACE = 'Name',
    titleG = add(new THREE.Group()),
    titleU = { f: { value: 1 } };
  let born = 1e9,
    dpr = Math.min(devicePixelRatio, 1.5),
    wide = true,
    asp = 1,
    lastW = 0,
    lastWide,
    lastA = 0;
  function drawTitle() {
    for (const m of [...titleG.children]) {
      m.geometry.dispose();
      m.material.uniforms.m.value.dispose();
      m.material.dispose();
      titleG.remove(m);
    }
    // Lettering with depth: every letter is a flat block with a bright face and a coloured edge
    const lines = wide ? ['XyzElias'] : ['Xyz', 'Elias'],
      Z = 300,
      D = Z * 0.085,
      P = 14,
      F = `800 ${Z}px ${FACE}`,
      x0 = document.createElement('canvas').getContext('2d');
    x0.font = F;
    const ms = lines.map(l => x0.measureText(l)),
      wid = ms.map(m => m.width),
      up = ms.map(m => m.actualBoundingBoxAscent),
      dn = ms.map(m => m.actualBoundingBoxDescent + D),
      base = [0];
    for (let k = 1; k < lines.length; k++) base[k] = base[k - 1] + dn[k - 1] + up[k] + Z * 0.07; // Lines are spaced by the real letter shapes, so nothing touches
    const H = up[0] + base.at(-1) + dn.at(-1),
      view = 2 * 158 * Math.tan((cam.fov * Math.PI) / 360) * asp,
      u = Math.min((view * (wide ? 0.6 : 0.74)) / Math.max(...wid), (wide ? 28 : 40) / H),
      cx = -160 + (wide ? 0.5 - view * 0.13 : OFF),
      y0 = wide ? -46 : -45;
    let n = 0;
    lines.forEach((l, k) =>
      [...l].forEach((ch, i) => {
        const c = document.createElement('canvas'),
          w = x0.measureText(ch).width,
          A = Math.ceil(up[k]) + P;
        c.width = Math.ceil(w + 2 * P + D);
        c.height = Math.ceil(A + dn[k] + P);
        const x = c.getContext('2d');
        x.font = F;
        for (let d = Math.ceil(D); d > 0; d--) {
          const q = d / D;
          x.fillStyle = `rgb(${T0.title[1].map((v, i) => Math.round(mix(v, T0.title[2][i], q)))})`;
          x.fillText(ch, P + d, A + d);
        }
        const gr = x.createLinearGradient(0, A - up[k], 0, A + dn[k] - D);
        gr.addColorStop(0, '#ffffff');
        gr.addColorStop(0.55, '#fff6ea');
        gr.addColorStop(1, T0.title[0]);
        x.fillStyle = gr;
        x.fillText(ch, P, A);
        const t = new THREE.CanvasTexture(c);
        t.premultiplyAlpha = true;
        t.anisotropy = 4;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        const m = new THREE.Mesh(
            new THREE.PlaneGeometry(c.width * u, c.height * u),
            new THREE.ShaderMaterial({
              transparent: true,
              premultipliedAlpha: true,
              depthWrite: false,
              uniforms: { m: { value: t }, f: titleU.f },
              vertexShader: SH.plainVS,
              fragmentShader: 'uniform sampler2D m;uniform float f;varying vec2 vU;void main(){gl_FragColor=texture2D(m,vU)*f;}',
            }),
          ),
          px = cx - (wid[k] * u) / 2 + (x0.measureText(l.slice(0, i + 1)).width - w - P + c.width / 2) * u,
          py = y0 + (base.at(-1) - base[k] + A - c.height / 2) * u;
        m.renderOrder = 2 + n * 0.01;
        m.userData = { px, py, d: n++ * 0.075, o: (px - cx) / view, up: 0 };
        m.position.set(px, py, -38);
        titleG.add(m);
      }),
    );
  }
  // The letter under the pointer lifts a little
  const setTitle = (t, away, dt) => {
    titleU.f.value = 1 - ss(0.35, 1, away);
    const hx = mouse.on && !still.matches ? cam.position.x + mouse.x * 158 * Math.tan((cam.fov * Math.PI) / 360) * asp : 1e6,
      hy = cam.position.y + mouse.y * 158 * Math.tan((cam.fov * Math.PI) / 360);
    for (const m of titleG.children) {
      const q = m.userData,
        { px, py, d, o } = q,
        k = still.matches ? 1 : clamp((t - d) / 1.1),
        e = 1 - (1 - k) ** 4,
        near = Math.abs(hy - py) < 16 ? Math.exp(-(((hx - px) / 11) ** 2)) : 0;
      q.up += (near * 3 - q.up) * (1 - Math.exp(-dt * 9));
      m.position.set(px + o * away * 70, py - (1 - e) * 46 + away * 10 + q.up, -38);
    }
  };
  await Promise.all(ready);
  progress(0.8);

  // Visitor lights: every browser has an id and exactly one light. Your own follows the click at once, saving happens in the background.
  const api = $('meta[name=lights]').content,
    lamps = new Map(),
    note = $('#note'),
    tip = $('#tip'),
    lampB = $('#lamp'),
    offB = $('#unlamp'),
    NONE = [], // the wish to have no light at all
    leaving = [],
    GOLD = [1, 0.8, 0.42],
    TEAL = [0.3, 0.95, 0.86],
    GAP = 1150;
  let key = store.get('xyz-key'),
    total = 0,
    online = false,
    popping = false,
    noteT,
    retry = 8e3,
    want = null,
    saved = null,
    busy = false,
    sent = 0,
    had = false;
  if (!/^[\w-]{20,40}$/.test(key || '')) {
    key = [...crypto.getRandomValues(new Uint8Array(24))].map(b => 'abcdefghijklmnopqrstuvwxyz012345'[b & 31]).join('');
    store.set('xyz-key', key);
  }
  const ME = await (async () => {
    try {
      return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))))
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .slice(0, 8);
    } catch {
      return 'ich';
    }
  })();
  const lampM = put([], scene, true, 110),
    subline = t => Object.assign(document.createElement('small'), { textContent: t }),
    say = (t, more) => {
      note.textContent = t;
      if (more) note.append(subline(more));
      note.classList.add('on');
      clearTimeout(noteT);
      noteT = setTimeout(() => note.classList.remove('on'), more ? 7500 : 4200);
    };
  const age = t => {
      const m = (Date.now() - t) / 6e4;
      return m < 2
        ? 'just now'
        : m < 60
          ? `${Math.floor(m)} minutes ago`
          : m < 120
            ? 'an hour ago'
            : m < 1440
              ? `${Math.floor(m / 60)} hours ago`
              : m < 2880
                ? 'yesterday'
                : `${Math.floor(m / 1440)} days ago`;
    },
    // [what this is, what it is for]
    who = l =>
      l.at[4] === ME
        ? ['Your light', 'Everyone who visits can see it. Within two weeks it rises and becomes a star in the night sky.']
        : [
            `A visitor left this light ${age(l.at[3])}`,
            lamps.has(ME)
              ? 'Within two weeks it rises and becomes a star in the night sky, just like yours.'
              : `${fine.matches ? 'Click' : 'Tap'} the ground to leave your own. Within two weeks it becomes a star in the night sky.`,
          ];
  function bin(q) {
    scene.remove(q.g);
    q.g.material.dispose();
  }
  function layout() {
    const l = [],
      T = now();
    popping = false;
    for (const q of [...lamps.values()].slice(-50)) {
      draw(q, still.matches ? 1 : clamp((T - q.born) / 0.45));
    }
    for (const q of leaving.splice(0)) {
      const k = still.matches ? 1 : clamp((T - q.out) / 0.35);
      if (k < 1) {
        leaving.push(q);
        popping = true;
        draw(q, 1 - k);
        q.g.scale.setScalar(2.6 * (1 - k));
      } else bin(q);
    }
    function draw(q, k) {
      const [x, y, z] = q.p,
        c = q.at[4] === ME ? TEAL : GOLD,
        s = k < 1 ? ((popping = true), k * (1 + Math.sin(k * Math.PI) * 0.5)) : 1,
        [ax, az, lf] = q.b,
        o = { f: q.at[0] ? 3 : 1, ax, az, l: lf, s: q.at[0] };
      l.push(
        W.box(x, y + 0.14, z, 0.84 * s, 0.14, 0.84 * s, W.PAL.white, o),
        W.box(x, y + 0.28 + 0.52 * s, z, 0.5 * s, 0.5 * s, 0.5 * s, c, { ...o, e: 1 }),
      );
    }
    lampM.set(l);
    lampM.userData.cast = popping && l.length > 0;
    lampM.userData.reach = 99;
    lampM.frustumCulled = false;
  }
  const drop = (k, soft) => {
      const q = lamps.get(k);
      if (!q) return;
      lamps.delete(k);
      if (soft) leaving.push({ ...q, out: now() });
      else bin(q);
    },
    hang = (at, fresh) => {
      const o = lamps.get(at[4]);
      if (o && o.at.slice(0, 3).join() === at.slice(0, 3).join()) {
        o.at = at;
        return;
      }
      drop(at[4]);
      const p = place(...at),
        [i, j] = cellOf(...at);
      lamps.set(at[4], {
        at,
        p,
        b: bind(at[0], i, j),
        born: fresh ? now() : -9,
        g: glow(p[0], p[1] + 0.55, p[2], 2.6, at[4] === ME ? 0x35c8b4 : 0xffa04c),
      });
    };
  const tally = () => {
    stars.geometry.setDrawRange(0, clamp(total - lamps.size, 0, starN));
    root.dataset.lights = lamps.size;
    root.dataset.total = total;
    $('span', lampB).textContent = lamps.has(ME) ? 'Move your light' : 'Leave a light';
    lampB.setAttribute('aria-label', $('span', lampB).textContent);
    lampB.classList.toggle('lit', lamps.has(ME));
    if (!lamps.has(ME) && document.activeElement === offB) lampB.focus();
    offB.hidden = !lamps.has(ME);
  };
  const ripple = (x, y, z, s) => {
    if (still.matches) return;
    const r = uRip.reduce((a, b) => (b.w > a.w ? b : a));
    r.set(x, s, z, 0);
  };
  function connect() {
    if (!window.EventSource) return;
    const es = new EventSource(api + '/stream');
    es.addEventListener('all', e => {
      const d = JSON.parse(e.data),
        ids = new Set(d.list.map(l => l[4]));
      total = d.total;
      online = true;
      retry = 8e3;
      for (const k of [...lamps.keys()]) if (!ids.has(k) && !(k === ME && want)) drop(k);
      saved = null;
      for (const l of d.list) {
        if (l[4] === ME) {
          saved = l;
          if (want) continue;
        }
        hang(l);
      }
      layout();
      tally();
      send();
    });
    es.addEventListener('change', e => {
      const d = JSON.parse(e.data);
      total = d.total;
      for (const k of d.del || []) {
        if (k === ME) saved = null;
        if (!(k === ME && want)) drop(k, true);
      }
      if (d.add) {
        const mine = d.add[4] === ME;
        if (mine) saved = d.add;
        if (!mine || (!want && !busy)) {
          const fresh = !lamps.has(d.add[4]);
          hang(d.add, true);
          const p = place(...d.add);
          ripple(p[0], p[1], p[2], d.add[0]);
          if (!mine && fresh) say('Someone just left a light');
        }
      }
      layout();
      tally();
    });
    es.addEventListener('error', () => {
      online = false;
      if (es.readyState === 2) {
        es.close();
        setTimeout(connect, retry);
        retry = Math.min(12e4, retry * 2);
      }
    });
  }
  try {
    const m = JSON.parse(store.get('xyz-light2'));
    if (store.get('xyz-open') === '2') want = NONE;
    else if (Array.isArray(m) && allowed(m[0], m[1], m[2])) {
      hang([m[0], m[1], m[2], m[3], ME]);
      if (store.get('xyz-open') === '1') want = m.slice(0, 3);
    }
  } catch {}
  layout();
  tally();
  connect();
  const open = v => store.set('xyz-open', v ? '1' : '0'),
    keep = l => store.set('xyz-light2', JSON.stringify(l.slice(0, 4))),
    forget = () => store.set('xyz-light2', 'null'),
    back = t => {
      want = null;
      open(0);
      if (saved) keep(saved);
      if (saved) hang(saved, true);
      else drop(ME);
      layout();
      tally();
      say(t);
    };
  async function send() {
    // only ever sends the latest wish, never faster than the service allows
    if (busy || !want || !online) return;
    const w = performance.now() - sent;
    if (w < GAP) {
      setTimeout(send, GAP - w + 10);
      return;
    }
    busy = true;
    sent = performance.now();
    const at = want;
    try {
      const q = await fetch(api + '/lights', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ at: at === NONE ? null : at, key }),
      });
      if (q.ok) {
        saved = (await q.json()).at;
        if (saved) keep(saved);
        root.dataset.saved = saved ? saved.slice(0, 3).join() : '';
        if (want === at) {
          want = null;
          open(0);
          if (!saved) forget();
        }
      } else if (want === at) {
        if (q.status === 429)
          back(saved ? 'That was a lot of moving. Try again later' : 'So many new lights right now. Try again a bit later');
        else back(q.status === 409 ? 'Someone was faster. Try the spot next to it' : 'Could not save that, try again later');
      }
    } catch {
      busy = false;
      setTimeout(send, 6e3);
      return;
    }
    busy = false;
    if (want) send();
  }
  function leave(h) {
    const used = c => [...lamps.values()].some(l => l.at[4] !== ME && near(l.at, c)),
      at = snap(h.s, h.x, h.z, used);
    if (!at) return say('It is full around here. Try a bit further away');
    const first = !lamps.has(ME) && !had;
    had = true;
    want = at;
    const l = [...at, Date.now(), ME];
    hang(l, true);
    keep(l);
    open(1);
    const p = lamps.get(ME).p;
    ripple(p[0], p[1], p[2], at[0]);
    layout();
    tally();
    if (first)
      say(online ? 'Your light is on. Everyone who visits can see it' : 'Your light is on, but only on this device for now');
    send();
  }
  offB.addEventListener('click', () => {
    const q = lamps.get(ME);
    if (!q) return;
    want = NONE;
    forget();
    store.set('xyz-open', '2');
    drop(ME, true);
    layout();
    tally();
    say(`Your light is gone. ${fine.matches ? 'Click' : 'Tap'} the ground if you want a new one`);
    send();
  });
  lampB.addEventListener('click', () =>
    say(
      lamps.has(ME)
        ? `${fine.matches ? 'Click' : 'Tap'} anywhere on the ground to move your light`
        : `${fine.matches ? 'Click' : 'Tap'} the ground to leave a light. Everyone can see it, and within two weeks it becomes a star`,
    ),
  );

  // Aiming: a ray against the ground and the islands
  const V = new THREE.Vector3(),
    dir = (nx, ny) => V.set(nx, ny, 0.5).unproject(cam).sub(cam.position).normalize(),
    lift = (s, b) => {
      // same maths as in the shader, so the pointer also hits lifted blocks
      if (!U.uAny.value || b[2] < 0.001) return 0;
      let d2 = (b[0] - uPtr.x) ** 2 + (b[1] - uPtr.z) ** 2,
        v = s === uPtr.y ? uPtr.w * 0.55 * Math.exp(-d2 * 0.06) : 0;
      for (const r of uRip) {
        if (r.y !== s || r.w > 6) continue;
        const q = Math.hypot(b[0] - r.x, b[1] - r.z) - r.w * 15;
        v += Math.cos(q * 0.55) * Math.exp(-q * q * 0.05) * 0.6 * Math.exp(-r.w * 1.25);
      }
      return v * b[2];
    },
    binds = new Map(),
    bnd = (s, i, j) => {
      const k = s * 1e6 + (i + 300) * 1e3 + j + 300;
      let b = binds.get(k);
      if (!b) binds.set(k, (b = bind(s, i, j)));
      return b;
    };
  // Trees and houses as solid bodies: clicking one makes the whole thing bounce
  const things = [
      ...HOUSES.map(([x, z, w, h]) => {
        const y = top((x - 1) / 2, (z - 1) / 2);
        return {
          s: 0,
          x,
          z,
          b: new THREE.Box3(new THREE.Vector3(x - w / 2, y, z - w / 2), new THREE.Vector3(x + w / 2, y + h + 1, z + w / 2)),
        };
      }),
      ...TREES.map(([i, j, , k]) => [0, ...cellAt(0, i, j), k])
        .concat(
          ISLES.flatMap((_, n) =>
            ISLE_TREES(n)
              .filter(t => isleCell(n, t[0], t[1]))
              .map(([i, j, , k]) => [n + 1, ...cellAt(n + 1, i, j), k]),
          ),
        )
        .map(([s, x, y, z, k]) => ({
          s,
          x,
          z,
          b: new THREE.Box3(
            new THREE.Vector3(x - 1.9 * k, y + 2.3 * k, z - 1.9 * k),
            new THREE.Vector3(x + 1.9 * k, y + 7 * k, z + 1.9 * k),
          ),
        })),
    ],
    RAY = new THREE.Ray(),
    HP = new THREE.Vector3();
  function pick(nx, ny) {
    const d = dir(nx, ny).clone(),
      o = cam.position;
    let best;
    ISLES.forEach(([x, y, z], n) => {
      if (d.y >= 0 || o.y < y) return;
      let t = (y - o.y) / d.y;
      if (t > 60) return;
      const ce = () => [Math.round((o.x + d.x * t - x) / S), Math.round((o.z + d.z * t - z) / S)];
      let [i, j] = ce();
      if (Math.abs(i) > 9 || Math.abs(j) > 9 || !isleCell(n, i, j)) return;
      const u = lift(n + 1, bnd(n + 1, i, j));
      if (u) {
        const t2 = (y + u - o.y) / d.y;
        if (t2 > 0) {
          t = t2;
          const c = ce();
          if (Math.abs(c[0]) < 10 && Math.abs(c[1]) < 10 && isleCell(n, ...c)) [i, j] = c;
        }
      }
      if (!best || t < best.t) best = { t, s: n + 1, i, j, x: o.x + d.x * t, y, z: o.z + d.z * t };
    });
    if (o.y < GY + 32)
      for (let t = 2; t < 75 && (!best || t < best.t); t += 0.1) {
        const x = o.x + d.x * t,
          y = o.y + d.y * t,
          z = o.z + d.z * t,
          i = Math.floor(x / 2),
          j = Math.floor(z / 2);
        if (z < 62) break;
        const h = top(i, j);
        if (y <= h + (y < h + 1.6 ? lift(0, bnd(0, i, j)) : 0)) {
          best = { t, s: 0, i, j, x, y: h, z };
          break;
        }
      }
    RAY.set(o, d);
    for (const g of things)
      if (Math.abs(g.x - o.x) < 60 && RAY.intersectBox(g.b, HP)) {
        const t = HP.distanceTo(o);
        if (t < 75 && (!best || t < best.t)) best = { t, s: g.s, thing: g, x: g.x, y: g.b.min.y, z: g.z };
      }
    return best;
  }
  const lampAt = (nx, ny) => {
    let b,
      bd = 0.07;
    for (const q of lamps.values()) {
      const v = V.set(q.p[0], q.p[1] + 0.6, q.p[2]),
        D = v.distanceTo(cam.position);
      if (D > 60) continue;
      v.project(cam);
      if (v.z > 1) continue;
      const d = Math.hypot((v.x - nx) * asp, v.y - ny);
      if (d < Math.min(bd, 0.02 + 1.2 / D)) {
        bd = d;
        b = q;
      }
    }
    return b;
  };
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, on: false, dirty: false },
    ndc = e => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / stage.clientHeight) * 2],
    ray = new THREE.Raycaster();
  addEventListener(
    'pointermove',
    e => {
      if (!fine.matches) return;
      [mouse.x, mouse.y] = ndc(e);
      mouse.px = e.clientX;
      mouse.py = e.clientY;
      mouse.on = e.target === stage;
      mouse.dirty = true;
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () => {
    mouse.on = false;
  });
  const inside = (() => {
      const m = {};
      return (s, u, t) => {
        if (!m[s.n]) {
          const c = document.createElement('canvas');
          c.width = 64;
          c.height = 96;
          const x = c.getContext('2d', { willReadFrequently: true });
          x.drawImage(s.el, 0, 0, 64, 96);
          const d = x.getImageData(0, 0, 64, 96).data;
          m[s.n] = Array.from({ length: 96 }, (_, r) => {
            let a = 99,
              b = -1;
            for (let i = 0; i < 64; i++)
              if (d[(r * 64 + i) * 4 + 3] > 90) {
                a = Math.min(a, i);
                b = i;
              }
            return [a - 1.5, b + 2.5];
          });
        }
        const [a, b] = m[s.n][clamp(Math.floor(t * 96), 0, 95)];
        return u * 64 > a && u * 64 < b;
      };
    })(),
    onFig = v => {
      const x = ((v[0] + 1) / 2) * innerWidth,
        y = ((1 - v[1]) / 2) * stage.clientHeight;
      return Object.values(sprites).find(s => {
        if (!s.visible || s.fade < 0.3 || cam.position.y < s.f.y + 0.2) return false;
        const [ax, ay, h] = s.px,
          w = (h * s.w) / s.f.h,
          u = (x - ax) / w + 0.5,
          t = 1 - (ay - y) / h;
        return t > -0.02 && t < 1.02 && inside(s, u, t);
      });
    },
    aim = v => {
      ray.setFromCamera(new THREE.Vector2(...v), cam);
      return ray.ray;
    },
    cubeOn = () => cubeG.visible && cube.ca === 1;
  // Hover the character and it talks. A click brings up a matching emote, five quick clicks bring all of them
  const SAY = {
    wave: ['Hey! Keep scrolling.', 'The ground moves if you touch it.', 'Leave a light while you are here.'],
    laptop: ['One more fix, then bed.', 'It works. Not touching it again.', 'Prismatic was built like this.'],
    cool: ['That cube really turns. Grab a side.', 'Drag next to it to look behind.', 'Solve it and something happens.'],
    goober: ['Stay as long as you like.', 'See the golden stars? Those are old visitor lights.', 'Say hi on Discord!'],
  };
  for (const [k, l] of Object.entries(T0.say)) SAY[k] = [...l, ...SAY[k].slice(1)];
  const FACES = { wave: 'hi', laptop: 'coding', cool: 'cool-face', goober: 'popcorn' },
    ALL = ['hi', 'gaming', 'laugh', 'gg', 'starstruck', 'coding', 'thumbsup'];
  const bub = $('#say'),
    pk = $('#peek'),
    said = {};
  const bubAt = {};
  let bubFor = null,
    bubT = 0,
    over = null,
    taps = [],
    pkT,
    parade = 0;
  function peek(n) {
    pk.src = `/${n}.webp`;
    pk.classList.add('on');
    clearTimeout(pkT);
    pkT = setTimeout(() => pk.classList.remove('on'), 2600);
  }
  const speak = (f, s) => {
    const l = SAY[f.n],
      i = (said[f.n] = ((said[f.n] ?? -1) + 1) % l.length);
    bub.textContent = l[i];
    bubFor = f;
    bubT = now() + s;
  };
  function all() {
    parade = now() + 5;
    pk.classList.remove('on');
    const n = wide ? ALL.length : 4;
    ALL.slice(0, n).forEach((e, i) => {
      const m = new Image();
      m.src = `/${e}.webp`;
      m.alt = '';
      m.className = 'face';
      m.style.left = `${((i + 0.5) / n) * 100}%`;
      m.style.animationDelay = `${i * 0.11}s`;
      m.addEventListener('animationend', () => m.remove());
      $('#faces').append(m);
      if (still.matches) setTimeout(() => m.remove(), 3000);
    });
  }
  const poke = f => {
    f.hop ||= 0.001;
    if (!fine.matches) speak(f, 3.6);
    const T = now();
    if (T < parade) return;
    taps = taps.filter(t => T - t < 2.5);
    taps.push(T);
    if (taps.length >= 5) {
      taps = [];
      all();
    } else peek(FACES[f.n]);
  };
  // What the pointer is up to: far once it was a drag, done once the press has had its effect
  let press = null,
    grab = null,
    cubeT = -9;
  const cubeHit = e => {
      if (!cubeOn() || cube.clock >= 0) return null;
      const v = ndc(e),
        r = aim(v),
        over = cube.over(r),
        fig = !!onFig(v);
      // the character stands in front: a tap is for them, a drag turns the cube behind
      return over || (!fig && cube.around(r)) ? { r, side: over && !fig } : null;
    },
    // Around the cube nobody means the ground
    playing = v => cubeG.visible && (cube.clock >= 0 || grab !== null || now() - cubeT < 0.8 || cube.around(aim(v), 6.5));
  stage.addEventListener(
    'touchstart',
    e => {
      if (e.touches.length === 1 && cubeHit(e.touches[0])) e.preventDefault();
    },
    { passive: false },
  );
  stage.addEventListener('pointerdown', e => {
    if (grab !== null) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, r: e.pointerType === 'mouse' ? 5 : 10 };
    const h = !e.button && cubeHit(e);
    if (!h || !cube.down(h.r, e.clientX, e.clientY, !h.side)) return;
    grab = e.pointerId;
    stage.setPointerCapture(grab);
    press.done = h.side;
  });
  stage.addEventListener('pointermove', e => {
    if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > press.r) press.far = true;
    if (e.pointerId === grab) cube.move(e.clientX, e.clientY);
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'])
    stage.addEventListener(n, e => {
      if (e.pointerId !== grab) return;
      grab = null;
      cube.up(n !== 'pointerup');
      if (press.far) cubeT = now();
      else if (!press.done && n === 'pointerup') {
        press.done = true; // touch gets no click here
        tap(e);
      }
    });
  stage.addEventListener('click', e => {
    const q = press;
    press = null;
    if (!q?.far && !q?.done) tap(e);
  });
  function tap(e) {
    const v = ndc(e),
      f = onFig(v);
    if (f) return poke(f);
    const ty = toyAt(v);
    if (ty) return play(ty);
    const l = lampAt(...v);
    if (l && l.at[4] !== ME) return say(...who(l));
    if (playing(v)) return;
    const h = pick(...v);
    if (h?.thing) {
      ripple(h.x, h.y, h.z, h.s);
      if (T0.tree === 'fir') {
        burst(new THREE.Vector3(h.x, h.thing.b.max.y + 3, h.z + 1), 2, 0.8);
      }
      return;
    }
    if (h) {
      leave(h);
      const m = lamps.get(ME);
      if (m) {
        V.set(...m.p).project(cam);
        root.dataset.off = Math.round(
          Math.hypot(((V.x + 1) / 2) * innerWidth - e.clientX, ((1 - V.y) / 2) * stage.clientHeight - e.clientY),
        );
      }
    } else if (U.uNight.value > 0.3) {
      // under the pointer, just nearer or further away if something stands there
      const d = dir(...v).clone(),
        at = [26, 22, 30, 18, 34, 14, 38, 11].map(q => cam.position.clone().addScaledVector(d, q));
      burst(at.find(q => clear(q)) || at[0]);
    }
  }

  // Fireworks
  const fw = SHAPES.concat(SHAPES).map(s => {
      const f = pts(
        s.length,
        i => [s[i][0] * 3, s[i][1] * 3, (R() - 0.5) * 0.5],
        'float t=uT,e=1.-exp(-t*3.2);p=position*e;p.y-=t*t*.35;a=smoothstep(0.,.05,t)*(1.-smoothstep(1.3,2.4,t));S=.24*length(modelMatrix[0].xyz);',
        'gl_FragColor=vec4(mix(uC,vec3(1.),.35*step(length(gl_PointCoord-.5),.2)),a*d);',
        { blending: THREE.NormalBlending },
      );
      f.visible = false;
      f.renderOrder = 3;
      return { f, t: 9 };
    }),
    FC = T0.sparks;
  let fwN = 0,
    party = 0,
    partyN = 0;
  // They only go off in free air: never inside a house, a tree, an island or the sails of the mill
  const clear = (v, k = 1) => {
    const r = 3.3 * k,
      lo = v.y - r - 2.2 * k, // the sparks sink a little
      hi = v.y + r;
    for (let i = Math.floor((v.x - r) / 2); i <= Math.floor((v.x + r) / 2); i++)
      for (const j of [Math.floor((v.z - 1) / 2), Math.floor((v.z + 1) / 2)])
        if (i >= I0 && i < I1 && j >= J0 && j < J1 && top(i, j) + 0.5 > lo) return false;
    return !inTheWay.some(
      b => Math.abs(b.x - v.x) < b.w / 2 + r && Math.abs(b.z - v.z) < b.d / 2 + 1 && b.y + 0.3 > lo && b.y - b.h < hi,
    );
  };
  // A random spot: look around for a free one, otherwise rather none at all
  const shoot = make => {
    for (let n = 0; n < 24; n++) {
      const v = make(n);
      if (clear(v)) return burst(v);
    }
  };
  const inView = (l, w, y0, y1, z) => () => {
    const W = Math.min(w, -z * Math.tan((cam.fov * Math.PI) / 360) * asp * 1.7);
    return cam.position.clone().add(sv.set((R() - l) * W, y0 + R() * (y1 - y0), z));
  };
  const burst = (pos, shape, k = 1, anyway) => {
    for (let n = 0; !anyway && !clear(pos, k); n++) {
      if (n > 13) return;
      pos.y += 1;
    }
    window.__bursts?.push([pos.x, pos.y, pos.z, k]);
    let w = fw[fwN++ % fw.length];
    if (shape !== undefined) w = fw.filter((_, i) => i % SHAPES.length === shape).sort((a, b) => b.t - a.t)[0];
    w.f.position.copy(pos);
    w.f.scale.setScalar(k);
    w.f.material.uniforms.uC.value.set(FC[Math.floor(R() * 5)]);
    w.t = 0;
    w.f.visible = true;
  };

  const upThere = inView(0.4, 34, 7, 14, -40),
    finale = n => new THREE.Vector3(mix(-7, 9, R()) + (wide ? 1 : 2), mix(5.5, 9, R()) + n * 0.4, -26);

  // Seasonal things stand on fixed spots and move with their block
  const toys = !T0.toy
    ? []
    : SPOTS.filter(q => !q[3] || q[3] === (innerWidth > stage.clientHeight ? 1 : 2)).map(([s, x, z], n) => {
        const kind = T0.toy(n),
          k = TOYS[kind](n),
          [i, j] = s
            ? [Math.round((x - ISLES[s - 1][0]) / S), Math.round((z - ISLES[s - 1][2]) / S)]
            : [Math.floor(x / 2), Math.floor(z / 2)],
          c = cellAt(s, i, j),
          g = add(new THREE.Group()),
          body = put(k.body, g, true, undefined, false, lone),
          lid = new THREE.Group();
        g.add(lid);
        if (k.lid) put(k.lid, lid, true, undefined, false, lone);
        g.userData.cast = true;
        g.position.set(...c);
        g.rotation.y = k.turn || 0;
        const gl = k.glow ? glow(c[0], c[1] + 0.6, c[2] + 0.9, 3, k.glow) : null;
        return {
          n,
          s,
          kind,
          k,
          g,
          body,
          lid,
          gl,
          b: bind(s, i, j),
          x: c[0],
          y: c[1],
          z: c[2],
          t: 9,
          on: true,
          gone: false,
          box: new THREE.Box3(
            new THREE.Vector3(c[0] - 0.8, c[1], c[2] - 0.7),
            new THREE.Vector3(c[0] + 0.8, c[1] + k.h + (k.float ? 0.8 : 0), c[2] + 0.7),
          ),
        };
      });
  if (['localhost', '127.0.0.1'].includes(location.hostname))
    window.__dbg = {
      p: () => p,
      figure: n => sprites[n].px,
      jump: q => (p = q),
      lampXY: () =>
        [...lamps.values()].map(q => {
          const v = new THREE.Vector3(q.p[0], q.p[1] + 0.6, q.p[2]).project(cam);
          return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * stage.clientHeight, q.at[4] === ME];
        }),
      tryFireworks(n) {
        window.__bursts = [];
        for (let i = 0; i < n; i++) shoot(p > 0.97 ? finale : i % 2 ? upThere : inView(0.5, 20, 3, 10, -22));
        return window.__bursts;
      },
      tapTops: () =>
        things.map(
          h => (window.__bursts = []) && (burst(new THREE.Vector3(h.x, h.b.max.y + 3, h.z + 1), 2, 0.8), window.__bursts[0]),
        ),
      rockets: () =>
        toys
          .filter(q => q.kind === 'rocket')
          .map(q => (window.__bursts = []) && (burst(up(q, 11)), [[q.x, q.y, q.z], window.__bursts[0]])),
      cube,
      aim: (x, y) => aim([(x / innerWidth) * 2 - 1, 1 - (y / stage.clientHeight) * 2]).clone(),
      px(o) {
        const v = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).project(cam);
        return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * stage.clientHeight, v.z];
      },
      cubeXY() {
        const at = d => {
          const v = cubeG.position.clone();
          v.x += d;
          v.project(cam);
          return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * stage.clientHeight];
        };
        const [x, y] = at(0);
        return { x, y, u: at(1)[0] - x };
      },
      toys: () =>
        toys.map(q => {
          const v = new THREE.Vector3(q.x, q.y + q.k.h * 0.5 + (q.k.float ? 0.5 : 0), q.z).project(cam);
          return {
            kind: q.kind,
            x: ((v.x + 1) / 2) * innerWidth,
            y: ((1 - v.y) / 2) * stage.clientHeight,
            ok: v.z < 1 && Math.abs(v.x) < 0.97 && Math.abs(v.y) < 0.97,
            t: q.t,
            gone: q.gone,
          };
        }),
    };
  const eggs = toys.filter(q => q.kind === 'egg');
  let found = 0;
  const toyAt = v => {
      if (!toys.length) return null;
      const d = dir(...v),
        o = cam.position;
      RAY.set(o, d);
      let b = null,
        bt = 60;
      for (const q of toys) {
        if (q.gone || !RAY.intersectBox(q.box, HP)) continue;
        const t = HP.distanceTo(o);
        if (t < bt && (o.y > q.y || !q.s)) {
          bt = t;
          b = q;
        }
      }
      return b;
    },
    up = (q, h) => new THREE.Vector3(q.x, q.y + h, q.z);
  function play(q) {
    if (q.t < (q.kind === 'rocket' ? 3.4 : q.kind === 'gift' ? 1.6 : 0.5)) return;
    q.t = 0;
    if (q.kind === 'pumpkin') {
      q.on = !q.on;
      q.body.set(TOYS.pumpkin(q.n, q.on).body);
      q.gl.visible = q.on;
    } else if (q.kind === 'egg') {
      q.gone = true;
      burst(up(q, 1), 2, 0.45);
      say(++found === eggs.length ? 'You found every egg. Legend.' : `${found} of ${eggs.length} eggs`);
      if (found === eggs.length) {
        peek('starstruck');
        for (let i = 0; i < 6; i++) setTimeout(() => shoot(inView(0.5, 16, 2, 8, -20)), 200 + i * 260);
      }
    } else if (q.kind === 'heart') burst(up(q, 1.4), 1, 0.6);
    else if (q.kind === 'gift') setTimeout(() => burst(up(q, 2.4), 2, 0.45), 160);
    else if (q.kind === 'rocket') setTimeout(() => burst(up(q, 11)), 900);
  }
  function playTick(t, dt, sm) {
    for (const q of toys) {
      const { g, lid, k } = q,
        seen = Math.abs(q.x - cam.position.x) < 44 && Math.abs(q.y - cam.position.y) < 26 && q.z < cam.position.z;
      q.t += dt;
      g.visible = seen && !(q.gone && q.t > 0.45);
      if (q.gl) q.gl.visible = seen && q.on;
      if (!seen) continue;
      const e = q.t,
        base = q.y + lift(q.s, q.b),
        hop = e < 0.5 && !sm ? Math.sin((e / 0.5) * Math.PI) : 0,
        sq = e < 0.7 && !sm ? Math.sin((e / 0.7) * Math.PI * 3) * 0.1 * (1 - e / 0.7) : 0;
      let y = base,
        sc = 1;
      if (k.float) y += 0.45 + (sm ? 0 : Math.sin(t * 1.3 + q.n * 1.7) * 0.16);
      if (k.spin) g.rotation.y = (sm ? 0 : Math.sin(t * 0.8 + q.n) * 0.35) + (e < 1 ? (1 - (1 - e) ** 3) * Math.PI * 2 : 0);
      if (q.kind === 'ghost') {
        sc = e < 1.6 ? Math.max(0.001, Math.abs(1 - ss(0, 0.35, e) + ss(1.2, 1.6, e))) : 1;
      }
      if (q.gone) {
        sc = Math.max(0.001, 1 - e / 0.45);
        y += e * 3;
      }
      q.box.min.y = y;
      q.box.max.y = y + k.h;
      g.position.y = y + (q.kind === 'pumpkin' || q.kind === 'snowman' ? hop * 0.3 : 0);
      g.scale.set(sc * (1 + sq), sc * (1 - sq), sc * (1 + sq));
      if (q.gl) {
        q.gl.position.y = y + 0.6;
        q.gl.material.opacity = 0.55 + (sm ? 0 : 0.1 * Math.sin(t * 9 + q.n));
      }
      if (q.kind === 'gift') {
        const o = sm ? 0 : e < 1.5 ? Math.sin(Math.min(1, e / 1.5) * Math.PI) : 0;
        lid.position.y = o * 1.7;
        lid.rotation.set(o * 0.5, o * 1.6, 0);
      } else if (q.kind === 'snowman') {
        lid.position.y = (e < 0.8 && !sm ? Math.sin((e / 0.8) * Math.PI) : 0) * 0.9;
      } else if (q.kind === 'rocket') {
        const f = e < 0.95;
        lid.position.y = f ? e * e * 11 : 0;
        lid.visible = f || e > 2.4;
        lid.scale.setScalar(e > 2.4 && e < 3 ? ss(2.4, 3, e) + 0.001 : 1);
      }
    }
  }
  // Weather around the camera
  const SKYFALL = {
    snow: [320, 'p.y-=uTime*(1.1+r);p.x+=sin(uTime*.6+r*40.)*1.2;', 'S=.07+.07*r;', 'gl_FragColor=vec4(1.,1.,1.,a*d*.95);'],
    petals: [
      130,
      'p.y-=uTime*(.7+r*.6);p.x+=uTime*.8+sin(uTime*.9+r*40.)*1.6;',
      'S=.10+.09*r;',
      'vec2 q=gl_PointCoord-.5;float w=smoothstep(.5,.4,length(vec2(q.x+q.y,(q.x-q.y)*1.9)));gl_FragColor=vec4(mix(vec3(1.,.72,.82),vec3(1.,.94,.95),fract(a*7.)),w*min(1.,a*1.5));',
    ],
    confetti: [
      150,
      'p.y-=uTime*(.9+r);p.x+=sin(uTime*1.2+r*50.)*.9;',
      'S=.08+.07*r;',
      'vec2 q=abs(gl_PointCoord-.5);float w=step(max(q.x,q.y*1.6),.42),k=fract(a*9.);gl_FragColor=vec4(k<.4?vec3(1.,.82,.38):k<.7?vec3(1.,.95,.80):vec3(.62,.74,1.),w*min(1.,a*1.5)*.9);',
    ],
    embers: [110, 'p.y+=uTime*(.5+r*.7);p.x+=sin(uTime*.7+r*50.)*1.2;', 'S=.05+.05*r;', 'gl_FragColor=vec4(1.,.55,.18,a*d*.9);'],
  }[T0.weather];
  const fall =
    SKYFALL &&
    pts(
      SKYFALL[0],
      () => [R() * 46, R() * 26, R() * 40],
      `${SKYFALL[1]}vec3 B=vec3(46.,26.,40.),o=cameraPosition-vec3(23.,13.,39.);p=mod(p-o,B)+o;vec3 e=abs((p-o)/B-.5);a=(.35+.65*r)*smoothstep(.5,.42,max(e.x,max(e.y,e.z)))*smoothstep(1.5,4.,cameraPosition.z-p.z);${SKYFALL[2]}`,
      SKYFALL[3],
      { blending: THREE.NormalBlending },
    );
  const bats = !T0.bats
    ? []
    : Array.from({ length: 9 }, (_, n) => {
        const g = add(new THREE.Group()),
          k = bat(),
          w = [new THREE.Group(), new THREE.Group()];
        put(k.body, g, true, undefined, false, lone);
        g.userData.cast = true;
        for (const q of w) {
          put(k.wing, q, true, undefined, false, lone);
          g.add(q);
        }
        return { g, w, n };
      });
  let yb;
  if (T0.name === 'newyear') {
    const l = yearBlocks(-142.6, GY + 5, 84);
    yb = put(l, scene, true, 80, false, lone);
    inTheWay.push(...l);
  }
  let nextFw = 0,
    lastYear = new Date().getFullYear();
  function season(t, dt, T, sm) {
    playTick(t, dt, sm);
    if (fall) fall.visible = !sm;
    for (const { g, w, n } of bats) {
      const a = t * (0.22 + n * 0.017) + n * 2.1,
        C = cam.position;
      g.position.set(
        C.x + Math.cos(a) * (9 + n * 1.3),
        C.y + 3.4 + n * 0.55 + Math.sin(t * 0.9 + n) * 0.7,
        C.z - 21 - n + Math.sin(a) * 6,
      );
      g.rotation.y = -a;
      const f = sm ? 0.2 : Math.sin(t * 11 + n * 2) * 0.75;
      w[0].rotation.z = f;
      w[1].rotation.set(0, Math.PI, f);
    }
    if (T0.name !== 'newyear' || sm) return;
    if (T > nextFw && p < 0.97) {
      nextFw = T + 1.6 + R() * 2.2;
      shoot(upThere);
    }
    const y = new Date().getFullYear();
    if (y !== lastYear) {
      lastYear = y;
      yb.set(yearBlocks(-142.6, GY + 5, 84));
      say(`Happy New Year! Welcome to ${y}`);
      for (let i = 0; i < 16; i++) setTimeout(() => shoot(inView(0.5, 20, 3, 10, -22)), i * 330);
    }
  }

  // Text moves past in the same direction as the world
  const panels = $$('.panel').map(el => ({
    el,
    k: el.id,
    at: STOPS[el.id],
    w: { start: 0.05, x: 0.075, y: 0.075, z: 0.085, origin: 0.045 }[el.id],
  }));
  function texts(p) {
    for (const s of panels) {
      let d = (p - s.at) / s.w;
      if (s.k === 'start') d = Math.max(0, d);
      if (s.k === 'origin') d = Math.min(0, d);
      const on = Math.abs(d) < 1,
        q = (Math.sign(d) * Math.max(0, Math.abs(d) - 0.38)) / 0.62;
      if (s.on !== on) {
        s.on = on;
        s.el.classList.toggle('on', on);
        s.el.inert = !on;
      }
      if (!on || s.q === q) continue;
      s.q = q;
      // on a phone the cube rises behind this text, so it waits until that is out of the way
      s.el.style.opacity = 1 - (s.k === 'y' && !wide && q < 0 ? ss(0.05, 0.5, -q) : ss(0.35, 0.95, Math.abs(q)));
      s.el.style.transform =
        still.matches || !q
          ? 'none'
          : s.k === 'x' || s.k === 'start'
            ? `translate3d(${-q * 46}vw,0,0)`
            : s.k === 'y'
              ? wide || q > 0
                ? `translate3d(0,${q * 50}svh,0)`
                : `translate3d(0,${q * 14}px,0)` // on a phone the text starts right below the buttons
              : s.k === 'z'
                ? `scale(${Math.exp(q * 1.3)})`
                : `translate3d(0,${-q * 40}px,0)`;
    }
  }
  const range = () => root.scrollHeight - innerHeight,
    go = (k, quick) => scrollTo({ top: STOPS[k] * range(), behavior: quick || still.matches ? 'instant' : 'smooth' });
  $$('[data-go]').forEach(a =>
    a.addEventListener('click', e => {
      e.preventDefault();
      go(a.dataset.go, e.detail === 0);
      history.replaceState(null, '', a.dataset.go === 'start' ? location.pathname : `#${a.dataset.go}`);
      if (e.detail === 0) setTimeout(() => $(`#${a.dataset.go}`)?.focus({ preventScroll: true }), 60);
    }),
  );
  let back0 = false;
  try {
    const q = sessionStorage.getItem('xyz-pos');
    sessionStorage.removeItem('xyz-pos');
    back0 = !!q;
    if (q) requestAnimationFrame(() => scrollTo({ top: q * range(), behavior: 'instant' }));
  } catch {}
  if (
    !back0 &&
    STOPS[location.hash.slice(1)] !== undefined &&
    !performance.getEntriesByType('navigation').some(n => n.type === 'back_forward')
  )
    requestAnimationFrame(() => go(location.hash.slice(1), true));
  // Gentle snapping: stop scrolling shortly before a station and the world glides the rest. Any input of your own cancels it.
  let glide = 0,
    idle,
    touching = false,
    way = 1,
    lastY = scrollY;
  const free = () => {
    cancelAnimationFrame(glide);
    glide = 0;
  };
  // [where the camera has almost arrived, end of that range, where it glides to], forwards and backwards.
  // Everything outside is yours: on the way between two stations nothing pulls.
  const SOFT = {
    1: [
      [0.144, 0.169, 0.17],
      [0.464, 0.489, 0.49],
      [0.774, 0.799, 0.8],
      [0.92, 0.999, 1],
    ],
    '-1': [
      [0.001, 0.05, 0],
      [0.221, 0.246, 0.22],
      [0.541, 0.566, 0.54],
      [0.813, 0.836, 0.812],
    ],
  };
  function settle() {
    if (touching || glide || still.matches || document.hidden || grab !== null) return;
    const y0 = scrollY,
      q = y0 / Math.max(1, range()),
      to = SOFT[way]?.find(([a, b]) => q > a && q < b)?.[2];
    if (to === undefined) return;
    const y1 = to * range(),
      t0 = performance.now(),
      ms = 600 + 8000 * Math.abs(to - q);
    let set = y0;
    const step = t => {
      // someone else moved the page, for example with the scrollbar: let go at once
      if (Math.abs(scrollY - set) > 2) {
        glide = 0;
        way = Math.sign(scrollY - set);
        lastY = scrollY;
        return later();
      }
      const k = clamp((t - t0) / ms),
        e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
      scrollTo({ top: y0 + (y1 - y0) * e, behavior: 'instant' });
      set = lastY = scrollY;
      glide = k < 1 ? requestAnimationFrame(step) : 0;
    };
    glide = requestAnimationFrame(step);
  }
  const later = () => {
    clearTimeout(idle);
    idle = setTimeout(settle, 450);
  };
  addEventListener(
    'scroll',
    () => {
      if (glide) return;
      const y = scrollY;
      if (y !== lastY) way = Math.sign(y - lastY);
      lastY = y;
      later();
    },
    { passive: true },
  );
  for (const n of ['wheel', 'keydown', 'pointerdown'])
    addEventListener(
      n,
      () => {
        clearTimeout(idle);
        if (glide) {
          free();
          lastY = scrollY;
        }
      },
      { passive: true, capture: true },
    );
  addEventListener(
    'touchstart',
    () => {
      touching = true;
      free();
    },
    { passive: true, capture: true },
  );
  for (const n of ['touchend', 'touchcancel'])
    addEventListener(
      n,
      e => {
        touching = e.touches.length > 0;
        later();
      },
      { passive: true },
    );
  // Music
  const sb = $('#sound'),
    vr = $('#vol'),
    vw = $('#volwrap');
  vr.value = music.volume * 100;
  const showM = () => {
      sb.setAttribute('aria-pressed', music.on);
      vw.hidden = !music.on || !music.settable;
    },
    fill = () => vr.style.setProperty('--v', vr.value + '%');
  fill();
  music.changed = showM;
  sb.addEventListener('click', () => {
    music.toggle();
    showM();
  });
  vr.addEventListener('input', () => {
    music.volume = vr.value / 100;
    fill();
  });

  let onSize = () => {};
  function size() {
    const w = innerWidth,
      h = stage.clientHeight;
    asp = w / h;
    wide = asp > 1;
    cam.aspect = asp;
    cam.fov = wide ? 45 : 58;
    renderer.setPixelRatio(dpr);
    SHARP.value = dpr < 1.3 ? -0.6 : -0.4;
    renderer.setSize(w, h, false);
    PXU.value = (h * dpr) / (2 * Math.tan((cam.fov * Math.PI) / 360));
    U.uDisc.value.set(...(wide ? [Math.min(0.39, asp * 0.414 * 0.6), 0.1, 0.185] : [0, 0.055, 0.125]), 0);
    cubeG.position.set(wide ? 9 : 2.6, wide ? -31.7 : -32.2, wide ? 101 : 98);
    cube.stage = wide ? [-3.7, -0.1, 1.02] : [0, 0.5, 0.86];
    onSize();
    if (w !== lastW || wide !== lastWide || Math.abs(asp / lastA - 1) > 0.03) {
      lastW = w;
      lastA = asp;
      lastWide = wide;
      drawTitle();
    }
  }
  size();
  addEventListener('resize', size);
  stage.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    root.classList.remove('live');
  });
  stage.addEventListener('webglcontextrestored', () => {
    try {
      if (sessionStorage.getItem('xyz-ctx')) return;
      sessionStorage.setItem('xyz-ctx', '1');
    } catch {
      return;
    }
    location.reload();
  });

  const sv = new THREE.Vector3(),
    cc = new THREE.Color(),
    ZERO = [0, 0, 0];
  let shN = 0,
    every = 2;
  sun.position.copy(KEY).multiplyScalar(90);
  sun.lookAt(0, 0, 0);
  sun.updateMatrixWorld();
  const toL = new THREE.Matrix4().extractRotation(sun.matrixWorld).invert(),
    fromL = toL.clone().invert();
  const moves = o => o.userData.cast || o.userData.shadowOf;
  function shadowPass(rt, c, r, n, M, pick, cx, cy, cz) {
    const q = (2 * r) / n,
      vis = [];
    sv.set(cx, cy, cz).applyMatrix4(toL);
    sv.x = Math.round(sv.x / q) * q;
    sv.y = Math.round(sv.y / q) * q;
    sv.applyMatrix4(fromL);
    c.position.copy(KEY).multiplyScalar(90).add(sv);
    c.quaternion.copy(sun.quaternion);
    c.updateMatrixWorld();
    M.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    for (const o of scene.children) {
      vis.push(o.visible);
      const w = o.userData.shadowOf;
      if (w && w.visible) {
        o.position.copy(w.position);
        o.rotation.copy(w.rotation);
        o.scale.copy(w.scale);
      }
      o.visible = (w ? w.visible : o.visible) && pick(o);
    }
    renderer.setRenderTarget(rt);
    renderer.render(scene, c);
    scene.children.forEach((o, i) => {
      o.visible = vis[i];
    });
  }
  function shadows(cx, cy, cz, busy) {
    for (const c of casters) c.material = depth;
    U.uSh.value = U.uSd.value = null;
    // when the ground itself moves, its shadow has to follow in every frame
    if (!(shN++ % (busy === 2 ? 1 : busy ? every : every * 3)))
      shadowPass(srt, sun, SR, SN, U.uShM.value, o => !moves(o) && casters.includes(o), cx, cy, cz);
    // the second map only costs something where a moving thing is close enough to throw a shadow into view
    const near = scene.children.filter(o => {
      const q = o.userData.shadowOf || o,
        p = q.position;
      if (o === lampM) return moves(o);
      return moves(o) && q.visible && Math.abs(p.x - cx) < 34 && Math.abs(p.y - cy) < 26 && Math.abs(p.z - cz) < 34;
    });
    U.uDy.value.set(9, 9, -9, -9);
    if (near.length) {
      shadowPass(drt, sunD, DR, DN, U.uSdM.value, moves, cx, cy, cz);
      const b = U.uDy.value;
      for (const o of near) {
        const e = (o.userData.reach || 3) / DR;
        sv.copy(o.position).applyMatrix4(U.uSdM.value);
        b.set(Math.min(b.x, sv.x - e), Math.min(b.y, sv.y - e), Math.max(b.z, sv.x + e), Math.max(b.w, sv.y + e));
      }
    }
    renderer.setRenderTarget(null);
    U.uSh.value = srt.depthTexture;
    U.uSd.value = drt.depthTexture;
    for (const c of casters) c.material = c.userData.own;
  }

  const dist = $('#dist'),
    nav = $$('#bar [data-go]'),
    rollEl = $('#roll'),
    trail = $('#trail'),
    pill = $('#pill'),
    barEl = $('#bar');
  let shown = '',
    barW = 0; // a small block rolls along the bar with your progress
  const RS = 14,
    roll = p => {
      const x = p * (barW - 36 - RS),
        a = (x / RS) * 90,
        f = ((a % 90) * Math.PI) / 180;
      rollEl.style.transform = `translate(${x.toFixed(1)}px,${((-(Math.sin(f) + Math.cos(f) - 1) * RS) / 2).toFixed(1)}px) rotate(${a.toFixed(1)}deg)`;
      trail.style.transform = `scaleX(${barW ? (x + RS / 2) / (barW - 36) : 0})`;
    },
    slide = () => {
      barW = barEl.offsetWidth;
      const a = nav.find(n => n.hasAttribute('aria-current'));
      if (a) {
        pill.style.width = a.offsetWidth + 'px';
        pill.style.transform = `translateX(${a.offsetLeft}px)`;
      }
    };
  let p = clamp(scrollY / Math.max(1, range())),
    last = performance.now(),
    acc = 0,
    cnt = 0,
    warm = 0,
    level = 0,
    slow = 0,
    good = 0,
    floor = 0,
    tried = false,
    full = dpr,
    hov = 0,
    cubeA = -1,
    tipL = null;
  onSize = slide;
  slide();
  document.fonts.ready.then(slide);
  let tipW = 0,
    tipH = 0;
  function frame(ms) {
    requestAnimationFrame(frame);
    if (document.hidden || !root.classList.contains('live')) {
      last = ms;
      return;
    }
    const raw = ms - last,
      dt = Math.min(0.05, raw / 1000),
      sm = still.matches,
      T = now();
    last = ms;
    let goal = clamp(scrollY / Math.max(1, range()));
    if (sm) {
      goal = Object.values(STOPS).reduce((a, b) => (Math.abs(b - goal) < Math.abs(a - goal) ? b : a));
      p = goal;
    } else {
      p += (goal - p) * (1 - Math.exp(-dt * 6.5));
      if (Math.abs(goal - p) < 1e-5) p = goal;
      U.uTime.value += dt;
    }
    const t = U.uTime.value,
      C = camAt(p),
      k = sm ? 0 : 1;
    mouse.sx += (mouse.x * k - mouse.sx) * (1 - Math.exp(-dt * 4));
    mouse.sy += (mouse.y * k - mouse.sy) * (1 - Math.exp(-dt * 4));
    const inZ = ss(0.66, 0.71, p) * (1 - ss(0.87, 0.93, p)),
      side = wide ? 0.5 : mix(OFF, 0, inZ);
    cam.position.set(C[0] + side + mouse.sx * 0.3, C[1] + mouse.sy * 0.12, C[2] + (wide ? 0 : 3));
    cam.rotation.set(mouse.sy * 0.012, -mouse.sx * 0.022, k * inZ * Math.sin((p - 0.68) * 26) * 0.09);
    // Portrait: shift the picture so the character stands clear below the text
    if (wide) cam.clearViewOffset();
    else {
      const h = stage.clientHeight,
        s = -0.05 * (1 - ss(0.05, 0.15, p)) + 0.165 * ss(0.08, 0.17, p) * (1 - ss(0.62, 0.72, p)) + 0.15 * ss(0.9, 0.98, p);
      cam.setViewOffset(innerWidth, h, 0, -s * h, innerWidth, h);
    }
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const night = Math.max(T0.dusk, ss(0.37, 0.54, p));
    U.uNight.value = night;
    U.uAur.value = Math.max(level > 1 ? 0 : ss(0.5, 0.7, p), 2 * cube.show);
    U.uCx.value = C[0];
    U.uFar.value = mix(118, 100, night);
    titleG.visible = p < 0.16;
    if (titleG.visible) setTitle(T - born, sm ? 0 : ss(0.04, 0.16, p), dt);
    motes.visible = C[1] < -45;
    stream.visible = p > 0.5 && p < 0.96;
    stars.visible = night > 0.05;
    mill.rotation.z = t * 0.35;
    for (const r of uRip) if (r.w < 90) r.w += dt;
    // Characters
    for (const s of Object.values(sprites)) {
      const f = s.f,
        dz = cam.position.z - f.z,
        vis = dz > 0.5 && Math.abs(C[1] - f.y) < 16 && Math.abs(C[0] - f.x) < 34 && dz < 118;
      s.visible = s.body.visible = vis;
      if (vis) {
        s.fade = +(ss(1.2, 3.2, dz) * ss(118, 84, dz)).toFixed(3);
        pose(s, t, dt, sm);
      }
      ground(s);
    }
    // Editor window
    const web = Math.abs(C[0] + 80) < 40 && C[1] < -50;
    for (const m of panes) m.visible = web;
    if (web) {
      if (scr.drawEditor(sm ? 9 : t)) panes[0].material.map.needsUpdate = true;
      const b = (i, s) => Math.sin(t * 0.7 + i * 2) * s,
        X = -80 + (wide ? 0.5 : OFF);
      if (wide) panes[0].position.set(X + 3.9, GY + 4.85 + b(0, 0.1), 105);
      else panes[0].position.set(X, GY + 3.72 + b(0, 0.06), 105);
      panes[0].rotation.y = wide ? -0.06 : 0;
      panes[0].scale.setScalar(wide ? 1 : 0.72);
    }
    // The cube assembles itself, then you can turn it
    const ca = sm ? 1 : clamp((p - 0.385) / 0.055);
    cubeG.visible = p > 0.37 && p < 0.7;
    if (cubeG.visible) cube.tick(dt, ca, sm);
    else cube.rest();
    gates.forEach((g, i) => {
      const a = sm ? 1 : clamp((p - 0.5 - i * 0.009) / 0.06),
        b = 1 - (1 - a) ** 3;
      g.visible = a > 0 && g.position.z < cam.position.z + 2;
      g.scale.setScalar((g.userData.k || 1) * (0.2 + 0.8 * b));
      g.rotation.z = i * 0.26 * (1 - C[2] / 120) + Math.sin(t * 0.25 + i * 0.5) * 0.05 + (1 - b) * 2.4;
    });
    // Fire and light
    const home = C[2] < 112 && C[1] > -20;
    fireGlow.visible = home;
    fire.forEach((f, i) => {
      f.visible = home;
      if (!home) return;
      const a = (t * (0.45 + (i % 3) * 0.1) + i / 9) % 1,
        s = (0.72 - a * 0.6) * (i % 2 ? 0.8 : 1);
      f.scale.setScalar(Math.max(0.05, s));
      f.position.set(
        FIRE[0] + Math.sin(i * 2.4) * 0.34 * (1 - a),
        FIRE[1] + 0.3 + a * 1.9,
        FIRE[2] + Math.cos(i * 2.4) * 0.34 * (1 - a),
      );
      f.rotation.y = t + i;
      f.material.color.copy(cc.setRGB(1, mix(0.86, 0.38, a), mix(0.5, 0.3, a)));
    });
    const fl = 1 + 0.08 * Math.sin(t * 7) + 0.05 * Math.sin(t * 17);
    lights[0].set(FIRE[0], FIRE[1] + 1.1, FIRE[2] + 0.6, 1.25 * fl);
    fireGlow.material.opacity = 0.8 * fl;
    let ln = home ? 1 : 0;
    if (!home) lights[0].set(0, -999, 0, 0);
    const nr = [...lamps.values()]
      .filter(l => Math.abs(l.p[0] - C[0]) < 40 && Math.abs(l.p[1] - C[1]) < 40)
      .sort((a, b) => Math.hypot(a.p[0] - C[0], a.p[2] - C[2]) - Math.hypot(b.p[0] - C[0], b.p[2] - C[2]));
    for (let i = 0; i < 7; i++) {
      const b = nr[i];
      if (b) {
        ln = i + 2;
        lights[i + 1].set(b.p[0], b.p[1] + 0.8, b.p[2], 0.45 + 0.5 * night);
        lcol[i + 1].set(...(b.at[4] === ME ? [0.25, 0.9, 0.8] : [1, 0.62, 0.3]));
      } else lights[i + 1].set(0, -999, 0, 0);
    }
    U.uLn.value = ln;
    for (const l of lamps.values()) l.g.material.opacity = 0.4 + 0.4 * night;
    if (popping) layout();
    season(t, dt, T, sm);
    for (const w of fw)
      if (w.t < 3) {
        w.t += dt;
        w.f.material.uniforms.uT.value = w.t;
        w.f.visible = w.t < 2.5;
      }
    if (p > 0.975 && !sm) {
      if (!party) {
        party = T + 0.4;
        partyN = 0;
      }
      if (T > party && partyN < 5) {
        shoot(finale);
        partyN++;
        party = T + 0.8;
      }
    } else if (p < 0.85) party = 0;
    // Pointer: blocks lift softly
    if (mouse.on) {
      if (mouse.dirty || goal !== p) {
        mouse.dirty = false;
        const v = [mouse.x, mouse.y],
          f = onFig(v),
          cu = cube.busy || (!f && cubeOn() && cube.over(aim(v))),
          ty = !f && !cu && toyAt(v),
          l = !f && !cu && !ty && lampAt(...v),
          h = !f && !cu && !ty && !playing(v) && pick(...v);
        cube.hover = cu;
        stage.style.cursor = cu ? (cube.busy ? 'grabbing' : 'grab') : f || ty || l || h ? 'pointer' : '';
        hov = h && !sm ? 1 : 0;
        if (h) {
          if (uPtr.w < 0.03 || uPtr.y !== h.s) {
            uPtr.set(h.x, h.s, h.z, uPtr.y !== h.s ? 0 : uPtr.w);
          }
          mouse.h = h;
        }
        tipL = l || null;
        if (f && f !== over) {
          if (bubFor === f && T < bubT) bubT = 1e9;
          else speak(f, 1e9);
        } else if (!f && over) bubT = T + 0.8;
        over = f || null;
      }
    } else {
      hov = 0;
      tipL = null;
      if (over) {
        over = null;
        bubT = T + 0.8;
      }
    }
    if (mouse.h) {
      const e = 1 - Math.exp(-dt * 9);
      uPtr.x += (mouse.h.x - uPtr.x) * e;
      uPtr.z += (mouse.h.z - uPtr.z) * e;
    }
    uPtr.w += (hov - uPtr.w) * (1 - Math.exp(-dt * 6));
    tip.classList.toggle('on', !!tipL);
    if (tipL) {
      const [a, b] = who(tipL);
      if (tip.dataset.t !== a + b) {
        tip.dataset.t = a + b;
        tip.replaceChildren(a, subline(b));
        tipW = tip.offsetWidth / 2 + 12;
        tipH = tip.offsetHeight + 12;
      }
      tip.style.transform = `translate(${Math.round(clamp(mouse.px, tipW, innerWidth - tipW))}px,${Math.round(Math.max(tipH, mouse.py - 18))}px) translate(-50%,-100%)`;
    }
    if (bubFor && T < bubT && bubFor.visible) {
      const [ax, ay, h] = bubFor.px,
        tx = ax + h * (bubFor.n === 'goober' ? -0.32 : 0.05),
        ty = ay - h - 16;
      if (bubAt.f !== bubFor || !bubAt.on) {
        bubAt.f = bubFor;
        bubAt.x = tx;
        bubAt.y = ty;
      } else {
        const dx = tx - bubAt.x,
          dy = ty - bubAt.y;
        bubAt.x += Math.sign(dx) * Math.max(0, Math.abs(dx) - 9);
        bubAt.y += Math.sign(dy) * Math.max(0, Math.abs(dy) - 9);
      }
      bubAt.on = true;
      const w = bub.offsetWidth,
        x = clamp(bubAt.x - 34, 12, innerWidth - w - 12),
        k = `translate(${Math.round(x)}px,${Math.round(Math.max(130, bubAt.y))}px) translateY(-100%)`;
      if (bubAt.k !== k) {
        bubAt.k = k;
        bub.style.setProperty('--tail', `${Math.round(clamp(bubAt.x - x, 22, w - 22))}px`);
        bub.style.transform = k;
      }
      bub.classList.add('on');
    } else {
      bub.classList.remove('on');
      bubAt.on = false;
    }
    const any = uPtr.w > 0.01 || uRip.some(r => r.w < 5);
    for (const l of lamps.values())
      l.g.position.y =
        l.p[1] +
        0.55 +
        lift(l.at[0], l.b) +
        (l.at[0] ? 0 : l.b[2] * 0.14 * Math.sin(t * 0.55 + l.b[0] * 0.13 + l.b[1] * 0.21) * ss(104, 92, l.b[1]));
    texts(p);
    const d = Math.round(C.reduce((a, v) => a + Math.abs(v), 0)),
      s = d ? `${d} blocks to go` : 'You made it';
    if (s !== shown) {
      shown = s;
      dist.firstElementChild.textContent = d;
      dist.hidden = !d;
    }
    roll(p);
    const act = p < 0.06 ? 'start' : p < 0.35 ? 'x' : p < 0.66 ? 'y' : p < 0.945 ? 'z' : 'origin';
    if (root.dataset.at !== act) {
      root.dataset.at = act;
      for (const n of nav) n.dataset.go === act ? n.setAttribute('aria-current', 'step') : n.removeAttribute('aria-current');
      slide();
    }
    music.tick(dt);
    U.uAny.value = any ? 1 : 0;
    shadows(C[0], C[1] - 2, C[2] - 24, any ? 2 : goal !== p || shN < 4 ? 1 : 0);
    renderer.render(scene, cam);
    // If it stays slow, quality steps down. Once it has been smooth for a while it steps back up, so one hiccup never leaves the picture soft.
    if (++warm > 90 && raw < 250) {
      acc += raw;
      if (++cnt === 45) {
        const avg = acc / cnt;
        slow = avg > 21 ? slow + 1 : 0;
        good = avg < 17.6 ? good + 1 : 0;
        const to = slow > 1 && level < 5 ? level + 1 : good > (level > floor ? 12 : 80) && level ? level - 1 : level;
        if (to !== level) {
          if (to > level && tried) floor = to; // that step up was too much for this device
          tried = to < level;
          if (tried) floor = Math.min(floor, to);
          level = to;
          every = level ? 5 : 2;
          dpr = Math.min(full, [9, 9, 1.25, 1, 0.9, 0.8][level]);
          size();
          root.dataset.level = level;
          slow = good = 0;
        }
        acc = cnt = 0;
      }
    }
    if (window.__t) window.__t.push(raw);
  }
  progress(1);
  renderer.compile(scene, cam);
  requestAnimationFrame(frame);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      root.classList.add('ready');
      born = now() + 0.25;
    }),
  );
}
function progress(v) {
  $('#load i').style.transform = `scaleX(${v})`;
}
