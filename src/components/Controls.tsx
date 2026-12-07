import { APERTURES, LIGHTS, SENSORS, SUBJECTS, computeOptics, lightOf, cropFactor, fmtDist, fmtF, fmtFocal, nearestApertureIndex, sensorById, type CocStandard, type LightKey, type Setup, type SubjectKind } from "../engine/optics";
import { CAMERAS, PHONES, cameraById, constrain, lensesFor, limitsFor, phoneById, selectCamera, selectPhone, widestAt, lensById } from "../engine/gear";
import { levelRank, useApp, type Level } from "../state/app";
import InfoTip from "./InfoTip";
import { Iris, LensScale, type Tick } from "./Widgets";

export type ControlKey =
  | "subject" | "gear" | "sensor" | "focal" | "aperture" | "distance" | "bgDistance" | "focusOffset" | "cameraHeight" | "blades" | "coc" | "portrait" | "light";

const MIN_LEVEL: Record<ControlKey, Level> = {
  subject: "beginner",
  gear: "beginner",
  focal: "beginner",
  aperture: "beginner",
  distance: "beginner",
  bgDistance: "beginner",
  portrait: "beginner",
  light: "beginner",
  sensor: "intermediate",
  cameraHeight: "intermediate",
  blades: "intermediate",
  focusOffset: "advanced",
  coc: "advanced",
};

const LABELS: Record<Level, Partial<Record<ControlKey, string>>> = {
  beginner: { focal: "Zoom", aperture: "Aperture (blur)", distance: "How close you stand", bgDistance: "Background distance" },
  intermediate: { focal: "Focal length", aperture: "Aperture", distance: "Subject distance", bgDistance: "Background behind subject" },
  advanced: { focal: "Focal length", aperture: "Aperture", distance: "Subject distance", bgDistance: "Background behind subject" },
};

// log-scale slider helpers
const toLog = (v: number, min: number, max: number) => (Math.log(v) - Math.log(min)) / (Math.log(max) - Math.log(min));
const fromLog = (t: number, min: number, max: number) => Math.exp(Math.log(min) + t * (Math.log(max) - Math.log(min)));

// engraved marks for the lens-barrel scales
const FULL_STOPS = [1, 1.4, 2, 2.8, 4, 5.6, 8, 11, 16, 22, 32];
const FOCALS = [10, 14, 18, 24, 35, 50, 85, 135, 200, 300, 400, 600];
const DISTANCES = [0.2, 0.3, 0.5, 1, 2, 3, 5, 10, 20];
const BG_DISTANCES = [0.5, 1, 2, 5, 10, 20, 40];

function logTicks(values: number[], min: number, max: number, fmt: (v: number) => string, every = 1): Tick[] {
  return values.filter((v) => v >= min * 0.999 && v <= max * 1.001).map((v, i) => ({ at: toLog(v, min, max), label: i % every === 0 ? fmt(v) : undefined, major: true }));
}
const fmtTick = (m: number, units: "metric" | "imperial") =>
  units === "imperial" ? `${Math.round(m * 3.281)}′` : `${m}`;

type Props = {
  setup: Setup;
  onChange: (s: Setup) => void;
  /** override visible controls (lessons/challenges) */
  only?: ControlKey[];
  hide?: ControlKey[];
  compact?: boolean;
};

