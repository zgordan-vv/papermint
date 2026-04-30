// src/app/api/ideas/[id]/pitch/route.ts

import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { callClaude } from '@/lib/claude';
import { safeJsonParse } from '@/lib/json';
import fs from 'fs';
import path from 'path';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const refresh = req.nextUrl.searchParams.get('refresh') === '1';

  console.log(`[PITCH] Request for idea ${id} (refresh=${refresh})`);

  const idea = await prisma.idea.findUnique({ where: { id } });
  if (!idea) {
    console.error(`[PITCH] Idea ${id} not found`);
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  // Return cached pitch only if it exists, is valid (has deepDive), and no refresh is requested
  if (idea.pitch && (idea.pitch as any).deepDive && !refresh) {
    console.log(`[PITCH] Returning valid cached pitch for ${id}`);
    return NextResponse.json(idea.pitch);
  }

  console.log(`[PITCH] Cache miss or invalid for ${id}, generating fresh pitch...`);

  // Fetch source paper for context
  const paperLink = await prisma.ideaPaper.findFirst({ where: { ideaId: id } });
  const paper = paperLink
    ? await prisma.paper.findUnique({ where: { id: paperLink.paperId } })
    : null;

  const promptPath = path.join(process.cwd(), 'src/lib/prompts/v1/pitch.txt');
  const prompt = fs.readFileSync(promptPath, 'utf-8')
    .replace('{{concept}}', idea.concept)
    .replace('{{ideaType}}', idea.ideaType)
    .replace('{{targetCustomer}}', idea.targetCustomer ?? '')
    .replace('{{revenueModel}}', idea.revenueModel ?? '')
    .replace('{{moat}}', idea.moat ?? '')
    .replace('{{summary}}', paper?.summary ?? 'No source paper summary available.');

  try {
    console.log(`[PITCH] Calling Claude for ${id}...`);
    const res = await callClaude(
      'You are a startup pitch coach. Generate investor pitches from research-based business ideas.',
      [{ role: 'user', content: prompt }],
      2000 // Increased tokens for safety
    );

    console.log(`[PITCH] Claude responded for ${id}. Length: ${res.text.length} chars.`);

    // Use robust parsing
    const pitch = safeJsonParse(res.text);
    console.log(`[PITCH] Parsed pitch for ${id}. Has deepDive: ${!!(pitch as any).deepDive}`);

    // Persist to DB
    await prisma.idea.update({
      where: { id },
      data: {
        pitch,
        pitchedAt: new Date(),
      },
    });

    console.log(`[PITCH] Successfully updated DB and returning for ${id}`);
    return NextResponse.json(pitch);
  } catch (err) {
    console.error(`[PITCH] CRITICAL ERROR for ${id}:`, err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
