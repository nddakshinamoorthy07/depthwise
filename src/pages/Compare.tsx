import { useMemo, useState } from "react";
import LiveView, { SourceSwitch } from "../components/LiveView";
import { usePhoto } from "../state/photo";
import Controls from "../components/Controls";
import { BlurMeter } from "../components/Readouts";
import { DEFAULT_SETUP, computeOptics, fmtDist, fmtF, fmtShutter, matchFraming, type Setup } from "../engine/optics";
import { gearLabel, selectCamera, selectPhone } from "../engine/gear";
import { decodeSetup } from "../state/share";
import { useApp } from "../state/app";

const PAIRS: { name: string; a: () => Setup; b: () => Setup }[] = [
  {
    name: "Phone vs full frame",
    a: () => selectPhone({ ...DEFAULT_SETUP, distance: 1.6, bgDistance: 4 }, "iphone-16-pro"),
    b: () => ({ ...DEFAULT_SETUP, focal: 24, N: 1.8, distance: 1.6, bgDistance: 4 }),
  },
  {
    name: "Optical vs Portrait mode",
    a: () => selectPhone({ ...DEFAULT_SETUP, distance: 1.6, bgDistance: 4 }, "iphone-16-pro"),
    b: () => ({ ...selectPhone({ ...DEFAULT_SETUP, distance: 1.6, bgDistance: 4 }, "iphone-16-pro"), portraitMode: true, virtualN: 1.8 }),
  },
  {
    name: "35 mm vs 85 mm, same framing",
    a: () => ({ ...DEFAULT_SETUP, focal: 35, N: 1.8, distance: 1.2, bgDistance: 5 }),
    b: () => ({ ...DEFAULT_SETUP, focal: 85, N: 1.8, distance: 2.9, bgDistance: 5 }),
  },
  {
    name: "APS-C vs full frame",
    a: () => selectCamera({ ...DEFAULT_SETUP, focal: 33, distance: 2.5, bgDistance: 4 }, "fuji-xt5", "x:XF 33mm F1.4 R LM WR"),
    b: () => selectCamera({ ...DEFAULT_SETUP, focal: 50, distance: 2.5, bgDistance: 4 }, "sony-a7iv", "fe:FE 50mm F1.8"),
  },
  {
    name: "Kit zoom vs fast prime",
    a: () => selectCamera({ ...DEFAULT_SETUP, focal: 50, distance: 2.5, bgDistance: 4 }, "sony-a7iv", "fe:FE 28-70mm F3.5-5.6 (kit)"),
    b: () => ({ ...selectCamera({ ...DEFAULT_SETUP, focal: 50, distance: 2.5, bgDistance: 4 }, "sony-a7iv", "fe:FE 50mm F1.8"), N: 1.8 }),
  },
];

