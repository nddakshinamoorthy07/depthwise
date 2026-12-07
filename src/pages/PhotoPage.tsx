import { useEffect, useMemo, useRef, useState } from "react";
import ImageDofView, { type PointerPhase } from "../components/ImageDofView";
import DirectorView from "../components/DirectorView";
import PhotoView from "../components/PhotoView";
import Controls from "../components/Controls";
import Readouts from "../components/Readouts";
import InfoTip from "../components/InfoTip";
import { DEFAULT_SETUP, computeOptics, fmtDist, matchFraming, type Setup } from "../engine/optics";
import { gearLabel, selectCamera, selectPhone } from "../engine/gear";
import { MANUAL_DEPTH, calibrate, percentile, type DepthModel } from "../engine/photoDepth";
import { blankMask, focusOffsetAt, groundLikely, guessSubject, readChannel, toCanvas, usePhoto, type UserPhoto } from "../state/photo";
import { PhotoRenderer } from "../render/dofPipeline";
import type { ImageViewMode } from "../render/imageDof";
import { TECHNIQUES, techniqueById } from "../content/techniques";
import { useApp } from "../state/app";

type Tool = "focus" | "subject" | "fg" | "erase";
type View = "side" | ImageViewMode | "ab";

const B_PRESETS: { id: string; name: string; make: (a: Setup) => Setup }[] = [
  { id: "phone", name: "Phone main camera (iPhone 17 Pro 1×)", make: (a) => selectPhone({ ...a, portraitMode: false }, "iphone-17-pro", 1) },
  { id: "phone-portrait", name: "Phone Portrait mode (f/2 look)", make: (a) => ({ ...selectPhone(a, "iphone-17-pro", 1), portraitMode: true, virtualN: 2 }) },
  { id: "kit", name: "Kit zoom at 50 mm f/5.6 (full frame)", make: (a) => ({ ...selectCamera({ ...a, focal: 50 }, "sony-a7iv", "fe:FE 28-70mm F3.5-5.6 (kit)"), N: 5.6 }) },
  { id: "fifty", name: "50 mm f/1.8 prime (full frame)", make: (a) => ({ ...selectCamera({ ...a, focal: 50 }, "sony-a7iv", "fe:FE 50mm F1.8"), N: 1.8 }) },
  { id: "85", name: "85 mm f/1.4 portrait lens (full frame)", make: (a) => ({ ...selectCamera({ ...a, focal: 85 }, "sony-a7iv", "fe:FE 85mm F1.4 GM II"), N: 1.4 }) },
  { id: "apsc", name: "APS-C kit lens 16-50 at 35 mm f/5", make: (a) => ({ ...selectCamera({ ...a, focal: 35 }, "sony-a6700", "e-apsc:E PZ 16-50mm F3.5-5.6 (kit)"), N: 5 }) },
];

