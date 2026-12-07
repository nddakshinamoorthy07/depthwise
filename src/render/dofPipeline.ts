// "Real photo" renderer: renders the scene, then applies physically sized depth-of-field blur.
//   1. scene → HDR colour + depth
//   2. per-pixel blur radius from the thin-lens blur-disc formula (signed: near < 0 < far)
//   3. tile max of the near-field blur (so blurry foreground can spill over sharp pixels)
//   4. gather blur with an aperture-shaped kernel (round or n-blade polygon)
//   5. bright point lights re-drawn as aperture-shaped bokeh sprites
//   6. tone map (ACES) + sRGB + light 3×3 smoothing of blurred areas + vignette
import * as THREE from "three";
import { releaseContext } from "./releaseContext";
import { computeOptics, type Setup } from "../engine/optics";
import { buildScene, placeCamera, type SceneKit } from "./scene";

export const NS = 96;
export const TILE = 16;

export const FULLSCREEN_VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

const COC_FS = /* glsl */ `
#include <packing>
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform float cameraNear; uniform float cameraFar;
uniform float f; uniform float N; uniform float focus; uniform float shift; uniform float sensorH; uniform float imgH; uniform float maxCoc;
varying vec2 vUv;
void main(){
  vec3 col = texture2D(tColor, vUv).rgb;
  float depth = texture2D(tDepth, vUv).x;
  float x = -perspectiveDepthToViewZ(depth, cameraNear, cameraFar) * 1000.0;
  x = max(x - shift, 1.0); // lens-to-subject (macro lenses sit forward of the sensor)
  float b = f * f * abs(x - focus) / (N * x * max(focus - f, 1.0));
  float r = min(0.5 * b / sensorH * imgH, maxCoc);
  gl_FragColor = vec4(col, x < focus ? -r : r);
}`;

export const TILE_FS = /* glsl */ `
uniform sampler2D tCoc; uniform vec2 res;
void main(){
  vec2 base = floor(gl_FragCoord.xy) * ${TILE.toFixed(1)};
  float mNear = 0.0;
  for (int j = 0; j < 8; j++) for (int i = 0; i < 8; i++) {
    vec2 p = base + vec2(float(i), float(j)) * 2.0 + 1.0;
    mNear = max(mNear, -texture2D(tCoc, p / res).a);
  }
  gl_FragColor = vec4(mNear, 0.0, 0.0, 1.0);
}`;

export const DILATE_FS = /* glsl */ `
uniform sampler2D tTile; uniform vec2 tres;
varying vec2 vUv;
void main(){
  float m = 0.0;
  for (int j = -3; j <= 3; j++) for (int i = -3; i <= 3; i++) {
    m = max(m, texture2D(tTile, vUv + vec2(float(i), float(j)) / tres).r);
  }
  gl_FragColor = vec4(m, 0.0, 0.0, 1.0);
}`;

export const GATHER_FS = /* glsl */ `
uniform sampler2D tCoc; uniform sampler2D tTile; uniform vec2 res; uniform vec2 kernel[${NS}]; uniform float highlight;
varying vec2 vUv;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
  vec4 c0 = texture2D(tCoc, vUv);
  float r0 = abs(c0.a);
  float R = max(r0, texture2D(tTile, vUv).r);
  if (R < 0.5) { gl_FragColor = vec4(c0.rgb, 1.0); return; }
  float a = ign(gl_FragCoord.xy) * 6.2831853;
  mat2 rot = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec3 acc = c0.rgb; float wsum = 1.0;
  for (int i = 0; i < ${NS}; i++) {
    vec2 off = rot * kernel[i] * R;
    float d = length(off);
    vec4 s = texture2D(tCoc, vUv + off / res);
    float rs = abs(s.a);
    float cover = clamp(rs - d + 1.0, 0.0, 1.0);
    if (s.a > c0.a + 0.01) cover = min(cover, clamp(r0 - d + 1.0, 0.0, 1.0));
    float lum = dot(s.rgb, vec3(0.2126, 0.7152, 0.0722));
    float w = cover * (1.0 + highlight * smoothstep(1.0, 3.0, lum));
    acc += s.rgb * w; wsum += w;
  }
  gl_FragColor = vec4(acc / wsum, 1.0);
}`;

