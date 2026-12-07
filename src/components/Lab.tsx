import { useEffect, useRef, useState, type ReactNode } from "react";
import { APERTURES, nearestApertureIndex, type Setup } from "../engine/optics";
import { gearLabel, limitsFor } from "../engine/gear";
import LiveView, { SourceSwitch, usePhotoFits } from "./LiveView";
import { usePhoto } from "../state/photo";
import DirectorView from "./DirectorView";
import SideMap from "./SideMap";
import Controls, { type ControlKey } from "./Controls";
import Readouts from "./Readouts";

type Anim = "off" | "focus" | "aperture" | "walk";

/** Animated variant of the setup: rack focus, aperture sweep or walking closer. */
function useAnimated(setup: Setup, anim: Anim): Setup {
  const [t, setT] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    if (anim === "off") return;
    const t0 = performance.now();
    const loop = () => {
      setT(((performance.now() - t0) / 1000) % 6);
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, [anim]);
  if (anim === "off") return setup;
  const phase = 0.5 - 0.5 * Math.cos((t / 6) * Math.PI * 2); // 0 → 1 → 0
  if (anim === "focus") return { ...setup, focusOffset: phase * setup.bgDistance };
  if (anim === "walk") return { ...setup, distance: setup.distance * (1 + phase * 2) };
  const lim = limitsFor(setup);
  const lo = lim.apertureMinIndex, hi = nearestApertureIndex(16);
  return lim.apertureFixed ? setup : { ...setup, N: APERTURES[Math.round(lo + (hi - lo) * phase)] };
}

type Props = {
  setup: Setup;
  onChange: (s: Setup) => void;
  only?: ControlKey[];
  hide?: ControlKey[];
  showDirector?: boolean;
  animations?: boolean;
  aside?: ReactNode;
  /** why this screen needs the 3D scene even when the user picked their photo */
  sceneReason?: string;
};

export default function Lab({ setup, onChange, only, hide, showDirector = true, animations = false, aside, sceneReason }: Props) {
  const [anim, setAnim] = useState<Anim>("off");
  const shown = useAnimated(setup, anim);
  const { shallow } = usePhoto();
  const { showing, fits } = usePhotoFits(setup);
  const [force, setForce] = useState(false);
  const onPhoto = showing && (force || (fits && !sceneReason));
  const canFocus = !only || only.includes("focusOffset");

  return (
    <div className="lab">
      <div className={`lab-views${showDirector ? "" : " single"}`}>
        <div className="panel">
          <div className="panel-head">
            <h3>{onPhoto ? "Your photo" : "Photo"}</h3>
            <SourceSwitch />
            <span className="muted small">{gearLabel(setup)}</span>
          </div>
          <LiveView setup={shown} onFocus={anim === "off" && canFocus ? onChange : undefined} sceneReason={sceneReason} force={force} onForce={() => setForce(true)} />
          {onPhoto && (
            <p className="small muted photo-note">
              Live blur on your photo with these settings{canFocus ? ". Tap it to focus on something else" : ""}. Its framing stays fixed; the 3D set shows where the camera really is.
              {shallow ? (
                <b> Your photo's background is already blurred, so stopping down can't sharpen it here: watch the 3D set for that.</b>
              ) : setup.N >= 5.6 && !setup.portraitMode ? (
                <> Stopping down can't remove blur that was already in your photo; the 3D set shows the true effect.</>
              ) : null}
            </p>
          )}
        </div>
        {showDirector && (
          <div className="panel">
            <div className="panel-head">
              <h3>3D set</h3>
              <span className="muted small">Drag to orbit · scroll to zoom</span>
            </div>
            <DirectorView setup={shown} />
          </div>
        )}
      </div>

      {animations && (
        <div className="anim-bar" role="group" aria-label="Animation">
          <span className="muted small">Animate:</span>
          {([
            ["off", "Off"],
            ["focus", "Focus pull"],
            ["aperture", "Aperture sweep"],
            ["walk", "Step back"],
          ] as [Anim, string][]).map(([id, label]) => (
            <button key={id} type="button" className="chip" aria-pressed={anim === id} onClick={() => setAnim(id)}>
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="panel map-panel">
        <SideMap setup={shown} onChange={anim === "off" ? onChange : undefined} />
      </div>

      <div className="lab-bottom">
        <div className="panel">
          <div className="panel-head"><h3>Settings</h3></div>
          <Controls setup={setup} onChange={(s) => { setAnim("off"); onChange(s); }} only={only} hide={hide} />
        </div>
        <div className="panel">
          <div className="panel-head"><h3>Result</h3></div>
          <Readouts setup={shown} />
          {aside}
        </div>
      </div>
    </div>
  );
}
