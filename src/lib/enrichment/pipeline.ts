// src/lib/enrichment/pipeline.ts

import prisma from '@/lib/db';
import { ProcessingStatus, Prisma } from '@prisma/client';
import { analyzePaperWithDeepSeek } from '@/lib/deepseek';
import { generateEmbedding } from '@/lib/embeddings';
import { safeJsonParse } from '../json';
import fs from 'fs';
import path from 'path';

const PROMPT_V1_DIR = path.join(process.cwd(), 'src/lib/prompts/v1');
const CLAUDE_MODEL = process.env.CLAUDE_MODEL || 'claude-3-5-haiku-20241022';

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

  const enrichPrompt = getPrompt('enrich');

  // Process batch in parallel
  await Promise.all(papers.map(async (paper) => {
    try {
      console.log(`Processing paper: ${paper.title}...`);
      
      const result = await analyzePaperWithDeepSeek(
        paper.title,
        paper.abstract || '',
        paper.domains,
        enrichPrompt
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
          // Generate embedding for the idea (concept + problem)
          const textToEmbed = `${ideaData.concept}. ${ideaData.problem}`.slice(0, 1000);
          const embedding = await generateEmbedding(textToEmbed).catch(() => null);

          const idea = await tx.idea.create({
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

          // Generate and save embedding separately using Raw SQL for pgvector
          if (embedding) {
            await tx.$executeRawUnsafe(
              `UPDATE ideas SET embedding = $1::vector WHERE id = $2`,
              `[${embedding.join(',')}]`,
              idea.id
            );
          }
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
  }));
}

export async function processCollisionsQueue() {
  console.log('Initiating Cross-Domain Collision smash...');
  
  // Pick 15 latest high-novelty enriched papers across different domains
  const candidates = await prisma.paper.findMany({
    where: { 
      processingStatus: ProcessingStatus.enriched,
      noveltyScore: { gte: 6 } 
    },
    take: 15,
    orderBy: { ingestedAt: 'desc' }
  });

  if (candidates.length < 2) {
    console.log('Not enough high-signal papers for collision yet.');
    return;
  }

  // Format data for prompt
  const papersData = candidates.map(p => ({
    id: p.id,
    title: p.title,
    domains: p.domains,
    summary: p.summary
  }));

  const promptTemplate = fs.readFileSync(path.join(PROMPT_V1_DIR, 'collision.txt'), 'utf8');
  const prompt = promptTemplate.replace('{{papers_data}}', JSON.stringify(papersData));

  try {
    const { callDeepSeek } = await import('@/lib/deepseek');
    const res = await callDeepSeek(
      'You are a cross-domain innovation strategist.',
      [{ role: 'user', content: prompt }],
      4000
    );

    const data = safeJsonParse(res.text);

    for (const coll of data.collisions || []) {
      // Generate embedding for collision
      const textToEmbed = `${coll.concept}. ${coll.insight}`.slice(0, 1000);
      const embedding = await generateEmbedding(textToEmbed).catch(() => null);

      const idea = await prisma.idea.create({
        data: {
          concept: coll.concept,
          problem: coll.insight,
          ideaType: (coll.idea_type || 'saas').toLowerCase() as any,
          targetCustomer: coll.target_customer,
          revenueModel: coll.revenue_model,
          complexity: (coll.complexity || 'weekend').toLowerCase() as any,
          moat: coll.moat,
          domains: coll.domains_combined,
          isCollision: true,
          papers: {
            create: (coll.source_paper_ids || []).map((pid: string) => ({
              paperId: pid
            }))
          }
        }
      });

      if (embedding) {
        await prisma.$executeRawUnsafe(
          `UPDATE ideas SET embedding = $1::vector WHERE id = $2`,
          `[${embedding.join(',')}]`,
          idea.id
        );
      }
      console.log(`Collision detected: ${coll.concept}`);
    }
  } catch (err) {
    console.error('Collision Smash Error:', err);
  }
}
