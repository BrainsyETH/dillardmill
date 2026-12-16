"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin/require";
import { addDays, todayAtProperty } from "@/lib/booking/dates";
import { MAX_ADVANCE_DAYS } from "@/lib/booking/pricing";
import { isFriday } from "@/lib/booking/weekends";
import { sql } from "@/lib/db/client";

export async function changeWeekend(data: FormData) {
  await requireAdmin();
  const friday = data.get("friday");
  const today = todayAtProperty();
  if (!isFriday(friday) || friday < addDays(today, -1) ||
      friday > addDays(today, MAX_ADVANCE_DAYS)) throw new Error("Select a valid Friday.");
  if (data.get("mode") === "open") {
    await sql`INSERT INTO individual_weekends (friday) VALUES (${friday}) ON CONFLICT DO NOTHING`;
  } else if (data.get("mode") === "close") {
    await sql`DELETE FROM individual_weekends WHERE friday = ${friday}`;
  } else throw new Error("Invalid weekend action");
  revalidatePath("/admin/calendar");
  revalidatePath("/availability");
}
