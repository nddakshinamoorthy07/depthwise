// Thin-lens depth-of-field engine. Internally millimetres; Setup/Optics use metres for distances.
import sensorsJson from "../data/sensors.json";
import { closeFocusAt, lensById } from "./lenses";

export type Sensor = { id: string; name: string; w: number; h: number; note?: string };
export const SENSORS: Sensor[] = sensorsJson;
export const sensorById = (id: string): Sensor => SENSORS.find((s) => s.id === id) ?? SENSORS[0];

const FF_DIAG = Math.hypot(36, 24); // 43.27 mm

export type CocStandard = "strict" | "normal" | "relaxed";
/** Diagonal divisor for the circle of confusion. 1500 is the common "normal" print/screen standard. */
export const COC_DIVISOR: Record<CocStandard, number> = { strict: 3000, normal: 1500, relaxed: 1000 };

export const diag = (s: Sensor) => Math.hypot(s.w, s.h);
export const cropFactor = (s: Sensor) => FF_DIAG / diag(s);
export const circleOfConfusion = (s: Sensor, std: CocStandard = "normal") => diag(s) / COC_DIVISOR[std];

/** Third-stop aperture scale. */
export const APERTURES = [
  0.95, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.5, 2.8, 3.2, 3.5, 4, 4.5, 5, 5.6, 6.3, 7.1, 8, 9, 10, 11, 13, 14, 16, 18, 20, 22, 32,
];
export const nearestApertureIndex = (N: number) =>
  APERTURES.reduce((best, v, i) => (Math.abs(Math.log2(v / N)) < Math.abs(Math.log2(APERTURES[best] / N)) ? i : best), 0);

// ── core formulas (mm) ─────────────────────────────────────────────────────
export function hyperfocal(f: number, N: number, coc: number) {
  return f + (f * f) / (N * coc);
}

/** Near/far limits of acceptable sharpness for focus distance s (mm). far = ∞ once s ≥ H. */
export function dofLimits(f: number, N: number, coc: number, s: number) {
  const H = hyperfocal(f, N, coc);
  const near = (H * s) / (H + (s - f));
  const den = H - (s - f);
  const far = s >= H || den <= 0 ? Infinity : (H * s) / den;
  return { H, near, far, total: far - near };
}

/** Blur-disc diameter on the sensor (mm) for an object at x when focused at s. */
export function blurDisc(f: number, N: number, s: number, x: number) {
  if (s <= f || x <= 0) return 0;
  return (f * f * Math.abs(x - s)) / (N * x * (s - f));
}

/** Vertical angle of view (radians). */
export const verticalFov = (sensorH: number, f: number) => 2 * Math.atan(sensorH / 2 / f);

/** f-number past which the Airy disk (≈1.342·N µm) outgrows the CoC. */
export const diffractionLimit = (coc: number) => coc / 0.001342;

/** Stops between two f-numbers (positive = b lets in less light). */
export const stopsBetween = (a: number, b: number) => 2 * Math.log2(b / a);

// ── Setup → Optics ─────────────────────────────────────────────────────────
export type GearRef =
  | { kind: "manual" }
  | { kind: "camera"; cameraId: string; lensId: string }
  | { kind: "phone"; phoneId: string; lensIndex: number };

export type SubjectKind = "person" | "object";
/** What's in front of the camera. Size decides how close you stand, which decides depth of field. */
export const SUBJECTS: Record<SubjectKind, { name: string; height: number; aim: number; depth: number; cameraHeight: number; distance: number; focusLabel: string }> = {
  // depth = the part that should be sharp: a face (eyes in the middle, nose in front, ears behind);
  // for the product, from the front surface autofocus lands on back to the vase's visible sides
  person: { name: "Person", height: 1.75, aim: 1.45, depth: 0.06, cameraHeight: 1.5, distance: 2, focusLabel: "face" },
  object: { name: "Object", height: 0.3, aim: 0.9, depth: 0.04, cameraHeight: 1.05, distance: 0.8, focusLabel: "product" },
};

export type Setup = {
  /** defaults to "person" */
  subject?: SubjectKind;
  sensorId: string;
  focal: number; // real focal length, mm
  N: number; // f-number
  distance: number; // camera → subject, m
  focusOffset: number; // focus distance minus subject distance, m (0 = focused on the subject)
  bgDistance: number; // subject → background lights, m
  cameraHeight: number; // m
  blades: number; // 0 = round aperture
  coc: CocStandard;
  gear: GearRef;
  portraitMode: boolean; // phone computational blur
  virtualN: number; // portrait-mode "aperture" (full-frame look)
  /** scene brightness, for the exposure readout (defaults by subject) */
  light?: LightKey;
};

