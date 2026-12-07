import { Suspense, lazy } from "react";
import { LEVELS, useApp, useRoute } from "./state/app";
import Home from "./pages/Home";
import Cursor from "./components/Cursor";
import Icon from "./components/Icon";
import { CONTACT } from "./content/contact";

// Pages load on demand, so the first visit only downloads the home page (plus the shared 3D renderer).
const named = <T extends Record<string, unknown>>(load: () => Promise<T>, name: keyof T) =>
  lazy(() => load().then((m) => ({ default: m[name] as React.ComponentType<any> }))); // eslint-disable-line @typescript-eslint/no-explicit-any
const LearnIndex = named(() => import("./pages/Learn"), "LearnIndex");
const LessonPage = named(() => import("./pages/Learn"), "LessonPage");
const PracticeIndex = named(() => import("./pages/Practice"), "PracticeIndex");
const ChallengePage = named(() => import("./pages/Practice"), "ChallengePage");
const TechniquesIndex = named(() => import("./pages/Techniques"), "TechniquesIndex");
const TechniquePage = named(() => import("./pages/Techniques"), "TechniquePage");
const LabPage = lazy(() => import("./pages/LabPage"));
const Compare = lazy(() => import("./pages/Compare"));
const Glossary = lazy(() => import("./pages/Glossary"));
const PhotoPage = lazy(() => import("./pages/PhotoPage"));
const PlanPage = lazy(() => import("./pages/Plan"));
const About = lazy(() => import("./pages/About"));

const NAV = [
  ["plan", "My plan"],
  ["learn", "Learn"],
  ["practice", "Practice"],
  ["techniques", "Techniques"],
  ["photo", "Your photo"],
  ["lab", "Lab"],
  ["compare", "Compare"],
  ["glossary", "Glossary"],
  ["about", "About"],
] as const;

export default function App() {
  const route = useRoute();
  const { level, setLevel, units, setUnits, theme, setTheme } = useApp();
  const [section, sub] = route.parts;

  let page;
  switch (section) {
    case undefined: page = <Home />; break;
    case "learn": page = sub ? <LessonPage id={sub} /> : <LearnIndex />; break;
    case "practice": page = sub ? <ChallengePage id={sub} /> : <PracticeIndex />; break;
    case "lab": page = <LabPage key={route.query.get("s") ?? ""} query={route.query} />; break;
    case "compare": page = <Compare key={route.query.toString()} query={route.query} />; break;
    case "photo": page = <PhotoPage />; break;
    case "techniques": page = sub ? <TechniquePage id={sub} /> : <TechniquesIndex />; break;
    case "plan": page = <PlanPage />; break;
    case "glossary": page = <Glossary query={route.query} />; break;
    case "about": page = <About key={route.query.get("s") ?? ""} focus={route.query.get("s")} />; break;
    case "feedback": page = <About focus="feedback" />; break;
    default: page = <div className="page"><h1>Page not found</h1><a href="#/">Go home</a></div>;
  }

  return (
    <>
      <header className="topbar">
        <a href="#/" className="brand" aria-label="Depthwise home">
          <svg viewBox="-16 -16 32 32" width="30" height="30" aria-hidden="true" className="brand-logo">
            <defs>
              <linearGradient id="brand-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ff5f2e" />
                <stop offset="1" stopColor="#ffb13b" />
              </linearGradient>
            </defs>
            <circle r="15" fill="url(#brand-grad)" />
            <g className="brand-blades">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <path key={i} d="M0 -12 L10.4 -6 L4 -2.3 Z" transform={`rotate(${i * 60})`} className="brand-blade" />
              ))}
            </g>
            <circle r="3.2" className="brand-core" />
          </svg>
          <span className="brand-name">Depth<b>wise</b></span>
        </a>
        <nav className="nav" aria-label="Main">
          {NAV.map(([id, label]) => (
            <a key={id} href={`#/${id}`} aria-current={section === id || (id === "about" && section === "feedback") ? "page" : undefined}>{label}</a>
          ))}
        </nav>
        <div className="prefs">
          <label className="sr-only" htmlFor="level">Level</label>
          <select id="level" value={level} onChange={(e) => setLevel(e.target.value as typeof level)} title="Level: changes controls and explanations">
            {LEVELS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <button type="button" className="icon-btn" onClick={() => setUnits(units === "metric" ? "imperial" : "metric")} title="Switch units">
            {units === "metric" ? "m" : "ft"}
          </button>
          <button type="button" className="icon-btn" onClick={() => setTheme(theme === "dark" ? "light" : theme === "light" ? "system" : "dark")} title={`Theme: ${theme}`} aria-label={`Theme: ${theme}`}>
            {theme === "dark" ? "☾" : theme === "light" ? "☀" : "◐"}
          </button>
        </div>
      </header>
      <main>
        <Suspense fallback={<div className="page"><div className="loader" aria-label="Loading"><span /></div></div>}>
          <div className="route" key={section ?? "home"}>{page}</div>
        </Suspense>
      </main>
      <footer className="footer">
        <div className="footer-links">
          <a href="#/about">About</a>
          <a href="#/about?s=setup">Setup guide</a>
          <a href="#/feedback">Feedback</a>
          <a href={`mailto:${CONTACT.email}`}><Icon name="mail" size={16} /> {CONTACT.email}</a>
          <a href={CONTACT.linkedin} target="_blank" rel="noopener noreferrer"><Icon name="linkedin" size={16} /> LinkedIn</a>
        </div>
        <p>
          <b>Depthwise</b>: learn depth of field by doing. Built by {CONTACT.name}. Optics use the thin-lens model; gear specs are approximate public figures.
          Real lenses (focus breathing, aberrations) differ slightly.
        </p>
      </footer>
      {section !== "about" && section !== "feedback" && (
        <a className="fab-feedback" href="#/feedback" aria-label="Send feedback"><Icon name="chat" size={18} /><span>Feedback</span></a>
      )}
      <Cursor />
    </>
  );
}
