import { useMemo, useState } from "react";
import { GEAR_OPTIONS, WEEKLY_OPTIONS, buildPlan, schedule, type Gear, type PlanAnswers, type PlanItem } from "../content/plan";
import { TECHNIQUES } from "../content/techniques";
import { LEVELS, load, save, useApp, type Level } from "../state/app";

const LEVEL_Q: Record<Level, string> = {
  beginner: "I mostly use auto mode",
  intermediate: "I know what aperture does",
  advanced: "I shoot manual and want the theory",
};

const TYPE_LABEL: Record<PlanItem["type"], string> = { lesson: "Lesson", guide: "Guide", practice: "Practice", drill: "Lens drill", photo: "Your photo" };

export default function PlanPage() {
  const { progress, setLevel, level } = useApp();
  const [answers, setAnswers] = useState<PlanAnswers | null>(() => load<PlanAnswers | null>("dw-plan", null));
  const [draft, setDraft] = useState<PlanAnswers>(() => answers ?? { level, shoots: ["portrait"], gear: "kit", weekly: 45 });
  const [editing, setEditing] = useState(!answers);

  const modules = useMemo(() => (answers ? buildPlan(answers) : []), [answers]);
  const weeks = useMemo(() => (answers ? schedule(modules, answers.weekly) : new Map<string, number>()), [modules, answers]);

  const isDone = (i: PlanItem) =>
    i.type === "lesson" ? progress.lessons.includes(i.id)
      : i.type === "practice" || i.type === "drill" ? (progress.challenges[i.id] ?? 0) > 0
        : progress.guides.includes(i.id);

  const create = () => {
    save("dw-plan", draft);
    setAnswers(draft);
    setLevel(draft.level);
    setEditing(false);
    window.scrollTo(0, 0);
  };

  if (editing || !answers) {
    const toggle = (id: string) =>
      setDraft((d) => ({ ...d, shoots: d.shoots.includes(id) ? d.shoots.filter((x) => x !== id) : [...d.shoots, id] }));
    return (
      <div className="page">
        <header className="page-head">
          <h1>Build your learning plan</h1>
          <p className="muted">Four quick questions. You'll get an ordered plan from the basics to advanced, with lessons, technique guides, practice briefs and lens drills matched to what you shoot and the gear you own.</p>
        </header>
        <div className="quiz">
          <fieldset>
            <legend>1. How comfortable are you with your camera?</legend>
            <div className="option-grid">
              {LEVELS.map((l) => (
                <button key={l.id} type="button" className="option" aria-pressed={draft.level === l.id} onClick={() => setDraft({ ...draft, level: l.id })}>
                  <b>{LEVEL_Q[l.id]}</b>
                  <span>{l.name}: {l.blurb}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>2. What do you want to photograph? <span className="muted small">(pick any)</span></legend>
            <div className="option-grid">
              {TECHNIQUES.map((t) => (
                <button key={t.id} type="button" className="option" aria-pressed={draft.shoots.includes(t.id)} onClick={() => toggle(t.id)}>
                  <b>{t.title}</b>
                  <span>{t.tagline}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>3. What do you shoot with?</legend>
            <div className="option-grid">
              {GEAR_OPTIONS.map((g) => (
                <button key={g.id} type="button" className="option" aria-pressed={draft.gear === g.id} onClick={() => setDraft({ ...draft, gear: g.id as Gear })}>
                  <b>{g.name}</b>
                  <span>{g.blurb}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>4. How much time do you have?</legend>
            <div className="option-grid">
              {WEEKLY_OPTIONS.map((w) => (
                <button key={w.minutes} type="button" className="option" aria-pressed={draft.weekly === w.minutes} onClick={() => setDraft({ ...draft, weekly: w.minutes })}>
                  <b>{w.name}</b>
                  <span>{w.blurb}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <div className="row">
            <button type="button" className="btn primary" onClick={create} disabled={draft.shoots.length === 0}>{answers ? "Update my plan" : "Create my plan"}</button>
            {answers && <button type="button" className="btn" onClick={() => setEditing(false)}>Cancel</button>}
          </div>
        </div>
      </div>
    );
  }

  const required = modules.filter((m) => !m.optional).flatMap((m) => m.items.map((i) => ({ m, i })));
  const all = modules.flatMap((m) => m.items);
  const doneCount = required.filter(({ i }) => isDone(i)).length;
  const topics = all.filter((i) => i.type === "lesson" || i.type === "guide").length;
  const practices = all.filter((i) => i.type === "practice" || i.type === "drill").length;
  const totalWeeks = Math.max(0, ...weeks.values());
  const next = required.find(({ i }) => !isDone(i));
  const hours = required.reduce((a, { i }) => a + i.minutes, 0) / 60;

  return (
    <div className="page">
      <header className="page-head row-between">
        <div>
          <h1>Your learning plan</h1>
          <p className="muted">
            {LEVELS.find((l) => l.id === answers.level)?.name} · {answers.shoots.map((s) => TECHNIQUES.find((t) => t.id === s)?.title).join(", ")} ·{" "}
            {GEAR_OPTIONS.find((g) => g.id === answers.gear)?.name.toLowerCase()}
          </p>
        </div>
        <button type="button" className="btn" onClick={() => { setDraft(answers); setEditing(true); }}>Change answers</button>
      </header>

      <div className="plan-summary">
        <div className="stat"><span className="stat-label">Topics</span><b>{topics}</b></div>
        <div className="stat"><span className="stat-label">Practice & drills</span><b>{practices}</b></div>
        <div className="stat"><span className="stat-label">Core time</span><b>{hours.toFixed(1)} h</b></div>
        <div className="stat"><span className="stat-label">At your pace</span><b>{totalWeeks} weeks</b></div>
        <div className="stat"><span className="stat-label">Done</span><b>{doneCount} / {required.length}</b></div>
      </div>
      <div className="progress" style={{ maxWidth: "none" }}><span style={{ width: `${(doneCount / Math.max(required.length, 1)) * 100}%` }} /></div>

      {next ? (
        <div className="panel next-up" style={{ marginTop: 18 }}>
          <div>
            <span className="item-type">Next up · {TYPE_LABEL[next.i.type]}</span>
            <h3 style={{ margin: "4px 0 0" }}>{next.i.title}</h3>
          </div>
          <a className="btn primary" href={next.i.href}>Start ({next.i.minutes} min)</a>
        </div>
      ) : (
        <div className="panel next-up" style={{ marginTop: 18 }}><b>You've finished the core plan. Try the optional modules or the free Lab.</b><a className="btn primary" href="#/lab">Open the Lab</a></div>
      )}

      <section className="section">
        {modules.map((m) => {
          const done = m.items.filter(isDone).length;
          return (
            <div key={m.id} className="panel module">
              <div className="module-head">
                <h3>{m.title} {m.optional && <span className="badge">optional</span>}</h3>
                <span className="small muted">{done} / {m.items.length} done</span>
              </div>
              <p className="small muted" style={{ margin: "4px 0 0" }}>{m.blurb}</p>
              <ul className="module-items">
                {m.items.map((i) => {
                  const d = isDone(i);
                  const wk = weeks.get(`${m.id}:${i.id}`);
                  const stars = progress.challenges[i.id] ?? 0;
                  return (
                    <li key={i.type + i.id}>
                      <a href={i.href} className={d ? "done" : ""}>
                        <span className="item-check" aria-label={d ? "done" : "not done"}>{d ? "✓" : ""}</span>
                        <span className="item-type">{TYPE_LABEL[i.type]}</span>
                        <span>{i.title} {stars > 0 && <span className="small" style={{ color: "var(--accent)" }}>{"★".repeat(stars)}</span>}</span>
                        <span className="week-tag">{wk ? `Week ${wk}` : `${i.minutes} min`}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </section>
      <p className="small muted">Your plan and progress are saved in this browser only.</p>
    </div>
  );
}
