import type { CaptureKind } from "./types";

export type FaceCaptureResult = {
  kind: CaptureKind;
  derivedReference: string;
  embedding?: number[];
  outcome?: "pass" | "fail";
};

export { hashEmbedding, demoEmbedding } from "./faceEmbed";
