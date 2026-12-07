import { useEffect, useState } from "react";
import { ALL_CHALLENGES, CHALLENGES, LENS_DRILLS, challengeById, starsFor, type Challenge } from "../content/challenges";
import { LEVELS, useApp, type Level } from "../state/app";
import Lab from "../components/Lab";
import { computeOptics, type Setup } from "../engine/optics";

const Stars = ({ n, of = 3 }: { n: number; of?: number }) => (
  <span className="stars" aria-label={`${n} of ${of} stars`}>
    {Array.from({ length: of }, (_, i) => (
      <span key={i} className={i < n ? "on" : ""}>★</span>
    ))}
  </span>
);

export function PracticeIndex() {
  const { progress, level } = useApp();
  const [filter, setFilter] = useState<Level | "all">(level);
  const total = Object.values(progress.challenges).reduce((a, b) => a + b, 0);
  const max = ALL_CHALLENGES.length * 3;
  const pick = (list: Challenge[]) => list.filter((c) => filter === "all" || c.level === filter);
  const card = (c: Challenge) => (
    <a key={c.id} href={`#/practice/${c.id}`} className="card challenge-card">
      <span className="badge">{c.level}</span>
      <b>{c.title}</b>
      {c.lens && <span className="lens-tag">{c.lens}</span>}
      <p>{c.brief}</p>
      <Stars n={progress.challenges[c.id] ?? 0} />
    </a>
  );

  return (
    <div className="page">
      <header className="page-head">
        <h1>Practice</h1>
        <p className="muted">Real shooting briefs and lens drills. Meet every goal for ★, then chase the bonus goals for ★★★.</p>
        <p><Stars n={Math.round((total / max) * 5)} of={5} /> <span className="small muted">{total} / {max} stars</span></p>
      </header>
      <div className="seg" role="group" aria-label="Filter by level">
        {[{ id: "all", name: "All" } as const, ...LEVELS].map((l) => (
          <button key={l.id} type="button" aria-pressed={filter === l.id} onClick={() => setFilter(l.id)}>{l.name}</button>
        ))}
      </div>
      <section className="section" style={{ marginTop: 8 }}>
        <h2>Shooting briefs</h2>
        <div className="grid-cards">{pick(CHALLENGES).map(card)}</div>
        {pick(CHALLENGES).length === 0 && <p className="muted">No briefs at this level. Try “All”.</p>}
      </section>
      <section className="section">
        <h2>Lens drills</h2>
        <p className="muted small">Each drill locks you to one real lens on a full-frame body, so you learn what that type of lens is for.</p>
        <div className="grid-cards">{pick(LENS_DRILLS).map(card)}</div>
        {pick(LENS_DRILLS).length === 0 && <p className="muted">No drills at this level. Try “All”.</p>}
      </section>
    </div>
  );
}

export function ChallengePage({ id }: { id: string }) {
  const c = challengeById(id);
  const { progress, recordChallenge } = useApp();
  const [setup, setSetup] = useState<Setup | null>(c?.setup ?? null);
  const [hints, setHints] = useState(0);
  useEffect(() => {
    setSetup(c?.setup ?? null);
    setHints(0);
  }, [id]);

  const o = setup ? computeOptics(setup) : null;
  const stars = c && setup && o ? starsFor(c, o, setup) : 0;
  useEffect(() => {
    if (c && stars > 0) recordChallenge(c.id, stars);
  }, [stars, c, recordChallenge]);

  if (!c || !setup || !o) return <div className="page"><h1>Challenge not found</h1><a href="#/practice">Back to practice</a></div>;
  const best = progress.challenges[c.id] ?? 0;
  const idx = ALL_CHALLENGES.indexOf(c);
  const next = ALL_CHALLENGES[idx + 1];

  const goals = (
    <div className="goals">
      <div className="goals-head">
        <b>Goals</b>
        <Stars n={stars} />
      </div>
      <ul>
        {c.goals.map((g) => {
          const ok = g.check(o, setup);
          return <li key={g.label} className={ok ? "ok" : ""}>{ok ? "✓" : "○"} {g.label}</li>;
        })}
        {c.bonus.map((g, i) => {
          const ok = g.check(o, setup);
          return <li key={g.label} className={`bonus${ok ? " ok" : ""}`}>{ok ? "★" : "☆"} <span className="muted small">{"★".repeat(i + 2)}</span> {g.label}</li>;
        })}
      </ul>
      {stars === 3 ? (
        <p className="task-label">Perfect! Three stars.</p>
      ) : hints < c.hints.length ? (
        <button type="button" className="link" onClick={() => setHints((h) => h + 1)}>{hints === 0 ? "Need a hint?" : "Another hint"}</button>
      ) : null}
      {c.hints.slice(0, hints).map((h) => <p key={h} className="small muted">Hint: {h}</p>)}
      <div className="row">
        <button type="button" className="btn" onClick={() => setSetup(c.setup)}>Reset</button>
        {next && <a className="btn primary" href={`#/practice/${next.id}`}>Next challenge</a>}
      </div>
      {best > 0 && <p className="small muted">Best: {"★".repeat(best)}</p>}
    </div>
  );

  return (
    <div className="page">
      <nav className="crumbs"><a href="#/practice">Practice</a> / <span className="badge">{c.level}</span></nav>
      <header className="page-head">
        <h1>{c.title}</h1>
        <p className="lead">{c.brief}</p>
        {c.lens && <p className="small muted">Lens drill: {c.lens} on a Sony A7 IV</p>}
        <p className="task-inline">
          <b>Goals:</b> {c.goals.map((g) => g.label).join(" · ")} <span className="stars-inline"><Stars n={stars} /></span>
        </p>
      </header>
      <Lab key={c.id} setup={setup} onChange={setSetup} only={c.controls} aside={goals} sceneReason={c.scene} />
    </div>
  );
}
