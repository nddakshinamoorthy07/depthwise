import { useEffect, useRef, useState } from "react";
import { DirectorRenderer, type ViewPreset } from "../render/directorRenderer";
import type { Setup } from "../engine/optics";
import { useApp } from "../state/app";

const PRESETS: { id: ViewPreset; label: string }[] = [
  { id: "orbit", label: "3/4 view" },
  { id: "side", label: "Side" },
  { id: "top", label: "Top" },
  { id: "behind", label: "Behind camera" },
];

/** 3D view of the whole set: camera, field of view, focus plane and the sharp zone. Drag to orbit. */
export default function DirectorView({ setup }: { setup: Setup }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const r = useRef<DirectorRenderer | null>(null);
  const [spin, setSpin] = useState(false);
  const [error, setError] = useState(false);
  const { units } = useApp();

  useEffect(() => {
    try {
      r.current = new DirectorRenderer(canvasRef.current!);
    } catch (e) {
      console.error(e);
      setError(true);
      return;
    }
    const ro = new ResizeObserver(() => {
      const el = wrapRef.current;
      if (el && r.current) r.current.setSize(el.clientWidth, el.clientHeight);
    });
    ro.observe(wrapRef.current!);
    return () => {
      ro.disconnect();
      r.current?.dispose();
      r.current = null;
    };
  }, []);

  useEffect(() => {
    if (!r.current) return;
    r.current.units = units;
    r.current.update(setup);
  }, [setup, units]);

  useEffect(() => r.current?.setAutoRotate(spin), [spin]);

  return (
    <div className="director">
      <div className="director-frame" ref={wrapRef}>
        <canvas ref={canvasRef} aria-label="3D view of the camera, its field of view and the sharp zone. Drag to rotate, scroll to zoom." />
        {error && <div className="photo-error">3D view needs WebGL.</div>}
        <div className="director-legend" aria-hidden="true">
          <span><i style={{ background: "#3ee07a" }} /> Focus plane</span>
          <span><i style={{ background: "#ff5a3c" }} /> Sharp zone</span>
        </div>
      </div>
      <div className="seg seg-sm" role="group" aria-label="Camera angle">
        {PRESETS.map((p) => (
          <button key={p.id} type="button" onClick={() => r.current?.goTo(p.id)}>
            {p.label}
          </button>
        ))}
        <button type="button" aria-pressed={spin} onClick={() => setSpin((v) => !v)}>
          {spin ? "Stop spin" : "Auto-spin"}
        </button>
      </div>
    </div>
  );
}