export default function Controls({ setup, onChange, only, hide = [], compact }: Props) {
  const { level, units } = useApp();
  const show = (k: ControlKey) =>
    (only ? only.includes(k) : levelRank(level) >= levelRank(MIN_LEVEL[k])) && !hide.includes(k);
  const lim = limitsFor(setup);
  const o = computeOptics(setup);
  const label = (k: ControlKey, fallback: string) => LABELS[level][k] ?? fallback;
  const set = (patch: Partial<Setup>) => onChange(constrain({ ...setup, ...patch }));
  const isPhone = setup.gear.kind === "phone";

  return (
    <div className={`controls${compact ? " compact" : ""}`}>
      {show("subject") && (
        <Row label="Subject" tip="subject">
          <div className="seg seg-sm" role="group" aria-label="Subject">
            {(Object.keys(SUBJECTS) as SubjectKind[]).map((k) => (
              <button key={k} type="button" aria-pressed={(setup.subject ?? "person") === k}
                onClick={() => set({ subject: k, cameraHeight: SUBJECTS[k].cameraHeight, distance: SUBJECTS[k].distance, focusOffset: 0 })}>
                {k === "person" ? "Person" : "Object / product"}
              </button>
            ))}
          </div>
        </Row>
      )}

      {show("gear") && <GearPicker setup={setup} onChange={onChange} />}

      {show("sensor") && setup.gear.kind === "manual" && (
        <Row label="Sensor" tip="sensor">
          <select value={setup.sensorId} onChange={(e) => set({ sensorId: e.target.value })}>
            {SENSORS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} (×{cropFactor(s).toFixed(1)})
              </option>
            ))}
          </select>
        </Row>
      )}

      {show("focal") && (
        <Row label={label("focal", "Focal length")} tip="focal" value={
          <>
            {fmtFocal(setup.focal)} mm
            {level !== "beginner" && Math.abs(o.crop - 1) > 0.05 && <small> ({Math.round(o.eqFocal)} eq)</small>}
          </>
        }>
          {lim.focalFixed ? (
            <span className="muted small">{isPhone ? "Phone lenses don't zoom optically. Switch lens above." : "Prime lens: fixed focal length."}</span>
          ) : (
            <LensScale label="Focal length" min={0} max={1} step={0.001} value={toLog(setup.focal, lim.focalMin, lim.focalMax)}
              valueText={`${fmtFocal(setup.focal)} mm`}
              ticks={logTicks(FOCALS, lim.focalMin, lim.focalMax, (v) => `${v}`)}
              onChange={(t) => set({ focal: Math.round(fromLog(t, lim.focalMin, lim.focalMax) * 10) / 10 })} />
          )}
        </Row>
      )}

      {show("aperture") && (
        <Row label={label("aperture", "Aperture")} tip="aperture" icon={<Iris N={o.eff.N} blades={setup.blades} size={30} />} value={<>f/{fmtF(setup.N)}</>}>
          {lim.apertureFixed ? (
            <span className="muted small">Fixed aperture{isPhone ? ": phones can't stop down. Try Portrait mode." : "."}</span>
          ) : (
            <>
              <LensScale label="Aperture f-number" min={lim.apertureMinIndex} max={lim.apertureMaxIndex} step={1}
                value={nearestApertureIndex(setup.N)} valueText={`f/${fmtF(setup.N)}`}
                ticks={APERTURES.map((v, i) => ({ v, i })).filter(({ i }) => i >= lim.apertureMinIndex && i <= lim.apertureMaxIndex)
                  .map(({ v, i }) => ({ at: i, label: FULL_STOPS.includes(v) ? fmtF(v) : undefined, major: FULL_STOPS.includes(v) }))}
                onChange={(i) => set({ N: APERTURES[i] })} />
              {level === "beginner" && <div className="scale-hint"><span>Blurry background</span><span>More in focus</span></div>}
            </>
          )}
        </Row>
      )}

      {show("portrait") && isPhone && (
        <Row label="Portrait mode" tip="portrait" value={setup.portraitMode ? <>f/{fmtF(setup.virtualN)}</> : "Off"}>
          <div className="inline">
            <label className="switch">
              <input type="checkbox" checked={setup.portraitMode} onChange={(e) => set({ portraitMode: e.target.checked })} />
              <span>Simulated blur</span>
            </label>
            {setup.portraitMode && (
              <input type="range" aria-label="Portrait mode depth" min={nearestApertureIndex(1.4)} max={nearestApertureIndex(16)} step={1}
                value={nearestApertureIndex(setup.virtualN)} onChange={(e) => set({ virtualN: APERTURES[Number(e.target.value)] })} />
            )}
          </div>
        </Row>
      )}

      {show("distance") && (
        <Row label={label("distance", "Subject distance")} tip="distance" value={fmtDist(setup.distance, units)}>
          <LensScale label="Subject distance" min={0} max={1} step={0.001} value={toLog(setup.distance, lim.closeFocus, 40)}
            valueText={fmtDist(setup.distance, units)}
            ticks={logTicks(DISTANCES, lim.closeFocus, 40, (v) => fmtTick(v, units))}
            band={{
              from: toLog(Math.max(o.near, lim.closeFocus), lim.closeFocus, 40),
              to: isFinite(o.far) ? toLog(Math.min(o.far, 40), lim.closeFocus, 40) : 1,
              className: "dof", label: "sharp",
            }}
            onChange={(t) => set({ distance: Math.round(fromLog(t, lim.closeFocus, 40) * 100) / 100 })} />
          {setup.gear.kind === "camera" && <span className="muted small">Closest focus for this lens: {fmtDist(lim.closeFocus, units)}.</span>}
        </Row>
      )}

      {show("bgDistance") && (
        <Row label={label("bgDistance", "Background distance")} tip="bgDistance" value={fmtDist(setup.bgDistance, units)}>
          <LensScale label="Background distance" min={0} max={1} step={0.001} value={toLog(setup.bgDistance, 0.5, 40)}
            valueText={fmtDist(setup.bgDistance, units)}
            ticks={logTicks(BG_DISTANCES, 0.5, 40, (v) => fmtTick(v, units))}
            onChange={(t) => set({ bgDistance: Math.round(fromLog(t, 0.5, 40) * 10) / 10 })} />
        </Row>
      )}

      {show("cameraHeight") && (
        <Row label="Camera height" tip="cameraHeight" value={fmtDist(setup.cameraHeight, units)}>
          <input type="range" min={0.3} max={2.5} step={0.05} aria-label="Camera height" value={setup.cameraHeight}
            onChange={(e) => set({ cameraHeight: Number(e.target.value) })} />
        </Row>
      )}

      {show("focusOffset") && (
        <Row label="Focus error" tip="focusOffset" value={setup.focusOffset === 0 ? "On subject" : `${fmtDist(Math.abs(setup.focusOffset), units)} ${setup.focusOffset > 0 ? "behind" : "in front"}`}>
          <input type="range" min={-Math.min(setup.distance - Math.max(lim.closeFocus, 0.2), 3)} max={Math.max(setup.bgDistance, 1)} step={0.01} aria-label="Focus error"
            value={setup.focusOffset} onChange={(e) => set({ focusOffset: Math.abs(Number(e.target.value)) < 0.03 ? 0 : Number(e.target.value) })} />
        </Row>
      )}

      {show("light") && (
        <Row label="Light" tip="exposure">
          <select aria-label="Light" value={lightOf(setup)} onChange={(e) => set({ light: e.target.value as LightKey })}>
            {(Object.keys(LIGHTS) as LightKey[]).map((k) => (
              <option key={k} value={k}>{LIGHTS[k].name}</option>
            ))}
          </select>
        </Row>
      )}

      {show("blades") && (
        <Row label="Aperture shape" tip="blades">
          <div className="seg seg-sm">
            {[0, 5, 6, 7, 9].map((b) => (
              <button key={b} type="button" aria-pressed={setup.blades === b} onClick={() => set({ blades: b })}>
                {b === 0 ? "Round" : `${b} blades`}
              </button>
            ))}
          </div>
        </Row>
      )}

      {show("coc") && (
        <Row label="Sharpness standard" tip="coc">
          <select value={setup.coc} onChange={(e) => set({ coc: e.target.value as CocStandard })}>
            <option value="strict">Strict: d/3000 (large prints, pixel peeping)</option>
            <option value="normal">Normal: d/1500 (standard)</option>
            <option value="relaxed">Relaxed: d/1000 (phone screens)</option>
          </select>
        </Row>
      )}
    </div>
  );
}

