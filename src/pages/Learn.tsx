import { useEffect, useState } from "react";
import { LESSONS, lessonById } from "../content/lessons";
import { LEVELS, go, useApp } from "../state/app";
import Lab from "../components/Lab";
import { computeOptics, type Setup } from "../engine/optics";

export function LearnIndex() {
  const { level, progress } = useApp();
  const order = [...LEVELS].sort((a, b) => (a.id === level ? -1 : b.id === level ? 1 : 0));
  const done = progress.lessons.length;

  return (
    <div className="page">
      <header className="page-head">
        <h1>Learning path</h1>
        <p className="muted">Each lesson is a few minutes: read a little, then solve a task in the live simulator.</p>
        <div className="progress" aria-label={`${done} of ${LESSONS.length} lessons complete`}>
          <span style={{ width: `${(done / LESSONS.length) * 100}%` }} />
        </div>
        <p className="small muted">{done} of {LESSONS.length} complete</p>
      </header>
      {order.map((lv) => (
        <section key={lv.id} className="section">
          <h2>{lv.name} {lv.id === level && <span className="badge">Your level</span>}</h2>
          <div className="lesson-list">
            {LESSONS.filter((l) => l.level === lv.id).map((l, i) => {
              const isDone = progress.lessons.includes(l.id);
              return (
                <a key={l.id} href={`#/learn/${l.id}`} className={`lesson-item${isDone ? " done" : ""}`}>
                  <span className="lesson-num">{isDone ? "✓" : i + 1}</span>
                  <span>
                    <b>{l.title}</b>
                    <span className="muted small">{l.summary} · {l.minutes} min</span>
                  </span>
                </a>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

export function LessonPage({ id }: { id: string }) {
  const lesson = lessonById(id);
  const { progress, completeLesson } = useApp();
  const [setup, setSetup] = useState<Setup | null>(lesson?.setup ?? null);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    setSetup(lesson?.setup ?? null);
    setHint(false);
  }, [id]);

  if (!lesson || !setup) return <div className="page"><h1>Lesson not found</h1><a href="#/learn">Back to the learning path</a></div>;

  const o = computeOptics(setup);
  const passed = lesson.task.check(o, setup);
  const isDone = progress.lessons.includes(lesson.id);
  const idx = LESSONS.indexOf(lesson);
  const next = LESSONS[idx + 1];
  const prev = LESSONS[idx - 1];

  const task = (
    <div className={`task${passed ? " passed" : ""}`}>
      <span className="task-label">{passed ? "✓ Task complete" : "Your task"}</span>
      <p>{lesson.task.prompt}</p>
      {!passed && (hint ? <p className="muted small">Hint: {lesson.task.hint}</p> : <button type="button" className="link" onClick={() => setHint(true)}>Show a hint</button>)}
      {passed && <p className="takeaway"><b>Key idea:</b> {lesson.takeaway}</p>}
      <div className="row">
        <button type="button" className="btn" onClick={() => setSetup(lesson.setup)}>Reset</button>
        {passed && (
          <button type="button" className="btn primary" onClick={() => { completeLesson(lesson.id); go(next ? `/learn/${next.id}` : "/practice"); }}>
            {next ? "Complete & next lesson" : "Complete & go practise"}
          </button>
        )}
      </div>
      {isDone && !passed && <p className="small muted">You've completed this before.</p>}
    </div>
  );

  return (
    <div className="page lesson">
      <nav className="crumbs"><a href="#/learn">Learn</a> / <span className="badge">{lesson.level}</span></nav>
      <header className="page-head">
        <h1>{lesson.title}</h1>
        <p className="muted">{lesson.summary} · {lesson.minutes} min</p>
      </header>
      <div className="lesson-body">
        {lesson.body.map((b, i) =>
          b.kind === "formula" ? <pre key={i} className="formula">{b.text}</pre> : <p key={i} className={b.kind === "tip" ? "tip-block" : ""}>{b.text}</p>
        )}
      </div>
      <p className={`task-inline${passed ? " passed" : ""}`}>
        <b>{passed ? "✓ Done:" : "Your task:"}</b> {lesson.task.prompt}
      </p>
      <Lab key={lesson.id} setup={setup} onChange={setSetup} only={lesson.controls} aside={task} sceneReason={lesson.scene} />
      <nav className="pager">
        {prev ? <a href={`#/learn/${prev.id}`}>← {prev.title}</a> : <span />}
        {next ? <a href={`#/learn/${next.id}`}>{next.title} →</a> : <a href="#/practice">Practice →</a>}
      </nav>
    </div>
  );
}
