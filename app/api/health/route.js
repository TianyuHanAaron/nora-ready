import { NextResponse } from 'next/server';

import { getHealthStatus } from '@/lib/request-service.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(getHealthStatus(), {
    headers: {
      'Cache-Control': 'no-store'
    }
  });
}
