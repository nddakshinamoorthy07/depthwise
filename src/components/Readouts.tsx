import { LIGHTS, computeOptics, fmtDist, fmtF, fmtShutter, productSharp, subjectOf, type Setup } from "../engine/optics";
import { useApp } from "../state/app";
import InfoTip from "./InfoTip";

/** Plain-language summary of the current shot, for beginners. It must agree with the blur meter. */
export function describe(o: ReturnType<typeof computeOptics>, units: "metric" | "imperial", s?: Setup): string {
  const d = (m: number) => fmtDist(m, units);
  if (!isFinite(o.far)) return `Everything from ${d(o.near)} to the horizon looks sharp. Great for landscapes.`;
  const subj = s ? subjectOf(s) : null;
  const tone = o.bgLevel.tone;
  const bg =
    tone >= 3 ? "and the background melts into blur."
      : tone === 2 ? "with a softly blurred background."
        : tone === 1 ? "but the background is only slightly soft: get closer, open up or move it further back for more separation."
          : "and the background is sharp too.";
  if (subj && (s?.subject ?? "person") === "object") {
    if (productSharp(o, s!)) return `The whole product, front to sides, fits in the ${d(o.total)} sharp zone, ${bg}`;
    if (!o.inFocus(s!.distance)) return `Focus is off the product's front, so the part facing the camera is soft. Bring focus back to the product.`;
    return `Only ${d(o.total)} is sharp: the front of the product is crisp but its sides, ${d(subj.depth)} further back, go soft. Stop down or step back${o.stackFrames <= 40 ? `, or focus-stack about ${o.stackFrames} frames` : ""}.`;
  }
  if (o.total < 0.1) return `Only a ${d(o.total)} slice is sharp: focus exactly on the nearest eye, ${bg}`;
  if (o.total < 1) return `A ${d(o.total)} slice is sharp: plenty for one person, ${bg}`;
  if (o.total < 5) return `About ${d(o.total)} is sharp: enough for a person or a small group, ${bg}`;
  return `A deep ${d(o.total)} zone is sharp: good for groups, street and travel, ${bg}`;
}

/** What photographers call a framing of a person, from how many times the frame height the body would fill. */
export function shotName(fill: number): string {
  if (fill >= 5) return "face close-up";
  if (fill >= 3) return "head and shoulders";
  if (fill >= 1.7) return "waist up";
  if (fill >= 1.15) return "knees up";
  if (fill >= 0.75) return "full length";
  return "person in the scene";
}

/** Shutter and ISO this light needs at the chosen aperture, so stopping down has a visible cost. */
export function ExposureLine({ setup }: { setup: Setup }) {
  const o = computeOptics(setup);
  const e = o.exposure;
  const status = e.tooDark
    ? { cls: "warn", text: `Too dark to freeze ${(setup.subject ?? "person") === "person" ? "a person" : "hand shake"}: use a tripod, flash or more light, or open the aperture.` }
    : e.tooBright
      ? { cls: "warn", text: "Brighter than the fastest shutter: use an ND filter or stop down." }
      : e.noisy
        ? { cls: "info", text: "High ISO for this sensor: expect visible noise. A wider aperture or more light helps." }
        : null;
  return (
    <div className="exposure">
      <div className="exposure-head">
        <span>Exposure <InfoTip id="exposure" /></span>
        <b>{fmtShutter(e.shutter)} · ISO {e.iso}</b>
      </div>
      <span className="small muted">
        {LIGHTS[e.light].name}, f/{fmtF(setup.N)}
        {!o.eff.simulated && o.workingN > setup.N * 1.1 && ` (acts like f/${fmtF(Math.round(o.workingN * 10) / 10)} this close)`}
      </span>
      {status && <p className={`note ${status.cls}`}>{status.text}</p>}
    </div>
  );
}

export function BlurMeter({ setup }: { setup: Setup }) {
  const o = computeOptics(setup);
  return (
    <div className="meter" aria-label={`Background blur: ${o.bgLevel.label}`}>
      <div className="meter-head">
        <span>Background blur <InfoTip id="bokeh" /></span>
        <b>{o.bgLevel.label}</b>
      </div>
      <div className="meter-bar">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={i <= o.bgLevel.tone ? "on" : ""} />
        ))}
      </div>
    </div>
  );
}

