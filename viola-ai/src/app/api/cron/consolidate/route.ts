import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { runGlobalMemoryConsolidation } from '@/lib/memory/consolidate';
import { takeRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';

function matchesSecret(value: string | null, secret: string) {
  if (!value || value.length !== secret.length) return false;
  return crypto.timingSafeEqual(Buffer.from(value), Buffer.from(secret));
}

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !matchesSecret(request.headers.get('authorization')?.replace(/^Bearer\s+/, '') || null, secret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!takeRateLimit('cron:consolidate', 1, 10 * 60_000).allowed) {
    return NextResponse.json({ error: 'Consolidation already started recently.' }, { status: 429 });
  }
  const result = await runGlobalMemoryConsolidation();
  return NextResponse.json(result);
}
