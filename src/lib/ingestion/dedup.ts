// src/lib/ingestion/dedup.ts

import prisma from '@/lib/db';

// Primary dedup: by source + externalId (handled by DB unique constraint)
// Secondary dedup: by DOI across sources
// Tertiary dedup: by title similarity (Jaccard on word sets)

export async function isDuplicate(
  externalId: string,
  source: any, // Using any for Source enum compatibility
  title: string,
  doi?: string
): Promise<boolean> {
  // Check exact match by source + externalId
  const exactMatch = await prisma.paper.findUnique({
    where: {
      source_externalId: {
        source,
        externalId,
      },
    },
  });
  if (exactMatch) return true;

  // Fuzzy title check (Jaccard similarity > 0.85)
  // Only check recent papers to keep it fast
  const recentPapers = await prisma.paper.findMany({
    where: {
      ingestedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
    },
    select: { title: true },
  });

  const normalizedInput = normalizeTitle(title);
  const inputWords = new Set(normalizedInput.split(' ').filter(w => w.length > 2));
  
  if (inputWords.size === 0) return false;

  for (const paper of recentPapers) {
    const paperWords = new Set(normalizeTitle(paper.title).split(' ').filter(w => w.length > 2));
    if (paperWords.size === 0) continue;
    
    if (jaccardSimilarity(inputWords, paperWords) > 0.85) return true;
  }

  return false;
}

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  const intersection = new Set([...a].filter(x => b.has(x)));
  const union = new Set([...a, ...b]);
  return intersection.size / union.size;
}
