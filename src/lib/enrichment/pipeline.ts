// src/lib/enrichment/pipeline.ts

import fs from 'fs';
import path from 'path';
import prisma from '@/lib/db';
import { callClaude } from '@/lib/claude';
import { ProcessingStatus, CommercialSignal, IdeaGenerationOutput } from '@/types';

const PROMPT_V1_DIR = path.join(process.cwd(), 'src/lib/prompts/v1');

function getPrompt(name: string): string {
  return fs.readFileSync(path.join(PROMPT_V1_DIR, `${name}.txt`), 'utf8');
}

export async function processPapersQueue(limit: number = 10) {
  const pendingPapers = await prisma.paper.findMany({
    where: { processingStatus: ProcessingStatus.pending },
    take: limit,
  });

  console.log(`Found ${pendingPapers.length} pending papers for enrichment.`);

  for (const paper of pendingPapers) {
    try {
      await prisma.paper.update({
        where: { id: paper.id },
        data: { processingStatus: ProcessingStatus.enriching },
      });

      console.log(`Enriching paper: ${paper.title}`);

      // Stage 1: Summarize
      const summarizePrompt = getPrompt('summarize')
        .replace('{{title}}', paper.title)
        .replace('{{abstract}}', paper.abstract || '');
      
      const { text: summary } = await callClaude('You are a helpful assistant.', [
        { role: 'user', content: summarizePrompt },
      ]);

      // Stage 2: Commercial Signal
      const signalPrompt = getPrompt('commercial-signal')
        .replace('{{title}}', paper.title)
        .replace('{{summary}}', summary)
        .replace('{{abstract}}', paper.abstract || '');

      const { text: signalJson } = await callClaude('You are a helpful assistant.', [
        { role: 'user', content: signalPrompt },
      ]);
      
      const commercialSignal: CommercialSignal = JSON.parse(signalJson.trim().replace(/```json\n?|\n?```/g, ''));

      // Stage 3: Idea Generation
      const ideaPrompt = getPrompt('idea-gen')
        .replace('{{title}}', paper.title)
        .replace('{{summary}}', summary)
        .replace('{{commercial_signal}}', JSON.stringify(commercialSignal))
        .replace('{{domains}}', paper.domains.join(', '));

      const { text: ideasJson } = await callClaude('You are a helpful assistant.', [
        { role: 'user', content: ideaPrompt },
      ]);

      const ideasOutput: IdeaGenerationOutput = JSON.parse(ideasJson.trim().replace(/```json\n?|\n?```/g, ''));

      // Store results
      await prisma.$transaction([
        prisma.paper.update({
          where: { id: paper.id },
          data: {
            summary,
            commercialSignal: commercialSignal as any,
            noveltyScore: commercialSignal.novelty_score,
            processingStatus: ProcessingStatus.enriched,
            enrichedAt: new Date(),
          },
        }),
        ...ideasOutput.ideas.map(idea => 
          prisma.idea.create({
            data: {
              concept: idea.concept,
              ideaType: idea.idea_type,
              targetCustomer: idea.target_customer,
              revenueModel: idea.revenue_model,
              complexity: idea.complexity,
              moat: idea.moat,
              domains: paper.domains,
              papers: {
                create: { paperId: paper.id }
              }
            }
          })
        )
      ]);

      console.log(`Successfully enriched paper: ${paper.title}`);
    } catch (err) {
      console.error(`Error enriching paper ${paper.id}:`, err);
      await prisma.paper.update({
        where: { id: paper.id },
        data: {
          processingStatus: ProcessingStatus.failed,
          processingError: err instanceof Error ? err.message : String(err),
        },
      });
    }
  }
}
