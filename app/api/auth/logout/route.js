import { NextResponse } from 'next/server';
import { endSession } from '@/lib/auth';
import { checkOrigin, errorResponse } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    checkOrigin(req);
    endSession();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
