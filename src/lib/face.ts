import type { CaptureKind } from "./types";

export type ReviewStills = {
  start: Blob | null;
  flash: Blob | null;
  result: Blob | null;
};

export type FaceCaptureResult = {
  kind: CaptureKind;
  derivedReference: string;
  embedding?: number[];
  outcome?: "pass" | "fail";
  stills?: ReviewStills;
};

export { hashEmbedding, demoEmbedding } from "./faceEmbed";
