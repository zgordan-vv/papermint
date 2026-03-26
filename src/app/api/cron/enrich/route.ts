// src/app/api/cron/enrich/route.ts

import { NextResponse } from 'next/server';
import { processPapersQueue } from '@/lib/enrichment/pipeline';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}` && process.env.NODE_ENV === 'production') {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    await processPapersQueue(5); // Process 5 papers at a time to stay within Vercel time limits
    return NextResponse.json({ success: true, message: 'Enrichment processed' });
  } catch (err) {
    console.error('Cron Enrichment Error:', err);
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 });
  }
}
