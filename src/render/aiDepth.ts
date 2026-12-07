// Optional AI depth for uploaded photos: Depth Anything V2 (small) running in the browser via transformers.js.
// The library is loaded only when the user asks for it, and the model (~27 MB quantised, or ~50 MB fp16 on
// WebGPU) is downloaded once from Hugging Face and cached by the browser. The photo never leaves the device.
const MODEL = "onnx-community/depth-anything-v2-small";

export type AiProgress = (fraction: number | null, label: string) => void;

type DepthPipe = (input: unknown) => Promise<unknown>;
let pipePromise: Promise<DepthPipe> | null = null;

async function getPipe(onProgress: AiProgress): Promise<DepthPipe> {
  if (pipePromise) return pipePromise;
  pipePromise = (async () => {
    onProgress(null, "Loading the depth model library…");
    const tf = await import("@huggingface/transformers");
    tf.env.allowLocalModels = false;
    const files = new Map<string, { loaded: number; total: number }>();
    const progress_callback = (p: { status: string; file?: string; loaded?: number; total?: number }) => {
      if (p.status === "progress" && p.file && p.total) {
        files.set(p.file, { loaded: p.loaded ?? 0, total: p.total });
        let loaded = 0, total = 0;
        files.forEach((f) => ((loaded += f.loaded), (total += f.total)));
        onProgress(total ? loaded / total : null, `Downloading the depth model (${Math.round(total / 1e6)} MB, once)…`);
      }
    };
    const make = (device: "webgpu" | "wasm") =>
      tf.pipeline("depth-estimation", MODEL, { device, dtype: device === "webgpu" ? "fp16" : "q8", progress_callback }) as unknown as Promise<DepthPipe>;
    const hasGpu = typeof navigator !== "undefined" && "gpu" in navigator;
    return hasGpu ? make("webgpu").catch(() => make("wasm")) : make("wasm");
  })();
  pipePromise.catch(() => (pipePromise = null));
  return pipePromise;
}

/** Returns a grayscale canvas (near = white) the same size as the input. */
export async function estimateDepth(image: HTMLCanvasElement, onProgress: AiProgress): Promise<HTMLCanvasElement> {
  const pipe = await getPipe(onProgress);
  onProgress(null, "Estimating depth…");
  const tf = await import("@huggingface/transformers");
  const raw = tf.RawImage.fromCanvas(image);
  const out = (await pipe(raw)) as { depth: { data: Uint8Array | Uint8ClampedArray; width: number; height: number; channels: number } } | { depth: never }[];
  const depth = Array.isArray(out) ? out[0].depth : out.depth;
  const { width, height, channels, data } = depth;
  const small = document.createElement("canvas");
  small.width = width;
  small.height = height;
  const ctx = small.getContext("2d")!;
  const img = ctx.createImageData(width, height);
  for (let i = 0; i < width * height; i++) {
    const v = data[i * channels];
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  if (width === image.width && height === image.height) return small;
  const full = document.createElement("canvas");
  full.width = image.width;
  full.height = image.height;
  const fctx = full.getContext("2d")!;
  fctx.imageSmoothingQuality = "high";
  fctx.drawImage(small, 0, 0, full.width, full.height);
  return full;
}

/** Has the model already been downloaded (so running it costs no data)? Doesn't load the library. */
export async function aiModelCached(): Promise<boolean> {
  try {
    if (typeof caches === "undefined" || !(await caches.has("transformers-cache"))) return false;
    const keys = await (await caches.open("transformers-cache")).keys();
    return keys.some((r) => r.url.includes("depth-anything"));
  } catch {
    return false;
  }
}
