// src/lib/embeddings.ts

/**
 * Generates an embedding for the given text using the HuggingFace Inference API.
 * This eliminates the need for heavy local ONNX modules and fixes Vercel deployment errors.
 * 
 * Model: all-MiniLM-L6-v2 (384 dimensions)
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const hfToken = process.env.HUGGINGFACE_TOKEN;

  if (!hfToken) {
    throw new Error('HUGGINGFACE_TOKEN is not set in environment variables.');
  }

  // Sanitize input text (remove multiple newlines, limit length)
  const input = text.replaceAll(/\n+/g, ' ').substring(0, 2000);

  try {
    const response = await fetch(
      'https://api-inference.huggingface.co/pipeline/feature-extraction/sentence-transformers/all-MiniLM-L6-v2',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${hfToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          inputs: [input],
          options: {
            wait_for_model: true,
          }
        }),
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      console.error('[HuggingFace API] Response error:', errorData);
      throw new Error(`HF API error: ${response.statusText}`);
    }

    const result = await response.json();

    // HF returns an array of arrays when multiple inputs are provided
    // or a single array context depending on the specific model endpoint.
    // For this specific pipeline, it usually returns [ [ 384 numbers ] ]
    if (Array.isArray(result) && Array.isArray(result[0])) {
      return result[0] as number[];
    } else if (Array.isArray(result)) {
      return result as number[];
    }

    throw new Error('Unexpected response format from HuggingFace');
  } catch (err) {
    console.error('[Embeddings] Generation failed:', err);
    throw err;
  }
}
