// scripts/backfill-embeddings.ts

import prisma from '../src/lib/db';
import { generateEmbedding } from '../src/lib/embeddings';

async function backfill() {
  console.log('Starting embedding backfill (Raw SQL)...');
  
  // Use raw SQL to find ideas without embeddings
  const ideas: any[] = await prisma.$queryRaw`
    SELECT id, concept, problem FROM ideas WHERE embedding IS NULL
  `;
  
  console.log(`Found ${ideas.length} ideas to embed.`);
  
  for (const idea of ideas) {
    try {
      const textToEmbed = `${idea.concept}. ${idea.problem || ''}`.slice(0, 1000);
      const embedding = await generateEmbedding(textToEmbed);
      
      const embeddingStr = `[${embedding.join(',')}]`;
      
      // Update with pgvector syntax
      await prisma.$executeRawUnsafe(
        `UPDATE ideas SET embedding = $1::vector WHERE id = $2`,
        embeddingStr,
        idea.id
      );
      
      console.log(`Embedded: ${idea.concept.substring(0, 40)}...`);
    } catch (err) {
      console.error(`Failed to embed idea ${idea.id}:`, err);
    }
  }
  
  console.log('Backfill complete.');
}

backfill();
