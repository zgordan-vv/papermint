// src/lib/deepseek.ts

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;

export async function callDeepSeek(
  systemPrompt: string,
  messages: { role: 'user' | 'assistant'; content: string }[],
  maxTokens: number = 4000
) {
  if (!DEEPSEEK_API_KEY) {
    throw new Error('DEEPSEEK_API_KEY is not set');
  }

  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages,
      ],
      max_tokens: maxTokens,
      response_format: { type: 'json_object' },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`DeepSeek API error ${response.status}: ${errText}`);
  }

  const data = await response.json();
  return {
    text: data.choices[0].message.content,
    usage: {
      input: data.usage.prompt_tokens,
      output: data.usage.completion_tokens,
    },
  };
}

export async function analyzePaperWithDeepSeek(
  paperTitle: string,
  paperAbstract: string,
  paperDomains: string[],
  enrichPromptTemplate: string
) {
  const paperText = `TITLE: ${paperTitle}\n\nABSTRACT: ${paperAbstract}\n\nDOMAINS: ${paperDomains.join(', ')}`;
  const prompt = enrichPromptTemplate
    .replace('{{title}}', paperTitle)
    .replace('{{abstract}}', paperAbstract)
    .replace('{{domains}}', paperDomains.join(', '));

  // Single unified call to DeepSeek
  const res = await callDeepSeek(prompt, [{ role: 'user', content: paperText }], 4000);
  
  // Clean JSON response
  const jsonRaw = res.text.trim().replace(/```json\n?|\n?```/g, '');
  const data = JSON.parse(jsonRaw);

  return {
    summary: data.summary || '',
    commercialSignal: {
      problem: data.commercialSignal?.problem || '',
      whoPays: data.commercialSignal?.whoPays || '',
      currentSolutions: data.commercialSignal?.currentSolutions || '',
      noveltyScore: data.commercialSignal?.noveltyScore || 0,
      noveltyRationale: data.commercialSignal?.noveltyRationale || '',
    },
    ideas: (data.ideas || []).map((idea: any) => ({
      concept: idea.concept || '',
      problem: idea.problem || '',
      ideaType: (idea.ideaType || 'saas').toLowerCase() as any,
      targetCustomer: idea.targetCustomer || '',
      revenueModel: idea.revenueModel || '',
      complexity: (idea.complexity || 'weekend').toLowerCase() as any,
      moat: idea.moat || '',
    })),
  };
}
