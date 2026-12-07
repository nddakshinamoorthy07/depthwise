import { useRef } from "react";
import { computeOptics, fmtDist, type Setup } from "../engine/optics";
import { useApp } from "../state/app";

const PERSON =
  "M-11,-163a11,11 0 1,0 22,0a11,11 0 1,0 -22,0Z M-5,-154h10v10h-10Z M-21,-146Q0,-151 21,-146L19,-88L-19,-88Z " +
  "M21,-145L29,-139L31,-88L24,-88L21,-128Z M-21,-145L-29,-139L-31,-88L-24,-88L-21,-128Z M-18,-90L-2,-90L-4,0L-17,0Z M2,-90L18,-90L17,0L4,0Z";

// product on a stand, same units (1 unit = 1 cm, origin at the base)
const OBJECT =
  "M-18,0h36v-3h-36Z M-4,-3h8v-68h-8Z M-22,-71h44v-4h-44Z M-6,-75Q-11,-78 -9.5,-84Q-10,-92 -6,-96L-4,-102h8L6,-96Q10,-92 9.5,-84Q11,-78 6,-75Z " +
  "M-1,-102q-6,-8 -3,-14q3,4 4,14Z M1,-102q6,-8 3,-14q-3,4 -4,14Z";

const W = 1000;
const YS = 55; // svg units per metre vertically
const TOP = 3.4; // metres shown above ground
const GROUND = TOP * YS;

/** 2D side map: camera, view cone, sharp zone and subject. Drag to move the subject. */
export default function SideMap({ setup, onChange }: { setup: Setup; onChange?: (s: Setup) => void }) {
  const { units } = useApp();
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const o = computeOptics(setup);
  const R = Math.min(Math.max(setup.distance + setup.bgDistance + 3, setup.subject === "object" ? 3 : 6), 70);
  const xs = W / R;
  const X = (m: number) => Math.min(m, R) * xs;
  const Y = (h: number) => GROUND - h * YS;
  const t = Math.tan((o.vfovDeg * Math.PI) / 360);
  const camY = setup.cameraHeight;
  const near = X(o.near), far = X(isFinite(o.far) ? o.far : R);
  const step = R <= 8 ? 1 : R <= 20 ? 2 : R <= 40 ? 5 : 10;
  const ticks: number[] = [];
  for (let m = step; m <= R + 1e-6; m += step) ticks.push(m);
  const lightsAt = setup.distance + setup.bgDistance;

  const move = (e: React.PointerEvent) => {
    if (!onChange || !svg.current) return;
    const pt = svg.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.current.getScreenCTM()!.inverse());
    const m = Math.min(Math.max(p.x / xs, 0.25), 40);
    onChange({ ...setup, distance: Math.round(m * 100) / 100 });
  };

  return (
    <svg
      ref={svg}
      className={`sidemap${onChange ? " draggable" : ""}`}
      viewBox={`-70 -10 ${W + 90} ${GROUND + 66}`}
      role="img"
      aria-label={`Side view: subject at ${fmtDist(setup.distance, units)}, sharp from ${fmtDist(o.near, units)} to ${fmtDist(o.far, units)}`}
      onPointerDown={(e) => { if (!onChange) return; dragging.current = true; (e.target as Element).setPointerCapture?.(e.pointerId); move(e); }}
      onPointerMove={(e) => dragging.current && move(e)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      <defs>
        <clipPath id="sm-clip"><rect x="0" y="0" width={W} height={GROUND} /></clipPath>
      </defs>
      <g clipPath="url(#sm-clip)">
        <polygon points={`0,${Y(camY)} ${W * 3},${Y(camY + W * 3 / xs * t)} ${W * 3},${Y(camY - W * 3 / xs * t)}`} className="sm-cone" />
        <rect x={near} y={0} width={Math.max(far - near, 1)} height={GROUND} className="sm-dof" />
        <line x1={near} x2={near} y1={0} y2={GROUND} className="sm-dof-edge" />
        {isFinite(o.far) && o.far < R && <line x1={far} x2={far} y1={0} y2={GROUND} className="sm-dof-edge" />}
        <line x1={X(o.focus)} x2={X(o.focus)} y1={0} y2={GROUND} className="sm-focus" />
        {lightsAt < R && (
          <g className="sm-lights">
            <line x1={X(lightsAt)} x2={X(lightsAt)} y1={Y(2.8)} y2={GROUND} />
            {[2.35, 2.45, 2.55].map((h) => <circle key={h} cx={X(lightsAt)} cy={Y(h)} r={4} />)}
          </g>
        )}
        {lightsAt + 4 < R && (
          <g className="sm-tree">
            <rect x={X(lightsAt + 4) - 3} y={Y(2)} width={6} height={2 * YS} />
            <ellipse cx={X(lightsAt + 4)} cy={Y(3)} rx={26} ry={1.1 * YS} />
          </g>
        )}
      </g>
      <path d={setup.subject === "object" ? OBJECT : PERSON} transform={`translate(${X(setup.distance)} ${GROUND}) scale(${YS / 100})`} className={o.inFocus(setup.distance) ? "sm-person" : "sm-person off"} />

      {/* camera */}
      <g className="sm-cam">
        <line x1={-10} y1={Y(camY) + 8} x2={-26} y2={GROUND} />
        <line x1={-10} y1={Y(camY) + 8} x2={4} y2={GROUND} />
        <rect x={-30} y={Y(camY) - 9} width={22} height={17} rx={3} />
        <rect x={-8} y={Y(camY) - 6} width={Math.min(6 + o.eff.f / 10, 26)} height={12} rx={2} />
      </g>

      <line x1={-70} x2={W + 20} y1={GROUND} y2={GROUND} className="sm-ground" />
      {ticks.map((m) => (
        <g key={m}>
          <line x1={X(m)} x2={X(m)} y1={GROUND} y2={GROUND + 7} className="sm-ground" />
          <text x={X(m)} y={GROUND + 22} className="sm-tick">{units === "metric" ? `${m} m` : `${Math.round(m / 0.3048)} ft`}</text>
        </g>
      ))}
      <text x={(near + far) / 2} y={GROUND + 44} className="sm-dof-label">
        Sharp {fmtDist(o.near, units, o.total < 0.05)} – {fmtDist(o.far, units, o.total < 0.05)}
      </text>
    </svg>
  );
}
