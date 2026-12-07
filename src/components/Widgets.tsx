// Camera-style widgets: an aperture iris, lens-barrel scales with engraved marks, and a viewfinder overlay.
import type { ReactNode } from "react";

/**
 * The lens's aperture seen from the front. The opening's diameter is proportional to 1/N, exactly like a real
 * lens (f/2.8 is half as wide as f/1.4), and the blades follow the blade count (0 = perfectly round).
 */
export function Iris({ N, blades = 0, size = 44, title }: { N: number; blades?: number; size?: number; title?: string }) {
  const n = blades >= 3 ? blades : 9;
  const r = Math.max(0.09, Math.min(0.9, (0.9 * 1.4) / N));
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });
  const opening = blades >= 3 ? `M${pts.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join("L")}Z` : null;
  return (
    <svg className="iris" viewBox="-1.1 -1.1 2.2 2.2" width={size} height={size} role="img" aria-label={title ?? `Aperture f/${N}`}>
      <defs>
        <radialGradient id="iris-glass" cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#9fd0ff" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="#3b6aa8" stopOpacity="0.8" />
          <stop offset="1" stopColor="#0b1220" />
        </radialGradient>
      </defs>
      <circle r="1.05" className="iris-barrel" />
      <circle r="0.96" className="iris-blades" />
      {/* blade edges: lines from each corner of the opening, curling outwards */}
      {pts.map(([x, y], i) => {
        const a = Math.atan2(y, x) + 1.1;
        return <line key={i} x1={x} y1={y} x2={Math.cos(a) * 0.95} y2={Math.sin(a) * 0.95} className="iris-edge" />;
      })}
      {opening ? <path d={opening} fill="url(#iris-glass)" /> : <circle r={r} fill="url(#iris-glass)" />}
      <circle r={r * 0.32} cx={-r * 0.3} cy={-r * 0.35} className="iris-glint" />
    </svg>
  );
}

export type Tick = { at: number; label?: string; major?: boolean };

type ScaleProps = {
  /** slider position, in the same units as min/max */
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  label: string;
  /** engraved marks, positioned in slider units */
  ticks?: Tick[];
  /** highlighted range in slider units, e.g. the depth-of-field zone on a focus scale */
  band?: { from: number; to: number; className?: string; label?: string };
  valueText?: string;
  disabled?: boolean;
};

/**
 * A lens-barrel slider: knurled track, engraved distance or f-stop marks and a glowing index. A native range
 * input sits on top, so keyboard, touch and screen readers work exactly as with a normal slider.
 */
export function LensScale({ value, min, max, step, onChange, label, ticks = [], band, valueText, disabled }: ScaleProps) {
  const pct = (v: number) => `${(((Math.min(Math.max(v, min), max) - min) / (max - min || 1)) * 100).toFixed(2)}%`;
  return (
    <div className={`lens-scale${disabled ? " disabled" : ""}`} style={{ ["--pos" as string]: pct(value) }}>
      <div className="ls-barrel" aria-hidden="true">
        {band && band.to > band.from && (
          <span className={`ls-band ${band.className ?? ""}`} style={{ left: pct(band.from), width: `calc(${pct(band.to)} - ${pct(band.from)})` }}>
            {band.label && <i>{band.label}</i>}
          </span>
        )}
        <span className="ls-fill" />
        {ticks.map((t, i) => (
          <span key={i} className={`ls-tick${t.major ? " major" : ""}`} style={{ left: pct(t.at) }} />
        ))}
      </div>
      <div className="ls-labels" aria-hidden="true">
        {ticks.filter((t) => t.label).map((t, i) => (
          <span key={i} style={{ left: pct(t.at) }}>{t.label}</span>
        ))}
      </div>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} aria-valuetext={valueText}
        disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

/** Viewfinder overlay: corner brackets, an AF point that turns green on focus, and an exposure strip. */
export function Viewfinder({ inFocus, af, strip, children }: { inFocus: boolean; af?: { x: number; y: number }; strip?: ReactNode; children?: ReactNode }) {
  return (
    <div className="viewfinder" aria-hidden="true">
      <span className="vf-corner tl" /><span className="vf-corner tr" /><span className="vf-corner bl" /><span className="vf-corner br" />
      <span className={`vf-af${inFocus ? " locked" : ""}`} style={af ? { left: `${af.x * 100}%`, top: `${af.y * 100}%` } : undefined} />
      {children}
      {strip && <div className="vf-strip">{strip}</div>}
    </div>
  );
}
