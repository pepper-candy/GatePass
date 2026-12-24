import * as ort from "onnxruntime-web";

const LOCAL_MODEL = "/models/face_recognition_sface_2021dec.onnx";
const CDN_MODEL =
  "https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_recognition_sface/face_recognition_sface_2021dec.onnx";

let session: ort.InferenceSession | null = null;
let loading: Promise<ort.InferenceSession> | null = null;

async function loadSession() {
  if (session) return session;
  if (!loading) {
    loading = (async () => {
      ort.env.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/";
      try {
        return await ort.InferenceSession.create(LOCAL_MODEL, { executionProviders: ["wasm"] });
      } catch {
        return await ort.InferenceSession.create(CDN_MODEL, { executionProviders: ["wasm"] });
      }
    })();
  }
  session = await loading;
  return session;
}

const LEFT_EYE = { x: 38.2946, y: 51.6963 };
const RIGHT_EYE = { x: 73.5318, y: 51.5014 };

function sourceSize(source: CanvasImageSource) {
  if (source instanceof HTMLVideoElement) return { w: source.videoWidth, h: source.videoHeight };
  if (source instanceof HTMLImageElement) return { w: source.naturalWidth, h: source.naturalHeight };
  if (source instanceof HTMLCanvasElement) return { w: source.width, h: source.height };
  if (typeof ImageBitmap !== "undefined" && source instanceof ImageBitmap) {
    return { w: source.width, h: source.height };
  }
  return null;
}

function alignedCropTo112(
  source: CanvasImageSource,
  landmarks: Array<{ x: number; y: number }>,
) {
  const size = sourceSize(source);
  const left = landmarks[33];
  const right = landmarks[263];
  if (!size || size.w < 2 || size.h < 2 || !left || !right) return null;
  const lx = left.x * size.w;
  const ly = left.y * size.h;
  const rx = right.x * size.w;
  const ry = right.y * size.h;
  const srcDist = Math.hypot(rx - lx, ry - ly);
  if (srcDist < 4) return null;
  const dstDist = Math.hypot(RIGHT_EYE.x - LEFT_EYE.x, RIGHT_EYE.y - LEFT_EYE.y);
  const scale = dstDist / srcDist;
  const theta = Math.atan2(RIGHT_EYE.y - LEFT_EYE.y, RIGHT_EYE.x - LEFT_EYE.x) - Math.atan2(ry - ly, rx - lx);
  const a = scale * Math.cos(theta);
  const b = scale * Math.sin(theta);
  const tx = LEFT_EYE.x - (a * lx - b * ly);
  const ty = LEFT_EYE.y - (b * lx + a * ly);
  const canvas = document.createElement("canvas");
  canvas.width = 112;
  canvas.height = 112;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(a, b, -b, a, tx, ty);
  ctx.drawImage(source, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return ctx.getImageData(0, 0, 112, 112);
}

function cropTo112(source: CanvasImageSource, box: { x: number; y: number; w: number; h: number }) {
  const canvas = document.createElement("canvas");
  canvas.width = 112;
  canvas.height = 112;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not crop the face");
  ctx.drawImage(source, box.x, box.y, box.w, box.h, 0, 0, 112, 112);
  return ctx.getImageData(0, 0, 112, 112);
}

function toNchw(image: ImageData) {
  const { data } = image;
  const tensor = new Float32Array(3 * 112 * 112);
  const mean = 127.5;
  const scale = 1 / 128;
  for (let i = 0; i < 112 * 112; i += 1) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    // SFace expects BGR
    tensor[i] = (b - mean) * scale;
    tensor[112 * 112 + i] = (g - mean) * scale;
    tensor[2 * 112 * 112 + i] = (r - mean) * scale;
  }
  return tensor;
}

function l2normalize(values: Float32Array | number[]) {
  let sum = 0;
  for (const value of values) sum += value * value;
  const norm = Math.sqrt(sum) || 1;
  return Array.from(values, (value) => value / norm);
}

export async function embedFace(
  source: CanvasImageSource,
  box: { x: number; y: number; w: number; h: number },
  landmarks?: Array<{ x: number; y: number }>,
) {
  const crop = (landmarks ? alignedCropTo112(source, landmarks) : null) ?? cropTo112(source, box);
  const input = toNchw(crop);
  const runtime = await loadSession();
  const name = runtime.inputNames[0];
  const feeds: Record<string, ort.Tensor> = {
    [name]: new ort.Tensor("float32", input, [1, 3, 112, 112]),
  };
  const output = await runtime.run(feeds);
  const first = output[runtime.outputNames[0]];
  return l2normalize(first.data as Float32Array);
}

export async function hashEmbedding(values: number[]) {
  const bytes = new TextEncoder().encode(values.map((value) => value.toFixed(5)).join(","));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash))
    .map((part) => part.toString(16).padStart(2, "0"))
    .join("");
}

export async function demoEmbedding(userId: string, subjectId: string) {
  const seed = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`demo:${userId}:${subjectId}`));
  const bytes = Array.from(new Uint8Array(seed));
  const raw = Array.from({ length: 128 }, (_, index) => (bytes[index % bytes.length] - 128) / 128);
  return l2normalize(raw);
}
