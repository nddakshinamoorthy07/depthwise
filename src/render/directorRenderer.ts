// Director view: the same world seen from outside, with the camera, its field of view,
// the focus plane and the depth-of-field zone drawn as volumes you can orbit around.
import * as THREE from "three";
import { releaseContext } from "./releaseContext";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { computeOptics, fmtDist, subjectOf, type Setup, type Units } from "../engine/optics";
import { buildScene, labelTexture, placeCamera, type SceneKit } from "./scene";

export type ViewPreset = "orbit" | "side" | "top" | "behind";

export class DirectorRenderer {
  readonly renderer: THREE.WebGLRenderer;
  private kit: SceneKit;
  private view = new THREE.PerspectiveCamera(45, 1.5, 0.05, 1000);
  private controls: OrbitControls;
  private shot = new THREE.PerspectiveCamera(40, 1.5, 0.05, 600); // the photographer's camera
  private helpers = new THREE.Group();
  private camModel = new THREE.Group();
  private lens: THREE.Mesh;
  private frustumLines: THREE.LineSegments;
  private dofVolume: THREE.Mesh;
  private dofEdges: THREE.LineSegments;
  private focusPlane: THREE.Mesh;
  private labels: Record<"near" | "focus" | "far", THREE.Sprite>;
  private labelCache = new Map<string, THREE.CanvasTexture>();
  private raf = 0;
  private anim: { from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; t0: number } | null = null;
  private lastSetup: Setup | null = null;
  units: Units = "metric";

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.kit = buildScene();
    this.kit.attach(this.renderer);
    this.kit.scene.add(this.helpers);