export default function Readouts({ setup }: { setup: Setup }) {
  const { level, units } = useApp();
  const o = computeOptics(setup);
  const d = (m: number) => fmtDist(m, units);
  const fine = isFinite(o.total) && o.total < 0.05; // limits only millimetres apart: show them precisely

  const cards: { label: string; value: string; tip?: string }[] = [
    { label: "Near sharp", value: fmtDist(o.near, units, fine) },
    { label: "Far sharp", value: fmtDist(o.far, units, fine) },
    { label: "Total depth", value: isFinite(o.far) ? d(o.total) : "∞", tip: "dof" },
  ];
  if (level !== "beginner") cards.push({ label: "Hyperfocal", value: d(o.hyperfocal), tip: "hyperfocal" });

  return (
    <div className="readouts">
      {level === "beginner" && <p className="readout-sentence">{describe(o, units, setup)}</p>}
      <div className="stats">
        {cards.map((c) => (
          <div className="stat" key={c.label}>
            <span className="stat-label">{c.label}{c.tip && <InfoTip id={c.tip} />}</span>
            <b>{c.value}</b>
          </div>
        ))}
      </div>
      <BlurMeter setup={setup} />
      <ExposureLine setup={setup} />

      {level !== "beginner" && (
        <dl className="facts">
          {Math.abs(o.crop - 1) > 0.05 && (
            <>
              <dt>Full-frame look <InfoTip id="equivalence" /></dt>
              <dd>{Math.round(o.eqFocal)} mm f/{fmtF(o.eqN)}</dd>
            </>
          )}
          <dt>Angle of view</dt>
          <dd>{o.hfovDeg.toFixed(0)}° × {o.vfovDeg.toFixed(0)}°</dd>
          <dt>Framing</dt>
          <dd>
            {(setup.subject ?? "person") === "person"
              ? shotName(o.subjectFrameFill)
              : o.subjectFrameFill >= 1 ? "product larger than the frame" : `product fills ${Math.round(o.subjectFrameFill * 100)}% of the height`}
          </dd>
          {(setup.subject ?? "person") === "object" && o.stackFrames > 1 && (
            <>
              <dt>Frames to stack</dt>
              <dd>{o.stackFrames} for the whole {fmtDist(subjectOf(setup).depth, units)} product</dd>
            </>
          )}
          {level === "advanced" && (
            <>
              <dt>Circle of confusion <InfoTip id="coc" /></dt>
              <dd>{(o.coc * 1000).toFixed(1)} µm</dd>
              <dt>Light blur disc</dt>
              <dd>{(o.bgBlurMm * 1000).toFixed(0)} µm ({o.bgBlurRatio.toFixed(1)}× CoC, {(o.bgBlurFrame * 100).toFixed(1)}% of frame)</dd>
              <dt>Magnification</dt>
              <dd>{o.magnification >= 0.95 ? `${o.magnification.toFixed(1)}× (life size)` : `1:${(1 / o.magnification).toFixed(o.magnification > 0.2 ? 1 : 0)}`}</dd>
              {o.workingN > setup.N * 1.1 && !o.eff.simulated && (
                <>
                  <dt>Effective aperture</dt>
                  <dd>f/{fmtF(Math.round(o.workingN * 10) / 10)} (N × (1 + m))</dd>
                </>
              )}
              <dt>Diffraction <InfoTip id="diffraction" /></dt>
              <dd>softens detail past f/{fmtF(Math.round(o.diffractionSoft))}, all soft past f/{fmtF(Math.round(o.diffraction))}</dd>
            </>
          )}
        </dl>
      )}

      <div className="notes">
        {o.eff.simulated && <p className="note info">Portrait mode is faking a full-frame look at f/{fmtF(o.eff.N)}. The phone's real optics would be nearly all sharp.</p>}
        {o.diffractionRisk ? (
          <p className="note warn">Diffraction: at an effective f/{fmtF(Math.round(o.workingN))} the whole image is soft on this sensor (limit about f/{fmtF(Math.round(o.diffraction))}).</p>
        ) : o.diffractionSoftening && level !== "beginner" ? (
          <p className="note info">Fine detail starts to soften from diffraction past about f/{fmtF(Math.round(o.diffractionSoft))} on this sensor. Fine for most uses; noticeable at 100% on high-resolution cameras.</p>
        ) : null}
        {o.closeFocus > 0 && setup.distance <= o.closeFocus + 0.005 && <p className="note info">This lens can't focus closer than {d(o.closeFocus)}.</p>}
        {setup.focusOffset !== 0 && !o.inFocus(setup.distance) && <p className="note warn">Your subject is outside the sharp zone: focus missed.</p>}
      </div>
    </div>
  );
}
