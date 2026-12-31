// Paints the shadows of the characters ahead of time: node scripts/bake.mjs
// The result lands in public/shadow-*.webp, so none of this reaches the visitor.
import * as THREE from 'three';
// For its shadow the drawing gets a body: every point is as deep as the roundest shape that fits into the outline
// there, so arms, legs and head turn into real volumes instead of a sheet of paper.
function volume(el, h) {
  const H = 150,
    W_ = Math.round((H * el.width) / el.height),
    c = document.createElement('canvas');
  c.width = W_;
  c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(el, 0, 0, W_, H);
  const a = x.getImageData(0, 0, W_, H).data,
    inside = (i, j) => i >= 0 && j >= 0 && i < W_ && j < H && a[(j * W_ + i) * 4 + 3] > 127,
    d = new Float32Array(W_ * H),
    t = new Float32Array(W_ * H);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W_; i++) {
      if (!inside(i, j)) continue;
      let best = 1e9;
      for (let q = 1; q * q < best && q < 40; q++)
        for (let k = -q; k <= q; k++)
          for (const [u, v] of [
            [k, -q],
            [k, q],
            [-q, k],
            [q, k],
          ])
            if (u * u + v * v < best && !inside(i + u, j + v)) best = u * u + v * v;
      d[j * W_ + i] = best;
    }
  let max = 0;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W_; i++) {
      const D = d[j * W_ + i],
        q = Math.floor(Math.sqrt(D));
      for (let v = -q; v <= q; v++)
        for (let u = -q; u <= q; u++) {
          const o = D - u * u - v * v,
            n = (j + v) * W_ + i + u;
          if (o > t[n]) t[n] = o;
        }
      max = Math.max(max, D);
    }
  max = Math.sqrt(max);
  const px = new Uint8Array(W_ * H * 4);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W_; i++) px[((H - 1 - j) * W_ + i) * 4] = (255 * Math.sqrt(t[j * W_ + i])) / max;
  const tex = new THREE.DataTexture(px, W_, H);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return { tex, deep: (2 * max * h) / H };
}
export function bake(renderer, { n, el, t, geo, f, box, KEY, A }) {
  const { tex, deep } = volume(el, f.h),
    LAYERS = 64,
    uA = { value: A },
    cam = new THREE.Camera();
  const rt = new THREE.WebGLRenderTarget(768, Math.round((768 * (box[3] - box[1])) / (box[2] - box[0])), {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      anisotropy: 8,
    }),
    paint = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        blending: THREE.CustomBlending,
        blendEquation: THREE.MaxEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        uniforms: {
          m: { value: t },
          uV: { value: tex },
          uD: { value: 0 },
          uW: { value: deep },
          uA,
          uH: { value: f.h },
          uK: { value: KEY },
          uB: { value: new THREE.Vector4(box[0] - f.x, box[1] - f.z, box[2] - f.x, box[3] - f.z) },
        },
        vertexShader:
          'varying vec2 vU;varying float vH;uniform vec3 uK;uniform vec4 uB;uniform float uD,uW;void main(){vU=uv;vH=max(position.y,0.);vec2 w=position.xz-vec2(0.,uD*uW)-vH*uK.xz/uK.y;gl_Position=vec4((w-uB.xy)/(uB.zw-uB.xy)*2.-1.,0.,1.);}',
        fragmentShader:
          'varying vec2 vU;varying float vH;uniform sampler2D m,uV;uniform float uA,uH,uD;void main(){float r=.004+.018*vH/uH,s=0.;for(int i=0;i<16;i++){float k=float(i)+.5,q=sqrt(k/16.)*r,g=k*2.39996;vec2 p=vU+vec2(cos(g)/uA,sin(g))*q;s+=min(texture2D(m,p,.5).a,smoothstep(uD-.04,uD+.01,texture2D(uV,p).r));}gl_FragColor=vec4(s/16.);}',
      }),
    );
  paint.frustumCulled = false;
  const one = new THREE.Scene();
  one.add(paint);
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0, 0);
  renderer.clear();
  renderer.autoClear = false;
  for (let i = 0; i < LAYERS; i++) {
    paint.material.uniforms.uD.value = i / LAYERS;
    renderer.render(one, cam);
  }
  renderer.autoClear = true;
  tex.dispose();
  renderer.setRenderTarget(null);
  const w = rt.width,
    h = rt.height,
    px = new Uint8Array(w * h * 4),
    c = document.createElement('canvas'),
    x = c.getContext('2d');
  renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
  c.width = w;
  c.height = h;
  const o = x.createImageData(w, h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const v = px[((h - 1 - j) * w + i) * 4],
        q = (j * w + i) * 4;
      o.data[q] = o.data[q + 1] = o.data[q + 2] = v;
      o.data[q + 3] = 255;
    }
  x.putImageData(o, 0, 0);
  (window.__bake ??= {})[n] = c.toDataURL('image/webp', 0.9);
  return rt.texture;
}
