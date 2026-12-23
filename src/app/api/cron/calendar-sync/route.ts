import { NextRequest, NextResponse } from 'next/server';
import { syncAllExternalCalendars } from '@/lib/calendar/sync';
import { expireRequests } from '@/lib/booking/service';
import { remindOwnerOfWaitingRequests } from '@/lib/booking/reminders';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Scheduled by vercel.json. Vercel sends `Authorization: Bearer $CRON_SECRET`.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  // A reminder that fails must not stop the import or the expiry below.
  await remindOwnerOfWaitingRequests().catch((e) => console.error('Request reminders failed', e));
  const [sync, expiry] = await Promise.all([syncAllExternalCalendars(), expireRequests()]);
  return NextResponse.json({
    synced: sync.filter((r) => r.success).length,
    failed: sync.filter((r) => !r.success),
    expiredRequests: expiry.expired,
  });
}