export default function PhotoPage() {
  const { level, units, markGuide } = useApp();
  const [setup, setSetup] = useState<Setup>({ ...DEFAULT_SETUP, focal: 50, N: 1.8, distance: 2, bgDistance: 4 });
  const { photo, setPhoto, maskVersion, maskChanged, setModel, setAi, setKind: setPhotoKind, markPainted, shallow, source, setSource } = usePhoto();
  const ai = photo?.ai ?? null;
  const model = photo?.model ?? MANUAL_DEPTH;
  const [aiState, setAiState] = useState<{ busy: boolean; fraction: number | null; label: string; error?: string }>({ busy: false, fraction: null, label: "" });
  const [tool, setTool] = useState<Tool>("subject");
  const [brush, setBrush] = useState(0.06);
  const [view, setView] = useState<View>("split");
  const [split, setSplit] = useState(0.5);
  const [kind, setKind] = useState("portrait");
  const [bId, setBId] = useState("phone");
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const last = useRef<[number, number] | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const technique = techniqueById(kind)!;
  const setupB = useMemo(() => matchFraming(setup, B_PRESETS.find((p) => p.id === bId)!.make(setup)), [setup, bId]);
  const o = computeOptics(setup);

  const adoptPhoto = (image: HTMLCanvasElement, name: string, sample: boolean, depth: HTMLCanvasElement | null): UserPhoto => {
    const url = image.toDataURL("image/jpeg", 0.9);
    const mask = blankMask(image.width, image.height);
    let m: DepthModel = MANUAL_DEPTH;
    if (depth) {
      const data = readChannel(depth);
      m = { ...MANUAL_DEPTH, ai: { data, w: depth.width, h: depth.height }, ...calibrate({ data, w: depth.width, h: depth.height }) };
    } else {
      // without any marking the subject would be treated as background and blurred: start from a guess
      guessSubject(mask);
      m = { ...MANUAL_DEPTH, ground: groundLikely(image) };
    }
    const p: UserPhoto = { image, mask, ai: depth, model: m, url, name, sample, kind: setup.subject ?? "person", guessed: !depth };
    setPhoto(p);
    markGuide("photo");
    setSetup((s) => ({ ...s, focusOffset: 0 }));
    setAiState({ busy: false, fraction: null, label: "" });
    setTool(depth ? "focus" : "subject");
    setError(null);
    return p;
  };

  // the photo remembers what it shows, so practice briefs about something else can use the 3D scene
  useEffect(() => {
    if (photo && !photo.sample) setPhotoKind(setup.subject ?? "person");
  }, [setup.subject, photo?.image]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("That file isn't an image. Try a JPEG, PNG or WebP photo.");
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
      const p = adoptPhoto(toCanvas(bmp, bmp.width, bmp.height), file.name, false, null);
      bmp.close();
      // if the depth model is already on this device, find real depth straight away (no download)
      const { aiModelCached } = await import("../render/aiDepth");
      if (await aiModelCached()) runAi(p);
    } catch {
      setError("Your browser couldn't read that photo. HEIC files may need converting to JPEG first.");
    }
  };

  const loadSample = () => {
    try {
      const c = document.createElement("canvas");
      const r = new PhotoRenderer(c);
      const sampleSetup: Setup = { ...DEFAULT_SETUP, focal: 50, distance: 2, bgDistance: 4, subject: "person" };
      const { image, depth } = r.snapshot(sampleSetup, 1200, 800);
      r.dispose();
      setSetup({ ...sampleSetup, N: 1.8 });
      setKind("portrait");
      adoptPhoto(image, "Sample scene", true, depth);
    } catch (e) {
      console.error(e);
      setError("Couldn't create the sample: WebGL isn't available.");
    }
  };

  const runAi = async (target: UserPhoto | null = photo) => {
    if (!target) return;
    setAiState({ busy: true, fraction: null, label: "Starting…" });
    try {
      const { estimateDepth } = await import("../render/aiDepth");
      const depth = await estimateDepth(target.image, (fraction, label) => setAiState({ busy: true, fraction, label }));
      const data = readChannel(depth);
      const m: DepthModel = { ...target.model, ai: { data, w: depth.width, h: depth.height }, ...calibrate({ data, w: depth.width, h: depth.height }) };
      // a guessed ellipse is too rough to anchor real depth; only the user's own painting is
      setAi(depth, target.guessed ? m : withMaskAnchor(m, target.mask));
      setTool("focus");
      setAiState({ busy: false, fraction: null, label: "Depth found. Tap anywhere on the photo to focus there." });
    } catch (e) {
      console.error(e);
      setAiState({ busy: false, fraction: null, label: "", error: "The depth model couldn't run here (it needs a modern browser and a one-time download). You can still mark the subject by hand." });
    }
  };

  /** in AI mode, the painted subject decides which depth counts as "the subject" */
  const withMaskAnchor = (m: DepthModel, mask: HTMLCanvasElement): DepthModel => {
    if (!m.ai) return m;
    const md = readChannel(mask);
    const anchor = percentile(m.ai.data, 0.5, (i) => md[i] > 128);
    return anchor === null ? m : { ...m, anchor: Math.max(anchor, m.rFar * 1.3 + 0.02) };
  };

  const clearMask = () => {
    if (!photo) return;
    const g = photo.mask.getContext("2d")!;
    g.fillStyle = "#000";
    g.fillRect(0, 0, photo.mask.width, photo.mask.height);
    maskChanged();
    markPainted();
    if (model.ai) setModel({ ...model, ...calibrate(model.ai) });
  };

  const stamp = (u: number, v: number) => {
    if (!photo) return;
    const { mask } = photo;
    const g = mask.getContext("2d")!;
    const rad = brush * mask.width;
    const color = tool === "subject" ? "255,0,0" : tool === "fg" ? "0,255,0" : "0,0,0";
    const pts: [number, number][] = [];
    const [x1, y1] = [u * mask.width, v * mask.height];
    const prev = last.current;
    if (prev) {
      const [x0, y0] = prev;
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (rad * 0.3)));
      for (let i = 1; i <= n; i++) pts.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
    } else pts.push([x1, y1]);
    for (const [x, y] of pts) {
      const grad = g.createRadialGradient(x, y, rad * 0.55, x, y, rad);
      grad.addColorStop(0, `rgba(${color},1)`);
      grad.addColorStop(1, `rgba(${color},0)`);
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    }
    last.current = [x1, y1];
    maskChanged();
    if (photo.guessed) markPainted();
  };

  const onPointer = (phase: PointerPhase, u: number, v: number) => {
    if (!photo) return;
    if (view === "split") return setSplit(u);
    if (tool === "focus") {
      if (phase !== "down") return;
      setSetup({ ...setup, focusOffset: focusOffsetAt(photo, setup, u, v) });
      return;
    }
    if (phase === "down") last.current = null;
    stamp(u, v);
    if (phase === "up") {
      last.current = null;
      if (model.ai) setModel(withMaskAnchor(model, photo.mask));
    }
  };

  const applyTechnique = (id: string) => {
    const t = techniqueById(id)!;
    setKind(id);
    setSetup({ ...t.preset, focusOffset: 0 });
  };

  const painting = tool !== "focus" && view !== "split";
  const imageView = (s: Setup, mode: ImageViewMode, label?: string, interactive = true) =>
    photo && (
      <ImageDofView
        image={photo.image}
        mask={photo.mask}
        maskVersion={maskVersion}
        ai={ai}
        model={model}
        setup={s}
        mode={mode}
        split={split}
        showMask={painting && interactive}
        label={label}
        cursor={view === "split" ? "ew-resize" : tool === "focus" ? "crosshair" : "cell"}
        onPointer={interactive ? onPointer : undefined}
      />
    );

  return (
    <div className="page photo-page">
      <header className="page-head">
        <h1>Your photo</h1>
        <p className="muted">
          Use your own picture as the "real" image. Mark what's near and far, then change the camera settings and watch the blur change live,
          side by side with the 3D set. Everything runs on your device; your photo is never uploaded.
        </p>
      </header>

      {!photo ? (
        <div
          className={`dropzone${dragOver ? " over" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); loadFile(e.dataTransfer.files[0]); }}
        >
          <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><rect x="5" y="11" width="38" height="28" rx="5" className="dz-icon" /><circle cx="24" cy="25" r="8" className="dz-icon" /><circle cx="24" cy="25" r="3" className="dz-dot" /></svg>
          <h2>Drop a photo here</h2>
          <p className="muted">A portrait, a product on a table, a pet, a street scene… Photos where everything is fairly sharp work best.</p>
          <div className="row center">
            <button type="button" className="btn primary" onClick={() => fileRef.current?.click()}>Choose a photo</button>
            <button type="button" className="btn" onClick={loadSample}>Try the sample scene</button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => loadFile(e.target.files?.[0])} />
          <ol className="steps-inline small muted">
            <li><b>1</b> Add a photo</li>
            <li><b>2</b> Mark the subject, or let AI find depth</li>
            <li><b>3</b> Change settings and compare</li>
          </ol>
          {error && <p className="note warn">{error}</p>}
        </div>
      ) : (
        <>
          <div className="photo-toolbar panel">
            <div className="tool-group">
              <span className="tool-label">View</span>
              <div className="seg seg-sm" role="group" aria-label="View">
                {([["split", "Before / after"], ["side", "Side by side"], ["sim", "Simulated"], ["map", "Focus map"], ["ab", "A vs B gear"]] as [View, string][]).map(([id, name]) => (
                  <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>{name}</button>
                ))}
              </div>
            </div>
            <div className="tool-group">
              <span className="tool-label">Depth <InfoTip id="dof" /></span>
              <div className="seg seg-sm" role="group" aria-label="Photo tool">
                {([["focus", "Tap to focus"], ["subject", "Paint subject"], ["fg", "Paint foreground"], ["erase", "Erase"]] as [Tool, string][]).map(([id, name]) => (
                  <button key={id} type="button" aria-pressed={tool === id} onClick={() => { setTool(id); if (view === "split") setView("sim"); }}>{name}</button>
                ))}
              </div>
              {tool !== "focus" && (
                <label className="inline small">
                  Brush
                  <input type="range" min={0.015} max={0.15} step={0.005} value={brush} onChange={(e) => setBrush(Number(e.target.value))} aria-label="Brush size" />
                </label>
              )}
            </div>
            <div className="tool-group">
              <button type="button" className="btn small" onClick={() => runAi()} disabled={aiState.busy}>{ai ? "Re-run AI depth" : "Auto depth (AI)"}</button>
              {!ai && (
                <label className="switch small">
                  <input type="checkbox" checked={model.ground} onChange={(e) => setModel({ ...model, ground: e.target.checked })} />
                  <span>Ground gets closer at the bottom</span>
                </label>
              )}
              {setup.focusOffset !== 0 && (
                <button type="button" className="btn small" onClick={() => setSetup({ ...setup, focusOffset: 0 })}>Focus on subject</button>
              )}
              <button type="button" className="btn small" onClick={clearMask}>Clear paint</button>
              <button type="button" className="btn small" onClick={() => setPhoto(null)}>New photo</button>
            </div>
            {!photo.sample && (
              <div className="use-everywhere">
                <label className="switch small">
                  <input type="checkbox" checked={source === "photo"} onChange={(e) => setSource(e.target.checked ? "photo" : "scene")} />
                  <span><b>Use this photo everywhere</b>: Lab, lessons, practice, guides and Compare show live blur on it</span>
                </label>
                {source === "photo" && <a className="small" href="#/lab">Open it in the Lab →</a>}
              </div>
            )}
            {photo.guessed && !ai && !aiState.busy && (
              <p className="note info guess-note">
                We guessed your subject is in the middle and kept it sharp. Check it in the <b>Focus map</b>, fix it with <b>Paint subject</b>, or
                use <b>Auto depth (AI)</b> for real near-and-far depth.
              </p>
            )}
            {(aiState.busy || aiState.label || aiState.error) && (
              <div className="ai-status" role="status">
                {aiState.busy && <div className="progress"><span style={{ width: `${(aiState.fraction ?? 0.1) * 100}%` }} className={aiState.fraction === null ? "indeterminate" : ""} /></div>}
                {aiState.label && <span className="small">{aiState.label}</span>}
                {aiState.error && <span className="small warn-text">{aiState.error}</span>}
              </div>
            )}
            <p className="small muted tool-hint">
              {view === "split"
                ? "Drag across the photo to move the divider. Switch to Simulated to paint or tap-focus."
                : tool === "focus"
                  ? ai || model.ground ? "Tap anything in the photo to focus on it." : "Tap to focus. Paint the subject first so the photo knows what's near."
                  : tool === "subject"
                    ? "Paint over your subject. It will sit at the subject distance and stay sharp when focused."
                    : tool === "fg"
                      ? "Paint things closer than the subject (leaves, a glass, a shoulder): they'll blur in front."
                      : "Erase paint you don't want."}
              {!ai && " Tip: Auto depth (AI) works out near and far for you (a one-time download of about 27–50 MB, then cached)."}
            </p>
          </div>

          <div className="photo-layout">
            <div className="photo-main">
              {view === "side" && (
                <div className="side-by-side">
                  <figure className="photo">
                    <div className="photo-frame user-photo" style={{ aspectRatio: `${photo.image.width} / ${photo.image.height}`, width: `min(100%, calc(var(--photo-max-h, 72vh) * ${photo.image.width / photo.image.height}))` }}>
                      <img src={photo.url} alt="Your original photo" />
                      <span className="photo-tag">Original</span>
                    </div>
                  </figure>
                  {imageView(setup, "sim", "Simulated")}
                </div>
              )}
              {(view === "split" || view === "sim" || view === "map") && imageView(setup, view)}
              {view === "map" && (
                <p className="legend small">
                  <span><i className="sw near" /> In front of the sharp zone</span>
                  <span><i className="sw sharp" /> Sharp ({fmtDist(o.near, units, o.total < 0.05)} – {fmtDist(o.far, units, o.total < 0.05)})</span>
                  <span><i className="sw far" /> Behind the sharp zone</span>
                </p>
              )}
              {view === "ab" && (
                <>
                  <div className="side-by-side">
                    {imageView(setup, "sim", "A: your settings")}
                    {imageView(setupB, "sim", "B", false)}
                  </div>
                  <div className="ab-bar">
                    <label className="small">B is
                      <select value={bId} onChange={(e) => setBId(e.target.value)}>
                        {B_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </label>
                    <span className="small muted">Same framing as A ({gearLabel(setupB)}, {fmtDist(setupB.distance, units)} away). Background blur: A {o.bgLevel.label}, B {computeOptics(setupB).bgLevel.label}.</span>
                  </div>
                </>
              )}
              {shallow && (
                <p className="note warn">
                  Your photo's background is already blurred. Blur can't be removed, so stopping down here won't make it sharper. Use the 3D scene
                  to see deep focus, or try a photo where everything is fairly sharp.
                </p>
              )}
              <p className="small muted photo-caption">
                {photo.sample ? "Sample scene from the 3D set, with its true depth." : photo.name} · The photo keeps its framing; the blur is what
                the chosen gear would give at these distances. Blur that's already in your photo can't be removed.
              </p>
            </div>

            <aside className="panel photo-settings">
              <div className="panel-head"><h3>Settings</h3><span className="muted small">{gearLabel(setup)}</span></div>
              <Controls setup={setup} onChange={setSetup} hide={["cameraHeight"]} />
            </aside>
          </div>

          <section className="section">
            <h2>What are you photographing?</h2>
            <p className="muted small">Each subject needs different settings. Pick one to load typical settings and see why.</p>
            <div className="chips">
              {TECHNIQUES.map((t) => (
                <button key={t.id} type="button" className="chip" aria-pressed={kind === t.id} onClick={() => applyTechnique(t.id)}>{t.title}</button>
              ))}
            </div>
            <div className="technique-card panel">
              <div>
                <h3 className="tc-title">{technique.title}: {technique.tagline}</h3>
                <p>{technique.why}</p>
                <ul className="tc-steps">
                  {technique.steps[level].map((s) => <li key={s}>{s}</li>)}
                </ul>
                <a href={`#/techniques/${technique.id}`}>Full {technique.title.toLowerCase()} guide →</a>
              </div>
              <dl className="recipe">
                {technique.recipe.map((r) => (
                  <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>
                ))}
              </dl>
            </div>
          </section>

          <section className="section">
            <h2>Same settings on the 3D set</h2>
            <p className="muted small">Your photo, the rendered sample and the 3D set all use the settings above, so you can see why the blur looks the way it does.</p>
            <div className="lab-views">
              <div className="panel">
                <div className="panel-head"><h3>3D set</h3><span className="muted small">Drag to orbit</span></div>
                <DirectorView setup={setup} />
              </div>
              <div className="panel">
                <div className="panel-head"><h3>Rendered sample</h3></div>
                <PhotoView setup={setup} />
                <Readouts setup={setup} />
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
