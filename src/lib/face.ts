import type { CaptureKind } from "./types";

async function sha256Hex(data: BufferSource | string) {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash))
    .map((part) => part.toString(16).padStart(2, "0"))
    .join("");
}

export async function deriveFromFrame(video: HTMLVideoElement) {
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth || 320;
  canvas.height = video.videoHeight || 240;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not read the camera frame");
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return sha256Hex(frame.data);
}

export async function deriveDemoReference(userId: string, subjectId: string) {
  return sha256Hex(`demo:${userId}:${subjectId}:${Date.now()}:${crypto.randomUUID()}`);
}

export type FaceCaptureResult = {
  kind: CaptureKind;
  derivedReference: string;
};
