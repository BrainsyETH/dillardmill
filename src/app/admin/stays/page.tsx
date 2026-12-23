import Link from "next/link";
import type { ReactNode } from "react";
import { AdminShell, Field } from "@/components/admin/AdminShell";
import { listUnits } from "@/lib/stays/repository";
import { formatCents } from "@/lib/booking/pricing";
import { createStayAction } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Stays | Admin", robots: { index: false } };

export default async function StaysPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ error }, units] = await Promise.all([searchParams, listUnits()]);
  return (
    <AdminShell
      title="Stays & pricing"
      intro="Prices, fees, guest limits and online booking for each stay. Changes show on the website within a minute."
      error={error}
    >
      <table className="w-full text-left">
        <thead className="hidden md:table-header-group text-sm text-brand-stone">
          <tr>
            <th className="py-2 pr-4">Stay</th>
            <th className="py-2 pr-4">Nightly</th>
            <th className="py-2 pr-4">Guests</th>
            <th className="py-2 pr-4">On website</th>
            <th className="py-2 pr-4">Online requests</th>
            <th className="py-2 pr-4">Airbnb import</th>
          </tr>
        </thead>
        <tbody className="block md:table-row-group md:divide-y md:divide-brand-sand">
          {units.map((u) => (
            <tr
              key={u.id}
              className="block border-t border-brand-sand py-4 md:table-row md:border-0 md:py-0"
            >
              <td className="block pb-2 text-xl md:table-cell md:py-3 md:pr-4 md:text-base">
                <Link
                  className="text-link"
                  href={`/admin/stays/${encodeURIComponent(u.id)}`}
                >
                  {u.name}
                </Link>
                {u.isWholeProperty && (
                  <span className="ml-2 text-xs text-brand-stone">
                    whole property
                  </span>
                )}
              </td>
              <Cell label="Nightly">
                {u.basePriceCents ? formatCents(u.basePriceCents) : "—"}
                {u.seasons.length ? (
                  <span className="text-xs text-brand-stone">
                    {" "}
                    + {u.seasons.length} seasons
                  </span>
                ) : null}
              </Cell>
              <Cell label="Guests">{u.maxGuests}</Cell>
              <Cell label="On website">{u.listed ? "Shown" : "Hidden"}</Cell>
              <Cell label="Online requests">
                {u.directBookingEnabled && !u.isWholeProperty ? "On" : "Off"}
              </Cell>
              <Cell label="Airbnb import">
                {u.airbnbIcalUrl ? "Connected" : "Manual"}
              </Cell>
            </tr>
          ))}
        </tbody>
      </table>

      <details className="mt-10 border-t border-brand-sand pt-6">
        <summary className="cursor-pointer section-title text-2xl">
          Add a stay
        </summary>
        <p className="mt-3 text-sm text-brand-stone max-w-2xl">
          New stays start hidden with online requests off. Their photos and full
          description are added to the website content files.
        </p>
        <form
          action={createStayAction}
          className="mt-5 grid gap-5 sm:grid-cols-3 items-end"
        >
          <Field label="Name" name="name" required maxLength={120} />
          <Field
            label="Web address"
            name="slug"
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            hint="e.g. tiny-cabin — cannot be changed later"
          />
          <Field
            label="Maximum guests"
            name="maxGuests"
            type="number"
            min={1}
            max={500}
            required
          />
          <button className="btn btn-primary sm:col-span-3 justify-self-start">
            Create stay
          </button>
        </form>
      </details>
    </AdminShell>
  );
}

/** A table cell on wide screens; a labelled line of a card on a phone. */
function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <td className="flex justify-between gap-4 py-1 md:table-cell md:py-3 md:pr-4">
      <span className="text-sm text-brand-stone md:hidden">{label}</span>
      <span>{children}</span>
    </td>
  );
}
