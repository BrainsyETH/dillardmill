// One reminder to the owner when a request is close to expiring unanswered.
// Runs from the scheduled job, so it is only as prompt as that schedule.

import {
  listRequestsNeedingReminder,
  markReminderSent,
} from "@/lib/db/bookings";
import { sendOwnerRequestReminder } from "@/lib/email/resend";
import { timeLeft } from "@/lib/admin/format";

/** Resolves false if the email provider has not answered in time. */
function within(ms: number, sending: Promise<boolean>) {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    sending,
    new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

export async function remindOwnerOfWaitingRequests({
  timeoutMs = 10_000,
}: { timeoutMs?: number } = {}) {
  const due = await listRequestsNeedingReminder();
  // Sent together, so one slow email cannot hold up the rest.
  const results = await Promise.all(
    due.map(async (b) => {
      const sent = await within(
        timeoutMs,
        sendOwnerRequestReminder(b, timeLeft(b.expires_at) ?? "little time"),
      ).catch(() => false);
      if (sent) await markReminderSent(b.id);
      return sent;
    }),
  );
  return { reminded: results.filter(Boolean).length };
}
