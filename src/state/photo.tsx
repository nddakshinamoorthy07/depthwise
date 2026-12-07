// The user's own photo, shared by every page: upload it once on "Your photo", and the Lab, lessons, practice,
// technique guides and Compare can all show live blur on it instead of the 3D scene.
// Saved in IndexedDB on this device only (photo, painted masks, AI depth), so it survives a reload.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MANUAL_DEPTH, depthAt, type DepthModel } from "../engine/photoDepth";
import type { Setup, SubjectKind } from "../engine/optics";

export type UserPhoto = {
  image: HTMLCanvasElement;
  mask: HTMLCanvasElement; // red = subject, green = foreground
  ai: HTMLCanvasElement | null; // AI inverse depth, near = white
  model: DepthModel;
  url: string; // JPEG data URL of the original, for <img>
  name: string;
  sample: boolean;
  /** what the photo shows, so briefs about something else can fall back to the 3D scene */
  kind: SubjectKind;
  /** the subject mask is our automatic guess, not the user's painting */
  guessed: boolean;
};
export type ViewSource = "scene" | "photo";

type PhotoState = {
  photo: UserPhoto | null;
  maskVersion: number;
  setPhoto: (p: UserPhoto | null) => void;
  setModel: (m: DepthModel) => void;
  setAi: (ai: HTMLCanvasElement | null, m: DepthModel) => void;
  setKind: (k: SubjectKind) => void;
  /** the user painted, so the mask is no longer a guess */
  markPainted: () => void;
  /** the photo's background is already blurred (blur can't be removed) */
  shallow: boolean;
  /** still reading the saved photo from this device */
  restoring: boolean;
  /** call after drawing on photo.mask */
  maskChanged: () => void;
  source: ViewSource;
  setSource: (s: ViewSource) => void;
  /** the photo is shown when one exists and the user picked it */
  usePhotoView: boolean;
};

const Ctx = createContext<PhotoState | null>(null);

// ── canvas helpers ─────────────────────────────────────────────────────────
export const MAX_SIDE = 1600;

export function toCanvas(src: CanvasImageSource, w: number, h: number, max = MAX_SIDE): HTMLCanvasElement {
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingQuality = "high";
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export function blankMask(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, w, h);
  return c;
}

/**
 * Guess where the subject is when the user hasn't marked it: most photos put it in the middle, reaching the
 * bottom edge for portraits. A soft red ellipse keeps it sharp instead of treating it as background.
 */
