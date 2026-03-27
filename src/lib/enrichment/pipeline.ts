// src/lib/enrichment/pipeline.ts

import prisma from '@/lib/db';
import { ProcessingStatus, Prisma } from '@prisma/client';
import { analyzePaperWithClaude } from '@/lib/claude';
import fs from 'fs';
import path from 'path';

const PROMPT_V1_DIR = path.join(process.cwd(), 'src/lib/prompts/v1');
const CLAUDE_MODEL = process.env.CLAUDE_MODEL || 'claude-3-haiku-20240307';

// CACHED PROMPTS
const PROMPT_CACHE = new Map<string, string>();

function getPrompt(name: string): string {
  if (PROMPT_CACHE.has(name)) return PROMPT_CACHE.get(name)!;
  
  const content = fs.readFileSync(path.join(PROMPT_V1_DIR, `${name}.txt`), 'utf8');
  PROMPT_CACHE.set(name, content);
  return content;
}

export async function processPapersQueue(batchSize: number = 50) {
  const DAILY_CAP = 100;

  // Count how many papers were enriched today (UTC midnight)
  const todayMidnight = new Date();
  todayMidnight.setUTCHours(0, 0, 0, 0);
  const enrichedToday = await prisma.paper.count({
    where: {
      processingStatus: ProcessingStatus.enriched,
      enrichedAt: { gte: todayMidnight },
    },
  });

  const remaining = DAILY_CAP - enrichedToday;
  if (remaining <= 0) {
    console.log(`Daily enrichment cap (${DAILY_CAP}) reached. Enriched today: ${enrichedToday}.`);
    return;
  }

  const actualBatch = Math.min(batchSize, remaining);

  const papers = await prisma.paper.findMany({
    where: { processingStatus: ProcessingStatus.pending },
    take: actualBatch,
    orderBy: { publishedAt: 'desc' },
  });

  if (papers.length === 0) return;

  // Mark all as enriching first
  await prisma.paper.updateMany({
    where: { id: { in: papers.map(p => p.id) } },
    data: { processingStatus: ProcessingStatus.enriching },
  });

  for (const paper of papers) {
    try {
      console.log(`Processing paper: ${paper.title}...`);
      
      const summarizePrompt = getPrompt('summarize');
      const commercialSignalPrompt = getPrompt('commercial-signal');
      const ideaGenPrompt = getPrompt('idea-gen');

      const result = await analyzePaperWithClaude(
        paper.title,
        paper.abstract || '',
        summarizePrompt,
        commercialSignalPrompt,
        ideaGenPrompt
      );

      // Save enrichment results
      await prisma.$transaction(async (tx) => {
        // 1. Update Paper with summary and novelty
        await tx.paper.update({
          where: { id: paper.id },
          data: {
            summary: result.summary,
            noveltyScore: result.commercialSignal.noveltyScore,
            processingStatus: ProcessingStatus.enriched,
            enrichedAt: new Date(),
          },
        });

        // 2. Create Ideas and associate with Paper
        for (const ideaData of result.ideas) {
          await tx.idea.create({
            data: {
              concept: ideaData.concept,
              problem: ideaData.problem,
              ideaType: ideaData.ideaType,
              targetCustomer: ideaData.targetCustomer,
              revenueModel: ideaData.revenueModel,
              complexity: ideaData.complexity,
              moat: ideaData.moat,
              domains: paper.domains,
              papers: {
                create: { paperId: paper.id }
              }
            },
          });
        }
      });

      console.log(`Successfully enriched: ${paper.title}`);
    } catch (err) {
      console.error(`Failed to enrich paper [${paper.id}]:`, err);
      // Mark as failed so it doesn't get stuck in 'enriching' status forever
      await prisma.paper.update({
        where: { id: paper.id },
        data: { processingStatus: ProcessingStatus.failed },
      });
    }
  }
}
