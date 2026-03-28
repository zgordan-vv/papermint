// /tmp/test-models.ts
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;

async function test() {
  const response = await fetch('https://api.deepseek.com/v1/models', {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
    },
  });
  
  const text = await response.text();
  console.log('Available models:', text);
}

test();
