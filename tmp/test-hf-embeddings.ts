// tmp/test-hf-embeddings.ts

import 'dotenv/config';
import { generateEmbedding } from '../src/lib/embeddings';

async function test() {
  const text = "Artificial intelligence research in retail and marketing.";
  console.log(`Testing HF Embedding for: "${text}"`);
  console.log(`Token used: ${process.env.HUGGINGFACE_TOKEN?.substring(0, 5)}...`);

  try {
    const embedding = await generateEmbedding(text);
    console.log(`✅ Success! Embedding length: ${embedding.length}`);
    console.log(`Preview (first 5): ${embedding.slice(0, 5)}`);
    
    if (embedding.length === 384) {
      console.log("✅ Dimensionality is correct (384).");
    } else {
      console.log(`❌ ERROR: Expected 384 dimensions, got ${embedding.length}`);
    }
  } catch (err) {
    console.error("❌ Test failed:", err);
  }
}

test();