export function guessSubject(mask: HTMLCanvasElement) {
  const { width: w, height: h } = mask;
  const tall = h > w * 1.1;
  const [cx, cy, rx, ry] = tall ? [0.5 * w, 0.62 * h, 0.34 * w, 0.52 * h] : [0.5 * w, 0.6 * h, 0.2 * w, 0.45 * h];
  const g = mask.getContext("2d", { willReadFrequently: true })!;
  g.save();
  g.translate(cx, cy);
  g.scale(rx, ry);
  const grad = g.createRadialGradient(0, 0, 0.7, 0, 0, 1);
  grad.addColorStop(0, "rgba(255,0,0,1)");
  grad.addColorStop(1, "rgba(255,0,0,0)");
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, 1, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** A tall, tightly framed photo has the subject's body at the bottom, not ground coming towards the camera. */
export const groundLikely = (image: HTMLCanvasElement) => image.width >= image.height * 1.1;

const maskIsEmpty = (mask: HTMLCanvasElement) => {
  const d = readChannel(mask);
  for (let i = 0; i < d.length; i += 7) if (d[i] > 8) return false;
  return true;
};

/**
 * Is the background already clearly blurred? For each small block with real contrast, measure edge steepness
 * (largest one-pixel step ÷ the block's contrast range): crisp edges score near 1, soft ones much lower.
 * Only flags clear cases: heavily sharpened or grainy photos have crisp edges everywhere.
 * Uses the AI depth when present to tell near from far, otherwise the subject mask.
 */
export function looksShallow(photo: Pick<UserPhoto, "image" | "mask" | "model">): boolean {
  const W = 384, B = 12;
  const k = W / Math.max(photo.image.width, photo.image.height);
  const w = Math.max(B * 2, Math.round(photo.image.width * k)), h = Math.max(B * 2, Math.round(photo.image.height * k));
  const small = (src: CanvasImageSource) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(src, 0, 0, w, h);
    return g.getImageData(0, 0, w, h).data;
  };
  const img = small(photo.image), msk = small(photo.mask);
  const ai = photo.model.ai;
  const G = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) G[i] = 0.299 * img[i * 4] + 0.587 * img[i * 4 + 1] + 0.114 * img[i * 4 + 2];
  /** 2 = subject, 0 = background, 1 = in between */
  const zone = (x: number, y: number) => {
    if (ai) {
      const v = ai.data[Math.min(ai.h - 1, Math.floor((y / h) * ai.h)) * ai.w + Math.min(ai.w - 1, Math.floor((x / w) * ai.w))] / 255;
      if (v >= photo.model.anchor * 0.85) return 2;
      if (v <= Math.max(photo.model.rFar * 2, photo.model.anchor * 0.45)) return 0;
      return 1;
    }
    const m = msk[(y * w + x) * 4];
    return m > 200 ? 2 : m < 10 ? 0 : 1;
  };
  const subj: number[] = [], bg: number[] = [];
  for (let by = 0; by + B <= h; by += B)
    for (let bx = 0; bx + B <= w; bx += B) {
      let lo = 255, hi = 0, step = 0, zs = 0;
      for (let y = by; y < by + B; y++)
        for (let x = bx; x < bx + B; x++) {
          const i = y * w + x, v = G[i];
          lo = Math.min(lo, v);
          hi = Math.max(hi, v);
          if (x < w - 1 && y < h - 1) step = Math.max(step, Math.abs(G[i + 1] - v), Math.abs(G[i + w] - v));
          zs += zone(x, y);
        }
      if (hi - lo < 40) continue; // flat block: no edge to judge
      const z = zs / (B * B);
      if (z > 1.8) subj.push(step / (hi - lo));
      else if (z < 0.2) bg.push(step / (hi - lo));
    }
  if (subj.length < 15 || bg.length < 15) return false;
  const med = (a: number[]) => a.sort((p, q) => p - q)[Math.floor(a.length / 2)];
  return med(bg) < med(subj) * 0.65;
}

/** red channel as one byte per pixel */
export function readChannel(c: HTMLCanvasElement): Uint8ClampedArray {
  const d = c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data;
  const out = new Uint8ClampedArray(c.width * c.height);
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4];
  return out;
}

/** Focus offset that puts focus on whatever is at (u, v) in the photo (0..1 from the top-left). */
export function focusOffsetAt(photo: UserPhoto, setup: Setup, u: number, v: number): number {
  const { mask } = photo;
  const px = mask.getContext("2d", { willReadFrequently: true })!.getImageData(
    Math.min(mask.width - 1, Math.floor(u * mask.width)), Math.min(mask.height - 1, Math.floor(v * mask.height)), 1, 1
  ).data;
  const d = depthAt(setup, photo.model, u, v, [px[0] / 255, px[1] / 255]);
  const offset = Math.round((d - setup.distance) * 100) / 100;
  return Math.abs(offset) < 0.03 ? 0 : Math.max(offset, -(setup.distance - 0.2));
}

// ── persistence (IndexedDB, this device only) ──────────────────────────────
const DB = "depthwise";
const STORE = "photo";
type Saved = { image: Blob; mask: Blob; ai: Blob | null; model: Omit<DepthModel, "ai">; name: string; sample: boolean; kind?: SubjectKind; guessed?: boolean };

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const req = fn(d.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error);
  });
}
const blobOf = (c: HTMLCanvasElement, type: string) => new Promise<Blob>((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error("toBlob failed"))), type, 0.92));
async function canvasOf(b: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(b);
  const c = toCanvas(bmp, bmp.width, bmp.height, Infinity);
  bmp.close();
  return c;
}

