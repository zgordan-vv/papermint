// src/app/actions/harvest.ts

'use server';

import { runIngestion } from '@/lib/ingestion/orchestrator';
import { processPapersQueue, processCollisionsQueue } from '@/lib/enrichment/pipeline';
import prisma from '@/lib/db';
import { ProcessingStatus } from '@prisma/client';

export async function triggerHarvestAction() {
  try {
    await runIngestion();
    return { success: true, message: 'Ingestion complete' };
  } catch (err) {
    console.error('Harvest Action Error:', err);
    return { success: false, error: String(err) };
  }
}

export async function triggerEnrichAction() {
  try {
    const batchSize = process.env.NODE_ENV === 'production' ? 5 : 50;
    await processPapersQueue(batchSize);
    return { success: true, batchSize };
  } catch (err) {
    console.error('Enrich Action Error:', err);
    return { success: false, error: String(err) };
  }
}
export async function triggerCollisionAction() {
  try {
    await processCollisionsQueue();
    return { success: true };
  } catch (err) {
    console.error('Collision Action Error:', err);
    return { success: false, error: String(err) };
  }
}

export async function retryFailedAction() {
  try {
    const result = await prisma.paper.updateMany({
      where: { 
        processingStatus: ProcessingStatus.failed 
      },
      data: { 
        processingStatus: ProcessingStatus.pending 
      },
    });
    
    return { success: true, count: result.count };
  } catch (err) {
    console.error('Retry Failed Error:', err);
    return { success: false, error: String(err) };
  }
}

export async function retrySinglePaperAction(paperId: string) {
  try {
    await prisma.paper.update({
      where: { id: paperId },
      data: { processingStatus: ProcessingStatus.pending },
    });
    return { success: true };
  } catch (err) {
    console.error('Retry Single Paper Error:', err);
    return { success: false, error: String(err) };
  }
}
