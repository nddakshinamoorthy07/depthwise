// The shared 3D world: a person in a park at golden hour, string lights, lamps, a bench and trees behind,
// distance markers on the ground and a leafy branch in the foreground. World units are metres;
// the subject stands at the origin facing +z, the camera sits at z = setup.distance.
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { subjectOf, type Setup } from "../engine/optics";

export type SceneKit = {
  scene: THREE.Scene;
  /** world positions of the string-light bulbs (used for sprite bokeh) */
  bulbs: THREE.Vector3[];
  bulbColor: THREE.Color;
  update: (s: Setup, vfov: number, aspect: number) => void;
  /** call once with the renderer that will draw the scene: sets up image-based lighting */
  attach: (renderer: THREE.WebGLRenderer) => void;
  dispose: () => void;
};

const rand = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function grassTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  g.fillStyle = "#5f7d3c";
  g.fillRect(0, 0, S, S);
  // soil peeking through, then thousands of short blade strokes in mixed greens and straw
  for (let i = 0; i < 400; i++) {
    g.fillStyle = `rgba(90,70,40,${0.08 + rand(i + 900) * 0.12})`;
    g.beginPath();
    g.arc(rand(i + 901) * S, rand(i + 902) * S, 2 + rand(i + 903) * 6, 0, Math.PI * 2);
    g.fill();
  }
  const tones = ["#7f9f4a", "#6b8c3f", "#4f6d2f", "#93ac58", "#a8a45a", "#3f5a28"];
  g.lineCap = "round";
  for (let i = 0; i < 14000; i++) {
    const x = rand(i) * S, y = rand(i + 1) * S, len = 3 + rand(i + 2) * 9, lean = (rand(i + 3) - 0.5) * 5;
    g.strokeStyle = tones[Math.floor(rand(i + 4) * tones.length)];
    g.globalAlpha = 0.35 + rand(i + 5) * 0.5;
    g.lineWidth = 0.8 + rand(i + 6) * 1.2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + lean, y - len);
    g.stroke();
  }
  g.globalAlpha = 1;
  // faint 1 m grid line so depth stays readable
  g.fillStyle = "rgba(255,240,200,0.10)";
  g.fillRect(0, 0, S, 4);
  g.fillRect(0, 0, 4, S);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

/** Value noise for vertex colouring (big soft patches on the lawn, light and shade in tree crowns). */
function noise2(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const h = (a: number, b: number) => rand(a * 157.31 + b * 311.7);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return h(xi, yi) * (1 - u) * (1 - v) + h(xi + 1, yi) * u * (1 - v) + h(xi, yi + 1) * (1 - u) * v + h(xi + 1, yi + 1) * u * v;
}

// ── sky ────────────────────────────────────────────────
// Golden-hour sky: blue zenith, warm horizon, a low sun behind the scene with a glow, and soft procedural clouds.
const SUN_DIR = new THREE.Vector3(-0.5, 0.2, -0.84).normalize();
function skyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color("#4f7fc0") },
      horizon: { value: new THREE.Color("#f6cf9c") },
      ground: { value: new THREE.Color("#6d6a45") },
      sunDir: { value: SUN_DIR },
      sunColor: { value: new THREE.Color("#ffc27a") },
    },
    vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: /* glsl */ `
uniform vec3 top; uniform vec3 horizon; uniform vec3 ground; uniform vec3 sunDir; uniform vec3 sunColor;
varying vec3 vP;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vP);
  float h = d.y;
  vec3 col = mix(horizon, top, pow(clamp(h * 1.7, 0.0, 1.0), 0.55));
  if (h < 0.0) col = mix(horizon, ground, clamp(-h * 5.0, 0.0, 1.0));
  float sd = max(dot(d, sunDir), 0.0);
  col += sunColor * (pow(sd, 6.0) * 0.45 + pow(sd, 60.0) * 1.2) + vec3(1.0, 0.9, 0.7) * smoothstep(0.9994, 0.9998, sd) * 8.0;
  if (h > 0.0) {
    vec2 uv = d.xz / (h + 0.12) * 0.9;
    float c = smoothstep(0.5, 0.85, fbm(uv + vec2(3.0, 7.0))) * smoothstep(0.0, 0.18, h);
    vec3 cloud = mix(vec3(1.0, 0.94, 0.88), sunColor * 1.4, pow(sd, 3.0) * 0.7);
    col = mix(col, cloud, c * 0.75);
  }
  gl_FragColor = vec4(col, 1.0);
}`,
  });
}