// ── light and exposure ─────────────────────────────────────────────────────
export type LightKey = "sun" | "cloudy" | "shade" | "window" | "indoor" | "night";
/** Exposure value at ISO 100 for typical scenes. */
export const LIGHTS: Record<LightKey, { name: string; ev: number }> = {
  sun: { name: "Bright sun", ev: 15 },
  cloudy: { name: "Cloudy day", ev: 13 },
  shade: { name: "Open shade", ev: 12 },
  window: { name: "Indoors by a window", ev: 9 },
  indoor: { name: "Indoor lamps", ev: 7 },
  night: { name: "Street at night", ev: 4 },
};
export const lightOf = (s: Setup): LightKey => s.light ?? ((s.subject ?? "person") === "object" ? "window" : "cloudy");

const ISOS = [100, 125, 160, 200, 250, 320, 400, 500, 640, 800, 1000, 1250, 1600, 2000, 2500, 3200, 4000, 5000, 6400, 8000, 10000, 12800]; // auto-ISO capped at 12800
const SPEEDS = [8000, 6400, 5000, 4000, 3200, 2500, 2000, 1600, 1250, 1000, 800, 640, 500, 400, 320, 250, 200, 160, 125, 100, 80, 60, 50, 40, 30, 25, 20, 15, 13, 10, 8, 6, 5, 4, 3];

export function fmtShutter(t: number): string {
  if (t >= 0.3) return `${t >= 10 ? Math.round(t) : Math.round(t * 10) / 10} s`;
  const inv = 1 / t;
  const best = SPEEDS.reduce((a, b) => (Math.abs(Math.log(b / inv)) < Math.abs(Math.log(a / inv)) ? b : a));
  return `1/${best} s`;
}

export type Exposure = {
  light: LightKey;
  shutter: number; // s
  iso: number;
  /** slowest shutter that still freezes the subject / hand shake */
  target: number;
  /** too dark even at the highest ISO: needs a tripod, flash or more light */
  tooDark: boolean;
  /** brighter than 1/8000 s at base ISO: needs an ND filter or a smaller aperture */
  tooBright: boolean;
  /** high ISO for this sensor size: visible noise */
  noisy: boolean;
};

export const DEFAULT_SETUP: Setup = {
  sensorId: "ff",
  focal: 50,
  N: 1.8,
  distance: 2,
  focusOffset: 0,
  bgDistance: 4,
  cameraHeight: 1.5,
  blades: 0,
  coc: "normal",
  gear: { kind: "manual" },
  portraitMode: false,
  virtualN: 2.8,
};

export type BlurLevel = { label: string; tone: 0 | 1 | 2 | 3 | 4 };
/** Plain-language rating of background blur, from the blur disc as a multiple of the CoC. */
export function blurLevel(ratio: number): BlurLevel {
  if (ratio < 1) return { label: "Sharp", tone: 0 };
  if (ratio < 4) return { label: "Slightly soft", tone: 1 };
  if (ratio < 12) return { label: "Soft", tone: 2 };
  if (ratio < 30) return { label: "Creamy", tone: 3 };
  return { label: "Very creamy", tone: 4 };
}

