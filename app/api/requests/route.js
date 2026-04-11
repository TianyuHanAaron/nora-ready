import { NextResponse } from 'next/server';

import { createPatientRequest, listRequestsWithStats } from '@/lib/request-service.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const payload = await listRequestsWithStats();

  return NextResponse.json(payload, {
    headers: {
      'Cache-Control': 'no-store'
    }
  });
}

export async function POST(request) {
  let payload;

  try {
    payload = await request.json();
  } catch (error) {
    return NextResponse.json({ error: 'Request body must be valid JSON' }, { status: 400 });
  }

  const created = await createPatientRequest(payload);
  return NextResponse.json(created, { status: 201 });
}
