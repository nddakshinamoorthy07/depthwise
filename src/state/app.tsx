import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Units } from "../engine/optics";

export type Level = "beginner" | "intermediate" | "advanced";
export const LEVELS: { id: Level; name: string; blurb: string }[] = [
  { id: "beginner", name: "Beginner", blurb: "Plain words, three main controls, quick wins." },
  { id: "intermediate", name: "Intermediate", blurb: "Real terms: f-stops, sensors, hyperfocal, equivalence." },
  { id: "advanced", name: "Advanced", blurb: "Full maths, circle of confusion, diffraction, bokeh shape." },
];
export const levelRank = (l: Level) => LEVELS.findIndex((x) => x.id === l);

type Progress = { lessons: string[]; challenges: Record<string, number>; guides: string[] };
const EMPTY: Progress = { lessons: [], challenges: {}, guides: [] };
type Theme = "system" | "light" | "dark";

type AppState = {
  level: Level;
  setLevel: (l: Level) => void;
  units: Units;
  setUnits: (u: Units) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  progress: Progress;
  completeLesson: (id: string) => void;
  recordChallenge: (id: string, stars: number) => void;
  markGuide: (id: string) => void;
  resetProgress: () => void;
};

const Ctx = createContext<AppState | null>(null);

// localStorage is a per-device convenience only; every read/write is guarded.
export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [level, setLevelS] = useState<Level>(() => load("dw-level", "beginner"));
  const [units, setUnitsS] = useState<Units>(() => load("dw-units", "metric"));
  const [theme, setThemeS] = useState<Theme>(() => load("dw-theme", "system"));
  const [progress, setProgress] = useState<Progress>(() => ({ ...EMPTY, ...load<Partial<Progress>>("dw-progress", {}) }));

  useEffect(() => save("dw-progress", progress), [progress]);
  useEffect(() => {
    if (theme === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const setLevel = useCallback((l: Level) => (setLevelS(l), save("dw-level", l)), []);
  const setUnits = useCallback((u: Units) => (setUnitsS(u), save("dw-units", u)), []);
  const setTheme = useCallback((t: Theme) => (setThemeS(t), save("dw-theme", t)), []);
  const completeLesson = useCallback(
    (id: string) => setProgress((p) => (p.lessons.includes(id) ? p : { ...p, lessons: [...p.lessons, id] })),
    []
  );
  const recordChallenge = useCallback(
    (id: string, stars: number) =>
      setProgress((p) => (stars > (p.challenges[id] ?? 0) ? { ...p, challenges: { ...p.challenges, [id]: stars } } : p)),
    []
  );
  const markGuide = useCallback(
    (id: string) => setProgress((p) => (p.guides.includes(id) ? p : { ...p, guides: [...p.guides, id] })),
    []
  );
  const resetProgress = useCallback(() => setProgress(EMPTY), []);

  const value = useMemo(
    () => ({ level, setLevel, units, setUnits, theme, setTheme, progress, completeLesson, recordChallenge, markGuide, resetProgress }),
    [level, setLevel, units, setUnits, theme, setTheme, progress, completeLesson, recordChallenge, markGuide, resetProgress]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside AppProvider");
  return v;
}

// ── tiny hash router ───────────────────────────────────────────────────────
export function useRoute() {
  const read = () => {
    const h = window.location.hash.replace(/^#/, "") || "/";
    const [path, query = ""] = h.split("?");
    return { path, parts: path.split("/").filter(Boolean), query: new URLSearchParams(query) };
  };
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}

export const go = (path: string) => {
  window.location.hash = path;
};
