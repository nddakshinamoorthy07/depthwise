import { describe, expect, it } from "vitest";
import { LESSONS } from "./lessons";
import { ALL_CHALLENGES, starsFor } from "./challenges";
import { TECHNIQUES } from "./techniques";
import { buildPlan, schedule } from "./plan";
import { LESSONS as ALL_LESSONS } from "./lessons";
import { computeOptics, type Setup } from "../engine/optics";
import { constrain, selectCamera, selectPhone } from "../engine/gear";

// A known solution for every lesson task, using only that lesson's controls.
const LESSON_SOLUTIONS: Record<string, (s: Setup) => Setup> = {
  "what-is-dof": (s) => ({ ...s, N: 8 }),
  "aperture-blur": (s) => ({ ...s, N: 2.8 }),
  "get-closer": (s) => ({ ...s, distance: 0.7 }),
  zoom: (s) => ({ ...s, focal: 135, distance: 4.2 }),
  background: (s) => ({ ...s, bgDistance: 12 }),
  phones: (s) => ({ ...s, portraitMode: true, virtualN: 1.4 }),
  stops: (s) => ({ ...s, N: 5.6 }),
  hyperfocal: (s) => ({ ...s, distance: 3 }),
  equivalence: (s) => ({ ...s, focal: 25, N: 1.4 }),
  groups: (s) => ({ ...s, N: 5.6 }),
  compression: (s) => ({ ...s, focal: 85, distance: 9 }),
  formulas: (s) => ({ ...s, focal: 50, N: 1.8 }),
  coc: (s) => ({ ...s, coc: "strict" }),
  diffraction: (s) => ({ ...s, N: 7.1 }),
  "bokeh-shape": (s) => ({ ...s, blades: 6, N: 2 }),
  "focus-pull": (s) => ({ ...s, focusOffset: 4 }),
  "people-vs-objects": (s) => ({ ...s, N: 16 }),
  "focus-on-eyes": (s) => ({ ...s, N: 8 }),
  "close-up": (s) => ({ ...s, N: 11 }),
  "light-cost": (s) => ({ ...s, N: 8 }),
  "low-light": (s) => ({ ...s, N: 2 }),
  "focus-stack": (s) => ({ ...s, N: 14 }),
};

const CHALLENGE_SOLUTIONS: Record<string, (s: Setup) => Setup> = {
  "dreamy-portrait": (s) => ({ ...s, N: 1.8, distance: 1.3, bgDistance: 10 }),
  "phone-real-blur": (s) => ({ ...selectPhone(s, "iphone-16-pro", 2), distance: 1, bgDistance: 8 }),
  "all-sharp": (s) => ({ ...s, N: 11, distance: 4 }),
  "group-two-rows": (s) => ({ ...s, N: 4, distance: 7, focal: 85 }),
  "match-look": (s) => ({ ...selectCamera(s, "fuji-xt5", "x:XF 56mm F1.2 R WR"), focal: 56, N: 1.2, distance: 1.5 }),
  "hyperfocal-hike": (s) => ({ ...s, N: 8, distance: 2.6 }),
  "diffraction-trap": (s) => ({ ...s, N: 7.1, focal: 9, distance: 1.9 }),
  compression: (s) => ({ ...s, focal: 200, N: 2.8, distance: 22, bgDistance: 40 }),
  "rack-focus": (s) => ({ ...s, N: 2.8, focusOffset: 4 }),
  "lens-kit-pro": (s) => ({ ...s, focal: 70, N: 5.6, distance: 1.1, bgDistance: 10 }),
  "lens-50-fulllength": (s) => ({ ...s, N: 1.8, distance: 4.5, bgDistance: 8 }),
  "lens-2470-environmental": (s) => ({ ...s, focal: 35, N: 2.8, distance: 4.25, bgDistance: 3 }),
  "lens-35-zone": (s) => ({ ...s, N: 9, distance: 3.2 }),
  "lens-85-headshot": (s) => ({ ...s, N: 4, distance: 1.5, bgDistance: 4 }),
  "lens-135-compression": (s) => ({ ...s, N: 2.8, distance: 6, bgDistance: 10 }),
  "lens-1635-landscape": (s) => ({ ...s, focal: 16, N: 8, distance: 1.2 }),
  "lens-70200-sports": (s) => ({ ...s, focal: 200, N: 4, distance: 15 }),
  "lens-macro-product": (s) => ({ ...s, N: 16, distance: 1, bgDistance: 2 }),
};

describe("lessons", () => {
  for (const l of LESSONS) {
    it(`"${l.title}" starts unsolved and has a solution`, () => {
      expect(l.task.check(computeOptics(l.setup), l.setup)).toBe(false);
      const solve = LESSON_SOLUTIONS[l.id];
      expect(solve, `missing solution for ${l.id}`).toBeDefined();
      const s = constrain(solve(l.setup));
      expect(l.task.check(computeOptics(s), s)).toBe(true);
    });
  }
});

describe("challenges", () => {
  for (const c of ALL_CHALLENGES) {
    it(`"${c.title}" starts at 0 stars and can reach 3`, () => {
      expect(starsFor(c, computeOptics(c.setup), c.setup)).toBe(0);
      const solve = CHALLENGE_SOLUTIONS[c.id];
      expect(solve, `missing solution for ${c.id}`).toBeDefined();
      const s = constrain(solve(c.setup));
      const o = computeOptics(s);
      const failing = [...c.goals, ...c.bonus].filter((g) => !g.check(o, s)).map((g) => g.label);
      expect(failing).toEqual([]);
      expect(starsFor(c, o, s)).toBe(3);
    });
  }
});

describe("technique guides", () => {
  for (const t of TECHNIQUES) {
    it(`"${t.title}" links only to lessons and challenges that exist`, () => {
      for (const l of t.lessons) expect(ALL_LESSONS.some((x) => x.id === l), l).toBe(true);
      for (const c of t.challenges) expect(ALL_CHALLENGES.some((x) => x.id === c), c).toBe(true);
    });
  }
});

describe("learning plan", () => {
  it("covers every lesson and challenge once for any answers, and schedules all required items", () => {
    for (const level of ["beginner", "intermediate", "advanced"] as const)
      for (const gear of ["phone", "kit", "primes"] as const) {
        const modules = buildPlan({ level, gear, shoots: ["portrait", "product", "landscape"], weekly: 45 });
        const items = modules.flatMap((m) => m.items);
        const keys = items.map((i) => `${i.type === "drill" ? "practice" : i.type}:${i.id}`);
        expect(new Set(keys).size).toBe(keys.length);
        const lessons = new Set(items.filter((i) => i.type === "lesson").map((i) => i.id));
        for (const l of ALL_LESSONS) expect(lessons.has(l.id), l.id).toBe(true);
        const weeks = schedule(modules, 45);
        expect(weeks.size).toBe(modules.filter((m) => !m.optional).reduce((a, m) => a + m.items.length, 0));
      }
  });
});