    // camera model
    const dark = new THREE.MeshStandardMaterial({ color: "#1d1f24", roughness: 0.5, metalness: 0.3 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.14), dark);
    body.castShadow = true;
    this.lens = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 24), new THREE.MeshStandardMaterial({ color: "#2b2e35", roughness: 0.4 }));
    this.lens.rotation.x = Math.PI / 2;
    const red = new THREE.Mesh(new THREE.TorusGeometry(0.071, 0.006, 6, 24), new THREE.MeshBasicMaterial({ color: "#e5484d" }));
    this.lens.add(red);
    red.rotation.x = Math.PI / 2;
    red.position.y = 0.45;
    this.camModel.add(body, this.lens);
    const legMat = new THREE.MeshStandardMaterial({ color: "#555a63" });
    for (let i = 0; i < 3; i++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), legMat);
      leg.userData.angle = (i / 3) * Math.PI * 2;
      leg.name = "leg";
      this.camModel.add(leg);
    }
    this.helpers.add(this.camModel);

    this.frustumLines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55 }));
    this.helpers.add(this.frustumLines);

    this.dofVolume = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({ color: "#ff5a3c", transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })
    );
    this.dofEdges = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: "#ff7a5c" }));
    this.focusPlane = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({ color: "#3ee07a", transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })
    );
    this.helpers.add(this.dofVolume, this.dofEdges, this.focusPlane);

    const mkLabel = () => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, depthWrite: false }));
      sp.renderOrder = 10;
      this.helpers.add(sp);
      return sp;
    };
    this.labels = { near: mkLabel(), focus: mkLabel(), far: mkLabel() };

    this.controls = new OrbitControls(this.view, canvas);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = 0.6;
    this.controls.maxDistance = 80;
    this.controls.autoRotateSpeed = 0.8;
    this.view.position.set(7, 4, 6);
    this.controls.target.set(0, 1, 1);

    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      this.tick();
    };
    loop();
  }

  private label(sp: THREE.Sprite, text: string, color: string) {
    const key = `${text}|${color}`;
    let t = this.labelCache.get(key);
    if (!t) {
      t = labelTexture(text, color);
      this.labelCache.set(key, t);
    }
    (sp.material as THREE.SpriteMaterial).map = t;
    (sp.material as THREE.SpriteMaterial).needsUpdate = true;
  }

  setSize(w: number, h: number) {
    this.renderer.setSize(w, h, false);
    this.view.aspect = w / Math.max(h, 1);
    this.view.updateProjectionMatrix();
  }

  setAutoRotate(on: boolean) {
    this.controls.autoRotate = on;
  }

  /** Smoothly move the viewing camera to a preset angle. */
  goTo(preset: ViewPreset) {
    const s = this.lastSetup;
    if (!s) return;
    const aim = subjectOf(s).aim;
    const mid = new THREE.Vector3(0, aim - 0.35, s.distance / 2);
    const span = s.subject === "object" ? Math.max(s.distance + s.bgDistance, 1.6) : Math.max(s.distance + s.bgDistance, 4);
    const positions: Record<ViewPreset, [THREE.Vector3, THREE.Vector3]> = {
      orbit: [new THREE.Vector3(span * 0.9, span * 0.45 + 1.5, s.distance + span * 0.5), mid],
      side: [new THREE.Vector3(span * 1.15 + 2, 1.4, s.distance / 2 - s.bgDistance / 3), new THREE.Vector3(0, 1.1, s.distance / 2 - s.bgDistance / 3)],
      top: [new THREE.Vector3(0.01, span * 1.6 + 4, s.distance / 2 - s.bgDistance / 3), new THREE.Vector3(0, 0, s.distance / 2 - s.bgDistance / 3)],
      behind: [new THREE.Vector3(0.6, s.cameraHeight + 0.5, s.distance + 1.6), new THREE.Vector3(0, aim - 0.25, 0)],
    };
    const [p, t] = positions[preset];
    this.anim = { from: this.view.position.clone(), to: p, tFrom: this.controls.target.clone(), tTo: t, t0: performance.now() };
  }

  update(s: Setup) {
    const first = !this.lastSetup || (this.lastSetup.subject ?? "person") !== (s.subject ?? "person");
    this.lastSetup = s;
    const o = computeOptics(s);
    const shot = this.shot;
    shot.fov = o.vfovDeg;
    shot.aspect = o.eff.sensor.w / o.eff.sensor.h;
    shot.updateProjectionMatrix();
    placeCamera(shot, s);
    shot.updateMatrixWorld();
    this.kit.update(s, (o.vfovDeg * Math.PI) / 180, shot.aspect);

    // camera model
    this.camModel.position.copy(shot.position);
    this.camModel.quaternion.copy(shot.quaternion);
    const lensLen = 0.06 + Math.min(o.eff.f, 400) * 0.0012;
    this.lens.scale.set(1, lensLen, 1);
    this.lens.position.set(0, 0, -0.07 - lensLen / 2);
    this.camModel.children.filter((c) => c.name === "leg").forEach((leg) => {
      // tripod legs in world space: from camera down to the ground
      const a = leg.userData.angle as number;
      const h = s.cameraHeight;
      const foot = new THREE.Vector3(Math.cos(a) * h * 0.35, -h, Math.sin(a) * h * 0.35);
      const mid = foot.clone().multiplyScalar(0.5);
      const worldMid = mid.add(shot.position);
      const local = this.camModel.worldToLocal(worldMid.clone());
      leg.position.copy(local);
      const dir = this.camModel.worldToLocal(foot.clone().add(shot.position)).sub(this.camModel.worldToLocal(shot.position.clone())).normalize();
      leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      leg.scale.y = foot.length();
    });

    // frustum geometry
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(shot.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(shot.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(shot.quaternion);
    const tanV = Math.tan((o.vfovDeg * Math.PI) / 360);
    const corners = (d: number) => {
      const c = shot.position.clone().addScaledVector(fwd, d);
      const hh = d * tanV, hw = hh * shot.aspect;
      return [
        c.clone().addScaledVector(up, hh).addScaledVector(right, -hw),
        c.clone().addScaledVector(up, hh).addScaledVector(right, hw),
        c.clone().addScaledVector(up, -hh).addScaledVector(right, hw),
        c.clone().addScaledVector(up, -hh).addScaledVector(right, -hw),
      ];
    };
    const reach = Math.max(s.distance + s.bgDistance + 4, 8);
    const fc = corners(reach);
    const lines: number[] = [];
    fc.forEach((c, i) => {
      lines.push(...shot.position.toArray(), ...c.toArray());
      lines.push(...c.toArray(), ...fc[(i + 1) % 4].toArray());
    });
    this.frustumLines.geometry.dispose();
    this.frustumLines.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));

    // depth-of-field volume
    const nearD = Math.max(o.near, 0.05);
    const farD = Math.min(isFinite(o.far) ? o.far : 1e9, reach + 30);
    const n = corners(nearD), fcr = corners(farD);
    const verts = [...n, ...fcr].flatMap((v) => v.toArray());
    const idx = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0];
    const vol = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    vol.setIndex(idx);
    this.dofVolume.geometry.dispose();
    this.dofVolume.geometry = vol;
    const edges: number[] = [];
    for (const ring of [n, fcr]) ring.forEach((c, i) => edges.push(...c.toArray(), ...ring[(i + 1) % 4].toArray()));
    this.dofEdges.geometry.dispose();
    this.dofEdges.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(edges, 3));

    const fp = corners(o.focus);
    const plane = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(fp.flatMap((v) => v.toArray()), 3));
    plane.setIndex([0, 1, 2, 0, 2, 3]);
    this.focusPlane.geometry.dispose();
    this.focusPlane.geometry = plane;

    // labels just above each plane's top edge
    const place = (sp: THREE.Sprite, d: number, text: string, color: string) => {
      const c = corners(d);
      const small = s.subject === "object"; // a product set is ~5× smaller than a person set
      sp.position.copy(c[0].clone().lerp(c[1], 0.5)).add(new THREE.Vector3(0, (small ? 0.06 : 0.25) + d * 0.02, 0));
      const k = (small ? 0.09 : 0.35) + d * 0.035;
      sp.scale.set(k * 2.4, k * 0.9, 1);
      this.label(sp, text, color);
    };
    place(this.labels.focus, o.focus, `Focus ${fmtDist(o.focus, this.units)}`, "#7dffb0");
    const fine = o.total < 0.05;
    place(this.labels.near, nearD, `Near ${fmtDist(o.near, this.units, fine)}`, "#ffb4a3");
    this.labels.far.visible = isFinite(o.far) && o.far < reach + 30;
    if (this.labels.far.visible) place(this.labels.far, farD, `Far ${fmtDist(o.far, this.units, fine)}`, "#ffb4a3");
    // hide the near label when it would sit on top of the focus label
    this.labels.near.visible = o.focus - o.near > 0.25;

    if (first) this.goTo("orbit");
  }

  private tick() {
    if (this.anim) {
      const t = Math.min((performance.now() - this.anim.t0) / 700, 1);
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      this.view.position.lerpVectors(this.anim.from, this.anim.to, e);
      this.controls.target.lerpVectors(this.anim.tFrom, this.anim.tTo, e);
      if (t >= 1) this.anim = null;
    }
    this.controls.update();
    this.renderer.render(this.kit.scene, this.view);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.controls.dispose();
    this.labelCache.forEach((t) => t.dispose());
    this.kit.dispose();
    this.renderer.dispose();
    releaseContext(this.renderer);
  }
}