export type Optics = {
  sensor: Sensor;
  /** what the image is computed with (differs from the lens when phone portrait mode fakes a bigger sensor) */
  eff: { sensor: Sensor; f: number; N: number; simulated: boolean };
  crop: number;
  coc: number; // mm
  focus: number; // m
  near: number; // m
  far: number; // m (Infinity allowed)
  total: number; // m
  hyperfocal: number; // m
  vfovDeg: number;
  hfovDeg: number;
  eqFocal: number; // full-frame equivalent focal length
  eqN: number; // full-frame equivalent f-number (depth of field)
  diffraction: number; // f-number past which the whole image is soft (Airy disc > CoC)
  diffractionSoft: number; // f-number past which fine detail starts to soften (Airy disc > CoC/2)
  diffractionRisk: boolean; // working f-number past the limit
  diffractionSoftening: boolean; // working f-number past the softening point
  /** effective (working) f-number N·(1 + m): what diffraction and exposure see close up */
  workingN: number;
  /** what the blur maths uses: working focal length (macro lenses shorten as they focus close),
   *  lens-to-subject focus distance and the lens's distance from the sensor, all in mm */
  work: { f: number; focusMm: number; shiftMm: number };
  /** closest focus of the chosen lens (m from the sensor) */
  closeFocus: number;
  exposure: Exposure;
  /** frames needed to focus-stack the whole subject (1 = it already fits in the sharp zone) */
  stackFrames: number;
  bgBlurMm: number; // blur disc of the background lights on the sensor
  bgBlurRatio: number; // × CoC
  bgBlurFrame: number; // blur disc as a fraction of frame height
  bgLevel: BlurLevel;
  subjectFrameFill: number; // fraction of frame height the subject fills (1.75 m person, 30 cm object)
  magnification: number;
  inFocus: (m: number) => boolean;
};

export const subjectOf = (s: Setup) => SUBJECTS[s.subject ?? "person"];

/** The whole product is sharp: from its front surface (where autofocus lands) back to its visible sides. */
export const productSharp = (o: Pick<Optics, "inFocus">, s: Setup) => o.inFocus(s.distance) && o.inFocus(s.distance + SUBJECTS.object.depth);

export function computeOptics(s: Setup): Optics {
  const sensor = sensorById(s.sensorId);
  const crop = cropFactor(sensor);
  const simulated = s.portraitMode;
  const effSensor = simulated ? sensorById("ff") : sensor;
  const effF = simulated ? s.focal * crop : s.focal;
  const effN = simulated ? s.virtualN : s.N;
  const lens = s.gear.kind === "camera" ? lensById(s.gear.lensId) : undefined;
  const closeFocus = lens ? closeFocusAt(lens, s.focal) : 0;

  const coc = circleOfConfusion(effSensor, s.coc);
  const focusM = Math.max(s.distance + s.focusOffset, effF / 1000 + 0.01, closeFocus);

  // Close-focusing macro lenses shorten their focal length as they focus (internal focusing), which is how a
  // 90 mm reaches life size at 28 cm. Model it so magnification hits the lens's rating at closest focus, and
  // measure distances from the sensor as the focus scale does. Other lenses use the plain thin lens.
  let f = effF, focusMm = focusM * 1000, shiftMm = 0;
  if (lens?.mag && !simulated) {
    const D = focusM * 1000, Dc = Math.max(closeFocus * 1000, 1), M = lens.mag;
    const fc = (Dc * M) / (1 + M) ** 2;
    f = Math.min(effF - (effF - fc) * Math.min(1, Dc / D) ** 2, D / 4);
    focusMm = (D / 2) * (1 + Math.sqrt(Math.max(0, 1 - (4 * f) / D)));
    shiftMm = D - focusMm;
  }
  const toLens = (m: number) => m * 1000 - shiftMm;
  const lim = dofLimits(f, effN, coc, focusMm);
  const bgX = toLens(s.distance + s.bgDistance);
  const bgBlurMm = blurDisc(f, effN, focusMm, bgX);
  const vfov = verticalFov(effSensor.h, f);
  const hfov = 2 * Math.atan(effSensor.w / 2 / f);
  const frameH = 2 * s.distance * Math.tan(vfov / 2);
  const magnification = f / (focusMm - f);
  const workingN = simulated ? effN : effN * (1 + magnification);
  const diffraction = diffractionLimit(coc);
  const diffractionSoft = diffraction / 2;
  const near = (lim.near + shiftMm) / 1000;
  const far = isFinite(lim.far) ? (lim.far + shiftMm) / 1000 : Infinity;

  return {
    sensor,
    eff: { sensor: effSensor, f: effF, N: effN, simulated },
    crop,
    coc,
    focus: focusM,
    near,
    far,
    total: far - near,
    hyperfocal: lim.H / 1000,
    vfovDeg: (vfov * 180) / Math.PI,
    hfovDeg: (hfov * 180) / Math.PI,
    eqFocal: s.focal * crop,
    eqN: s.N * crop,
    diffraction,
    diffractionSoft,
    diffractionRisk: !simulated && workingN > diffraction * 1.02,
    diffractionSoftening: !simulated && workingN > diffractionSoft * 1.02,
    workingN,
    work: { f, focusMm, shiftMm },
    closeFocus,
    exposure: exposureFor(s, simulated ? s.N : workingN, s.focal * crop, sensor),
    stackFrames: stackFramesFor(subjectOf(s).depth, far - near),
    bgBlurMm,
    bgBlurRatio: bgBlurMm / coc,
    bgBlurFrame: bgBlurMm / effSensor.h,
    bgLevel: blurLevel(bgBlurMm / coc),
    subjectFrameFill: subjectOf(s).height / frameH,
    magnification,
    inFocus: (m: number) => m >= near - 1e-9 && m <= far + 1e-9,
  };
}

