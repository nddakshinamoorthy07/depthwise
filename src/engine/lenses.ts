// Lens catalogue (no dependency on the optics engine, so optics can use it for close-up maths).
// Figures are hand-entered from public spec sheets and are approximate.
import lensesJson from "../data/lenses.json";

export type Lens = {
  id: string;
  mount: string;
  name: string;
  min: number; // focal length range, mm
  max: number;
  wide: number; // widest aperture at the short end
  tele?: number; // widest aperture at the long end (variable-aperture zooms)
  /** closest focus from the sensor, m; [short end, long end] for zooms that differ */
  close?: number | [number, number];
  /** smallest aperture (largest f-number) */
  minN?: number;
  /** maximum magnification, for macro lenses (1 = life size) */
  mag?: number;
};

type RawLens = Omit<Lens, "id" | "mount">;

export const LENSES: Lens[] = Object.entries(lensesJson as unknown as Record<string, RawLens[]>).flatMap(([mount, list]) =>
  list.map((l) => ({ ...l, mount, id: `${mount}:${l.name}` }))
);

export const lensById = (id: string) => LENSES.find((l) => l.id === id);

/** Position 0..1 of focal length f in the zoom range, on a log scale (how zoom rings and aperture steps behave). */
export const zoomPos = (lens: Lens, f: number) =>
  lens.max === lens.min ? 0 : Math.min(Math.max(Math.log(f / lens.min) / Math.log(lens.max / lens.min), 0), 1);

/** Closest focus distance (m, from the sensor) at focal length f. */
export function closeFocusAt(lens: Lens, f: number): number {
  const c = lens.close;
  if (c === undefined) return 0.25;
  if (typeof c === "number") return c;
  return Math.round((c[0] + (c[1] - c[0]) * zoomPos(lens, f)) * 100) / 100;
}
