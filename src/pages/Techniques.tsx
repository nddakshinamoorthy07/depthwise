import { useEffect, useState } from "react";
import { FUNDAMENTALS, TECHNIQUES, techniqueById } from "../content/techniques";
import { lessonById } from "../content/lessons";
import { challengeById } from "../content/challenges";
import { useApp } from "../state/app";
import { encodeSetup } from "../state/share";
import Lab from "../components/Lab";
import InfoTip from "../components/InfoTip";
import type { Setup } from "../engine/optics";

export function TechniquesIndex() {
  const { markGuide } = useApp();
  useEffect(() => markGuide("fundamentals"), [markGuide]);
  return (
    <div className="page">
      <header className="page-head">
        <h1>Camera techniques</h1>
        <p className="muted">
          The basics every photographer uses, then a guide for each kind of subject. People, products, pets and landscapes all need
          different settings, mostly because of how close you stand.
        </p>
      </header>

      <section className="section">
        <h2>Fundamentals</h2>
        <div className="fund-grid">
          {FUNDAMENTALS.map((f) => (
            <div key={f.id} className="card fund-card">
              <h3>{f.title} {f.term && <InfoTip id={f.term} />}</h3>
              <ul>{f.points.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <h2>By subject</h2>
        <div className="grid-cards">
          {TECHNIQUES.map((t) => (
            <a key={t.id} href={`#/techniques/${t.id}`} className="card tech-card">
              <span className="badge">{t.subject === "object" ? "Close-up" : "People & scenes"}</span>
              <b>{t.title}</b>
              <p>{t.tagline}</p>
              <span className="small muted">{t.recipe.find((r) => r.label === "Aperture")?.value}</span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}

export function TechniquePage({ id }: { id: string }) {
  const t = techniqueById(id);
  const { level, markGuide } = useApp();
  const [setup, setSetup] = useState<Setup | null>(t?.preset ?? null);
  useEffect(() => {
    setSetup(t?.preset ?? null);
    if (t) markGuide(t.id);
  }, [id]);
  if (!t || !setup) return <div className="page"><h1>Guide not found</h1><a href="#/techniques">All techniques</a></div>;
  const idx = TECHNIQUES.indexOf(t);
  const next = TECHNIQUES[idx + 1];

  return (
    <div className="page">
      <nav className="crumbs"><a href="#/techniques">Techniques</a> / <span className="badge">{t.title}</span></nav>
      <header className="page-head">
        <h1>{t.title}</h1>
        <p className="lead">{t.tagline}</p>
      </header>

      <div className="two-col">
        <div className="panel">
          <div className="panel-head"><h3>Why it's different</h3></div>
          <p>{t.why}</p>
          <div className="panel-head"><h3>How to do it ({level})</h3></div>
          <ol className="tc-steps">{t.steps[level].map((s) => <li key={s}>{s}</li>)}</ol>
          <div className="panel-head"><h3>Common mistakes</h3></div>
          <ul className="tc-steps mistakes">{t.mistakes.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
        <div className="panel">
          <div className="panel-head"><h3>Starting settings</h3></div>
          <dl className="recipe">
            {t.recipe.map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}
          </dl>
          <div className="panel-head" style={{ marginTop: 14 }}><h3>Lenses that suit it</h3></div>
          <p className="small">{t.lenses.join(" · ")}</p>
          <div className="panel-head" style={{ marginTop: 14 }}><h3>Practise it</h3></div>
          <div className="link-list">
            {t.lessons.map((l) => lessonById(l) && <a key={l} className="chip" href={`#/learn/${l}`}>Lesson: {lessonById(l)!.title}</a>)}
            {t.challenges.map((c) => challengeById(c) && <a key={c} className="chip" href={`#/practice/${c}`}>Practice: {challengeById(c)!.title}</a>)}
            <a className="chip" href={`#/lab?s=${encodeSetup(setup)}`}>Open in the Lab</a>
            <a className="chip" href="#/photo">Try it on your photo</a>
          </div>
        </div>
      </div>

      <section className="section">
        <h2>Try the starting settings</h2>
        <Lab setup={setup} onChange={setSetup} />
      </section>

      <nav className="pager">
        <a href="#/techniques">← All techniques</a>
        {next ? <a href={`#/techniques/${next.id}`}>{next.title} →</a> : <a href="#/plan">Your plan →</a>}
      </nav>
    </div>
  );
}
