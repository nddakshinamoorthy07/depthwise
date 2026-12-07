// Camera, lens and phone catalogue. Specs are hand-entered from public spec sheets and are approximate.
import camerasJson from "../data/cameras.json";
import phonesJson from "../data/phones.json";
import { APERTURES, cropFactor, nearestApertureIndex, sensorById, type Setup } from "./optics";
import { LENSES, closeFocusAt, lensById, zoomPos, type Lens } from "./lenses";

export { LENSES, closeFocusAt, lensById, type Lens };

export type Camera = { id: string; brand: string; model: string; sensor: string; mounts: string[] };
export type PhoneLens = { name: string; eq: number; N: number; sensor: string };
export type Phone = { id: string; brand: string; model: string; lenses: PhoneLens[] };

export const CAMERAS: Camera[] = camerasJson;
export const PHONES: Phone[] = phonesJson;

export const cameraById = (id: string) => CAMERAS.find((c) => c.id === id);
export const phoneById = (id: string) => PHONES.find((p) => p.id === id);
export const lensesFor = (cam: Camera) => cam.mounts.flatMap((m) => LENSES.filter((l) => l.mount === m));

/**
 * Widest aperture the lens allows at a focal length. Variable-aperture zooms close down in third-stop steps
 * as you zoom (spread evenly over the zoom ring, which is logarithmic) and show the nearest third stop.
 */
export function widestAt(lens: Lens, f: number) {
  if (lens.max === lens.min || lens.tele === undefined) return lens.wide;
  const stops = 2 * Math.log2(lens.tele / lens.wide) * zoomPos(lens, f); // stops past the widest
  const exact = lens.wide * Math.SQRT2 ** stops;
  return APERTURES[nearestApertureIndex(exact)];
}

/** Smallest aperture (largest f-number) the lens stops down to. */
export const smallestN = (lens: Lens) => lens.minN ?? (lens.wide < 2 ? 16 : 22);

/** Real focal length of a phone lens from its 35mm-equivalent value. */
export const phoneLensFocal = (l: PhoneLens) => Math.round((l.eq / cropFactor(sensorById(l.sensor))) * 100) / 100;

export type Limits = {
  focalMin: number;
  focalMax: number;
  apertureMinIndex: number; // index into APERTURES of the widest allowed aperture
  apertureMaxIndex: number; // index of the smallest allowed aperture
  apertureFixed: boolean;
  /** closest focus distance, m (0.25 m when the gear doesn't say) */
  closeFocus: number;
  focalFixed: boolean;
  sensorLocked: boolean;
};

export function limitsFor(s: Setup): Limits {
  const g = s.gear;
  if (g.kind === "camera") {
    const lens = lensById(g.lensId);
    if (lens) {
      return {
        focalMin: lens.min,
        focalMax: lens.max,
        apertureMinIndex: nearestApertureIndex(widestAt(lens, s.focal)),
        apertureMaxIndex: nearestApertureIndex(smallestN(lens)),
        apertureFixed: false,
        closeFocus: Math.max(closeFocusAt(lens, s.focal), 0.08),
        focalFixed: lens.min === lens.max,
        sensorLocked: true,
      };
    }
  }
  if (g.kind === "phone") {
    const i = nearestApertureIndex(s.N);
    return { focalMin: s.focal, focalMax: s.focal, apertureMinIndex: i, apertureMaxIndex: i, apertureFixed: true, focalFixed: true, sensorLocked: true, closeFocus: 0.25 };
  }
  return { focalMin: 4, focalMax: 400, apertureMinIndex: 0, apertureMaxIndex: APERTURES.length - 1, apertureFixed: false, focalFixed: false, sensorLocked: false, closeFocus: 0.25 };
}

/** Clamp focal length, aperture and focus distance to what the current gear allows. */
export function constrain(s: Setup): Setup {
  const lim = limitsFor(s);
  const focal = Math.min(Math.max(s.focal, lim.focalMin), lim.focalMax);
  const lim2 = focal === s.focal ? lim : limitsFor({ ...s, focal });
  const N = lim2.apertureFixed ? s.N : Math.min(Math.max(s.N, APERTURES[lim2.apertureMinIndex]), APERTURES[lim2.apertureMaxIndex]);
  const distance = Math.max(s.distance, lim2.closeFocus);
  const focusOffset = s.focusOffset !== 0 && distance + s.focusOffset < lim2.closeFocus ? Math.round((lim2.closeFocus - distance) * 100) / 100 : s.focusOffset;
  return { ...s, focal, N, distance, focusOffset };
}

export function selectCamera(s: Setup, cameraId: string, lensId?: string): Setup {
  const cam = cameraById(cameraId);
  if (!cam) return { ...s, gear: { kind: "manual" } };
  const lenses = lensesFor(cam);
  const lens = lenses.find((l) => l.id === lensId) ?? lenses.find((l) => l.min <= 50 && l.max >= 24) ?? lenses[0];
  const focal = Math.min(Math.max(s.focal, lens.min), lens.max);
  return constrain({ ...s, sensorId: cam.sensor, focal, gear: { kind: "camera", cameraId, lensId: lens.id }, portraitMode: false });
}

export function selectPhone(s: Setup, phoneId: string, lensIndex?: number): Setup {
  const ph = phoneById(phoneId);
  if (!ph) return { ...s, gear: { kind: "manual" } };
  const idx = lensIndex ?? Math.max(0, ph.lenses.findIndex((l) => l.name.startsWith("Main")));
  const l = ph.lenses[idx];
  return { ...s, sensorId: l.sensor, focal: phoneLensFocal(l), N: l.N, gear: { kind: "phone", phoneId, lensIndex: idx } };
}

export function gearLabel(s: Setup): string {
  const g = s.gear;
  if (g.kind === "camera") {
    const c = cameraById(g.cameraId);
    const l = lensById(g.lensId);
    return c ? `${c.brand} ${c.model}${l ? ` · ${l.name}` : ""}` : "Manual";
  }
  if (g.kind === "phone") {
    const p = phoneById(g.phoneId);
    return p ? `${p.brand} ${p.model} · ${p.lenses[g.lensIndex]?.name ?? ""}` : "Manual";
  }
  return `Manual · ${sensorById(s.sensorId).name}`;
}
