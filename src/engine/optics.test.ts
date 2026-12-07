import { describe, expect, it } from "vitest";
import {
  APERTURES, DEFAULT_SETUP, blurDisc, circleOfConfusion, computeOptics, cropFactor, dofLimits, hyperfocal, sensorById, fmtDist,
} from "./optics";
import { PHONES, constrain, limitsFor, phoneLensFocal, selectCamera, selectPhone, widestAt, LENSES } from "./gear";

const FF = sensorById("ff");

describe("optics", () => {
  it("matches the original simulator's default readout (50mm f/1.8 FF at 6 ft, CoC 0.029)", () => {
    const r = dofLimits(50, 1.8, 0.029, 72 * 25.4);
    expect(Math.round(r.near / 10)).toBe(176);
    expect(Math.round(r.far / 10)).toBe(190);
    expect(Math.round(r.H / 10)).toBe(4794);
  });

  it("CoC from diagonal/1500 is ~0.029 mm on full frame", () => {
    expect(circleOfConfusion(FF)).toBeCloseTo(0.0288, 3);
    expect(cropFactor(FF)).toBeCloseTo(1, 5);
    expect(cropFactor(sensorById("mft"))).toBeCloseTo(2, 1);
  });

  it("focusing at the hyperfocal distance: far = ∞, near ≈ H/2", () => {
    const H = hyperfocal(24, 8, 0.029);
    const r = dofLimits(24, 8, 0.029, H);
    expect(r.far).toBe(Infinity);
    expect(Math.abs(r.near - H / 2)).toBeLessThan(15);
  });

  it("blur disc is 0 on the focus plane and halves when stopping down 2 stops", () => {
    expect(blurDisc(50, 1.8, 2000, 2000)).toBe(0);
    const b = blurDisc(50, 2, 2000, 6000);
    expect(blurDisc(50, 4, 2000, 6000)).toBeCloseTo(b / 2, 10);
  });

  it("equivalence: MFT 25mm f/1.4 ≈ FF 50mm f/2.8 depth of field", () => {
    const mft = computeOptics({ ...DEFAULT_SETUP, sensorId: "mft", focal: 25, N: 1.4, distance: 3 });
    const ff = computeOptics({ ...DEFAULT_SETUP, sensorId: "ff", focal: 50, N: 2.8, distance: 3 });
    expect(mft.total).toBeCloseTo(ff.total, 1);
    expect(mft.eqN).toBeCloseTo(2.8, 0);
  });

  it("phone main camera has far more depth of field than full frame at the same framing", () => {
    const phone = computeOptics(selectPhone(DEFAULT_SETUP, "iphone-16-pro"));
    const ff = computeOptics({ ...DEFAULT_SETUP, focal: 24, N: 1.8 });
    expect(phone.total).toBeGreaterThan(ff.total * 5);
    expect(phone.bgBlurRatio).toBeLessThan(ff.bgBlurRatio);
  });

  it("portrait mode simulates a full-frame look", () => {
    const s = { ...selectPhone(DEFAULT_SETUP, "iphone-16-pro"), portraitMode: true, virtualN: 2 };
    const o = computeOptics(s);
    expect(o.eff.simulated).toBe(true);
    expect(o.eff.f).toBeCloseTo(24, 0);
    expect(o.eff.N).toBe(2);
  });

  it("formats distances", () => {
    expect(fmtDist(Infinity)).toBe("∞");
    expect(fmtDist(1.83)).toBe("1.83 m");
    expect(fmtDist(0.14)).toBe("14 cm");
    expect(fmtDist(1.8288, "imperial")).toBe("6′ 0″");
  });
});

