// src/lib/embeddings.ts

/**
 * Generates an embedding for the given text using OpenAI's API.
 * We use text-embedding-3-small and project it to 384 dimensions 
 * to remain compatible with your existing pgvector schema.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not set in environment variables.');
  }

  const input = text.replaceAll(/\n+/g, ' ').substring(0, 8000);

  try {
    const response = await fetch(
      'https://api.openai.com/v1/embeddings',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'text-embedding-3-small',
          input: input,
          dimensions: 384, // Match your pgvector(384) column
        }),
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      console.error('[OpenAI API] Response error:', errorData);
      throw new Error(`OpenAI API error: ${response.status} ${response.statusText}`);
    }

    const result = await response.json();

    if (result.data && result.data[0] && result.data[0].embedding) {
      return result.data[0].embedding;
    }

    throw new Error('Unexpected response format from OpenAI');
  } catch (err) {
    console.error('[Embeddings] Generation failed:', err);
    throw err;
  }
}
