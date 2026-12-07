import { useEffect, useState } from "react";
import PhotoView from "../components/PhotoView";
import { Iris, LensScale } from "../components/Widgets";
import Icon from "../components/Icon";
import { APERTURES, DEFAULT_SETUP, computeOptics, fmtDist, fmtF, nearestApertureIndex, type Setup } from "../engine/optics";
import { CAMERAS, PHONES } from "../engine/gear";
import { LEVELS, go, useApp } from "../state/app";
import { LESSONS } from "../content/lessons";
import { ALL_CHALLENGES, CHALLENGES, LENS_DRILLS } from "../content/challenges";
import { TECHNIQUES } from "../content/techniques";

const HERO: Setup = { ...DEFAULT_SETUP, focal: 85, N: 1.4, distance: 2.6, bgDistance: 5 };
const SWEEP = [1.4, 2, 2.8, 4, 5.6, 8, 11, 8, 5.6, 4, 2.8, 2];
const HERO_LENSES = [35, 50, 85, 135];
const lo = nearestApertureIndex(1.4), hi = nearestApertureIndex(16);

/** The hero's camera: sweeps the aperture on its own until you grab the ring, then it's yours. */
function useHeroCamera() {
  const [auto, setAuto] = useState(true);
  const [i, setI] = useState(0);
  const [N, setN] = useState(1.4);
  const [focal, setFocal] = useState(85);
  useEffect(() => {
    if (!auto || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setI((v) => v + 1), 1100);
    return () => window.clearInterval(id);
  }, [auto]);
  const shownN = auto ? APERTURES[nearestApertureIndex(SWEEP[i % SWEEP.length])] : N;
  const setup: Setup = { ...HERO, N: shownN, focal, distance: HERO.distance * (focal / 85) };
  return {
    setup, auto,
    setN: (n: number) => { setAuto(false); setN(n); },
    setFocal: (f: number) => { setAuto(false); setN(shownN); setFocal(f); },
    play: () => setAuto(true),
  };
}

const AUDIENCE = [
  { t: "Phone photographers", d: "Find out what Portrait mode is really doing, and when your telephoto lens gives real blur.", i: "photo" },
  { t: "New camera owners", d: "Finally understand f-numbers, focal length and why your kit lens can't blur like the ads.", i: "camera" },
  { t: "Enthusiasts buying gear", d: "Compare a 50 mm f/1.8 with an 85 mm f/1.4, or APS-C with full frame, before you spend.", i: "compare" },
  { t: "Video creators", d: "Plan focus pulls, see how much room your actor has to move, and pick the right aperture.", i: "render" },
  { t: "Product and food sellers", d: "Learn why your product shots need f/11, not f/1.8, and test it on your own photos.", i: "target" },
  { t: "Teachers and workshops", d: "Project the 3D set and the photo side by side. Students see cause and effect instantly.", i: "guide" },
];

const FEATURES = [
  { t: "Your own photos", d: "Upload a picture, mark the subject (or let on-device AI find depth) and watch real blur appear as you change settings.", i: "photo", big: true, href: "#/photo" },
  { t: "3D set you can orbit", d: "See the camera, its view cone, the focus plane and the sharp zone from any angle.", i: "cube", big: true, href: "#/lab" },
  { t: "A plan made for you", d: "Answer four questions and get an ordered path from basics to advanced, scheduled to the time you have.", i: "plan", href: "#/plan" },
  { t: "Technique guides", d: `${TECHNIQUES.length} guides: portraits, products, food, pets, landscapes, sport, macro and more.`, i: "guide", href: "#/techniques" },
  { t: "Lens drills", d: "Practise with real lenses: kit zoom, 35, 50, 85, 135, 16-35, 70-200 and macro.", i: "lens", href: "#/practice" },
  { t: "Physically based blur", d: "Every pixel blurred by its true blur-disc size, with aperture-shaped bokeh.", i: "render", href: "#/lab" },
  { t: "Side-by-side compare", d: "Two setups, one scene, with automatic framing match.", i: "compare", big: true, href: "#/compare" },
  { t: "Three levels", d: "Plain words for beginners, full maths for experts.", i: "levels", big: true, href: "#/learn" },
];

