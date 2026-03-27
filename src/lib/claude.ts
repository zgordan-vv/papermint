// src/lib/claude.ts

import { CommercialSignal, IdeaGenerationOutput } from '@/types';

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const CLAUDE_MODEL = process.env.CLAUDE_MODEL || 'claude-3-haiku-20240307';

interface ClaudeMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ClaudeResponse {
  id: string;
  type: string;
  role: string;
  model: string;
  content: { type: string; text: string }[];
  usage: { input_tokens: number; output_tokens: number };
}

export async function callClaude(
  systemPrompt: string,
  messages: ClaudeMessage[],
  maxTokens: number = 4000
): Promise<{ text: string; usage: { input: number; output: number } }> {
  if (!ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY is not set in environment variables');
  }

  const MAX_RETRIES = 3;
  let lastError: any = null;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: CLAUDE_MODEL,
          max_tokens: maxTokens,
          system: systemPrompt,
          messages,
        }),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        const status = response.status;
        
        // Retry on 529 (Overloaded) or transient 500s
        if (status === 529 || (status >= 500 && status <= 504)) {
          const delay = Math.pow(2, attempt) * 1000;
          console.warn(`Claude ${status} (Overloaded), retrying in ${delay}ms... (Attempt ${attempt + 1})`);
          await new Promise(r => setTimeout(r, delay));
          continue;
        }
        
        throw new Error(`Claude API error ${status}: ${errorBody}`);
      }

      const data: ClaudeResponse = await response.json();
      const text = data.content
        .filter(block => block.type === 'text')
        .map(block => block.text)
        .join('\n');

      return {
        text,
        usage: {
          input: data.usage.input_tokens,
          output: data.usage.output_tokens,
        },
      };
    } catch (err) {
      lastError = err;
      if (attempt === MAX_RETRIES - 1) throw err;
      // If it's not a fetch error but an API error we already handled, it won't hit here
    }
  }
  
  throw lastError;
}

export async function analyzePaperWithClaude(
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

  // Perform a single unified call to Claude
  const res = await callClaude(prompt, [{ role: 'user', content: paperText }], 4000);
  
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
