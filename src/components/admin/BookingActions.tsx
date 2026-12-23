"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatStay } from "@/lib/booking/dates";

interface Props {
  id: string;
  status: string;
  refundableCents: number;
  guestName: string;
  /** Formatted booking total, e.g. "$377.04". */
  total: string;
  /** "Cozy Cottage, Thu, Dec 24 → Sun, Dec 27 (3 nights)" */
  stay: string;
}

interface BlockForReview {
  key: string;
  stay: string;
  platform: string;
  start: string;
  end: string;
  summary: string | null;
}

type Mode = "idle" | "approve" | "decline" | "cancel" | "confirm-cancel";

export function BookingActions({
  id,
  status,
  refundableCents,
  guestName,
  total,
  stay,
}: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Approval stopped because a calendar link couldn't be refreshed.
  const [calendarDown, setCalendarDown] = useState(false);
  // Approval stopped because another platform shows blocks on these dates.
  const [blocks, setBlocks] = useState<BlockForReview[] | null>(null);
  const [blocksConfirmed, setBlocksConfirmed] = useState(false);
  const [checkedByHand, setCheckedByHand] = useState(false);
  const [mode, setMode] = useState<Mode>("idle");
  const [note, setNote] = useState("");
  const [refund, setRefund] = useState((refundableCents / 100).toFixed(2));

  async function act(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/bookings/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.code === "calendar_unavailable") setCalendarDown(true);
        if (data.code === "blocks_need_review") {
          setBlocks(data.blocks ?? []);
          setBlocksConfirmed(false);
        }
        // Back to the buttons, where the new check box and message appear.
        setMode((m) => (m === "approve" ? "idle" : m));
        throw new Error(data.error || "Action failed");
      }
      setMode("idle");
      setBlocks(null);
      setCalendarDown(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  function approve() {
    act({
      action: "approve",
      calendarsCheckedManually: calendarDown && checkedByHand,
      confirmedBlockKeys:
        blocks && blocksConfirmed ? blocks.map((b) => b.key) : undefined,
    });
  }

  const needsBlockConfirmation = Boolean(blocks?.length) && !blocksConfirmed;
  const needsHandCheck = calendarDown && !checkedByHand;

  if (status === "requested") {
    return (
      <div className="space-y-3">
        {error && (
          <p role="alert" className="text-sm text-red-800">
            {error}
          </p>
        )}

        {blocks && blocks.length > 0 && (
          <div className="border border-brand-sand p-3 space-y-2 text-sm">
            <ul className="space-y-1">
              {blocks.map((b) => (
                <li key={b.key}>
                  <strong>{b.stay}</strong> — {b.platform}:{" "}
                  {formatStay(b.start, b.end)}
                  {b.summary ? (
                    <span className="text-brand-stone"> ({b.summary})</span>
                  ) : null}
                </li>
              ))}
            </ul>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={blocksConfirmed}
                onChange={(e) => setBlocksConfirmed(e.target.checked)}
                className="mt-1"
              />
              <span>
                Each block above is for this request (for example, I blocked
                these dates myself after the request arrived).
              </span>
            </label>
          </div>
        )}

        {calendarDown && (
          <label className="flex items-start gap-2 text-sm border border-brand-sand p-3">
            <input
              type="checkbox"
              checked={checkedByHand}
              onChange={(e) => setCheckedByHand(e.target.checked)}
              className="mt-1"
            />
            <span>
              I checked those calendars by hand and the dates are free.
            </span>
          </label>
        )}

        {mode === "idle" ? (
          <div className="flex flex-wrap gap-3">
            <button
              disabled={busy || needsBlockConfirmation || needsHandCheck}
              onClick={() => {
                setError(null);
                setMode("approve");
              }}
              className="btn btn-primary"
            >
              {calendarDown ? "Approve anyway" : "Approve & charge"}
            </button>
            <button
              disabled={busy}
              onClick={() => setMode("decline")}
              className="btn btn-outline"
            >
              Decline
            </button>
          </div>
        ) : mode === "approve" ? (
          <div
            role="group"
            aria-label="Confirm approval"
            className="border border-brand-forest bg-white p-4 space-y-3"
          >
            <p>
              Charge <strong>{total}</strong> to <strong>{guestName}</strong>{" "}
              and confirm {stay}?
            </p>
            {calendarDown && (
              <p className="text-sm text-brand-stone">
                The calendars that could not be refreshed are not re-checked;
                this goes on your hand check.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <button
                disabled={busy}
                onClick={approve}
                className="btn btn-primary"
              >
                {busy ? "Charging…" : `Charge ${total} and confirm`}
              </button>
              <button
                disabled={busy}
                onClick={() => setMode("idle")}
                className="text-link min-h-11"
              >
                Not yet
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional message to the guest"
              aria-label="Optional message to the guest"
              className="field"
              rows={2}
            />
            <div className="flex flex-wrap gap-3">
              <button
                disabled={busy}
                onClick={() =>
                  act({ action: "decline", note: note || undefined })
                }
                className="btn btn-primary"
              >
                {busy ? "Working…" : "Decline & release hold"}
              </button>
              <button
                disabled={busy}
                onClick={() => setMode("idle")}
                className="text-link text-sm"
              >
                Back
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (status === "confirmed") {
    const refundCents = Math.round(Number(refund) * 100);
    const refundOk =
      refund.trim() !== "" &&
      Number.isFinite(refundCents) &&
      refundCents >= 0 &&
      refundCents <= refundableCents;
    const refundText = `$${(refundCents / 100).toFixed(2)}`;
    return (
      <div className="space-y-3">
        {mode === "idle" ? (
          <button onClick={() => setMode("cancel")} className="btn btn-outline">
            Cancel booking…
          </button>
        ) : mode === "confirm-cancel" ? (
          <div
            role="group"
            aria-label="Confirm cancellation"
            className="border border-red-200 bg-white p-4 space-y-3"
          >
            <p>
              Cancel the booking for <strong>{guestName}</strong>
              {refundCents > 0 ? (
                <>
                  {" "}
                  and refund <strong>{refundText}</strong>
                </>
              ) : (
                <>
                  {" "}
                  with <strong>no refund</strong>
                </>
              )}
              ? This opens the dates again and emails the guest.
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <button
                disabled={busy}
                onClick={() =>
                  act({
                    action: "cancel",
                    refundCents,
                    note: note || undefined,
                  })
                }
                className="btn btn-primary"
              >
                {busy
                  ? "Working…"
                  : refundCents > 0
                    ? `Cancel and refund ${refundText}`
                    : "Cancel with no refund"}
              </button>
              <button
                disabled={busy}
                onClick={() => setMode("cancel")}
                className="text-link min-h-11"
              >
                Back
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <label className="block text-sm">
              <span className="field-label">
                Refund (up to ${(refundableCents / 100).toFixed(2)})
              </span>
              <span className="flex items-center gap-2">
                <span className="text-brand-stone">$</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  max={refundableCents / 100}
                  value={refund}
                  onChange={(e) => setRefund(e.target.value)}
                  aria-invalid={!refundOk}
                  className="field max-w-[10rem]"
                />
              </span>
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional message to the guest"
              aria-label="Optional message to the guest"
              className="field"
              rows={2}
            />
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <button
                onClick={() => {
                  if (!refundOk)
                    return setError(
                      `Enter a refund between $0 and $${(refundableCents / 100).toFixed(2)}.`,
                    );
                  setError(null);
                  setMode("confirm-cancel");
                }}
                className="btn btn-primary"
              >
                Cancel &amp; refund…
              </button>
              <button
                onClick={() => {
                  setError(null);
                  setMode("idle");
                }}
                className="text-link min-h-11"
              >
                Back
              </button>
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-800">
            {error}
          </p>
        )}
      </div>
    );
  }
  return null;
}
