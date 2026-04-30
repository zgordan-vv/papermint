const ANTHROPIC_API_KEY = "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";

async function listModels() {
  const response = await fetch('https://api.anthropic.com/v1/models', {
    method: 'GET',
    headers: {
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json'
    }
  });

  if (!response.ok) {
    const text = await response.text();
    console.error('Error listing models:', text);
    return;
  }

  const data = await response.json();
  console.log('Available models:', JSON.stringify(data, null, 2));
}

listModels();