export default function Compare({ query }: { query: URLSearchParams }) {
  const { units } = useApp();
  const [a, setA] = useState<Setup>(() => decodeSetup(query.get("a")) ?? PAIRS[0].a());
  const [b, setB] = useState<Setup>(() => decodeSetup(query.get("b")) ?? PAIRS[0].b());
  const oa = useMemo(() => computeOptics(a), [a]);
  const ob = useMemo(() => computeOptics(b), [b]);
  const d = (m: number) => fmtDist(m, units);
  const { usePhotoView } = usePhoto();

  const rows: [string, string, string][] = [
    ["Gear", gearLabel(a), gearLabel(b)],
    ["Settings", `${a.focal.toFixed(a.focal < 10 ? 1 : 0)} mm f/${fmtF(oa.eff.N)}${oa.eff.simulated ? " (Portrait)" : ""} at ${d(a.distance)}`, `${b.focal.toFixed(b.focal < 10 ? 1 : 0)} mm f/${fmtF(ob.eff.N)}${ob.eff.simulated ? " (Portrait)" : ""} at ${d(b.distance)}`],
    ["Full-frame look", `${Math.round(oa.eff.simulated ? oa.eff.f : oa.eqFocal)} mm f/${fmtF(oa.eff.simulated ? oa.eff.N : oa.eqN)}`, `${Math.round(ob.eff.simulated ? ob.eff.f : ob.eqFocal)} mm f/${fmtF(ob.eff.simulated ? ob.eff.N : ob.eqN)}`],
    ["Sharp zone", `${fmtDist(oa.near, units, oa.total < 0.05)} – ${fmtDist(oa.far, units, oa.total < 0.05)}`, `${fmtDist(ob.near, units, ob.total < 0.05)} – ${fmtDist(ob.far, units, ob.total < 0.05)}`],
    ["Total depth", isFinite(oa.far) ? d(oa.total) : "∞", isFinite(ob.far) ? d(ob.total) : "∞"],
    ["Exposure", `${fmtShutter(oa.exposure.shutter)} · ISO ${oa.exposure.iso}`, `${fmtShutter(ob.exposure.shutter)} · ISO ${ob.exposure.iso}`],
    ["Background blur", `${oa.bgLevel.label} (${oa.bgBlurRatio.toFixed(1)}× CoC)`, `${ob.bgLevel.label} (${ob.bgBlurRatio.toFixed(1)}× CoC)`],
    ["Subject fills", `${Math.round(oa.subjectFrameFill * 100)}% of height`, `${Math.round(ob.subjectFrameFill * 100)}% of height`],
  ];
  const ratio = ob.bgBlurFrame / Math.max(oa.bgBlurFrame, 1e-9);

  return (
    <div className="page wide">
      <header className="page-head">
        <h1>Compare</h1>
        <p className="muted">Same scene, two setups. Use "Match framing" so the subject is the same size in both, which is the only fair comparison.</p>
        <div className="row">
          <span className="small muted">Show on:</span>
          <SourceSwitch />
          {usePhotoView && <span className="small muted">Your photo keeps its framing in both, so only the blur differs. Match framing first for a fair test.</span>}
        </div>
      </header>
      <div className="chips-row" role="group" aria-label="Comparison presets">
        {PAIRS.map((p) => (
          <button key={p.name} type="button" className="chip" onClick={() => { setA(p.a()); setB(p.b()); }}>{p.name}</button>
        ))}
      </div>

      <div className="compare">
        {([["A", a, setA], ["B", b, setB]] as const).map(([name, s, set]) => (
          <div className="panel" key={name}>
            <div className="panel-head">
              <h3>Setup {name}</h3>
              {name === "B" && <button type="button" className="btn small" onClick={() => setB(matchFraming(a, b))}>Match framing to A</button>}
            </div>
            <LiveView setup={s} label={name} onFocus={set} />
            <BlurMeter setup={s} />
            <details className="compare-controls" open={name === "A"}>
              <summary>Change setup {name}</summary>
              <Controls setup={s} onChange={set} compact hide={["coc", "focusOffset"]} />
            </details>
          </div>
        ))}
      </div>

      <div className="panel">
        <div className="panel-head"><h3>Side by side</h3></div>
        <p className="verdict">
          {Math.abs(Math.log2(ratio)) < 0.15
            ? "Both setups blur the background about the same amount."
            : `Setup ${ratio > 1 ? "B" : "A"} blurs the background about ${(ratio > 1 ? ratio : 1 / ratio).toFixed(1)}× more (relative to the frame).`}
          {Math.abs(oa.subjectFrameFill / ob.subjectFrameFill - 1) > 0.1 && " The framing differs. Try “Match framing to A” for a fair comparison."}
        </p>
        <div className="table-wrap">
          <table className="cmp-table">
            <thead><tr><th /><th>A</th><th>B</th></tr></thead>
            <tbody>
              {rows.map(([k, va, vb]) => <tr key={k}><th>{k}</th><td>{va}</td><td>{vb}</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