export default function Home() {
  const cam = useHeroCamera();
  const o = computeOptics(cam.setup);
  const { level, setLevel, progress } = useApp();
  const stats = [
    { n: LESSONS.length, l: "lessons" },
    { n: TECHNIQUES.length, l: "technique guides" },
    { n: CHALLENGES.length + LENS_DRILLS.length, l: "briefs and drills" },
    { n: CAMERAS.length + PHONES.length, l: "cameras and phones" },
  ];

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-copy rise">
          <span className="pill-eyebrow"><Icon name="spark" size={16} /> Live optics simulator</span>
          <h1>See the blur <span className="grad-text">before</span> you shoot.</h1>
          <p className="lead">
            A physically accurate camera in your browser: real lenses, real blur, the whole set in 3D, and a coach that takes you from your first phone portrait to hyperfocal maths.
          </p>
          <div className="cta-row">
            <a className="btn primary lg" href="#/plan">Build my plan <Icon name="arrow" size={18} /></a>
            <a className="btn glass lg" href="#/photo"><Icon name="photo" size={18} /> Try your photo</a>
          </div>
          <dl className="stat-strip">
            {stats.map((s) => (
              <div key={s.l}><dt>{s.l}</dt><dd>{s.n}</dd></div>
            ))}
          </dl>
          {progress.lessons.length > 0 && <p className="muted small">You've completed {progress.lessons.length} lesson{progress.lessons.length === 1 ? "" : "s"}. <a href="#/learn">Continue →</a></p>}
        </div>

        <div className="hero-stage rise delay">
          <div className="stage-glow" aria-hidden="true" />
          <PhotoView setup={cam.setup} />
          <div className="stage-dock">
            <Iris N={cam.setup.N} blades={0} size={58} />
            <div className="dock-main">
              <div className="dock-head">
                <span>Aperture <b>f/{fmtF(cam.setup.N)}</b></span>
                <span className="muted">Sharp zone <b>{fmtDist(o.total, "metric")}</b></span>
              </div>
              <LensScale label="Hero aperture" min={lo} max={hi} step={1} value={nearestApertureIndex(cam.setup.N)} valueText={`f/${fmtF(cam.setup.N)}`}
                ticks={APERTURES.slice(lo, hi + 1).map((v, k) => ({ at: lo + k, label: [1.4, 2, 2.8, 4, 5.6, 8, 11, 16].includes(v) ? fmtF(v) : undefined, major: [1.4, 2, 2.8, 4, 5.6, 8, 11, 16].includes(v) }))}
                onChange={(k) => cam.setN(APERTURES[k])} />
              <div className="dock-lenses" role="group" aria-label="Hero lens">
                {HERO_LENSES.map((f) => (
                  <button key={f} type="button" className="chip" aria-pressed={cam.setup.focal === f} onClick={() => cam.setFocal(f)}>{f} mm</button>
                ))}
                {!cam.auto && <button type="button" className="chip ghost" onClick={cam.play}>▶ Auto</button>}
              </div>
            </div>
          </div>
          <p className="caption">{cam.auto ? "Live render. Grab the aperture ring to take over." : "Live render, physically based: every pixel blurred by its true blur disc."}</p>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="eyebrow">Start where you are</span>
          <h2>Pick your level</h2>
          <p className="muted">Switch any time from the top bar. Every control, explanation and lesson adapts.</p>
        </div>
        <div className="level-cards">
          {LEVELS.map((l, k) => {
            const lessons = LESSONS.filter((x) => x.level === l.id);
            const done = lessons.filter((x) => progress.lessons.includes(x.id)).length;
            return (
              <button key={l.id} type="button" className={`level-card${level === l.id ? " active" : ""}`}
                onClick={() => { setLevel(l.id); go("/learn"); }}>
                <span className="level-bars" aria-hidden="true">{[0, 1, 2].map((b) => <i key={b} className={b <= k ? "on" : ""} />)}</span>
                <b>{l.name}</b>
                <span>{l.blurb}</span>
                <span className="muted small">{lessons.length} lessons · {ALL_CHALLENGES.filter((x) => x.level === l.id).length} practice tasks</span>
                <span className="mini-progress" aria-label={`${done} of ${lessons.length} done`}><span style={{ width: `${(done / Math.max(lessons.length, 1)) * 100}%` }} /></span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="eyebrow">Three steps</span>
          <h2>How it works</h2>
        </div>
        <ol className="steps">
          <li><b>Plan</b><span>Tell us your level, your gear and what you shoot. Get a week-by-week path.</span></li>
          <li><b>Learn</b><span>Short lessons and technique guides, each with a live task in the simulator.</span></li>
          <li><b>Practise</b><span>Shooting briefs and lens drills scored with stars, then try it all on your own photos.</span></li>
        </ol>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="eyebrow">What's inside</span>
          <h2>A whole camera school in one tab</h2>
        </div>
        <div className="bento">
          {FEATURES.map((f) => (
            <a className={`bento-tile${f.big ? " big" : ""}`} key={f.t} href={f.href}>
              <span className="tile-icon"><Icon name={f.i} size={f.big ? 26 : 22} /></span>
              <b>{f.t}</b>
              <p>{f.d}</p>
              <span className="tile-go" aria-hidden="true"><Icon name="arrow" size={16} /></span>
            </a>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <span className="eyebrow">Made for</span>
          <h2>Who it's for</h2>
        </div>
        <div className="grid-cards">
          {AUDIENCE.map((a) => (
            <div className="card feature-card" key={a.t}>
              <span className="tile-icon"><Icon name={a.i} /></span>
              <b>{a.t}</b>
              <p>{a.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section cta-band">
        <Iris N={2.8} blades={7} size={72} />
        <h2>Ready when you are</h2>
        <p>Four questions, and your plan is ready. Or jump straight into the first lesson; it takes three minutes.</p>
        <div className="row center">
          <a className="btn primary lg" href="#/plan">Build my plan</a>
          <a className="btn glass lg" href="#/learn/what-is-dof">Start the first lesson</a>
        </div>
      </section>
    </div>
  );
}
