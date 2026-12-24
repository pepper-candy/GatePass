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
) {
  const crop = cropTo112(source, box);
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
