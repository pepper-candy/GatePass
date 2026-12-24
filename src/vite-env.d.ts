/// <reference types="vite/client" />

declare module "onnxruntime-web" {
  export class Tensor {
    constructor(type: string, data: Float32Array, dims?: number[]);
    data: Float32Array | number[];
  }
  export class InferenceSession {
    static create(
      path: string,
      options?: { executionProviders?: string[] },
    ): Promise<InferenceSession>;
    inputNames: string[];
    outputNames: string[];
    run(feeds: Record<string, Tensor>): Promise<Record<string, Tensor>>;
  }
  export const env: { wasm: { wasmPaths: string } };
}

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
