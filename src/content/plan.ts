// Personal learning plan: a few answers in, an ordered set of modules out (lessons, guides, practice, lens drills).
import { LESSONS, lessonById } from "./lessons";
import { ALL_CHALLENGES, challengeById } from "./challenges";
import { TECHNIQUES, techniqueById } from "./techniques";
import type { Level } from "../state/app";

export type Gear = "phone" | "kit" | "primes";
export type PlanAnswers = { level: Level; shoots: string[]; gear: Gear; weekly: number };

export type ItemType = "lesson" | "guide" | "practice" | "drill" | "photo";
export type PlanItem = { type: ItemType; id: string; title: string; minutes: number; href: string };
export type PlanModule = { id: string; title: string; blurb: string; optional: boolean; items: PlanItem[] };

export const GEAR_OPTIONS: { id: Gear; name: string; blurb: string }[] = [
  { id: "phone", name: "A phone", blurb: "iPhone, Pixel, Galaxy…" },
  { id: "kit", name: "Camera + kit zoom", blurb: "The lens that came in the box" },
  { id: "primes", name: "Camera + fast lenses", blurb: "Primes or f/2.8 zooms" },
];

export const WEEKLY_OPTIONS = [
  { minutes: 20, name: "20 min a week", blurb: "A quick lesson or two" },
  { minutes: 45, name: "45 min a week", blurb: "Steady progress" },
  { minutes: 90, name: "1½ hours a week", blurb: "Fast track" },
];

const lesson = (id: string): PlanItem => {
  const l = lessonById(id)!;
  return { type: "lesson", id, title: l.title, minutes: l.minutes, href: `#/learn/${id}` };
};
const practice = (id: string): PlanItem => {
  const c = challengeById(id)!;
  return { type: c.kind === "lens" ? "drill" : "practice", id, title: c.title, minutes: 6, href: `#/practice/${id}` };
};
const guide = (id: string): PlanItem => {
  if (id === "fundamentals") return { type: "guide", id, title: "Camera fundamentals: exposure, focus, lenses", minutes: 8, href: "#/techniques" };
  const t = techniqueById(id)!;
  return { type: "guide", id, title: `${t.title} guide`, minutes: 5, href: `#/techniques/${id}` };
};
const PHOTO: PlanItem = { type: "photo", id: "photo", title: "Try it on your own photo", minutes: 10, href: "#/photo" };

const byLevel = (lv: Level) => LESSONS.filter((l) => l.level === lv).map((l) => l.id);
const challengesAt = (lv: Level, kind: "brief" | "lens") =>
  ALL_CHALLENGES.filter((c) => c.level === lv && (c.kind ?? "brief") === kind).map((c) => c.id);

const GEAR_ITEMS: Record<Gear, PlanItem[]> = {
  phone: [lesson("phones"), guide("phone"), practice("phone-real-blur"), lesson("equivalence")],
  kit: [practice("lens-kit-pro"), practice("lens-2470-environmental"), lesson("equivalence")],
  primes: [practice("lens-50-fulllength"), practice("lens-85-headshot"), practice("lens-35-zone"), lesson("equivalence")],
};

export function buildPlan(a: PlanAnswers): PlanModule[] {
  const seen = new Set<string>();
  const uniq = (items: PlanItem[]) =>
    items.filter((i) => {
      const k = `${i.type === "drill" ? "practice" : i.type}:${i.id}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

  const subjects = a.shoots.length ? a.shoots : ["portrait"];
  const gearItems = uniq(GEAR_ITEMS[a.gear]); // claimed first, so gear lessons stay in the gear module
  const modules: PlanModule[] = [
    {
      id: "foundations",
      title: "1 · Foundations",
      blurb: "What depth of field is and the three controls every camera has.",
      optional: a.level !== "beginner",
      items: uniq([guide("fundamentals"), ...byLevel("beginner").map(lesson), ...challengesAt("beginner", "brief").map(practice)]),
    },
    {
      id: "gear",
      title: "2 · Your gear",
      blurb: a.gear === "phone" ? "Getting real blur from a small sensor, and when Portrait mode helps." : "What your lenses can and can't do.",
      optional: false,
      items: gearItems,
    },
    {
      id: "subjects",
      title: "3 · What you shoot",
      blurb: "How settings change between people, products, pets and scenes.",
      optional: false,
      items: uniq(
        subjects.flatMap((id) => {
          const t = techniqueById(id);
          return t ? [guide(id), ...t.lessons.map(lesson), ...t.challenges.map(practice)] : [];
        }).concat(PHOTO)
      ),
    },
    {
      id: "intermediate",
      title: "4 · Intermediate theory",
      blurb: "f-stops, hyperfocal distance, sensor equivalence and lens compression.",
      optional: a.level === "advanced",
      items: uniq([...byLevel("intermediate").map(lesson), ...challengesAt("intermediate", "brief").map(practice), ...challengesAt("intermediate", "lens").map(practice)]),
    },
    {
      id: "advanced",
      title: "5 · Advanced craft",
      blurb: "The formulas, circle of confusion, diffraction, bokeh shape, macro and focus pulls.",
      optional: false,
      items: uniq([...byLevel("advanced").map(lesson), ...challengesAt("advanced", "brief").map(practice), ...challengesAt("advanced", "lens").map(practice)]),
    },
    {
      id: "more",
      title: "6 · More subjects",
      blurb: "Guides for the subjects you didn't pick, for when you branch out.",
      optional: true,
      items: uniq(TECHNIQUES.map((t) => guide(t.id))),
    },
  ];
  return modules.filter((m) => m.items.length);
}

/** Week number (1-based) for each required item, packing items into the weekly time budget in order. */
export function schedule(modules: PlanModule[], weekly: number): Map<string, number> {
  const out = new Map<string, number>();
  let week = 1, used = 0;
  for (const m of modules) {
    if (m.optional) continue;
    for (const i of m.items) {
      if (used > 0 && used + i.minutes > weekly) {
        week++;
        used = 0;
      }
      used += i.minutes;
      out.set(`${m.id}:${i.id}`, week);
    }
  }
  return out;
}