async function savePhoto(p: UserPhoto | null) {
  if (!p) return idb("readwrite", (s) => s.delete("current"));
  const { ai: _ai, ...model } = p.model;
  const saved: Saved = {
    image: await blobOf(p.image, "image/jpeg"),
    mask: await blobOf(p.mask, "image/png"),
    ai: p.ai ? await blobOf(p.ai, "image/png") : null,
    model,
    name: p.name,
    sample: p.sample,
    kind: p.kind,
    guessed: p.guessed,
  };
  return idb("readwrite", (s) => s.put(saved, "current"));
}

async function loadPhoto(): Promise<UserPhoto | null> {
  const saved = await idb<Saved | undefined>("readonly", (s) => s.get("current"));
  if (!saved) return null;
  const [image, mask, ai] = await Promise.all([canvasOf(saved.image), canvasOf(saved.mask), saved.ai ? canvasOf(saved.ai) : Promise.resolve(null)]);
  let model: DepthModel = { ...MANUAL_DEPTH, ...saved.model, ai: ai ? { data: readChannel(ai), w: ai.width, h: ai.height } : null };
  let guessed = saved.guessed ?? false;
  // photos saved before subject guessing: an unpainted mask without AI depth would blur the subject
  if (!ai && !saved.sample && maskIsEmpty(mask)) {
    guessSubject(mask);
    guessed = true;
    if (!groundLikely(image)) model = { ...model, ground: false };
  }
  // an object URL avoids re-encoding the image just to show it in an <img>
  return { image, mask, ai, model, url: URL.createObjectURL(saved.image), name: saved.name, sample: saved.sample, kind: saved.kind ?? "person", guessed };
}

export function PhotoProvider({ children }: { children: ReactNode }) {
  const [photo, setPhotoS] = useState<UserPhoto | null>(null);
  const [maskVersion, setMaskVersion] = useState(0);
  const [source, setSourceS] = useState<ViewSource>(() => (localStorage.getItem("dw-source") === "photo" ? "photo" : "scene"));
  const [restoring, setRestoring] = useState(true);
  const loaded = useRef(false);
  const timer = useRef(0);

  useEffect(() => {
    loadPhoto()
      .then((p) => p && setPhotoS((cur) => cur ?? p))
      .catch((e) => console.warn("Couldn't restore your saved photo", e))
      .finally(() => {
        loaded.current = true;
        setRestoring(false);
      });
  }, []);

  // save a moment after the last change (painting fires many changes)
  useEffect(() => {
    if (!loaded.current) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => savePhoto(photo).catch((e) => console.warn("Couldn't save your photo on this device", e)), 700);
  }, [photo, maskVersion]);

  const setSource = useCallback((s: ViewSource) => {
    setSourceS(s);
    try { localStorage.setItem("dw-source", s); } catch { /* storage unavailable */ }
  }, []);
  const setPhoto = useCallback((p: UserPhoto | null) => {
    loaded.current = true;
    setPhotoS(p);
    setMaskVersion((v) => v + 1);
    if (p && !p.sample) setSource("photo");
  }, [setSource]);
  const setModel = useCallback((m: DepthModel) => setPhotoS((p) => (p ? { ...p, model: m } : p)), []);
  const setAi = useCallback((ai: HTMLCanvasElement | null, m: DepthModel) => setPhotoS((p) => (p ? { ...p, ai, model: m } : p)), []);
  const maskChanged = useCallback(() => setMaskVersion((v) => v + 1), []);
  const setKind = useCallback((kind: SubjectKind) => setPhotoS((p) => (p && p.kind !== kind ? { ...p, kind } : p)), []);
  const markPainted = useCallback(() => setPhotoS((p) => (p && p.guessed ? { ...p, guessed: false } : p)), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shallow = useMemo(() => (photo && !photo.sample ? looksShallow(photo) : false), [photo?.image, photo?.model, maskVersion]);

  const value = useMemo(
    () => ({ photo, maskVersion, setPhoto, setModel, setAi, setKind, markPainted, shallow, restoring, maskChanged, source, setSource, usePhotoView: !!photo && source === "photo" }),
    [photo, maskVersion, setPhoto, setModel, setAi, setKind, markPainted, shallow, restoring, maskChanged, source, setSource]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePhoto() {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePhoto outside PhotoProvider");
  return v;
}
