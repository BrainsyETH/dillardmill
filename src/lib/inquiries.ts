import { z } from "zod";
import { sql } from "@/lib/db/client";
import { isIsoDate, todayAtProperty } from "@/lib/booking/dates";
import { FARM_EVENT_MAX, FARM_MAX_GUESTS, farmEstimateText } from "@/lib/booking/farm-rates";
import { petLimit } from "@/lib/stays/rates";
import { getUnitBySlug } from "@/lib/stays/queries";
import { sendGuestMessageNotification } from "@/lib/email/resend";

export const messageSchema = z
  .object({
    submissionId: z.string().uuid(),
    kind: z.enum(["contact", "inquiry"]),
    name: z.string().trim().min(2, "Please enter your name.").max(120),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Please enter a valid email.")
      .max(200),
    phone: z.string().trim().max(40).optional(),
    unitSlug: z
      .string()
      .regex(/^[a-z0-9-]*$/)
      .max(100)
      .optional(),
    checkIn: z.string().optional(),
    checkOut: z.string().optional(),
    pets: z.number().int().min(0).max(5).optional(),
    event: z.enum(["wedding", "other"]).optional(),
    eventDate: z.string().optional(),
    dayGuests: z.number().int().min(0).max(FARM_EVENT_MAX).optional(),
    guests: z.number().int().min(1).max(100).optional(),
    message: z.string().trim().min(5, "Please add a short message.").max(4000),
    website: z.string().max(0).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.checkIn || v.checkOut) {
      if (
        !isIsoDate(v.checkIn) ||
        !isIsoDate(v.checkOut) ||
        v.checkOut <= v.checkIn ||
        v.checkIn < todayAtProperty()
      ) {
        ctx.addIssue({
          code: "custom",
          message:
            "Choose future check-in and check-out dates, or leave both blank.",
          path: ["checkIn"],
        });
      }
    }
    if (v.eventDate && (
      v.kind !== "inquiry" || v.unitSlug !== "book-the-farm" ||
      !isIsoDate(v.eventDate) || v.eventDate < todayAtProperty()
    )) {
      ctx.addIssue({
        code: "custom",
        message: "Choose a future event date or leave it blank.",
        path: ["eventDate"],
      });
    }
    const farm = v.kind === "inquiry" && v.unitSlug === "book-the-farm";
    if (!farm && (v.event || v.dayGuests))
      ctx.addIssue({ code: "custom", message: "Choose Book the Farm for an event.", path: ["event"] });
    if (farm && (v.guests ?? 0) > FARM_MAX_GUESTS)
      ctx.addIssue({
        code: "custom",
        message: `Up to ${FARM_MAX_GUESTS} guests can stay overnight.`,
        path: ["guests"],
      });
    if (farm && (v.guests ?? 0) + (v.dayGuests ?? 0) > FARM_EVENT_MAX)
      ctx.addIssue({
        code: "custom",
        message: `Up to ${FARM_EVENT_MAX} people can attend, overnight and day guests together.`,
        path: ["dayGuests"],
      });
    if (v.kind === "inquiry" && !v.guests)
      ctx.addIssue({
        code: "custom",
        message: "Please enter your group size.",
        path: ["guests"],
      });
  });
export type GuestMessageInput = z.infer<typeof messageSchema>;

export async function receiveGuestMessage(input: GuestMessageInput) {
  const existing =
    await sql`SELECT id FROM guest_messages WHERE submission_id = ${input.submissionId}`;
  if (existing.length) return { ok: true as const };
  const recent =
    await sql`SELECT count(*)::int AS count FROM guest_messages WHERE email = ${input.email} AND created_at > now() - interval '1 hour'`;
  if (Number(recent[0]?.count) >= 5)
    return {
      ok: false as const,
      status: 429,
      error:
        "We have your recent messages. Please call us if you need anything else right away.",
    };
  const unit = input.kind === "inquiry" && input.unitSlug ? await getUnitBySlug(input.unitSlug) : null;
  if (unit && (input.guests ?? 0) > unit.maxGuests)
    return { ok: false as const, status: 400, error: `${unit.name} sleeps up to ${unit.maxGuests} guests.` };
  if (unit && (input.pets ?? 0) > petLimit(unit)) {
    const max = petLimit(unit);
    return {
      ok: false as const,
      status: 400,
      error: max ? `${unit.name} takes up to ${max} pet${max === 1 ? "" : "s"}.` : `${unit.name} doesn’t take pets.`,
    };
  }
  // Preserve the same planning details in the host inbox and notification.
  const farm = input.unitSlug === "book-the-farm";
  const estimate = farm && input.guests ? farmEstimateText(input.guests, input.dayGuests) : null;
  const message = [
    input.event && `Event: ${input.event === "wedding" ? "Wedding (barn included)" : "Other gathering (barn quoted separately)"}`,
    input.eventDate && `Event date: ${input.eventDate}`,
    farm && input.guests && `Overnight guests: ${input.guests}`,
    farm && !!input.dayGuests && `Day guests: ${input.dayGuests}`,
    estimate && `Estimate shown: ${estimate}`,
    input.pets != null && `Pets: ${input.pets}`,
    input.message,
  ].filter(Boolean).join("\n");
  const inserted = await sql`
    INSERT INTO guest_messages (submission_id, kind, name, email, phone, unit_slug, check_in, check_out, guests, message)
    VALUES (${input.submissionId}, ${input.kind}, ${input.name}, ${input.email}, ${input.phone || null},
      ${input.unitSlug || null}, ${input.checkIn || null}, ${input.checkOut || null}, ${input.guests ?? null}, ${message})
    ON CONFLICT (submission_id) DO NOTHING RETURNING id
  `;
  if (inserted.length) {
    const notified = await sendGuestMessageNotification({ ...input, message });
    await sql`UPDATE guest_messages SET owner_notified = ${notified} WHERE id = ${inserted[0].id}`;
  }
  return { ok: true as const };
}
