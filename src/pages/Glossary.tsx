import { useEffect } from "react";
import { GLOSSARY } from "../content/glossary";
import { LEVELS, useApp } from "../state/app";

export default function Glossary({ query }: { query: URLSearchParams }) {
  const { level } = useApp();
  const focus = query.get("t");
  useEffect(() => {
    if (focus) document.getElementById(`term-${focus}`)?.scrollIntoView({ block: "start" });
  }, [focus]);

  return (
    <div className="page">
      <header className="page-head">
        <h1>Glossary</h1>
        <p className="muted">Every term at three depths. Your level ({level}) is highlighted.</p>
      </header>
      <div className="glossary">
        {GLOSSARY.map((t) => (
          <article key={t.id} id={`term-${t.id}`} className={`term${focus === t.id ? " focus" : ""}`}>
            <h2>{t.term}</h2>
            <div className="term-levels">
              {LEVELS.map((l) => (
                <div key={l.id} className={l.id === level ? "mine" : ""}>
                  <span className="badge">{l.name}</span>
                  <p>{t.text[l.id]}</p>
                </div>
              ))}
            </div>
            {t.formula && <pre className="formula">{t.formula}</pre>}
          </article>
        ))}
      </div>
    </div>
  );
}
