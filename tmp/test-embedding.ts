// /tmp/test-embedding.ts
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;

async function test() {
  try {
    const response = await fetch('https://api.deepseek.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'deepseek-embedding',
        input: 'Test string for dimension check'
      }),
    });
    
    const text = await response.text();
    console.log('Raw output:', text);
    const data = JSON.parse(text);
    if (data.data && data.data[0]) {
      console.log('Embedding dimension:', data.data[0].embedding.length);
    } else {
      console.error('Error in JSON:', data);
    }
  } catch (err) {
    console.error('Catch error:', err);
  }
}

test();
