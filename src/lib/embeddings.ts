// src/lib/embeddings.ts

import { pipeline, env } from '@xenova/transformers';

// Configure environment to avoid downloading models on every call
// Use /tmp on Vercel as it is the only writable directory
env.allowLocalModels = false;
env.cacheDir = process.env.VERCEL ? '/tmp/transformers-cache' : './.cache/transformers';

// FORCE WASM BACKEND: Vercel serverless environments don't support native .so files
// @ts-ignore - Some backend properties might be in flux in newer versions
if (env.backends && env.backends.onnx) {
  env.backends.onnx.wasm.numThreads = 1;
  env.backends.onnx.node = false; 
}

let model: any = null;

async function getModel() {
  if (model) return model;
  
  // We use the lightweight all-MiniLM-L6-v2 (384 dimensions)
  // It's ~22MB and very fast for CPU inference
  model = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
  return model;
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const extractor = await getModel();
  
  // Clean text and generate features
  const output = await extractor(text, {
    pooling: 'mean',
    normalize: true,
  });
  
  // Convert Tensor to array of numbers
  return Array.from(output.data) as number[];
}
