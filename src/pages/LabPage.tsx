import { useMemo, useState } from "react";
import Lab from "../components/Lab";
import { DEFAULT_SETUP, type Setup } from "../engine/optics";
import { selectCamera, selectPhone } from "../engine/gear";
import { decodeSetup, encodeSetup } from "../state/share";

const SCENARIOS: { name: string; make: () => Setup }[] = [
  { name: "Portrait 85 mm", make: () => ({ ...DEFAULT_SETUP, focal: 85, N: 1.8, distance: 2.6, bgDistance: 5 }) },
  { name: "Street 35 mm", make: () => ({ ...DEFAULT_SETUP, focal: 35, N: 8, distance: 4, bgDistance: 6 }) },
  { name: "Landscape 24 mm", make: () => ({ ...DEFAULT_SETUP, focal: 24, N: 11, distance: 3, bgDistance: 15 }) },
  { name: "Phone portrait", make: () => ({ ...selectPhone({ ...DEFAULT_SETUP, distance: 1.5, bgDistance: 4 }, "iphone-16-pro"), portraitMode: true, virtualN: 2 }) },
  { name: "Kit lens", make: () => selectCamera({ ...DEFAULT_SETUP, focal: 45, distance: 2.5, bgDistance: 4 }, "canon-r50") },
  { name: "Low angle", make: () => ({ ...DEFAULT_SETUP, focal: 35, N: 2, distance: 2, bgDistance: 6, cameraHeight: 0.5 }) },
];

export default function LabPage({ query }: { query: URLSearchParams }) {
  const initial = useMemo(() => decodeSetup(query.get("s")) ?? SCENARIOS[0].make(), []);
  const [setup, setSetup] = useState<Setup>(initial);
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = `${location.origin}${location.pathname}#/lab?s=${encodeSetup(setup)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this link", url);
    }
  };

  return (
    <div className="page wide">
      <header className="page-head row-between">
        <div>
          <h1>Lab</h1>
          <p className="muted">Your free sandbox. Pick gear, set the scene, orbit the set, animate a focus pull.</p>
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={share}>{copied ? "Link copied" : "Copy share link"}</button>
          <a className="btn" href={`#/compare?a=${encodeSetup(setup)}`}>Compare with…</a>
        </div>
      </header>
      <div className="chips-row" role="group" aria-label="Scenarios">
        {SCENARIOS.map((s) => (
          <button key={s.name} type="button" className="chip" onClick={() => setSetup(s.make())}>{s.name}</button>
        ))}
      </div>
      <Lab setup={setup} onChange={setSetup} animations />
    </div>
  );
}
