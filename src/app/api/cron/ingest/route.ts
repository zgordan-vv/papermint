// src/app/api/cron/ingest/route.ts

import { NextResponse } from 'next/server';
import { runIngestion } from '@/lib/ingestion/orchestrator';

export const dynamic = 'force-dynamic';
export const maxDuration = 300; // 5 minutes on Vercel Pro

export async function POST(req: Request) {
  const authHeader = req.headers.get('Authorization');
  
  // SECURE CRON CHECK: Block if token is wrong OR if not in development
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}` && process.env.NODE_ENV === 'production') {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    await runIngestion();
    return NextResponse.json({ success: true, message: 'Ingestion complete' });
  } catch (err) {
    console.error('Cron Ingestion Error:', err);
    // Return generic error in production
    const errorMsg = process.env.NODE_ENV === 'production' ? 'Internal Server Error' : String(err);
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}

// Fallback GET for manual local testing if needed, but discouraged in production
export async function GET(req: Request) {
  if (process.env.NODE_ENV === 'production') {
    return new Response('Method Not Allowed', { status: 405 });
  }
  return POST(req);
}
