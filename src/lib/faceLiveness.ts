import { FaceLandmarker, FilesetResolver, type FaceLandmarkerResult } from "@mediapipe/tasks-vision";

const LANDMARKER_URL = "/models/face_landmarker.task";
const LANDMARKER_CDN =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const WASM_CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm";

let landmarker: FaceLandmarker | null = null;
let loading: Promise<FaceLandmarker> | null = null;
let lastTimestamp = 0;
let frameCanvas: HTMLCanvasElement | null = null;

function emptyResult(): FaceLandmarkerResult {
  return { faceLandmarks: [], faceBlendshapes: [], facialTransformationMatrixes: [] };
}

export async function loadFaceLandmarker() {
  if (landmarker) return landmarker;
  if (!loading) {
    loading = (async () => {
      const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
      try {
        return await FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: LANDMARKER_URL },
          runningMode: "VIDEO",
          numFaces: 2,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
        });
      } catch {
        return await FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: LANDMARKER_CDN },
          runningMode: "VIDEO",
          numFaces: 2,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
        });
      }
    })();
  }
  landmarker = await loading;
  return landmarker;
}

export function videoHasFrame(video: HTMLVideoElement) {
  return video.readyState >= 2 && video.videoWidth >= 2 && video.videoHeight >= 2;
}

export function detectFaces(video: HTMLVideoElement, _timestamp?: number) {
  if (!landmarker) throw new Error("Face landmarker is not ready");
  if (!videoHasFrame(video)) return emptyResult();
  if (!frameCanvas) frameCanvas = document.createElement("canvas");
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (frameCanvas.width !== width) frameCanvas.width = width;
  if (frameCanvas.height !== height) frameCanvas.height = height;
  const ctx = frameCanvas.getContext("2d");
  if (!ctx) return emptyResult();
  ctx.drawImage(video, 0, 0, width, height);
  lastTimestamp = Math.max(lastTimestamp + 1, Math.floor(performance.now()));
  try {
    return landmarker.detectForVideo(frameCanvas, lastTimestamp);
  } catch {
    return emptyResult();
  }
}

export function faceCount(result: FaceLandmarkerResult) {
  return result.faceLandmarks?.length ?? 0;
}

function blend(result: FaceLandmarkerResult, name: string) {
  const cats = result.faceBlendshapes?.[0]?.categories ?? [];
  return cats.find((item) => item.categoryName === name)?.score ?? 0;
}

export function bothEyesBlinking(result: FaceLandmarkerResult) {
  return blend(result, "eyeBlinkLeft") > 0.42 && blend(result, "eyeBlinkRight") > 0.42;
}

export function yawDegrees(result: FaceLandmarkerResult) {
  const matrix = result.facialTransformationMatrixes?.[0]?.data;
  if (matrix && matrix.length >= 11) {
    // Column-major 4x4: yaw from rotation
    const r00 = matrix[0];
    const r20 = matrix[8];
    return (Math.atan2(-r20, r00) * 180) / Math.PI;
  }
  const marks = result.faceLandmarks?.[0];
  if (!marks || marks.length < 264) return 0;
  const left = marks[33];
  const right = marks[263];
  const nose = marks[1];
  const mid = (left.x + right.x) / 2;
  return (nose.x - mid) * 90;
}

export function faceInsideGuide(result: FaceLandmarkerResult) {
  const marks = result.faceLandmarks?.[0];
  if (!marks?.length) return false;
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const point of marks) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const width = maxX - minX;
  const height = maxY - minY;
  return cx > 0.28 && cx < 0.72 && cy > 0.22 && cy < 0.78 && width > 0.18 && height > 0.22;
}

export function faceBox(result: FaceLandmarkerResult, width: number, height: number) {
  const marks = result.faceLandmarks?.[0];
  if (!marks?.length) return null;
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const point of marks) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  const pad = 0.18;
  const x = Math.max(0, minX - pad) * width;
  const y = Math.max(0, minY - pad) * height;
  const w = Math.min(width, (maxX + pad) * width) - x;
  const h = Math.min(height, (maxY + pad) * height) - y;
  return { x, y, w, h };
}

export function meanRgb(image: ImageData) {
  let r = 0;
  let g = 0;
  let b = 0;
  const n = image.data.length / 4;
  for (let i = 0; i < image.data.length; i += 4) {
    r += image.data[i];
    g += image.data[i + 1];
    b += image.data[i + 2];
  }
  return { r: r / n, g: g / n, b: b / n };
}

export function flashShiftedToward(
  baseline: { r: number; g: number; b: number },
  flashed: { r: number; g: number; b: number },
  color: "r" | "g" | "b",
) {
  const sumB = baseline.r + baseline.g + baseline.b || 1;
  const sumF = flashed.r + flashed.g + flashed.b || 1;
  const dR = flashed.r / sumF - baseline.r / sumB;
  const dG = flashed.g / sumF - baseline.g / sumB;
  const dB = flashed.b / sumF - baseline.b / sumB;
  const minShare = 0.012;
  if (color === "r") return dR > minShare && dR > dG && dR > dB;
  if (color === "g") return dG > minShare && dG > dR && dG > dB;
  return dB > minShare && dB > dR && dB > dG;
}

export function shuffledRgb(): Array<"r" | "g" | "b"> {
  const colors: Array<"r" | "g" | "b"> = ["r", "g", "b"];
  for (let i = colors.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [colors[i], colors[j]] = [colors[j], colors[i]];
  }
  return colors;
}
