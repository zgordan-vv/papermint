// scripts/re-embed-all.ts

import { PrismaClient } from '@prisma/client';
import { generateEmbedding } from '../src/lib/embeddings';

const prisma = new PrismaClient();

async function main() {
  console.log("🚀 Starting Database Re-Embedding with OpenAI...");
  
  const ideas = await prisma.researchIdea.findMany({
    select: {
      id: true,
      text: true,
    }
  });

  console.log(`Found ${ideas.length} ideas to process.`);

  let successCount = 0;
  let failCount = 0;

  for (const idea of ideas) {
    try {
      process.stdout.write(`Processing ${idea.id.substring(0, 8)}... `);
      
      const embedding = await generateEmbedding(idea.text);
      
      // Update the embedding in the database
      // Since 'embedding' is Unsupported in Prisma, we use raw SQL
      await prisma.$executeRawUnsafe(
        `UPDATE "ResearchIdea" SET embedding = $1::vector WHERE id = $2`,
        `[${embedding.join(',')}]`,
        idea.id
      );

      console.log("✅");
      successCount++;
    } catch (err) {
      console.log("❌");
      console.error(`Failed to process idea ${idea.id}:`, err);
      failCount++;
    }
    
    // Tiny delay to respect rate limits if needed
    await new Promise(r => setTimeout(r, 100));
  }

  console.log("\n--- Migration Complete ---");
  console.log(`Successfully re-embedded: ${successCount}`);
  console.log(`Failed: ${failCount}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
