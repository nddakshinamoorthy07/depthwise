// Turns a 2D photo into distances so the thin-lens blur can be applied to it.
// Two sources of depth:
//   • manual: everything is "background" (optionally with a ground plane that recedes to a horizon),
//     plus painted masks for the subject (red) and foreground (green);
//   • AI: a relative inverse-depth map (near = bright) from a depth-estimation model, calibrated so the
//     subject sits at the subject distance and the far end of the photo at the background distance.
// The same maths runs in the GPU shader (render/imageDof.ts) and here on the CPU (tap-to-focus).
import type { Setup } from "./optics";

export type DepthModel = {
  /** relative inverse depth, 0..1 (1 = nearest), row-major from the TOP of the image */
  ai: { data: Uint8ClampedArray; w: number; h: number } | null;
  /** inverse-depth value at the subject (AI mode) */
  anchor: number;
  /** inverse-depth value treated as "the background" (AI mode) */
  rFar: number;
  /** manual mode: a ground plane that recedes towards a horizon */
  ground: boolean;
  /** horizon height as a fraction of image height from the BOTTOM */
  horizon: number;
};

export const MANUAL_DEPTH: DepthModel = { ai: null, anchor: 0.5, rFar: 0.05, ground: true, horizon: 0.42 };

export type DepthUniforms = { useAi: boolean; subj: number; bg: number; anchor: number; k: number; ground: boolean; horizon: number };

/** Distances in mm plus the calibration exponent used by both the shader and depthAt(). */
export function depthUniforms(s: Setup, m: DepthModel): DepthUniforms {
  const subj = s.distance * 1000;
  const bg = (s.distance + s.bgDistance) * 1000;
  const anchor = Math.max(m.anchor, 0.02);
  const rFar = Math.max(Math.min(m.rFar, anchor / 1.2), 0.01);
  const k = Math.log(bg / subj) / Math.log(anchor / rFar);
  return { useAi: !!m.ai, subj, bg, anchor, k: isFinite(k) && k > 0 ? Math.min(k, 6) : 1, ground: m.ground, horizon: m.horizon };
}

/**
 * Distance in metres at image position (u, vTop), both 0..1 with vTop measured from the top.
 * mask = [subject, foreground] weights at that pixel (0..1).
 */
export function depthAt(s: Setup, m: DepthModel, u: number, vTop: number, mask: [number, number]): number {
  const p = depthUniforms(s, m);
  let d: number;
  if (m.ai) {
    const x = Math.min(m.ai.w - 1, Math.max(0, Math.round(u * (m.ai.w - 1))));
    const y = Math.min(m.ai.h - 1, Math.max(0, Math.round(vTop * (m.ai.h - 1))));
    const r = Math.max(m.ai.data[y * m.ai.w + x] / 255, 0.01);
    d = p.subj * Math.pow(p.anchor / r, p.k);
  } else {
    d = p.bg;
    const vy = 1 - vTop;
    if (p.ground && vy < p.horizon) d = Math.min(p.bg, (p.subj * 0.55 * p.horizon) / Math.max(p.horizon - vy, 1e-3));
  }
  d = d + (p.subj - d) * mask[0];
  d = d + (p.subj * 0.45 - d) * mask[1];
  return Math.min(Math.max(d, 150), 2e6) / 1000;
}

/** Histogram percentile of a 0..255 channel, optionally limited to pixels where keep(i) is true. */
export function percentile(data: Uint8ClampedArray, q: number, keep?: (i: number) => boolean): number | null {
  const hist = new Uint32Array(256);
  let n = 0;
  for (let i = 0; i < data.length; i++) {
    if (keep && !keep(i)) continue;
    hist[data[i]]++;
    n++;
  }
  if (!n) return null;
  let acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= q * n) return v / 255;
  }
  return 1;
}

/**
 * Calibrate an AI depth map: the background distance goes to the far end of the scene (5th percentile,
 * ignoring sky, which stays "beyond" it), the subject to the nearest large thing in the middle of the frame.
 */
export function calibrate(ai: { data: Uint8ClampedArray; w: number; h: number }): { anchor: number; rFar: number } {
  const { w, h, data } = ai;
  const rFar = percentile(data, 0.05, (i) => data[i] > 5) ?? 0.05;
  const anchor =
    percentile(data, 0.9, (i) => {
      const x = (i % w) / w, y = Math.floor(i / w) / h;
      return x > 0.3 && x < 0.7 && y > 0.15 && y < 0.85;
    }) ?? 0.5;
  return { anchor: Math.max(anchor, rFar * 1.3 + 0.02), rFar };
}
