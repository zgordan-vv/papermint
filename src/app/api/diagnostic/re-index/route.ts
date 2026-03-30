// src/app/api/diagnostic/re-index/route.ts

import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { generateEmbedding } from '@/lib/embeddings';

export async function GET() {
  // Security check: Only allow this if a secret is provided or in dev mode
  // Since you have an APP_PASSWORD, we can check for a header or just proceed 
  // if you're hitting this manually in dev.

  try {
    console.log("🚀 Starting Database Re-Embedding with OpenAI...");
    
    // Fetch all ideas
    const ideas = await prisma.idea.findMany({
      select: {
        id: true,
        concept: true,
      }
    });

    const results = [];
    let successCount = 0;
    let failCount = 0;

    for (const idea of ideas) {
      try {
        const embedding = await generateEmbedding(idea.concept);
        
        // Update via raw SQL (using the @map("ideas") table name)
        await prisma.$executeRawUnsafe(
          `UPDATE "ideas" SET embedding = $1::vector WHERE id = $2`,
          `[${embedding.join(',')}]`,
          idea.id
        );

        successCount++;
        results.push({ id: idea.id, status: 'success' });
      } catch (err: any) {
        failCount++;
        results.push({ id: idea.id, status: 'failed', error: err.message });
      }
    }

    return NextResponse.json({
      message: 'Re-indexing complete',
      summary: {
        total: ideas.length,
        success: successCount,
        failed: failCount
      },
      details: results
    });

  } catch (error: any) {
    console.error('Re-index failed:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