export function labelTexture(text: string, color = "#ffffff", bg = "rgba(20,22,28,0.78)"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 96;
  const g = c.getContext("2d")!;
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(4, 4, 248, 88, 20);
  g.fill();
  g.fillStyle = color;
  g.font = "600 46px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 128, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Glaze and label for the vase, so you can see where it is sharp: fine speckles all round and a printed
 * label (with small text and a barcode) facing the camera. 1024×2048 keeps texels about square on the lathe.
 */
function vaseTexture(): THREE.CanvasTexture {
  const W = 1024, H = 2048;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#3f7f8c";
  g.fillRect(0, 0, W, H);
  // glaze speckles and fine throwing rings
  for (let i = 0; i < 9000; i++) {
    const x = rand(i) * W, y = rand(i + 9000) * H, r = 0.6 + rand(i + 18000) * 1.6;
    const k = rand(i + 27000);
    g.fillStyle = k < 0.5 ? `rgba(18,40,48,${0.35 + k * 0.6})` : `rgba(200,235,240,${0.15 + (k - 0.5) * 0.5})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  for (let y = 0; y < H; y += 9 + Math.floor(rand(y) * 9)) {
    g.fillStyle = `rgba(20,50,58,${0.12 + rand(y + 5) * 0.12})`;
    g.fillRect(0, y, W, 1.5);
  }
  // label facing the camera (u = 0.5), 0.89–0.935 m high around where the camera aims (lathe v = point index / 8)
  const lw = 230, lh = 200, lx = W / 2 - lw / 2, ly = 856;
  g.fillStyle = "#efe6d0";
  g.fillRect(lx, ly, lw, lh);
  g.strokeStyle = "#2b3a40";
  g.lineWidth = 3;
  g.strokeRect(lx + 7, ly + 7, lw - 14, lh - 14);
  g.fillStyle = "#1f2b30";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "700 30px Georgia, serif";
  g.fillText("TERRA", W / 2, ly + 42);
  g.font = "600 15px system-ui, sans-serif";
  g.fillText("HAND-THROWN · No. 07", W / 2, ly + 74);
  g.font = "11px system-ui, sans-serif";
  g.fillText("stoneware · 28 cm · glazed", W / 2, ly + 95);
  // barcode: crisp verticals are the easiest place to see focus
  let x = lx + 30;
  for (let i = 0; x < lx + lw - 30; i++) {
    const bw = 1 + Math.floor(rand(i + 400) * 4);
    if (i % 2 === 0) g.fillRect(x, ly + 114, bw, 54);
    x += bw + 1;
  }
  g.font = "10px monospace";
  g.fillText("4 006381 333931", W / 2, ly + 181);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function makePerson(): THREE.Group {
  const g = new THREE.Group();
  const mat = (hex: string, rough = 0.8) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough });
  // physical materials: a soft sheen on skin and cotton, a slight gloss on the eyes and hair
  const skin = new THREE.MeshPhysicalMaterial({ color: "#c68b6e", roughness: 0.6, sheen: 0.15, sheenColor: new THREE.Color("#e8a888"), sheenRoughness: 0.7 });
  const shirt = new THREE.MeshPhysicalMaterial({ color: "#d4512f", roughness: 0.85, sheen: 1, sheenColor: new THREE.Color("#ff9a7a"), sheenRoughness: 0.8 });
  const pants = new THREE.MeshPhysicalMaterial({ color: "#2c3b58", roughness: 0.9, sheen: 0.8, sheenColor: new THREE.Color("#7f93c0"), sheenRoughness: 0.9 });
  const hair = new THREE.MeshPhysicalMaterial({ color: "#2b1d14", roughness: 0.55, sheen: 1, sheenColor: new THREE.Color("#7a5236"), sheenRoughness: 0.4 });
  const sclera = new THREE.MeshPhysicalMaterial({ color: "#f1ece4", roughness: 0.15, clearcoat: 1 });
  const iris = new THREE.MeshPhysicalMaterial({ color: "#3b2415", roughness: 0.1, clearcoat: 1 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z = 0, rz = 0, sx = 1, sz = 1) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.z = rz;
    mesh.scale.set(sx, 1, sz);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  const shoe = mat("#e9e4da", 0.6); // white trainers
  /** capsule from a to b */
  const limb = (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) => {
    const len = a.distanceTo(b);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(len - 0.001, 0.001), 6, 14), m);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    mesh.castShadow = true;
    g.add(mesh);
  };
  const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);

  for (const s of [-1, 1]) {
    // legs, shoes
    limb(V(0.09 * s, 0.9), V(0.095 * s, 0.5, 0.01), 0.072, pants);
    limb(V(0.095 * s, 0.5, 0.01), V(0.1 * s, 0.1), 0.056, pants);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.25), shoe);
    foot.position.set(0.1 * s, 0.035, 0.05);
    foot.castShadow = true;
    g.add(foot);
    // shoulders, arms (short sleeves), hands
    add(new THREE.SphereGeometry(0.066, 16, 12), shirt, 0.185 * s, 1.37);
    limb(V(0.2 * s, 1.37), V(0.235 * s, 1.12, -0.01), 0.052, shirt);
    limb(V(0.235 * s, 1.12, -0.01), V(0.245 * s, 0.87, 0.03), 0.04, skin);
    add(new THREE.SphereGeometry(0.045, 14, 10), skin, 0.248 * s, 0.82, 0.035, 0, 0.8, 1);
    // ears
    add(new THREE.SphereGeometry(0.022, 12, 8), skin, 0.094 * s, 1.635, -0.005, 0, 0.5, 0.8);
    // eyes give the photo a focus target: white, a brown iris and a wet highlight
    add(new THREE.SphereGeometry(0.012, 16, 12), sclera, 0.034 * s, 1.655, 0.088, 0, 1, 0.7);
    add(new THREE.SphereGeometry(0.0062, 14, 10), iris, 0.034 * s, 1.655, 0.0955, 0, 1, 0.5);
    // eyebrows and cheeks
    add(new THREE.CapsuleGeometry(0.0032, 0.026, 4, 8).rotateZ(Math.PI / 2 - 0.1 * s), hair, 0.036 * s, 1.681, 0.093);
  }
  // torso: lathe profile (radius, height), flattened front-to-back
  const profile = [
    [0, 0.86], [0.15, 0.88], [0.155, 0.98], [0.145, 1.08], [0.165, 1.22], [0.185, 1.33], [0.175, 1.4], [0.1, 1.46], [0.05, 1.475], [0, 1.475],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  add(new THREE.LatheGeometry(profile, 32), shirt, 0, 0, 0, 0, 1, 0.62);
  add(new THREE.TorusGeometry(0.15, 0.012, 8, 32).rotateX(Math.PI / 2), mat("#3b2a20", 0.5), 0, 0.9, 0, 0, 1, 0.64); // belt
  add(new THREE.CylinderGeometry(0.048, 0.054, 0.12, 14), skin, 0, 1.5);
  // head, nose, hair
  add(new THREE.SphereGeometry(0.105, 32, 24), skin, 0, 1.64, 0, 0, 0.88, 0.95).scale.y = 1.08;
  add(new THREE.SphereGeometry(0.017, 10, 8), skin, 0, 1.628, 0.1);
  add(new THREE.CapsuleGeometry(0.006, 0.03, 4, 10).rotateZ(Math.PI / 2), mat("#a35a4c", 0.45), 0, 1.592, 0.088, 0, 1, 0.8); // lips
  // hair: a cap with its hairline on the forehead (well above the eyes) plus fuller hair at the back
  add(new THREE.SphereGeometry(0.113, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.44), hair, 0, 1.688, -0.012, 0, 0.93, 1).scale.y = 1.05;
  add(new THREE.SphereGeometry(0.112, 32, 16, Math.PI * 0.78, Math.PI * 1.44, 0, Math.PI * 0.62), hair, 0, 1.672, -0.014, 0, 0.94, 1);
  add(new THREE.SphereGeometry(0.1, 20, 14), hair, 0, 1.62, -0.035, 0, 0.9, 0.85);
  return g;
}

/** A product shot set: wooden stand, ceramic vase with a small plant. The vase is 30 cm tall; its front surface is at the subject distance. */
function makeObject(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: "#8a5a36", roughness: 0.7 });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 32), wood);
  top.position.y = 0.73;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.71, 16), wood);
  stem.position.y = 0.355;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.03, 24), wood);
  foot.position.y = 0.015;
  // a slim bottle-vase: 28 cm tall, 8.4 cm wide; from its front surface to its visible sides is ~4 cm (the depth the product lessons ask you to keep sharp)
  const vaseProfile = [
    [0, 0], [0.028, 0], [0.038, 0.03], [0.042, 0.09], [0.038, 0.15], [0.025, 0.2], [0.018, 0.24], [0.022, 0.27], [0.02, 0.275],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  // phiStart = π puts the texture seam at the back and its middle (the label) facing the camera
  const vase = new THREE.Mesh(new THREE.LatheGeometry(vaseProfile, 64, Math.PI), new THREE.MeshStandardMaterial({ map: vaseTexture(), roughness: 0.3, metalness: 0.05 }));
  vase.position.y = 0.75;
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.0415, 0.004, 8, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#e8d9b0", roughness: 0.4 }));
  band.position.y = 0.84;
  const leafMat = new THREE.MeshStandardMaterial({ color: "#4f8a3c", roughness: 0.7, side: THREE.DoubleSide });
  const plant = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), leafMat);
    leaf.scale.set(0.45, 1.3, 0.18);
    leaf.position.set(Math.cos(a) * 0.022, 1.07 + (i % 2) * 0.02, Math.sin(a) * 0.022);
    leaf.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    plant.add(leaf);
  }
  const flower = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), new THREE.MeshStandardMaterial({ color: "#f0c040", roughness: 0.5 }));
  flower.position.set(0.01, 1.13, 0.01);
  plant.add(flower);
  g.add(top, stem, foot, vase, band, plant);
  g.traverse((o) => { o.castShadow = true; });
  // autofocus lands on the label facing the camera (~0.91 m up, where the camera aims; the vase is 3.5 cm in
  // radius there), so that surface, not the vase's axis, sits at the subject distance
  g.position.z = -0.035;
  return g;
}

/** A lumpy, organic crown blob: a subdivided icosahedron pushed in and out by noise, lit darker underneath. */
function crownGeometry(r: number, seed: number, base: THREE.Color): THREE.BufferGeometry {
  // merge the icosahedron's duplicated vertices so the bumpy crown gets smooth normals, not facets
  const ico = new THREE.IcosahedronGeometry(r, 4);
  ico.deleteAttribute("normal");
  ico.deleteAttribute("uv");
  const geo = mergeVertices(ico);
  ico.dispose();
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = v.clone().normalize();
    const bump = 0.78 + 0.4 * noise2(n.x * 3 + seed, n.y * 3 + n.z * 2) + 0.12 * noise2(n.x * 9 + seed * 2, n.z * 9);
    v.multiplyScalar(bump);
    pos.setXYZ(i, v.x, v.y, v.z);
    // darker underneath and inside, plus fine leafy speckle
    const shade = 0.5 + 0.5 * (n.y * 0.5 + 0.5) + (noise2(n.x * 14 + seed, n.y * 14 + n.z * 5) - 0.5) * 0.35 + (rand(i + seed * 1000) - 0.5) * 0.18;
    c.copy(base).multiplyScalar(shade);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function makeTree(i: number): THREE.Group {
  const g = new THREE.Group();
  const h = 3.4 + rand(i) * 2.6;
  const bark = new THREE.MeshStandardMaterial({ color: "#4f3d2c", roughness: 1 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, h * 0.6, 10), bark);
  trunk.position.y = h * 0.3;
  trunk.castShadow = true;
  g.add(trunk);
  for (let k = 0; k < 3; k++) {
    const a = rand(i * 13 + k) * Math.PI * 2;
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.07, h * 0.35, 6), bark);
    limb.position.set(Math.cos(a) * 0.25, h * 0.55, Math.sin(a) * 0.25);
    limb.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
    limb.castShadow = true;
    g.add(limb);
  }
  const greens = ["#3f6b33", "#4c7d3d", "#5c8a38", "#6f8f35", "#b07a33", "#4a7440"];
  const base = new THREE.Color(greens[i % greens.length]);
  const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const blobs = 6 + Math.floor(rand(i + 5) * 4);
  for (let k = 0; k < blobs; k++) {
    const r = 0.7 + rand(i * 7 + k) * 0.7;
    const blob = new THREE.Mesh(crownGeometry(r, i * 10 + k, base), leafMat);
    const a = (k / blobs) * Math.PI * 2 + rand(i + k) * 0.6;
    const spread = k === 0 ? 0 : 0.7 + rand(i * 3 + k) * 0.5;
    blob.position.set(Math.cos(a) * spread, h * 0.72 + (rand(i * 5 + k) - 0.3) * h * 0.3, Math.sin(a) * spread * 0.8);
    blob.castShadow = true;
    g.add(blob);
  }
  return g;
}

/** Short grass tufts as one instanced mesh: real 3D grass around the set that blurs with depth. */
function makeGrass(): THREE.InstancedMesh {
  // one tuft = five bent blades fanning out
  const blade = (angle: number, lean: number, hgt: number) => {
    const geo = new THREE.BufferGeometry();
    const w = 0.006;
    const pts = [-w, 0, 0, w, 0, 0, -w * 0.6, hgt * 0.55, lean * 0.4, w * 0.6, hgt * 0.55, lean * 0.4, 0, hgt, lean];
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    geo.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    geo.rotateY(angle);
    return geo;
  };
  const parts = [0, 1.2, 2.5, 3.7, 5.0].map((a, k) => blade(a, 0.02 + k * 0.006, 0.07 + (k % 3) * 0.025));
  const merged = new THREE.BufferGeometry();
  const all: number[] = [];
  const idx: number[] = [];
  let off = 0;
  for (const p of parts) {
    all.push(...(p.getAttribute("position").array as Float32Array));
    idx.push(...(p.getIndex()!.array as unknown as number[]).map((x) => x + off));
    off += p.getAttribute("position").count;
  }
  merged.setAttribute("position", new THREE.Float32BufferAttribute(all, 3));
  merged.setIndex(idx);
  merged.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: "#7c9a45", roughness: 0.85, side: THREE.DoubleSide });
  const count = 26000;
  const mesh = new THREE.InstancedMesh(merged, mat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    // denser near the subject, thinning out towards the background
    const x = (rand(i * 3 + 1) - 0.5) * 26;
    const z = 8 - Math.pow(rand(i * 3 + 2), 1.4) * 30;
    p.set(x, 0, z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand(i * 3 + 3) * Math.PI * 2);
    const k = 0.7 + rand(i + 7) * 0.9;
    sc.set(k, k * (0.8 + rand(i + 11) * 0.6), k);
    m.compose(p, q, sc);
    mesh.setMatrixAt(i, m);
    const n = noise2(x * 0.4, z * 0.4);
    col.setHSL(0.21 + (n - 0.5) * 0.06, 0.45 + n * 0.15, 0.28 + rand(i + 13) * 0.12);
    mesh.setColorAt(i, col);
  }
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** A wooden park bench, for scale and realism behind the subject. */
function makeBench(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: "#8b5e3c", roughness: 0.75 });
  const iron = new THREE.MeshStandardMaterial({ color: "#23262b", roughness: 0.4, metalness: 0.7 });
  for (let k = 0; k < 4; k++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.03, 0.09), wood);
    slat.position.set(0, 0.45, -0.15 + k * 0.1);
    g.add(slat);
  }
  for (let k = 0; k < 3; k++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.09, 0.03), wood);
    slat.position.set(0, 0.6 + k * 0.12, -0.22);
    slat.rotation.x = -0.15;
    g.add(slat);
  }
  for (const x of [-0.7, 0.7]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.45, 0.4), iron);
    leg.position.set(x, 0.225, -0.05);
    g.add(leg);
  }
  g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  return g;
}

/** A park lamp: iron post with a warm glowing lantern (adds a big soft bokeh ball when blurred). */
function makeLamp(): { group: THREE.Group; bulb: THREE.Vector3 } {
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: "#1f2226", roughness: 0.45, metalness: 0.8 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 3.2, 10), iron);
  post.position.y = 1.6;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.18, 8), iron);
  cap.position.y = 3.55;
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.32, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd8a0").multiplyScalar(4) }));
  glass.position.y = 3.33;
  g.add(post, cap, glass);
  post.castShadow = true;
  return { group: g, bulb: new THREE.Vector3(0, 3.33, 0) };
}

export function buildScene(): SceneKit {
  const scene = new THREE.Scene();
  const horizon = new THREE.Color("#f2cf9f");
  scene.fog = new THREE.FogExp2(horizon, 0.0065);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 48, 24), skyMaterial());
  scene.add(sky);

  // Light: a low warm sun behind-left (rim and hair light), a softer key from the front-right,
  // and image-based light from the sky itself (see attach) for realistic ambient and reflections.
  const hemi = new THREE.HemisphereLight("#cfe0f5", "#5e5433", 0.45);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#ffd6a8", 2.4);
  sun.position.set(7, 8, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  scene.add(sun);
  const rim = new THREE.DirectionalLight("#ffae5e", 2.2);
  rim.position.copy(SUN_DIR).multiplyScalar(20);
  scene.add(rim);

  // ground: a subdivided lawn with large soft colour patches (vertex colours) under the fine grass texture
  const tex = grassTexture();
  tex.repeat.set(160, 160);
  const groundGeo = new THREE.PlaneGeometry(240, 240, 160, 160);
  const gp = groundGeo.getAttribute("position") as THREE.BufferAttribute;
  const gcol = new Float32Array(gp.count * 3);
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), y = gp.getY(i);
    const n = 0.75 * noise2(x * 0.08, y * 0.08) + 0.25 * noise2(x * 0.5, y * 0.5);
    const k = 0.72 + n * 0.5;
    gcol.set([k * (0.95 + n * 0.1), k, k * (0.85 + (1 - n) * 0.1)], i * 3);
  }
  groundGeo.setAttribute("color", new THREE.BufferAttribute(gcol, 3));
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -80;
  ground.receiveShadow = true;
  scene.add(ground);
  scene.add(makeGrass());

  // distant hills and a far tree line, blued by the haze
  const hillMat = new THREE.MeshStandardMaterial({ color: "#6f8a86", roughness: 1 });
  for (let i = 0; i < 9; i++) {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(40 + rand(i) * 30, 24, 12), hillMat);
    hill.scale.y = 0.35;
    hill.position.set(-200 + i * 50, -4, -230 - rand(i + 9) * 40);
    scene.add(hill);
  }
  for (let i = 0; i < 26; i++) {
    const t = makeTree(i + 100);
    t.scale.setScalar(1.6 + rand(i + 200) * 0.8);
    t.position.set(-60 + i * 4.8 + rand(i + 300) * 3, 0, -32 - rand(i + 400) * 14);
    scene.add(t);
  }

  // subject (one visible at a time)
  // Subject distance is measured to the plane you focus on: the person's eyes, the middle of the product.
  const person = makePerson();
  person.position.z = -0.09; // eyes at z = 0
  const object = makeObject();
  object.visible = false;
  scene.add(person, object);

  // background group: string lights + trees, moved by bgDistance
  const bg = new THREE.Group();
  scene.add(bg);
  const bulbColor = new THREE.Color("#ffd38a");
  const bulbLocal: THREE.Vector3[] = [];
  const W = 9;
  const postMat = new THREE.MeshStandardMaterial({ color: "#3a2f25", roughness: 0.9 });
  for (const x of [-W, W]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.8, 8), postMat);
    post.position.set(x, 1.4, 0);
    post.castShadow = true;
    bg.add(post);
  }
  const wirePts: THREE.Vector3[] = [];
  for (let x = -W; x <= W + 1e-6; x += 0.1) wirePts.push(new THREE.Vector3(x, 2.75 - 0.45 * Math.cos((x / W) * (Math.PI / 2)), 0));
  bg.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wirePts), new THREE.LineBasicMaterial({ color: "#2a2520" })));
  const bulbMat = new THREE.MeshBasicMaterial({ color: bulbColor.clone().multiplyScalar(3) });
  const bulbGeo = new THREE.SphereGeometry(0.035, 10, 8);
  for (let x = -W + 0.6; x <= W - 0.5; x += 0.6) {
    const y = 2.75 - 0.45 * Math.cos((x / W) * (Math.PI / 2)) - 0.08;
    const b = new THREE.Mesh(bulbGeo, bulbMat);
    b.position.set(x, y, 0);
    bg.add(b);
    bulbLocal.push(new THREE.Vector3(x, y, 0));
  }
  const bench = makeBench();
  bench.position.set(2.6, 0, -1.4);
  bench.rotation.y = -0.25;
  bg.add(bench);
  for (const x of [-5.2, 6.4]) {
    const lamp = makeLamp();
    lamp.group.position.set(x, 0, -2.2);
    bg.add(lamp.group);
    bulbLocal.push(lamp.bulb.clone().add(lamp.group.position));
  }
  const trees = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const t = makeTree(i);
    t.position.set(-24 + i * 3.2 + rand(i + 40) * 1.2, 0, -4 - rand(i + 60) * 3);
    trees.add(t);
  }
  bg.add(trees);

  // distance markers (metres from the camera), moved with the camera
  const markers = new THREE.Group();
  scene.add(markers);
  const markerMat = new THREE.MeshStandardMaterial({ color: "#f2efe6", roughness: 0.6 });
  for (let k = 1; k <= 30; k++) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), markerMat);
    post.position.set(-1.25, 0.15, -k);
    post.castShadow = true;
    markers.add(post);
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(`${k} m`), depthWrite: false }));
    label.scale.set(0.36, 0.135, 1);
    label.position.set(-1.25, 0.42, -k);
    markers.add(label);
  }

  // foreground branch, placed relative to the camera so it pokes into the top-left corner
  const branch = new THREE.Group();
  const leafMat = new THREE.MeshStandardMaterial({ color: "#3c7034", roughness: 0.8, side: THREE.DoubleSide });
  const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 1, 6), new THREE.MeshStandardMaterial({ color: "#3b2f22" }));
  twig.rotation.z = Math.PI / 3.2;
  branch.add(twig);
  for (let i = 0; i < 7; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), leafMat);
    leaf.scale.set(1, 0.35, 0.6);
    leaf.position.set(-0.4 + i * 0.12, 0.25 - i * 0.07 + (i % 2) * 0.05, 0);
    leaf.rotation.z = -0.5 + i * 0.12;
    branch.add(leaf);
  }
  scene.add(branch);

  const bulbs: THREE.Vector3[] = bulbLocal.map((v) => v.clone());

  function update(s: Setup, vfov: number, aspect: number) {
    person.visible = (s.subject ?? "person") === "person";
    object.visible = s.subject === "object";
    bg.position.z = -s.bgDistance;
    bulbs.forEach((b, i) => b.copy(bulbLocal[i]).add(bg.position));
    markers.position.z = s.distance;
    // branch: a fixed fraction of the frame, at ~35% of the way to the subject
    const d = Math.min(Math.max(s.distance * 0.35, 0.45), 4);
    const frameH = 2 * d * Math.tan(vfov / 2);
    const k = frameH / 1.2;
    branch.scale.setScalar(k);
    branch.position.set(-frameH * aspect * 0.5 + 0.12 * k, s.cameraHeight + frameH * 0.4, s.distance - d);
  }

  function dispose() {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      mats.forEach((mm) => {
        const anyM = mm as THREE.Material & { map?: THREE.Texture | null };
        anyM.map?.dispose();
        mm.dispose();
      });
    });
    tex.dispose();
  }

  /** Image-based lighting: pre-filter the sky (plus a lawn-coloured floor) into an environment map. */
  let envRT: THREE.WebGLRenderTarget | null = null;
  function attach(renderer: THREE.WebGLRenderer) {
    if (envRT) return;
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), skyMaterial()));
    const floor = new THREE.Mesh(new THREE.CircleGeometry(49, 32), new THREE.MeshBasicMaterial({ color: "#5d7038" }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2;
    envScene.add(floor);
    const pmrem = new THREE.PMREMGenerator(renderer);
    envRT = pmrem.fromScene(envScene, 0.04, 0.1, 100);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.75;
    pmrem.dispose();
    envScene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      (m.material as THREE.Material | undefined)?.dispose?.();
    });
  }

  return { scene, bulbs, bulbColor, update, attach, dispose: () => { dispose(); envRT?.dispose(); } };
}

/**
 * Camera placement shared by the photo render and the director view's camera model.
 * Distances in the optics are measured along the lens axis, so when the camera tilts toward the subject it
 * stands a little closer horizontally: the subject's front (the plane z = 0) is then exactly `distance` away
 * along the axis. Placing it `distance` away horizontally instead would put the focus plane in front of a
 * subject below or above the lens (2.6 cm in front of the vase at 40 cm, 13 cm in front of a face from low down).
 */
export function placeCamera(cam: THREE.PerspectiveCamera, s: Setup) {
  // aim at the chest for wide shots; as the frame tightens, raise the aim so the eyes sit on the upper third
  // (cam.fov is set before this is called). Never tilt more than ~20°.
  let aim = subjectOf(s).aim;
  if ((s.subject ?? "person") === "person") {
    const frameH = 2 * s.distance * Math.tan((cam.fov * Math.PI) / 360);
    aim = Math.max(aim, 1.655 - frameH / 6);
  }
  const dy = aim - s.cameraHeight;
  const maxTilt = (20 * Math.PI) / 180;
  const t = Math.max(-maxTilt, Math.min(maxTilt, Math.asin(Math.max(-1, Math.min(1, dy / s.distance)))));
  const z = s.distance * Math.cos(t);
  cam.position.set(0, s.cameraHeight, z);
  cam.lookAt(0, s.cameraHeight + Math.tan(t) * z, 0);
}

/** Where the AF point sits in the frame (0..1 from the top-left): the near eye, or the product's label. */
const afCam = new THREE.PerspectiveCamera();
export function afPoint(s: Setup, vfovDeg: number, aspect: number): { x: number; y: number } {
  afCam.fov = vfovDeg;
  afCam.aspect = aspect;
  afCam.updateProjectionMatrix();
  placeCamera(afCam, s);
  afCam.updateMatrixWorld();
  const p = new THREE.Vector3(0, (s.subject ?? "person") === "person" ? 1.655 : 0.912, 0).project(afCam);
  return { x: Math.min(Math.max((p.x + 1) / 2, 0.05), 0.95), y: Math.min(Math.max((1 - p.y) / 2, 0.06), 0.88) };
}