function Row({ label, tip, value, icon, children }: { label: string; tip?: string; value?: React.ReactNode; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="ctrl">
      <div className="ctrl-head">
        <span className="ctrl-label">
          {icon}
          {label}
          {tip && <InfoTip id={tip} />}
        </span>
        {value !== undefined && <span className="ctrl-value">{value}</span>}
      </div>
      {children}
    </div>
  );
}

export function GearPicker({ setup, onChange }: { setup: Setup; onChange: (s: Setup) => void }) {
  const g = setup.gear;
  const brands = [...new Set(CAMERAS.map((c) => c.brand))];
  const cam = g.kind === "camera" ? cameraById(g.cameraId) : undefined;
  const phone = g.kind === "phone" ? phoneById(g.phoneId) : undefined;

  return (
    <div className="ctrl gear">
      <div className="ctrl-head">
        <span className="ctrl-label">Your gear</span>
        <span className="ctrl-value small">{sensorById(setup.sensorId).name}</span>
      </div>
      <div className="seg seg-sm" role="group" aria-label="Gear type">
        <button type="button" aria-pressed={g.kind === "manual"} onClick={() => onChange({ ...setup, gear: { kind: "manual" }, portraitMode: false })}>Any camera</button>
        <button type="button" aria-pressed={g.kind === "camera"} onClick={() => onChange(selectCamera(setup, "sony-a7iv"))}>Camera</button>
        <button type="button" aria-pressed={g.kind === "phone"} onClick={() => onChange(selectPhone(setup, "iphone-17-pro"))}>Phone</button>
      </div>
      {g.kind === "camera" && cam && (
        <div className="gear-row">
          <select aria-label="Camera body" value={cam.id} onChange={(e) => onChange(selectCamera(setup, e.target.value))}>
            {brands.map((b) => (
              <optgroup key={b} label={b}>
                {CAMERAS.filter((c) => c.brand === b).map((c) => (
                  <option key={c.id} value={c.id}>{c.model}</option>
                ))}
              </optgroup>
            ))}
          </select>
          <select aria-label="Lens" value={g.lensId} onChange={(e) => onChange(selectCamera(setup, cam.id, e.target.value))}>
            {lensesFor(cam).map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
          {(() => {
            const l = lensById(g.lensId);
            return l ? <span className="muted small">Widest aperture here: f/{fmtF(widestAt(l, setup.focal))}</span> : null;
          })()}
        </div>
      )}
      {g.kind === "phone" && phone && (
        <div className="gear-row">
          <select aria-label="Phone" value={phone.id} onChange={(e) => onChange(selectPhone(setup, e.target.value))}>
            {PHONES.map((p) => (
              <option key={p.id} value={p.id}>{p.brand} {p.model}</option>
            ))}
          </select>
          <div className="seg seg-sm" role="group" aria-label="Phone lens">
            {phone.lenses.map((l, i) => (
              <button key={l.name} type="button" aria-pressed={g.lensIndex === i}
                onClick={() => onChange({ ...selectPhone(setup, phone.id, i), portraitMode: setup.portraitMode, virtualN: setup.virtualN })}>
                {l.name.split(" ").pop()}
              </button>
            ))}
          </div>
          <span className="muted small">Approximate published specs. Phones report "equivalent" focal lengths.</span>
        </div>
      )}
    </div>
  );
}
