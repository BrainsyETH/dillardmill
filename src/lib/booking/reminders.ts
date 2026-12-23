// One reminder to the owner when a request is close to expiring unanswered.
// Runs from the scheduled job, so it is only as prompt as that schedule.

import {
  claimRequestsNeedingReminder,
  releaseReminderClaim,
} from "@/lib/db/bookings";
import { sendOwnerRequestReminder } from "@/lib/email/resend";
import { timeLeft } from "@/lib/admin/format";

export async function remindOwnerOfWaitingRequests() {
  const due = await claimRequestsNeedingReminder();
  let sent = 0;
  for (const b of due) {
    const ok = await sendOwnerRequestReminder(
      b,
      timeLeft(b.expires_at) ?? "little time",
    );
    if (ok) sent++;
    else await releaseReminderClaim(b.id);
  }
  return { reminded: sent };
}
