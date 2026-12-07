import { useEffect, useRef, useState } from "react";
import { PhotoRenderer } from "../render/dofPipeline";
import { afPoint } from "../render/scene";
import { computeOptics, fmtDist, fmtF, fmtFocal, fmtShutter, type Setup } from "../engine/optics";
import { Viewfinder } from "./Widgets";
import { useApp } from "../state/app";

/** The "real photo": the 3D scene rendered through the chosen camera with physically sized blur. */
export default function PhotoView({ setup, label, hud = true }: { setup: Setup; label?: string; hud?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<PhotoRenderer | null>(null);
  const setupRef = useRef(setup);
  const frame = useRef(0);
  const [error, setError] = useState<string | null>(null);
  const { units } = useApp();
  setupRef.current = setup;

  const o = computeOptics(setup);
  const aspect = o.eff.sensor.w / o.eff.sensor.h;

  const schedule = () => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => rendererRef.current?.render(setupRef.current));
  };

  useEffect(() => {
    try {
      rendererRef.current = new PhotoRenderer(canvasRef.current!);
    } catch (e) {
      setError("Your browser couldn't start WebGL, which the photo preview needs.");
      console.error(e);
      return;
    }
    const ro = new ResizeObserver(() => {
      const el = wrapRef.current;
      if (!el || !rendererRef.current) return;
      rendererRef.current.setSize(el.clientWidth, el.clientHeight);
      schedule();
    });
    ro.observe(wrapRef.current!);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame.current);
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
  }, []);

  useEffect(schedule, [setup]);

  return (
    <figure className="photo">
      <div className="photo-frame" ref={wrapRef} style={{ aspectRatio: String(aspect), maxWidth: `calc(var(--photo-max-h, 999vh) * ${aspect})`, marginInline: "auto" }}>
        <canvas ref={canvasRef} aria-label={`Simulated photo: ${fmtFocal(setup.focal)} mm at f/${fmtF(o.eff.N)}, focused at ${fmtDist(o.focus, units)}`} role="img" />
        {error && <div className="photo-error">{error}</div>}
        {hud && (
          <Viewfinder
            inFocus={o.inFocus(setup.distance)}
            af={afPoint(setup, o.vfovDeg, aspect)}
            strip={
              <div className="photo-hud">
                <span>
                  {fmtFocal(o.eff.f)}mm · f/{fmtF(o.eff.N)}
                  {o.eff.simulated && " · PORTRAIT"}
                </span>
                <span className="vf-exp">{fmtShutter(o.exposure.shutter).replace(" s", "")} · ISO {o.exposure.iso}</span>
                <span>AF {fmtDist(o.focus, units)}</span>
              </div>
            }
          />
        )}
        {label && <span className="photo-tag">{label}</span>}
      </div>
    </figure>
  );
}
