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
  title: string,
  abstract: string,
  summarizePrompt: string,
  commercialSignalPrompt: string,
  ideaGenPrompt: string
) {
  const paperText = `TITLE: ${title}\n\nABSTRACT: ${abstract}`;

  // Stage 1: Summarize
  const summaryRes = await callClaude(summarizePrompt, [{ role: 'user', content: paperText }]);
  
  // Stage 2: Commercial Signal
  const signalRes = await callClaude(commercialSignalPrompt, [{ role: 'user', content: paperText }]);
  const signalJsonRaw = signalRes.text.trim().replace(/```json\n?|\n?```/g, '');
  const signalRaw = JSON.parse(signalJsonRaw);
  
  // Normalize snake_case to camelCase
  const commercialSignal: CommercialSignal = {
    problem: signalRaw.problem || '',
    whoPays: signalRaw.whoPays || signalRaw.who_pays || '',
    currentSolutions: signalRaw.currentSolutions || signalRaw.current_solutions || '',
    noveltyScore: signalRaw.noveltyScore || signalRaw.novelty_score || 0,
    noveltyRationale: signalRaw.noveltyRationale || signalRaw.novelty_rationale || '',
  };

  // Stage 3: Idea Generation
  const ideaRes = await callClaude(ideaGenPrompt, [{ role: 'user', content: `${paperText}\n\nCOMMERCIAL SIGNAL: ${signalRes.text}` }]);
  const ideaJsonRaw = ideaRes.text.trim().replace(/```json\n?|\n?```/g, '');
  const ideaRaw = JSON.parse(ideaJsonRaw);
  
  const ideas = (ideaRaw.ideas || []).map((i: any) => ({
    concept: i.concept || '',
    ideaType: (i.ideaType || i.idea_type || 'saas').toLowerCase() as any,
    targetCustomer: i.targetCustomer || i.target_customer || '',
    revenueModel: i.revenueModel || i.revenue_model || '',
    complexity: (i.complexity || 'weekend').toLowerCase() as any,
    moat: i.moat || '',
  }));

  return {
    summary: summaryRes.text,
    commercialSignal,
    ideas
  };
}
