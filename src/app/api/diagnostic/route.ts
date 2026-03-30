// src/app/api/diagnostic/route.ts

import { NextResponse } from 'next/server';
import prisma from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const results: any = {
    env: {
      DATABASE_URL: !!process.env.DATABASE_URL,
      DEEPSEEK_API_KEY: !!process.env.DEEPSEEK_API_KEY,
      VERCEL: !!process.env.VERCEL,
    },
    database: {
      status: 'unknown',
      vectorExtension: 'unknown',
      lastError: null
    }
  };

  try {
    // 1. Connection check
    await prisma.$connect();
    results.database.status = 'connected';

    // 2. pgvector check
    const extensions: any = await prisma.$queryRawUnsafe(`
      SELECT * FROM pg_extension WHERE extname = 'vector'
    `);
    results.database.vectorExtension = extensions.length > 0 ? 'enabled' : 'missing';
  } catch (err: any) {
    results.database.status = 'failed';
    results.database.lastError = err.message;
  }

  return NextResponse.json(results);
}
