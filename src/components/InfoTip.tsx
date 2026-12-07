import { useEffect, useId, useRef, useState } from "react";
import { termById } from "../content/glossary";
import { useApp } from "../state/app";

/** "?" button that explains a term at the user's current level. */
export default function InfoTip({ id }: { id: string }) {
  const t = termById(id);
  const { level } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const popId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  if (!t) return null;
  return (
    <span className="tip" ref={ref}>
      <button type="button" className="tip-btn" aria-expanded={open} aria-controls={popId} aria-label={`What is ${t.term}?`} onClick={() => setOpen((v) => !v)}>
        ?
      </button>
      {open && (
        <span className="tip-pop" id={popId} role="dialog" aria-label={t.term}>
          <b>{t.term}</b>
          <span>{t.text[level]}</span>
          {t.formula && level !== "beginner" && <code>{t.formula}</code>}
          <a href={`#/glossary?t=${t.id}`} onClick={() => setOpen(false)}>
            All levels →
          </a>
        </span>
      )}
    </span>
  );
}
