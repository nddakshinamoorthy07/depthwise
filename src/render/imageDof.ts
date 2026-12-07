// Depth-of-field on the user's own photo. Same gather blur as the 3D "photo" view, but the colour comes
// from the uploaded image and the distance of every pixel comes from engine/photoDepth.ts.
import * as THREE from "three";
import { releaseContext } from "./releaseContext";
import { computeOptics, type Setup } from "../engine/optics";
import { depthUniforms, type DepthModel } from "../engine/photoDepth";
import { DILATE_FS, FULLSCREEN_VS, GATHER_FS, TILE, TILE_FS, apertureKernel } from "./dofPipeline";

export type ImageViewMode = "sim" | "split" | "map";

const DEPTH_GLSL = /* glsl */ `
uniform sampler2D tMask; uniform sampler2D tAi;
uniform float useAi; uniform float anchor; uniform float kExp; uniform float subj; uniform float bg; uniform float ground; uniform float horizon;
float depthMm(vec2 uv){
  float d;
  if (useAi > 0.5) {
    float r = max(texture2D(tAi, uv).r, 0.01);
    d = subj * pow(anchor / r, kExp);
  } else {
    d = bg;
    if (ground > 0.5 && uv.y < horizon) d = min(bg, subj * 0.55 * horizon / max(horizon - uv.y, 1e-3));
  }
  vec4 m = texture2D(tMask, uv);
  d = mix(d, subj, m.r);
  d = mix(d, subj * 0.45, m.g);
  return clamp(d, 150.0, 2.0e6);
}`;

const COC_FS = /* glsl */ `
uniform sampler2D tImage;
uniform float f; uniform float N; uniform float focus; uniform float shift; uniform float pxPerMm; uniform float maxCoc;
varying vec2 vUv;
${DEPTH_GLSL}
void main(){
  vec3 col = texture2D(tImage, vUv).rgb;
  // near-white pixels were probably clipped highlights: give them extra energy so they bloom into bokeh balls
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col *= 1.0 + 5.0 * smoothstep(0.7, 1.0, lum);
  float x = depthMm(vUv);
  x = max(x - shift, 1.0); // lens-to-subject (macro lenses sit forward of the sensor)
  float b = f * f * abs(x - focus) / (N * x * max(focus - f, 1.0));
  float r = min(0.5 * b * pxPerMm, maxCoc);
  gl_FragColor = vec4(col, x < focus ? -r : r);
}`;

const FINAL_FS = /* glsl */ `
uniform sampler2D tImage; uniform sampler2D tBlur; uniform sampler2D tCoc; uniform vec2 res;
uniform float mode; uniform float split; uniform float showMask; uniform float nearMm; uniform float farMm; uniform float focus;
varying vec2 vUv;
${DEPTH_GLSL}
vec3 softClip(vec3 x){ return mix(x, 0.8 + 0.2 * (1.0 - exp(-(x - 0.8) / 0.2)), step(0.8, x)); }
vec3 toSrgb(vec3 c){
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
void main(){
  vec3 orig = texture2D(tImage, vUv).rgb;
  float r = abs(texture2D(tCoc, vUv).a);
  vec3 b = texture2D(tBlur, vUv).rgb;
  if (r > 3.0) {
    vec3 s = vec3(0.0);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) s += texture2D(tBlur, vUv + vec2(float(i), float(j)) * 1.5 / res).rgb;
    b = mix(b, s / 9.0, smoothstep(3.0, 8.0, r));
  }
  vec3 c = mix(orig, softClip(b), smoothstep(0.35, 1.2, r));

  if (mode > 1.5) {
    // focus map: green = inside the sharp zone, orange = in front, blue = behind (brighter = blurrier)
    float d = depthMm(vUv);
    float g = dot(orig, vec3(0.2126, 0.7152, 0.0722));
    vec3 base = vec3(g * 0.55 + 0.08);
    float k = clamp(r / 12.0, 0.25, 1.0);
    vec3 tint = d < nearMm ? vec3(1.0, 0.45, 0.15) : d > farMm ? vec3(0.25, 0.5, 1.0) : vec3(0.2, 0.95, 0.45);
    float amt = (d >= nearMm && d <= farMm) ? 0.55 : 0.35 + 0.45 * k;
    c = mix(base, tint, amt);
  } else if (mode > 0.5) {
    float px = 1.5 / res.x;
    if (vUv.x < split) c = orig;
    if (abs(vUv.x - split) < px) c = vec3(1.0);
  }
  if (showMask > 0.5) {
    vec4 m = texture2D(tMask, vUv);
    c = mix(c, vec3(1.0, 0.25, 0.25), m.r * 0.45);
    c = mix(c, vec3(0.3, 1.0, 0.4), m.g * 0.45);
  }
  gl_FragColor = vec4(toSrgb(c), 1.0);
}`;