describe("gear", () => {
  it("phone real focal lengths come out in the right range", () => {
    for (const p of PHONES) for (const l of p.lenses) {
      const f = phoneLensFocal(l);
      expect(f).toBeGreaterThan(1.5);
      expect(f).toBeLessThan(20);
    }
  });

  it("zoom lens aperture steps in third stops across the range", () => {
    const kit = LENSES.find((l) => l.name.startsWith("FE 28-70mm"))!;
    expect(widestAt(kit, 28)).toBe(3.5);
    expect(widestAt(kit, 70)).toBe(5.6);
    expect(widestAt(kit, 49)).toBe(4.5);
    let prev = 0;
    for (let f = 28; f <= 70; f += 2) {
      const n = widestAt(kit, f);
      expect(n).toBeGreaterThanOrEqual(prev);
      expect(APERTURES).toContain(n);
      prev = n;
    }
  });

  it("selecting a camera locks the sensor and clamps aperture to the lens", () => {
    const s = selectCamera({ ...DEFAULT_SETUP, N: 1.2 }, "canon-r50");
    expect(s.sensorId).toBe("apsc-canon");
    expect(s.N).toBeGreaterThanOrEqual(4.5);
  });
});

describe("close-up, lens limits, diffraction and exposure", () => {
  const macro = (distance: number, N = 2.8) =>
    selectCamera({ ...DEFAULT_SETUP, subject: "object", focal: 90, N, distance }, "sony-a7iv", "fe:FE 90mm F2.8 Macro G");

  it("a 90 mm macro reaches life size at its closest focus", () => {
    const o = computeOptics(macro(0.28));
    expect(o.magnification).toBeCloseTo(1, 2);
    // DoF ≈ 2·N·c·(1+m)/m² = 2 × 2.8 × 0.0288 × 2 ≈ 0.32 mm
    expect(o.total * 1000).toBeCloseTo(0.32, 1);
    expect(o.workingN).toBeCloseTo(5.6, 1);
  });

  it("macro reports distances from the sensor and focuses on the subject", () => {
    const s = macro(0.4, 8);
    const o = computeOptics(s);
    expect(o.inFocus(0.4)).toBe(true);
    expect(o.near).toBeLessThan(0.4);
    expect(o.far).toBeGreaterThan(0.4);
  });

  it("effective aperture triggers diffraction sooner close up", () => {
    expect(computeOptics(macro(0.28, 16)).diffractionRisk).toBe(true); // effective f/32
    expect(computeOptics({ ...DEFAULT_SETUP, N: 16 }).diffractionRisk).toBe(false);
    expect(computeOptics({ ...DEFAULT_SETUP, N: 16 }).diffractionSoftening).toBe(true);
    expect(computeOptics({ ...DEFAULT_SETUP, N: 8 }).diffractionSoftening).toBe(false);
  });

  it("lenses can't focus closer than their minimum", () => {
    const s = selectCamera({ ...DEFAULT_SETUP, focal: 135, distance: 0.25 }, "sony-a7iv", "fe:FE 135mm F1.8 GM");
    expect(s.distance).toBeGreaterThanOrEqual(0.7);
    expect(limitsFor(s).closeFocus).toBe(0.7);
    const pulled = constrain({ ...s, distance: 0.8, focusOffset: -0.5 });
    expect(pulled.distance + pulled.focusOffset).toBeGreaterThanOrEqual(0.7 - 1e-9);
  });

  it("lenses can't stop down past their smallest aperture", () => {
    const s = constrain({ ...selectCamera(DEFAULT_SETUP, "sony-a7iv", "fe:FE 85mm F1.4 GM II"), N: 32 });
    expect(s.N).toBe(16);
  });

  it("exposure: stopping down costs shutter speed or ISO", () => {
    const wide = computeOptics({ ...DEFAULT_SETUP, N: 2, light: "window" }).exposure;
    const narrow = computeOptics({ ...DEFAULT_SETUP, N: 11, light: "window" }).exposure;
    expect(wide.shutter).toBeLessThanOrEqual(1 / 250 + 1e-9);
    expect(narrow.iso).toBeGreaterThan(wide.iso);
    const product = computeOptics({ ...DEFAULT_SETUP, subject: "object", N: 16, light: "indoor" }).exposure;
    expect(product.tooDark).toBe(true);
    const sun = computeOptics({ ...DEFAULT_SETUP, N: 1.2, light: "sun" }).exposure;
    expect(sun.tooBright).toBe(true);
  });

  it("formats tiny depths in millimetres", () => {
    expect(fmtDist(0.004)).toBe("4.0 mm");
    expect(fmtDist(0.4985, "metric", true)).toBe("49.9 cm");
  });
});