const BOKEH_VS = /* glsl */ `
attribute float size; attribute float intensity; attribute float dist;
varying float vI; varying vec2 vCenter; varying float vDist;
void main(){
  vI = intensity; vDist = dist;
  vCenter = position.xy * 0.5 + 0.5;
  gl_PointSize = size;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const BOKEH_FS = /* glsl */ `
#include <packing>
uniform sampler2D tDepth; uniform float cameraNear; uniform float cameraFar;
uniform vec3 color; uniform float blades; uniform float rotation;
varying float vI; varying vec2 vCenter; varying float vDist;
void main(){
  float sceneDist = -perspectiveDepthToViewZ(texture2D(tDepth, vCenter).x, cameraNear, cameraFar);
  if (sceneDist < vDist - 0.25) discard; // hidden behind something nearer (e.g. the subject)
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = length(p);
  if (blades > 2.5) {
    float seg = 6.2831853 / blades;
    float a = mod(atan(p.y, p.x) + rotation, seg) - seg * 0.5;
    r = r * cos(a) / cos(seg * 0.5);
  }
  float edge = 1.0 - smoothstep(0.88, 1.0, r);
  if (edge <= 0.0) discard;
  float rim = 0.82 + 0.3 * smoothstep(0.55, 0.95, r);
  gl_FragColor = vec4(color * vI * rim * edge, 1.0);
}`;

const FINAL_FS = /* glsl */ `
uniform sampler2D tBlur; uniform sampler2D tCoc; uniform vec2 res; uniform float exposure;
varying vec2 vUv;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
void main(){
  vec3 c = texture2D(tBlur, vUv).rgb;
  float r = abs(texture2D(tCoc, vUv).a);
  if (r > 3.0) {
    vec3 s = vec3(0.0);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) s += texture2D(tBlur, vUv + vec2(float(i), float(j)) * 1.5 / res).rgb;
    c = mix(c, s / 9.0, smoothstep(3.0, 8.0, r));
  }
  c = aces(c * exposure);
  vec2 q = vUv - 0.5;
  c *= 1.0 - 0.35 * dot(q, q);
  gl_FragColor = vec4(pow(c, vec3(1.0 / 2.2)), 1.0);
}`;

/** Unit-disc sample points (Vogel spiral), squeezed into an n-blade polygon when blades ≥ 3. */
export function apertureKernel(blades: number, n = NS): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt((i + 0.5) / n);
    const t = i * golden;
    let k = 1;
    if (blades >= 3) {
      const seg = (2 * Math.PI) / blades;
      const a = ((((t + Math.PI / 2) % seg) + seg) % seg) - seg / 2;
      k = Math.cos(seg / 2) / Math.cos(a);
    }
    pts.push(new THREE.Vector2(Math.cos(t) * r * k, Math.sin(t) * r * k));
  }
  return pts;
}

export class PhotoRenderer {
  readonly renderer: THREE.WebGLRenderer;
  private kit: SceneKit;
  private camera = new THREE.PerspectiveCamera(40, 1.5, 0.05, 600);
  private rtScene!: THREE.WebGLRenderTarget;
  private rtCoc!: THREE.WebGLRenderTarget;
  private rtTile!: THREE.WebGLRenderTarget;
  private rtTile2!: THREE.WebGLRenderTarget;
  private rtBlur!: THREE.WebGLRenderTarget;
  private quad: THREE.Mesh;
  private quadScene = new THREE.Scene();
  private ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mats: Record<string, THREE.ShaderMaterial>;
  private bokeh: THREE.Points;
  private bokehScene = new THREE.Scene();
  private w = 1;
  private h = 1;
  private lastBlades = -1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.autoClear = true;
    this.kit = buildScene();
    this.kit.attach(this.renderer);

    const mk = (fs: string, uniforms: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({ vertexShader: FULLSCREEN_VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
    this.mats = {
      coc: mk(COC_FS, {
        tColor: { value: null }, tDepth: { value: null }, cameraNear: { value: 0.05 }, cameraFar: { value: 600 },
        f: { value: 50 }, N: { value: 2 }, focus: { value: 2000 }, shift: { value: 0 }, sensorH: { value: 24 }, imgH: { value: 600 }, maxCoc: { value: 40 },
      }),
      tile: mk(TILE_FS, { tCoc: { value: null }, res: { value: new THREE.Vector2() } }),
      dilate: mk(DILATE_FS, { tTile: { value: null }, tres: { value: new THREE.Vector2() } }),
      gather: mk(GATHER_FS, {
        tCoc: { value: null }, tTile: { value: null }, res: { value: new THREE.Vector2() },
        kernel: { value: apertureKernel(0) }, highlight: { value: 2.5 },
      }),
      final: mk(FINAL_FS, { tBlur: { value: null }, tCoc: { value: null }, res: { value: new THREE.Vector2() }, exposure: { value: 1.0 } }),
    };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mats.coc);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    const n = this.kit.bulbs.length;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute("size", new THREE.BufferAttribute(new Float32Array(n), 1));
    geo.setAttribute("intensity", new THREE.BufferAttribute(new Float32Array(n), 1));
    geo.setAttribute("dist", new THREE.BufferAttribute(new Float32Array(n), 1));
    this.bokeh = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        vertexShader: BOKEH_VS,
        fragmentShader: BOKEH_FS,
        uniforms: {
          tDepth: { value: null }, cameraNear: { value: 0.05 }, cameraFar: { value: 600 },
          color: { value: this.kit.bulbColor }, blades: { value: 0 }, rotation: { value: 0.3 },
        },
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
        transparent: true,
      })
    );
    this.bokeh.frustumCulled = false;
    this.bokehScene.add(this.bokeh);
    this.allocate(2, 2);
  }

  private allocate(w: number, h: number) {
    [this.rtScene, this.rtCoc, this.rtTile, this.rtTile2, this.rtBlur].forEach((t) => t?.dispose());
    const opts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.rtScene = new THREE.WebGLRenderTarget(w, h, { ...opts, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    this.rtCoc = new THREE.WebGLRenderTarget(w, h, { ...opts, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const tw = Math.ceil(w / TILE), th = Math.ceil(h / TILE);
    this.rtTile = new THREE.WebGLRenderTarget(tw, th, { ...opts, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.rtTile2 = new THREE.WebGLRenderTarget(tw, th, { ...opts, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.rtBlur = new THREE.WebGLRenderTarget(w, h, opts);
    this.w = w;
    this.h = h;
  }

  setSize(cssW: number, cssH: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(2, Math.round(cssW * dpr)), h = Math.max(2, Math.round(cssH * dpr));
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    if (w !== this.w || h !== this.h) this.allocate(w, h);
  }

  private pass(mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.ortho);
  }

  render(s: Setup) {
    const o = computeOptics(s);
    const { w, h } = this;
    const cam = this.camera;
    cam.fov = o.vfovDeg;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    placeCamera(cam, s);
    this.kit.update(s, (o.vfovDeg * Math.PI) / 180, w / h);

    // 1. scene
    this.renderer.setRenderTarget(this.rtScene);
    this.renderer.render(this.kit.scene, cam);

    // 2. CoC
    const maxCoc = Math.min(70, h * 0.075);
    const u = this.mats.coc.uniforms;
    u.tColor.value = this.rtScene.texture;
    u.tDepth.value = this.rtScene.depthTexture;
    u.cameraNear.value = cam.near;
    u.cameraFar.value = cam.far;
    u.f.value = o.work.f;
    u.N.value = o.eff.N;
    u.focus.value = o.work.focusMm;
    u.shift.value = o.work.shiftMm;
    u.sensorH.value = o.eff.sensor.h;
    u.imgH.value = h;
    u.maxCoc.value = maxCoc;
    this.pass(this.mats.coc, this.rtCoc);

    // 3. near-field tile max + dilation
    this.mats.tile.uniforms.tCoc.value = this.rtCoc.texture;
    this.mats.tile.uniforms.res.value.set(w, h);
    this.pass(this.mats.tile, this.rtTile);
    this.mats.dilate.uniforms.tTile.value = this.rtTile.texture;
    this.mats.dilate.uniforms.tres.value.set(this.rtTile.width, this.rtTile.height);
    this.pass(this.mats.dilate, this.rtTile2);

    // 4. gather
    if (s.blades !== this.lastBlades) {
      this.mats.gather.uniforms.kernel.value = apertureKernel(s.blades);
      this.lastBlades = s.blades;
    }
    const g = this.mats.gather.uniforms;
    g.tCoc.value = this.rtCoc.texture;
    g.tTile.value = this.rtTile2.texture;
    g.res.value.set(w, h);
    this.pass(this.mats.gather, this.rtBlur);

    // 5. bokeh sprites for the string lights
    const geo = this.bokeh.geometry;
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const size = geo.getAttribute("size") as THREE.BufferAttribute;
    const inten = geo.getAttribute("intensity") as THREE.BufferAttribute;
    const dist = geo.getAttribute("dist") as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    const pxPerMmSensor = h / o.eff.sensor.h;
    this.kit.bulbs.forEach((b, i) => {
      v.copy(b).applyMatrix4(cam.matrixWorldInverse);
      const z = -v.z; // metres in front of the camera
      v.copy(b).project(cam);
      const { f, focusMm, shiftMm } = o.work;
      const zl = Math.max(z * 1000 - shiftMm, 1);
      const blurPx = Math.min(((f * f * Math.abs(zl - focusMm)) / (o.eff.N * zl * Math.max(focusMm - f, 1))) * pxPerMmSensor, maxCoc * 2);
      const bulbPx = Math.max((0.07 / (2 * z * Math.tan((o.vfovDeg * Math.PI) / 360))) * h, 1.5);
      const d = Math.max(blurPx, bulbPx);
      const visible = z > 0.1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2;
      pos.setXYZ(i, visible ? v.x : 9, visible ? v.y : 9, 0);
      size.setX(i, d);
      inten.setX(i, Math.max(2.2 * Math.pow(bulbPx / d, 2), 0.1) * (d > bulbPx * 1.5 ? 1 : 1.6));
      dist.setX(i, z);
    });
    pos.needsUpdate = size.needsUpdate = inten.needsUpdate = dist.needsUpdate = true;
    const bm = this.bokeh.material as THREE.ShaderMaterial;
    bm.uniforms.tDepth.value = this.rtScene.depthTexture;
    bm.uniforms.cameraNear.value = cam.near;
    bm.uniforms.cameraFar.value = cam.far;
    bm.uniforms.blades.value = s.blades;
    this.renderer.autoClear = false;
    this.renderer.setRenderTarget(this.rtBlur);
    this.renderer.render(this.bokehScene, this.ortho);
    this.renderer.autoClear = true;

    // 6. final
    const fu = this.mats.final.uniforms;
    fu.tBlur.value = this.rtBlur.texture;
    fu.tCoc.value = this.rtCoc.texture;
    fu.res.value.set(w, h);
    this.pass(this.mats.final, null);
  }

  /**
   * An all-sharp frame of the scene plus an inverse-depth map (0.5 / metres, near = bright), in the same
   * format a depth-estimation model produces. Used as the sample photo on the "Your photo" page.
   */
  snapshot(s: Setup, w: number, h: number): { image: HTMLCanvasElement; depth: HTMLCanvasElement } {
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.allocate(w, h);
    const copy = () => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      c.getContext("2d")!.drawImage(this.renderer.domElement, 0, 0);
      return c;
    };
    this.render({ ...s, N: 4000, focusOffset: 0 });
    const image = copy();
    const mat = new THREE.ShaderMaterial({
      vertexShader: "varying float vZ; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv; }",
      fragmentShader: "varying float vZ; void main(){ gl_FragColor = vec4(vec3(clamp(0.5 / max(vZ, 0.01), 0.0, 1.0)), 1.0); }",
    });
    this.kit.scene.overrideMaterial = mat;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.kit.scene, this.camera);
    this.kit.scene.overrideMaterial = null;
    const depth = copy();
    mat.dispose();
    return { image, depth };
  }

  dispose() {
    [this.rtScene, this.rtCoc, this.rtTile, this.rtTile2, this.rtBlur].forEach((t) => t.dispose());
    Object.values(this.mats).forEach((m) => m.dispose());
    this.bokeh.geometry.dispose();
    (this.bokeh.material as THREE.Material).dispose();
    this.kit.dispose();
    this.renderer.dispose();
    releaseContext(this.renderer);
  }
}