export type ImageRenderOptions = { model: DepthModel; mode: ImageViewMode; split: number; showMask: boolean };

export class ImageDofRenderer {
  readonly renderer: THREE.WebGLRenderer;
  private quad: THREE.Mesh;
  private quadScene = new THREE.Scene();
  private ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mats: Record<"coc" | "tile" | "dilate" | "gather" | "final", THREE.ShaderMaterial>;
  private rtCoc!: THREE.WebGLRenderTarget;
  private rtTile!: THREE.WebGLRenderTarget;
  private rtTile2!: THREE.WebGLRenderTarget;
  private rtBlur!: THREE.WebGLRenderTarget;
  private image: THREE.Texture | null = null;
  private mask: THREE.CanvasTexture | null = null;
  private ai: THREE.Texture;
  private aiOwned: THREE.Texture | null = null;
  private blank: THREE.DataTexture;
  private w = 1;
  private h = 1;
  private lastBlades = -1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
    this.blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.blank.needsUpdate = true;
    this.ai = this.blank;
    const depthUniformsGl = () => ({
      tMask: { value: this.blank }, tAi: { value: this.blank }, useAi: { value: 0 }, anchor: { value: 0.5 }, kExp: { value: 1 },
      subj: { value: 2000 }, bg: { value: 6000 }, ground: { value: 1 }, horizon: { value: 0.42 },
    });
    const mk = (fs: string, uniforms: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({ vertexShader: FULLSCREEN_VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
    this.mats = {
      coc: mk(COC_FS, {
        ...depthUniformsGl(), tImage: { value: this.blank },
        f: { value: 50 }, N: { value: 2 }, focus: { value: 2000 }, shift: { value: 0 }, pxPerMm: { value: 20 }, maxCoc: { value: 40 },
      }),
      tile: mk(TILE_FS, { tCoc: { value: null }, res: { value: new THREE.Vector2() } }),
      dilate: mk(DILATE_FS, { tTile: { value: null }, tres: { value: new THREE.Vector2() } }),
      gather: mk(GATHER_FS, {
        tCoc: { value: null }, tTile: { value: null }, res: { value: new THREE.Vector2() },
        kernel: { value: apertureKernel(0) }, highlight: { value: 2.5 },
      }),
      final: mk(FINAL_FS, {
        ...depthUniformsGl(), tImage: { value: this.blank }, tBlur: { value: null }, tCoc: { value: null }, res: { value: new THREE.Vector2() },
        mode: { value: 0 }, split: { value: 0.5 }, showMask: { value: 0 }, nearMm: { value: 0 }, farMm: { value: 1e9 }, focus: { value: 2000 },
      }),
    };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mats.coc);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
    this.allocate(2, 2);
  }

  private allocate(w: number, h: number) {
    [this.rtCoc, this.rtTile, this.rtTile2, this.rtBlur].forEach((t) => t?.dispose());
    const opts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const nearest = { ...opts, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.rtCoc = new THREE.WebGLRenderTarget(w, h, nearest);
    const tw = Math.ceil(w / TILE), th = Math.ceil(h / TILE);
    this.rtTile = new THREE.WebGLRenderTarget(tw, th, nearest);
    this.rtTile2 = new THREE.WebGLRenderTarget(tw, th, nearest);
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

  setImage(source: HTMLCanvasElement) {
    this.image?.dispose();
    const t = new THREE.CanvasTexture(source);
    t.colorSpace = THREE.SRGBColorSpace;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    this.image = t;
  }

  setMask(source: HTMLCanvasElement) {
    this.mask?.dispose();
    this.mask = new THREE.CanvasTexture(source);
    this.mask.generateMipmaps = false;
    this.mask.minFilter = THREE.LinearFilter;
  }

  /** call after painting on the mask canvas */
  maskChanged() {
    if (this.mask) this.mask.needsUpdate = true;
  }

  setAi(source: HTMLCanvasElement | null) {
    this.aiOwned?.dispose();
    this.aiOwned = null;
    if (!source) {
      this.ai = this.blank;
      return;
    }
    const t = new THREE.CanvasTexture(source);
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    this.aiOwned = t;
    this.ai = t;
  }

  private pass(mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.ortho);
  }

  render(s: Setup, opt: ImageRenderOptions) {
    if (!this.image) return;
    const o = computeOptics(s);
    const { w, h } = this;
    const p = depthUniforms(s, opt.model);
    const setDepth = (u: Record<string, THREE.IUniform>) => {
      u.tMask.value = this.mask ?? this.blank;
      u.tAi.value = this.ai;
      u.useAi.value = p.useAi && this.ai !== this.blank ? 1 : 0;
      u.anchor.value = p.anchor;
      u.kExp.value = p.k;
      u.subj.value = p.subj;
      u.bg.value = p.bg;
      u.ground.value = p.ground ? 1 : 0;
      u.horizon.value = p.horizon;
    };

    // The photo's long side maps to the sensor's long side.
    const portrait = h > w;
    const sensorShort = Math.min(o.eff.sensor.w, o.eff.sensor.h), sensorLong = Math.max(o.eff.sensor.w, o.eff.sensor.h);
    const pxPerMm = portrait ? h / sensorLong : h / sensorShort;
    const maxCoc = Math.min(80, Math.min(w, h) * 0.08);

    const u = this.mats.coc.uniforms;
    setDepth(u);
    u.tImage.value = this.image;
    u.f.value = o.work.f;
    u.N.value = o.eff.N;
    u.focus.value = o.work.focusMm;
    u.shift.value = o.work.shiftMm;
    u.pxPerMm.value = pxPerMm;
    u.maxCoc.value = maxCoc;
    this.pass(this.mats.coc, this.rtCoc);

    this.mats.tile.uniforms.tCoc.value = this.rtCoc.texture;
    this.mats.tile.uniforms.res.value.set(w, h);
    this.pass(this.mats.tile, this.rtTile);
    this.mats.dilate.uniforms.tTile.value = this.rtTile.texture;
    this.mats.dilate.uniforms.tres.value.set(this.rtTile.width, this.rtTile.height);
    this.pass(this.mats.dilate, this.rtTile2);

    if (s.blades !== this.lastBlades) {
      this.mats.gather.uniforms.kernel.value = apertureKernel(s.blades);
      this.lastBlades = s.blades;
    }
    const g = this.mats.gather.uniforms;
    g.tCoc.value = this.rtCoc.texture;
    g.tTile.value = this.rtTile2.texture;
    g.res.value.set(w, h);
    this.pass(this.mats.gather, this.rtBlur);

    const fu = this.mats.final.uniforms;
    setDepth(fu);
    fu.tImage.value = this.image;
    fu.tBlur.value = this.rtBlur.texture;
    fu.tCoc.value = this.rtCoc.texture;
    fu.res.value.set(w, h);
    fu.mode.value = opt.mode === "map" ? 2 : opt.mode === "split" ? 1 : 0;
    fu.split.value = opt.split;
    fu.showMask.value = opt.showMask ? 1 : 0;
    fu.nearMm.value = o.near * 1000;
    fu.farMm.value = isFinite(o.far) ? o.far * 1000 : 1e12;
    fu.focus.value = o.focus * 1000;
    this.pass(this.mats.final, null);
  }

  dispose() {
    [this.rtCoc, this.rtTile, this.rtTile2, this.rtBlur].forEach((t) => t.dispose());
    Object.values(this.mats).forEach((m) => m.dispose());
    this.image?.dispose();
    this.mask?.dispose();
    this.aiOwned?.dispose();
    this.blank.dispose();
    this.renderer.dispose();
    releaseContext(this.renderer);
  }
}
