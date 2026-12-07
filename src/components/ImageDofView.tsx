import { useEffect, useRef, useState } from "react";
import { ImageDofRenderer, type ImageViewMode } from "../render/imageDof";
import { computeOptics, fmtDist, fmtF, fmtFocal, type Setup } from "../engine/optics";
import type { DepthModel } from "../engine/photoDepth";
import { useApp } from "../state/app";

export type PointerPhase = "down" | "move" | "up";

type Props = {
  image: HTMLCanvasElement;
  mask: HTMLCanvasElement;
  maskVersion: number;
  ai: HTMLCanvasElement | null;
  model: DepthModel;
  setup: Setup;
  mode: ImageViewMode;
  split?: number;
  showMask?: boolean;
  label?: string;
  cursor?: string;
  /** u, v in 0..1 from the top-left of the photo */
  onPointer?: (phase: PointerPhase, u: number, v: number) => void;
};

/** The user's photo with simulated depth of field, re-rendered whenever the setup or masks change. */
export default function ImageDofView({ image, mask, maskVersion, ai, model, setup, mode, split = 0.5, showMask = false, label, cursor, onPointer }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const r = useRef<ImageDofRenderer | null>(null);
  const frame = useRef(0);
  const down = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const { units } = useApp();
  const latest = useRef({ setup, model, mode, split, showMask });
  latest.current = { setup, model, mode, split, showMask };
  const o = computeOptics(setup);

  const schedule = () => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const l = latest.current;
      r.current?.render(l.setup, { model: l.model, mode: l.mode, split: l.split, showMask: l.showMask });
    });
  };

  useEffect(() => {
    try {
      r.current = new ImageDofRenderer(canvasRef.current!);
    } catch (e) {
      console.error(e);
      setError("Your browser couldn't start WebGL, which the photo preview needs.");
      return;
    }
    const ro = new ResizeObserver(() => {
      const el = wrapRef.current;
      if (!el || !r.current) return;
      r.current.setSize(el.clientWidth, el.clientHeight);
      schedule();
    });
    ro.observe(wrapRef.current!);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame.current);
      r.current?.dispose();
      r.current = null;
    };
  }, []);

  useEffect(() => {
    r.current?.setImage(image);
    r.current?.setMask(mask);
    schedule();
  }, [image, mask]);
  useEffect(() => {
    r.current?.setAi(ai);
    schedule();
  }, [ai]);
  useEffect(() => {
    r.current?.maskChanged();
    schedule();
  }, [maskVersion]);
  useEffect(schedule, [setup, model, mode, split, showMask]);

  const pos = (e: React.PointerEvent) => {
    const b = wrapRef.current!.getBoundingClientRect();
    return [Math.min(Math.max((e.clientX - b.left) / b.width, 0), 1), Math.min(Math.max((e.clientY - b.top) / b.height, 0), 1)] as const;
  };

  return (
    <figure className="photo">
      <div
        className="photo-frame user-photo"
        ref={wrapRef}
        style={{ aspectRatio: `${image.width} / ${image.height}`, width: `min(100%, calc(var(--photo-max-h, 72vh) * ${image.width / image.height}))`, cursor, touchAction: onPointer ? "none" : undefined }}
        onPointerDown={(e) => {
          if (!onPointer) return;
          down.current = true;
          (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
          onPointer("down", ...pos(e));
        }}
        onPointerMove={(e) => down.current && onPointer?.("move", ...pos(e))}
        onPointerUp={(e) => {
          if (!down.current) return;
          down.current = false;
          onPointer?.("up", ...pos(e));
        }}
        onPointerCancel={() => (down.current = false)}
      >
        <canvas ref={canvasRef} role="img" aria-label={`Your photo simulated at ${fmtFocal(o.eff.f)} mm f/${fmtF(o.eff.N)}, focused at ${fmtDist(o.focus, units)}`} />
        {error && <div className="photo-error">{error}</div>}
        <div className="photo-hud" aria-hidden="true">
          <span>{fmtFocal(o.eff.f)}mm · f/{fmtF(o.eff.N)}{o.eff.simulated && " · PORTRAIT"}</span>
          <span>AF {fmtDist(o.focus, units)}</span>
        </div>
        {label && <span className="photo-tag">{label}</span>}
        {mode === "split" && (
          <>
            <span className="split-tag left">Original</span>
            <span className="split-tag right">Simulated</span>
          </>
        )}
      </div>
    </figure>
  );
}