/** Frames for a focus stack across a subject `depth` deep, each overlapping the next by 20%. */
export function stackFramesFor(depth: number, dofPerFrame: number): number {
  if (!isFinite(dofPerFrame) || dofPerFrame >= depth) return 1;
  return Math.ceil(depth / Math.max(dofPerFrame * 0.8, 1e-6));
}

/** Shutter and ISO for the scene light: keep the shutter fast enough for the subject, raise ISO only as needed. */
export function exposureFor(s: Setup, N: number, eqFocal: number, sensor: Sensor): Exposure {
  const light = lightOf(s);
  const t100 = (N * N) / 2 ** LIGHTS[light].ev; // seconds at ISO 100
  const person = (s.subject ?? "person") === "person";
  // people move: 1/250 s; still objects: the hand-held rule, 1/(2 × equivalent focal length), no slower than 1/30 s
  const target = person ? 1 / 250 : Math.min(1 / 30, 1 / Math.max(2 * eqFocal, 30));
  const needed = (100 * t100) / target;
  const iso = ISOS.find((i) => i >= needed) ?? ISOS[ISOS.length - 1];
  const shutter = Math.max((t100 * 100) / iso, 1 / 8000);
  const area = sensor.w * sensor.h;
  return {
    light,
    shutter,
    iso,
    target,
    tooDark: shutter > target * 1.05,
    tooBright: (t100 * 100) / iso < 1 / 8000,
    noisy: iso * (864 / area) >= 12800, // ≈ ISO 12800 on full frame, 6400 on APS-C, 800 on a phone
  };
}

/** Move b so the subject fills the same frame height as in a (same framing, different gear). */
export function matchFraming(a: Setup, b: Setup): Setup {
  const oa = computeOptics(a), ob = computeOptics(b);
  const ta = Math.tan(verticalFov(oa.eff.sensor.h, oa.eff.f) / 2);
  const tb = Math.tan(verticalFov(ob.eff.sensor.h, ob.eff.f) / 2);
  return { ...b, distance: Math.round(((a.distance * ta) / tb) * 100) / 100 };
}

// ── formatting ─────────────────────────────────────────────────────────────
export type Units = "metric" | "imperial";
/** fine: extra precision for near/far limits that sit very close together */
export function fmtDist(m: number, units: Units = "metric", fine = false): string {
  if (!isFinite(m)) return "∞";
  if (units === "metric") {
    if (m < 0.01) return `${(m * 1000).toFixed(1)} mm`;
    if (fine && m < 1) return `${(m * 100).toFixed(1)} cm`;
    if (fine && m < 10) return `${m.toFixed(3)} m`;
    if (m < 0.1) return `${Number((m * 100).toFixed(1))} cm`;
    if (m < 1) return `${Math.round(m * 100)} cm`;
    if (m < 100) return `${m.toFixed(2)} m`;
    if (m < 10000) return `${Math.round(m)} m`;
    return `${(m / 1000).toFixed(1)} km`;
  }
  const inches = m / 0.0254;
  if (inches < 1) return `${inches.toFixed(2)}″`;
  if (inches < 12 || (fine && inches < 120)) return `${inches.toFixed(fine ? 2 : 1)}″`;
  const ft = Math.floor(inches / 12);
  if (ft >= 100) return `${Math.round(inches / 12).toLocaleString()} ft`;
  const rem = Math.round(inches - ft * 12);
  return rem === 12 ? `${ft + 1}′ 0″` : `${ft}′ ${rem}″`;
}
export const fmtF = (n: number) => (Math.abs(n - Math.round(n)) < 1e-6 ? String(Math.round(n)) : n.toFixed(1));
export const fmtFocal = (f: number) => (f < 10 ? f.toFixed(1) : Math.round(f).toString());
