// src/app/api/cron/enrich/route.ts

import { NextResponse } from 'next/server';
import { processPapersQueue } from '@/lib/enrichment/pipeline';

export const dynamic = 'force-dynamic';
export const maxDuration = 300; // 5 minutes on Vercel Pro

export async function POST(req: Request) {
  const authHeader = req.headers.get('Authorization');
  
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}` && process.env.NODE_ENV === 'production') {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const batchSize = process.env.NODE_ENV === 'development' ? 20 : 5;
    await processPapersQueue(batchSize);
    return NextResponse.json({ success: true, batchSize });
  } catch (err) {
    console.error('Cron Enrichment Error:', err);
    const errorMsg = process.env.NODE_ENV === 'production' ? 'Internal Server Error' : String(err);
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}

export async function GET(req: Request) {
  if (process.env.NODE_ENV === 'production') {
    return new Response('Method Not Allowed', { status: 405 });
  }
  return POST(req);
}
