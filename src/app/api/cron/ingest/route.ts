// src/app/api/cron/ingest/route.ts

import { NextResponse } from 'next/server';
import { runIngestion } from '@/lib/ingestion/orchestrator';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}` && process.env.NODE_ENV === 'production') {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    await runIngestion();
    return NextResponse.json({ success: true, message: 'Ingestion completed' });
  } catch (err) {
    console.error('Cron Ingestion Error:', err);
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 });
  }
}
